/**
 * Runs lib/history.ts against a real Postgres database. Skipped unless
 * TEST_DATABASE_URL points at a migrated, disposable database (CI starts one;
 * locally see README "Tests"). Only rows for a throwaway indicator id are touched.
 */
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;
const ID = "__vitest__";

describe.skipIf(!url)("history against Postgres", async () => {
  // Point lib/db at the test database before it is first used.
  process.env.DATABASE_URL = url ?? "";
  const { getDb, schema } = await import("@/lib/db");
  const history = await import("@/lib/history");
  const db = getDb()!;

  const clear = async () => {
    await db.delete(schema.indicatorEntries).where(eq(schema.indicatorEntries.indicatorId, ID));
    await db.delete(schema.adminAuditLog).where(eq(schema.adminAuditLog.actor, ID));
  };

  beforeAll(clear);
  beforeEach(clear);
  afterAll(async () => {
    await clear();
    await db.$client.end();
    delete (globalThis as { __smpcDb?: unknown }).__smpcDb;
  });

  it("appends a fetched value, then only stamps the time while it stays the same", async () => {
    const first = await history.recordFetched(ID, { value: "6.00", asOf: "day 1", note: "n" });
    expect(first).toEqual({ changed: true, prev: undefined });

    const later = new Date("2026-12-20T01:30:00Z");
    const same = await history.recordFetched(ID, { value: "6.00", asOf: "day 2", note: "n", fetchedAt: later });
    expect(same).toEqual({ changed: false, prev: "6.00" });

    const rows = await history.getHistory(ID);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ value: "6.00", asOf: "day 2", fetchedAt: later.toISOString(), fetchedBy: "auto" });
  });

  it("computes the change against the previous value", async () => {
    await history.recordFetched(ID, { value: "5.50", asOf: "a", note: "n" });
    const moved = await history.recordFetched(ID, { value: "6.00", asOf: "b", note: "n" });
    expect(moved).toEqual({ changed: true, prev: "5.50" });
    const last = (await history.getHistory(ID)).at(-1);
    expect(last).toMatchObject({ change: "+0.50 vs prev", trend: "up" });
  });

  it("logs manual values, keeping an explicit change when given", async () => {
    await history.appendManual(ID, { value: "4.82", asOf: "Oct", note: "n" }, ID);
    const computed = await history.appendManual(ID, { value: "5.10", asOf: "Nov", note: "n" }, ID);
    expect(computed).toMatchObject({ change: "+0.28 vs prev", trend: "up", fetchedBy: "manual" });
    const explicit = await history.appendManual(ID, { value: "5.10", asOf: "Nov rev", note: "n", change: "Revised", trend: "flat" }, ID);
    expect(explicit).toMatchObject({ change: "Revised", trend: "flat" });
  });

  it("reports the latest entry and the count per indicator", async () => {
    await history.appendManual(ID, { value: "1", asOf: "a", note: "n" }, ID);
    await history.appendManual(ID, { value: "2", asOf: "b", note: "n" }, ID);
    const summary = (await history.getLatestAll()).get(ID);
    expect(summary).toMatchObject({ count: 2, latest: { value: "2" } });
  });

  it("deletes only the named entry of the named indicator", async () => {
    const entry = await history.appendManual(ID, { value: "1", asOf: "a", note: "n" }, ID);
    expect(await history.deleteEntry("cpi", entry.entryId!, ID)).toBe(false);
    expect(await history.deleteEntry(ID, entry.entryId!, ID)).toBe(true);
    expect(await history.getHistory(ID)).toEqual([]);
  });
});
