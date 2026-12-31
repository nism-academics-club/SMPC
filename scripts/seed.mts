/**
 * Loads the bundled content into the database: indicator history from
 * data/history.json, the founding batch from lib/members.ts and the first
 * meetings from lib/meetings.ts.
 *
 *   npm run db:seed            fill in whatever the database doesn't have yet
 *   npm run db:seed -- --reset delete every indicator row first, then load the whole file
 *                              (never touches batches or meetings)
 *   npm run db:seed -- --sql   print the indicator INSERT statements instead
 */
import nextEnv from "@next/env";
import { readFileSync } from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { inArray, sql } from "drizzle-orm";
import { Pool } from "pg";
import { createBatch } from "../lib/committee";
import * as schema from "../lib/db/schema";
import { pgConnectionString } from "../lib/db/url";
import type { HistoryStore } from "../lib/history";
import { toMeetingValues } from "../lib/meeting-store";
import { seedMeetings } from "../lib/meetings";
import { foundingBatch, foundingMembers } from "../lib/members";

const root = path.join(import.meta.dirname, "..");
nextEnv.loadEnvConfig(root);
const { batches, indicatorEntries, meetingsTable } = schema;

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

const client = new Pool({ connectionString: pgConnectionString(url), max: 1 });
const db = drizzle(client, { schema });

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

  const [batch] = await db.select({ id: batches.id }).from(batches).limit(1);
  if (!batch) {
    const people = foundingMembers.map(({ role, ...m }) => ({ ...m, roleKey: role }));
    // The founding batch has its own six roles, not the ones new batches get.
    await createBatch({ ...foundingBatch, members: people }, "seed", db, people.map((p) => p.roleKey));
  }
  const added = await db
    .insert(meetingsTable)
    .values(seedMeetings.map(toMeetingValues))
    .onConflictDoNothing()
    .returning({ number: meetingsTable.number });
  console.log(`${batch ? "Kept the existing batches" : "Added the founding batch"}; added ${added.length} meetings.`);
} finally {
  await client.end();
}
