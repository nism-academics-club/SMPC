import { and, asc, desc, eq, getTableColumns, sql } from "drizzle-orm";
import seedHistory from "@/data/history.json";
import { diff, recordAudit } from "./audit";
import { getDb, withBuildFallback, type Db } from "./db";
import { indicatorEntries, type IndicatorEntryRow } from "./db/schema";
import { UserError } from "./errors";
import { indicators, type IndicatorTrend } from "./indicators";

export type HistoryEntry = {
  /** Database row id. Absent when serving the read-only history.json fallback. */
  entryId?: number;
  value: string;
  asOf: string;
  change?: string;
  trend?: IndicatorTrend;
  note: string;
  fetchedAt: string;
  fetchedBy: "auto" | "manual";
};

export type HistoryStore = Record<string, HistoryEntry[]>;

export type LatestSummary = { latest: HistoryEntry; count: number };

export class DatabaseNotConfiguredError extends UserError {
  constructor() {
    super("DATABASE_URL is not set, so values can't be saved.");
  }
}

function toEntry(row: IndicatorEntryRow): HistoryEntry {
  return {
    entryId: row.id,
    value: row.value,
    asOf: row.asOf,
    change: row.change ?? undefined,
    trend: row.trend ?? undefined,
    note: row.note,
    fetchedAt: row.fetchedAt.toISOString(),
    fetchedBy: row.fetchedBy,
  };
}

// Read-only fallback for local development without a database.
const fileStore = seedHistory as HistoryStore;

/** Latest entry and entry count for every indicator that has any history. */
export async function getLatestAll(): Promise<Map<string, LatestSummary>> {
  const db = getDb();
  if (!db) return bundledLatest();
  return withBuildFallback(() => loadLatest(db), bundledLatest);
}

function bundledLatest(): Map<string, LatestSummary> {
  const out = new Map<string, LatestSummary>();
  for (const [id, arr] of Object.entries(fileStore)) {
    const last = arr.at(-1);
    if (last) out.set(id, { latest: last, count: arr.length });
  }
  return out;
}

async function loadLatest(db: Db): Promise<Map<string, LatestSummary>> {
  const out = new Map<string, LatestSummary>();
  const ranked = db
    .select({
      ...getTableColumns(indicatorEntries),
      rn: sql<number>`row_number() over (partition by ${indicatorEntries.indicatorId} order by ${indicatorEntries.id} desc)`.as("rn"),
      total: sql<number>`(count(*) over (partition by ${indicatorEntries.indicatorId}))::int`.as("total"),
    })
    .from(indicatorEntries)
    .as("ranked");

  const rows = await db.select().from(ranked).where(eq(ranked.rn, 1));
  for (const row of rows) {
    out.set(row.indicatorId, { latest: toEntry(row), count: Number(row.total) });
  }
  return out;
}

/** Full change log for one indicator, oldest first. */
export async function getHistory(indicatorId: string): Promise<HistoryEntry[]> {
  const db = getDb();
  if (!db) return fileStore[indicatorId] ?? [];
  const rows = await db
    .select()
    .from(indicatorEntries)
    .where(eq(indicatorEntries.indicatorId, indicatorId))
    .orderBy(asc(indicatorEntries.id));
  return rows.map(toEntry);
}

type NewEntry = {
  value: string;
  asOf: string;
  note: string;
  change?: string;
  trend?: IndicatorTrend;
  fetchedAt?: Date;
};

/**
 * Records a value from an automatic fetcher. Appends a new entry only when the
 * value differs from the latest one; otherwise just stamps the latest entry
 * with the new check time and as-of label, so the card shows it was checked.
 */
export async function recordFetched(
  indicatorId: string,
  entry: Omit<NewEntry, "change" | "trend">,
): Promise<{ changed: boolean; prev?: string }> {
  const db = getDb();
  if (!db) throw new DatabaseNotConfiguredError();
  const fetchedAt = entry.fetchedAt ?? new Date();

  return db.transaction(async (tx) => {
    // Serialise concurrent refreshes of the same indicator.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${indicatorId}))`);

    const [prev] = await tx
      .select()
      .from(indicatorEntries)
      .where(eq(indicatorEntries.indicatorId, indicatorId))
      .orderBy(desc(indicatorEntries.id))
      .limit(1);

    if (prev && prev.value === entry.value) {
      await tx
        .update(indicatorEntries)
        .set({ fetchedAt, asOf: entry.asOf })
        .where(eq(indicatorEntries.id, prev.id));
      return { changed: false, prev: prev.value };
    }

    const delta = prev ? numericDelta(prev.value, entry.value) : null;
    await tx.insert(indicatorEntries).values({
      indicatorId,
      value: entry.value,
      asOf: entry.asOf,
      note: entry.note,
      change: delta?.text,
      trend: delta?.trend,
      fetchedAt,
      fetchedBy: "auto",
    });
    return { changed: true, prev: prev?.value };
  });
}

