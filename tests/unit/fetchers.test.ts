import { afterEach, describe, expect, it, vi } from "vitest";
import { lastNumericCsvRow, latestTreasury10y, parseCsvRows, runFetcher } from "@/lib/fetchers";
import { SourceClient, SourceReader } from "@/lib/source-client";

describe("FRED CSV helpers", () => {
  const csv = "observation_date,DGS10\n2026-12-10,4.81\n2026-12-11,.\n2026-12-12,4.86\n2026-12-13,\n";

  it("skips missing observations", () => {
    expect(parseCsvRows(csv)).toEqual([
      { date: "2026-12-10", value: 4.81 },
      { date: "2026-12-12", value: 4.86 },
    ]);
  });

  it("returns the last numeric row", () => {
    expect(lastNumericCsvRow(csv)).toEqual({ date: "2026-12-12", value: 4.86 });
  });

  it("returns null for a header-only file", () => {
    expect(lastNumericCsvRow("observation_date,DGS10\n")).toBeNull();
  });
});

describe("runFetcher", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("formats the Frankfurter USD/INR rate", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ date: "2026-12-18", rates: { INR: 91.234 } })),
    );
    expect(await runFetcher("frankfurter-usd-inr")).toMatchObject({
      value: "91.23",
      asOf: "ECB reference · 2026-12-18",
    });
  });

  const treasury = (...rows: string[]) => ['Date,"1 Mo","10 Yr","20 Yr"', ...rows].join("\n");

  it("reads the Treasury's newest 10-year yield, by the name of its column", () => {
    expect(latestTreasury10y(treasury("12/30/2026,4.33,5.06,5.50", "12/31/2026,4.37,5.21,5.62", "12/29/2026,4.34,5.07,5.49"))).toEqual({ date: "2026-12-31", value: 5.21 });
    expect(latestTreasury10y(treasury("12/31/2026,4.37,,5.62", "12/30/2026,4.33,5.06,5.50"))?.value).toBe(5.06);
    expect(latestTreasury10y("<html>Maintenance</html>")).toBeNull();
  });

  it("uses last year's Treasury file until this year's exists and has a row", async () => {
    const newYear = new Date("2027-01-01T03:00:00Z");
    const noWaiting = () => new SourceReader(new SourceClient([0, 0]));
    const thisYear = (answer: () => Response) =>
      vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.includes("/2027/") ? answer() : new Response(treasury("12/31/2026,4.37,5.21,5.62")))));
    for (const answer of [() => new Response("", { status: 404 }), () => new Response(treasury())]) {
      thisYear(answer);
      expect(await runFetcher("treasury-10y", noWaiting(), newYear)).toMatchObject({ value: "5.21", asOf: "US Treasury · 2026-12-31" });
    }
    // An outage must not bring back an older yield.
    thisYear(() => new Response("", { status: 503 }));
    await expect(runFetcher("treasury-10y", noWaiting(), newYear)).rejects.toThrow("US Treasury answered HTTP 503");
  });

  it("reads the effective federal funds rate", async () => {
    const refRates = [{ effectiveDate: "2026-12-30", type: "EFFR", percentRate: 4.14 }];
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ refRates })));
    expect(await runFetcher("nyfed-effr")).toMatchObject({ value: "4.14", asOf: "New York Fed · 2026-12-30" });
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ refRates: [] })));
    await expect(runFetcher("nyfed-effr")).rejects.toThrow("not found");
  });

  it("reads Brent from FRED's chart data, or from its API when there is a key", async () => {
    vi.stubEnv("FRED_API_KEY", "");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("observation_date,DCOILBRENTEU\n2026-12-28,88.10\n2026-12-29,\n")));
    expect(await runFetcher("fred-DCOILBRENTEU")).toMatchObject({ value: "88.10", asOf: "Official release · 2026-12-28" });

    vi.stubEnv("FRED_API_KEY", "abc");
    const observations = [{ date: "2026-12-30", value: "." }, { date: "2026-12-29", value: "88.09" }];
    const mock = vi.fn(async (url: string) => Response.json({ url, observations }));
    vi.stubGlobal("fetch", mock);
    expect(await runFetcher("fred-DCOILBRENTEU")).toMatchObject({ value: "88.09", asOf: "Official release · 2026-12-29" });
    expect(mock.mock.calls[0]?.[0]).toMatch(/^https:\/\/api\.stlouisfed\.org\/.*api_key=abc/);

    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 400 })));
    await expect(runFetcher("fred-DCOILBRENTEU")).rejects.toThrow(/^FRED's API answered HTTP 400$/);
  });

  it("computes the dollar index with ICE's formula", async () => {
    // Federal Reserve rates for 2024-01-02, when the index closed near 102.2.
    const rates = { EUR: 1 / 1.0956, JPY: 142.0, GBP: 1 / 1.2626, CAD: 1.3317, SEK: 10.23, CHF: 0.8504 };
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ date: "2024-01-02", rates })));
    const reading = await runFetcher("frankfurter-dxy");
    expect(Number(reading?.value)).toBeGreaterThan(101.7);
    expect(Number(reading?.value)).toBeLessThan(102.7);

    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ date: "2024-01-02", rates: { EUR: 0.9 } })));
    await expect(runFetcher("frankfurter-dxy")).rejects.toThrow("no USD/JPY rate");
  });

  it("says which HTTP error a source gave", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 503 })));
    const noWaiting = new SourceReader(new SourceClient([0, 0]));
    await expect(runFetcher("rbi-repo-rate", noWaiting)).rejects.toThrow("RBI answered HTTP 503");
  });

  it("says when the page no longer holds its data", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<p>Bank Rate : 6.25%</p>")));
    await expect(runFetcher("rbi-repo-rate")).rejects.toThrow("no data in it");
  });
});
