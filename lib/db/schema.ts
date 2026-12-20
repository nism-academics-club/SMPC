import { sql } from "drizzle-orm";
import { bigint, check, index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const TRENDS = ["up", "down", "flat"] as const;
export const SOURCES = ["auto", "manual"] as const;

/**
 * One row per logged value of an indicator. The latest row (highest id) is
 * what the card shows; the full list is the card's change log.
 *
 * Indicator metadata (label, source, cadence) stays in lib/indicators.ts, so
 * `indicator_id` is a plain text key rather than a foreign key.
 */
export const indicatorEntries = pgTable(
  "indicator_entries",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    indicatorId: text("indicator_id").notNull(),
    value: text("value").notNull(),
    asOf: text("as_of").notNull(),
    change: text("change"),
    trend: text("trend", { enum: TRENDS }),
    note: text("note").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
    fetchedBy: text("fetched_by", { enum: SOURCES }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("indicator_entries_indicator_id_id_idx").on(t.indicatorId, t.id),
    check("indicator_entries_trend_check", sql`${t.trend} in ('up', 'down', 'flat')`),
    check("indicator_entries_fetched_by_check", sql`${t.fetchedBy} in ('auto', 'manual')`),
  ],
).enableRLS();

export type IndicatorEntryRow = typeof indicatorEntries.$inferSelect;
