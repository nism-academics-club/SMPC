import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Db = PostgresJsDatabase<typeof schema> & { $client: postgres.Sql };

type GlobalRef = typeof globalThis & { __smpcDb?: Db };

/**
 * Returns the shared database client, or null when DATABASE_URL is not set
 * (local development without a database falls back to data/history.json).
 *
 * Use Supabase's transaction pooler URL (port 6543) on Vercel. The pooler
 * doesn't support prepared statements, hence `prepare: false`.
 */
export function getDb(): Db | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  const g = globalThis as GlobalRef;
  g.__smpcDb ??= drizzle(postgres(url, { prepare: false, max: 3 }), { schema });
  return g.__smpcDb;
}

/**
 * While `next build` prerenders pages, an unreachable database falls back to the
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
