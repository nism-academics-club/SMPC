import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { pgConnectionString } from "./url";

export type Db = NodePgDatabase<typeof schema> & { $client: Pool };

type GlobalRef = typeof globalThis & { __smpcDb?: Db };

/** Queries take milliseconds, and Next.js gives up on a page after 60 seconds. */
const TIMEOUT_MS = 10_000;

/**
 * Returns the shared database client, or null when DATABASE_URL is not set
 * (local development without a database falls back to data/history.json).
 *
 * Use Supabase's transaction pooler URL (port 6543) on Vercel. The pooler lends
 * out a server connection for one transaction at a time, so the driver must send
 * one query at a time per connection. `pg` does. postgres.js doesn't: it sends
 * queries ahead, the pooler splits them across server connections, and they hang.
 */
export function getDb(): Db | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  const g = globalThis as GlobalRef;
  if (!g.__smpcDb) {
    const pool = new Pool({
      connectionString: pgConnectionString(url),
      max: 3,
      connectionTimeoutMillis: TIMEOUT_MS,
      query_timeout: TIMEOUT_MS,
    });
    // An idle connection dropped by the pooler is replaced on the next query.
    // Without a listener, Node.js would treat it as a fatal error.
    pool.on("error", (e) => console.warn("[db] idle connection closed:", e.message));
    g.__smpcDb = drizzle(pool, { schema });
  }
  return g.__smpcDb;
}

/**
 * While `next build` prerenders pages, an unreachable or stuck database falls back to the
 * bundled data so a deploy isn't blocked. At runtime the error is thrown, so
 * Next.js keeps serving the last good page instead of caching stale content.
 */
export async function withBuildFallback<T>(load: () => Promise<T>, fallback: () => T): Promise<T> {
  try {
    return await load();
  } catch (e) {
    if (process.env.NEXT_PHASE !== "phase-production-build") throw e;
    console.error("[db] unreachable during build, using bundled data", e);
    return fallback();
  }
}

export { schema };
