import { afterEach, describe, expect, it, vi } from "vitest";
import { lastNumericCsvRow, parseCsvRows, runFetcher } from "@/lib/fetchers";
import { parseRbiRepoRate } from "@/lib/official-fetchers";
import { SourceClient, SourceReader } from "@/lib/source-client";

describe("parseRbiRepoRate", () => {
  it("reads the rate from the Current Rates widget", () => {
    const html = `<div class="rates"><span>Policy Repo Rate</span> : <b>6.00%</b> <span>SDF</span> 5.75%</div>`;
    expect(parseRbiRepoRate(html)).toEqual({ value: "6.00", asAt: undefined });
  });

  it("reads the 'as on' date when present", () => {
    const html = "<p>Current Rates as on Dec 05, 2026</p><p>Policy Repo Rate : 5.50 %</p>";
    expect(parseRbiRepoRate(html)).toEqual({ value: "5.50", asAt: "Dec 05, 2026" });
  });

  it("ignores numbers inside scripts and handles &nbsp;", () => {
    const html = `<script>var x = "Policy Repo Rate : 99%";</script>Policy&nbsp;Repo&nbsp;Rate&nbsp;:&nbsp;6.25%`;
    expect(parseRbiRepoRate(html)?.value).toBe("6.25");
  });

  it("rejects implausible values", () => {
    expect(parseRbiRepoRate("Policy Repo Rate : 25.00%")).toBeNull();
    expect(parseRbiRepoRate("Policy Repo Rate : 1.00%")).toBeNull();
  });

  it("rejects rates that are not a multiple of 25 bp", () => {
    expect(parseRbiRepoRate("Policy Repo Rate : 6.10%")).toBeNull();
  });

  it("returns null when the label is missing", () => {
    expect(parseRbiRepoRate("<p>Bank Rate : 6.25%</p>")).toBeNull();
  });
});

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

  it("reads the latest FRED observation", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("observation_date,DGS10\n2026-12-17,4.79\n")));
    expect(await runFetcher("fred-DGS10")).toMatchObject({ value: "4.79", asOf: "Official release · 2026-12-17" });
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

  it("says when the page no longer holds the value", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<p>Bank Rate : 6.25%</p>")));
    await expect(runFetcher("rbi-repo-rate")).rejects.toThrow("No plausible Policy Repo Rate");
  });
});
