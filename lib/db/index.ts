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

export { schema };
