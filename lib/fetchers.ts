import type { FetcherTag } from "./indicators";
import { officialFetchers } from "./official-fetchers";
import { SourceReader } from "./source-client";
import { fixed, inRange } from "./source-parsing";

export type FetchResult = {
  value: string;
  asOf: string;
  note: string;
};

// All fetchers run server-side in the /api/refresh cron job, so CORS is not a
// concern.
// Each fetcher returns a single "current" value. Change detection happens in lib/history.ts.

/**
 * Runs one fetcher. Throws when the source can't be read; the message is shown
 * on /admin/refresh, so keep it readable and free of keys. Null means that the
 * source has nothing to publish now. Computed cards are
 * in lib/computed-indicators.ts.
 */
export async function runFetcher(tag: FetcherTag, http = new SourceReader(), now = new Date()): Promise<FetchResult | null> {
  switch (tag) {
    case "frankfurter-usd-inr":
      return fetchUsdInr(http);
    case "frankfurter-dxy":
      return fetchDollarIndex(http);
    case "fred-DGS10":
      return fetchFredLatest(http, "DGS10", "10-Year US Treasury Constant Maturity yield.");
    case "fred-DFF":
      return fetchFredLatest(http, "DFF", "Effective US federal funds rate, daily.");
    case "fred-DCOILBRENTEU":
      return fetchFredLatest(http, "DCOILBRENTEU", "Brent crude spot price (FOB Europe), US$ per barrel.");
    default:
      return officialFetchers[tag](http, now);
  }
}

// --- Frankfurter (ECB reference rates) -------------------------------------

async function ecbRates(http: SourceReader, from: string, to: string[]): Promise<{ date: string; rates: Record<string, number> }> {
  const data = (await http.json("Frankfurter", `https://api.frankfurter.dev/v1/latest?from=${from}&to=${to.join(",")}`)) as {
    date: string;
    rates?: Record<string, number>;
  };
  const missing = to.find((c) => typeof data?.rates?.[c] !== "number");
  if (missing) throw new Error(`Frankfurter returned no ${from}/${missing} rate`);
  return { date: data.date, rates: data.rates! };
}

async function fetchUsdInr(http: SourceReader): Promise<FetchResult> {
  const { date, rates } = await ecbRates(http, "USD", ["INR"]);
  return {
    value: rates.INR!.toFixed(2),
    asOf: `ECB reference · ${date}`,
    note: `USD/INR official ECB reference rate for ${date}.`,
  };
}

/** ICE's published formula for the US Dollar Index: units of each currency per dollar, raised to its weight. */
const DXY_CONSTANT = 50.14348112;
const DXY_WEIGHTS: Record<string, number> = { EUR: 0.576, JPY: 0.136, GBP: 0.119, CAD: 0.091, SEK: 0.042, CHF: 0.036 };

async function fetchDollarIndex(http: SourceReader): Promise<FetchResult> {
  const { date, rates } = await ecbRates(http, "USD", Object.keys(DXY_WEIGHTS));
  const index = Object.entries(DXY_WEIGHTS).reduce((product, [currency, weight]) => product * rates[currency]! ** weight, DXY_CONSTANT);
  const value = fixed(inRange("US Dollar Index", index, 60, 180), 1);
  return {
    value,
    asOf: `Computed from ECB rates · ${date}`,
    note: `US Dollar Index of ${value}, computed with ICE's published formula from the ECB reference rates for ${date}. The traded index moves through the day, so it can differ slightly.`,
  };
}

// --- FRED (no API key — uses the public chart CSV endpoint) -----------------

async function fetchFredLatest(http: SourceReader, seriesId: string, note: string): Promise<FetchResult> {
  const last = lastNumericCsvRow(await http.text("FRED", `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${seriesId}`));
  if (!last) throw new Error(`FRED returned no values for ${seriesId}`);
  return {
    value: last.value.toFixed(2),
    asOf: `Official release · ${last.date}`,
    note: `${note} Data sourced from the official series publisher for ${seriesId}.`,
  };
}

// --- CSV helpers ------------------------------------------------------------

export function parseCsvRows(csv: string): Array<{ date: string; value: number }> {
  const lines = csv.trim().split(/\r?\n/);
  const out: Array<{ date: string; value: number }> = [];
  for (let i = 1; i < lines.length; i++) {
    const [date, rawVal] = (lines[i] ?? "").split(",");
    if (!date || !rawVal || rawVal === ".") continue;
    const v = parseFloat(rawVal);
    if (!Number.isNaN(v)) out.push({ date, value: v });
  }
  return out;
}

export function lastNumericCsvRow(csv: string): { date: string; value: number } | null {
  return parseCsvRows(csv).at(-1) ?? null;
}
