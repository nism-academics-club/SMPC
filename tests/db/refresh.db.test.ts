/**
 * Refresh runs against a real Postgres database, with the sources faked.
 * Skipped unless TEST_DATABASE_URL is set. The indicators are replaced by
 * throwaway ones, so real cards are never touched.
 */
import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/indicators", () => ({
  indicators: [
    { id: "__vitest__usd", fetcher: "frankfurter-usd-inr" },
    { id: "__vitest__us10y", fetcher: "fred-DGS10" },
    { id: "__vitest__repo", fetcher: "rbi-repo-rate" },
    { id: "__vitest__manual" },
  ],
}));

const url = process.env.TEST_DATABASE_URL;
const T = "__vitest__";

describe.skipIf(!url)("refresh runs against Postgres", async () => {
  process.env.DATABASE_URL = url ?? "";
  const { getDb, schema } = await import("@/lib/db");
  const { getRecentRuns, runRefresh } = await import("@/lib/refresh");
  const db = getDb()!;

  async function clear() {
    await db.delete(schema.refreshRuns).where(eq(schema.refreshRuns.startedBy, T));
    await db.delete(schema.indicatorEntries).where(inArray(schema.indicatorEntries.indicatorId, [`${T}usd`, `${T}us10y`, `${T}repo`]));
  }

  beforeEach(async () => {
    await clear();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async (input: string) => {
      if (input.includes("frankfurter")) return Response.json({ date: "2026-12-18", rates: { INR: 91.234 } });
      if (input.includes("fred")) return new Response("down", { status: 503 });
      throw new TypeError("fetch failed", { cause: new Error("connect ETIMEDOUT") });
    }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  afterAll(async () => {
    await clear();
    await db.$client.end();
    delete (globalThis as { __smpcDb?: unknown }).__smpcDb;
  });

  it("records each source's result and error", async () => {
    const results = await runRefresh("admin", T);
    expect(results).toEqual([
      { id: `${T}usd`, status: "changed", value: "91.23", prev: undefined },
      { id: `${T}us10y`, status: "fetch-failed", error: "FRED answered HTTP 503." },
      { id: `${T}repo`, status: "fetch-failed", error: "fetch failed: connect ETIMEDOUT" },
    ]);
    const run = (await getRecentRuns(5)).find((r) => r.startedBy === T)!;
    expect(run.trigger).toBe("admin");
    expect(run.finishedAt!.getTime()).toBeGreaterThanOrEqual(run.startedAt.getTime());
    expect(run.results).toEqual(JSON.parse(JSON.stringify(results)));
  });

  it("still refreshes when the run can't be recorded", async () => {
    vi.spyOn(db, "insert").mockImplementationOnce(() => {
      throw new Error("no such table");
    });
    const results = await runRefresh("admin", T);
    expect(results[0]).toMatchObject({ status: "changed", value: "91.23" });
    expect((await getRecentRuns(5)).some((r) => r.startedBy === T)).toBe(false);
  });
});
