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
    { id: "__vitest__us10y", fetcher: "nyfed-effr" },
    { id: "__vitest__repo", fetcher: "rbi-repo-rate" },
    { id: "__vitest__manual" },
    { id: "__vitest__kharif", fetcher: "pib-kharif-area" },
    { id: "__vitest__spread", fetcher: "computed-term-spread" },
  ],
}));

// Refreshes in December, when no sowing report is due. The computed card uses the throwaway cards.
vi.mock("@/lib/pib-releases", () => ({ fetchKharifArea: async () => null, fetchMonsoonForecast: async () => null, fetchTradeDeficit: async () => null }));
vi.mock("@/lib/computed-indicators", async (original) => {
  const real = await original<typeof import("@/lib/computed-indicators")>();
  return { ...real, compute: (_tag: unknown, latest: (id: string) => { value: string } | undefined) => ({ value: `from ${latest("__vitest__usd")?.value}`, asOf: "x", note: "n" }) };
});

const url = process.env.TEST_DATABASE_URL;
const T = "__vitest__";

describe.skipIf(!url)("refresh runs against Postgres", async () => {
  process.env.DATABASE_URL = url ?? "";
  const { getDb, schema } = await import("@/lib/db");
  const { getRecentRuns, runRefresh } = await import("@/lib/refresh");
  const db = getDb()!;

  async function clear() {
    await db.delete(schema.refreshRuns).where(eq(schema.refreshRuns.startedBy, T));
    await db.delete(schema.indicatorEntries).where(inArray(schema.indicatorEntries.indicatorId, ["usd", "us10y", "repo", "kharif", "spread"].map((id) => T + id)));
  }

  beforeEach(async () => {
    await clear();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async (input: string) => {
      if (input.includes("frankfurter")) return Response.json({ date: "2026-12-18", rates: { INR: 91.234 } });
      if (input.includes("newyorkfed")) return new Response("down", { status: 503 });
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

  // Failing sources are retried after 1 and 4 seconds.
  vi.setConfig({ testTimeout: 20_000 });

  it("records each source's result, attempts and error, then the computed cards", async () => {
    const results = await runRefresh("admin", T);
    expect(results).toEqual([
      { id: `${T}usd`, status: "changed", value: "91.23", prev: undefined, attempts: 1 },
      { id: `${T}us10y`, status: "fetch-failed", error: "New York Fed answered HTTP 503", attempts: 3 },
      { id: `${T}repo`, status: "fetch-failed", error: "fetch failed: connect ETIMEDOUT", attempts: 3 },
      { id: `${T}kharif`, status: "unchanged", attempts: 0 },
      { id: `${T}spread`, status: "changed", value: "from 91.23", prev: undefined },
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