/**
 * Appends a manually logged value. When change/trend are left out they are
 * computed against the previous entry. `actor` goes into the admin audit log.
 */
export async function appendManual(indicatorId: string, entry: NewEntry, actor: string): Promise<HistoryEntry> {
  const db = getDb();
  if (!db) throw new DatabaseNotConfiguredError();

  return db.transaction(async (tx) => {
    const [prev] = await tx
      .select({ value: indicatorEntries.value })
      .from(indicatorEntries)
      .where(eq(indicatorEntries.indicatorId, indicatorId))
      .orderBy(desc(indicatorEntries.id))
      .limit(1);

    const delta = prev && entry.change === undefined ? numericDelta(prev.value, entry.value) : null;
    const [row] = await tx
      .insert(indicatorEntries)
      .values({
        indicatorId,
        value: entry.value,
        asOf: entry.asOf,
        note: entry.note,
        change: entry.change ?? delta?.text,
        trend: entry.trend ?? delta?.trend,
        fetchedAt: entry.fetchedAt ?? new Date(),
        fetchedBy: "manual",
      })
      .returning();
    await recordAudit(tx, {
      actor,
      action: "indicator.add",
      summary: `Logged ${entry.value} for ${labelOf(indicatorId)}`,
      changes: diff({}, editable(row!)),
    });
    return toEntry(row!);
  });
}

/** Corrects the text of an existing entry in place, keeping its position in the log. */
export async function updateEntry(
  indicatorId: string,
  entryId: number,
  entry: Pick<NewEntry, "value" | "asOf" | "note" | "change" | "trend">,
  actor: string,
): Promise<boolean> {
  const db = getDb();
  if (!db) throw new DatabaseNotConfiguredError();
  const values = {
    value: entry.value,
    asOf: entry.asOf,
    note: entry.note,
    change: entry.change || null,
    trend: entry.trend ?? null,
  };
  const thisEntry = and(eq(indicatorEntries.indicatorId, indicatorId), eq(indicatorEntries.id, entryId));
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(indicatorEntries).where(thisEntry).for("update");
    if (!before) return false;
    await tx.update(indicatorEntries).set(values).where(thisEntry);
    await recordAudit(tx, {
      actor,
      action: "indicator.update",
      summary: `Corrected entry ${entryId} of ${labelOf(indicatorId)}`,
      changes: diff(before, values),
    });
    return true;
  });
}

/** Deletes one entry of an indicator, for correcting a mistaken log. */
export async function deleteEntry(indicatorId: string, entryId: number, actor: string): Promise<boolean> {
  const db = getDb();
  if (!db) throw new DatabaseNotConfiguredError();
  return db.transaction(async (tx) => {
    const [gone] = await tx
      .delete(indicatorEntries)
      .where(and(eq(indicatorEntries.indicatorId, indicatorId), eq(indicatorEntries.id, entryId)))
      .returning();
    if (!gone) return false;
    await recordAudit(tx, {
      actor,
      action: "indicator.delete",
      summary: `Deleted ${gone.value} (${gone.asOf}) from ${labelOf(indicatorId)}`,
      changes: diff(editable(gone), {}),
    });
    return true;
  });
}

const labelOf = (indicatorId: string) => indicators.find((i) => i.id === indicatorId)?.label ?? indicatorId;

const editable = ({ value, asOf, note, change, trend }: IndicatorEntryRow) => ({ value, asOf, note, change, trend });

export function numericDelta(prev: string, next: string): { text: string; trend: IndicatorTrend } | null {
  const p = parseFloat(prev.replace(/[, ]/g, ""));
  const n = parseFloat(next.replace(/[, ]/g, ""));
  if (Number.isNaN(p) || Number.isNaN(n)) return null;
  const diff = n - p;
  if (Math.abs(diff) < 1e-9) return { text: "Unchanged", trend: "flat" };
  const sign = diff > 0 ? "+" : "";
  return { text: `${sign}${diff.toFixed(2)} vs prev`, trend: diff > 0 ? "up" : "down" };
}
