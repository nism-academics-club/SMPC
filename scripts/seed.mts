/**
 * Loads data/history.json into the indicator_entries table.
 *
 *   npm run db:seed            insert history for indicators that have no rows yet
 *   npm run db:seed -- --reset delete every row first, then load the whole file
 *   npm run db:seed -- --sql   print the INSERT statements instead (for the Supabase SQL editor)
 */
import nextEnv from "@next/env";
import { readFileSync } from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { inArray, sql } from "drizzle-orm";
import postgres from "postgres";
import { indicatorEntries } from "../lib/db/schema";
import type { HistoryStore } from "../lib/history";

const root = path.join(import.meta.dirname, "..");
nextEnv.loadEnvConfig(root);

const args = new Set(process.argv.slice(2));
const store = JSON.parse(readFileSync(path.join(root, "data", "history.json"), "utf8")) as HistoryStore;

const rows = Object.entries(store).flatMap(([indicatorId, entries]) =>
  entries.map((e) => ({
    indicatorId,
    value: e.value,
    asOf: e.asOf,
    change: e.change ?? null,
    trend: e.trend ?? null,
    note: e.note,
    fetchedAt: new Date(e.fetchedAt),
    fetchedBy: e.fetchedBy,
  })),
);

function literal(v: string | null): string {
  return v === null ? "null" : `'${v.replaceAll("'", "''")}'`;
}

if (args.has("--sql")) {
  const values = rows.map((r) =>
    `  (${[r.indicatorId, r.value, r.asOf, r.change, r.trend, r.note, r.fetchedAt.toISOString(), r.fetchedBy].map(literal).join(", ")})`,
  );
  console.log(
    `insert into indicator_entries (indicator_id, value, as_of, change, trend, note, fetched_at, fetched_by) values\n${values.join(",\n")};`,
  );
  process.exit(0);
}

const url = process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL;
if (!url) {
  console.error("Set DATABASE_URL (or DATABASE_URL_DIRECT) in .env.local first.");
  process.exit(1);
}

const client = postgres(url, { prepare: false, max: 1 });
const db = drizzle(client);

try {
  await db.transaction(async (tx) => {
    if (args.has("--reset")) {
      await tx.execute(sql`truncate ${indicatorEntries} restart identity`);
    }
    const existing = await tx
      .selectDistinct({ id: indicatorEntries.indicatorId })
      .from(indicatorEntries)
      .where(inArray(indicatorEntries.indicatorId, Object.keys(store)));
    const skip = new Set(existing.map((r) => r.id));
    const toInsert = rows.filter((r) => !skip.has(r.indicatorId));
    // Insert in file order so ids follow each indicator's chronology.
    if (toInsert.length) await tx.insert(indicatorEntries).values(toInsert);
    console.log(
      `Inserted ${toInsert.length} entries` + (skip.size ? `; skipped ${skip.size} indicators that already had rows.` : "."),
    );
  });
} finally {
  await client.end();
}
