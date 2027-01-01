import type { FetcherTag } from "./indicators";
import { officialFetchers } from "./official-fetchers";
import { HttpError, SourceReader } from "./source-client";
import { fixed, inRange, toNumber } from "./source-parsing";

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
    case "treasury-10y":
      return fetchTreasury10y(http, now);
    case "nyfed-effr":
      return fetchFedFunds(http);
    case "fred-DCOILBRENTEU":
      return fetchBrent(http);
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

// --- US Treasury and New York Fed -------------------------------------------
// They publish the numbers that FRED republishes as DGS10 and DFF. FRED's
// firewall drops connections from Vercel; these need no key and answer servers.

const TREASURY = "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv";

async function fetchTreasury10y(http: SourceReader, now: Date): Promise<FetchResult> {
  // There is a file for each year, and none (HTTP 404) until the year's first trading day.
  const year = now.getUTCFullYear();
  for (const y of [year, year - 1]) {
    const csv = await http.text("US Treasury", `${TREASURY}/${y}/all?type=daily_treasury_yield_curve&field_tdr_date_value=${y}&_format=csv`).catch((e) => {
      if (e instanceof HttpError && e.status === 404) return "";
      throw e;
    });
    const last = latestTreasury10y(csv);
    if (!last) continue;
    const value = fixed(inRange("10-year Treasury yield", last.value, 0, 20), 2);
    return {
      value,
      asOf: `US Treasury · ${last.date}`,
      note: `10-year US Treasury constant maturity (par) yield of ${value}% on ${last.date}, from the Treasury's daily yield curve.`,
    };
  }
  throw new Error("The US Treasury's yield curve lists no 10-year yield");
}

/** Rows read `12/31/2026,4.37,...`, under a header that names each maturity. Maturities get added now and then. */
export function latestTreasury10y(csv: string): { date: string; value: number } | null {
  const [header = "", ...rows] = csv.trim().split(/\r?\n/).map((line) => line.replace(/"/g, "").split(","));
  const column = header.indexOf("10 Yr");
  if (column < 0) return null;
  return rows
    .map((cells) => ({ date: (cells[0] ?? "").replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$1-$2"), value: toNumber(cells[column]) }))
    .filter((r): r is { date: string; value: number } => /^\d{4}-/.test(r.date) && r.value != null)
    .reduce<{ date: string; value: number } | null>((best, r) => (!best || r.date > best.date ? r : best), null);
}

async function fetchFedFunds(http: SourceReader): Promise<FetchResult> {
  const data = (await http.json("New York Fed", "https://markets.newyorkfed.org/api/rates/unsecured/effr/last/1.json")) as {
    refRates?: Array<{ type?: string; effectiveDate?: string; percentRate?: number }>;
  } | null;
  const rate = data?.refRates?.find((r) => r.type === "EFFR");
  const value = fixed(inRange("Effective federal funds rate", rate?.percentRate, 0, 25), 2);
  return {
    value,
    asOf: `New York Fed · ${rate!.effectiveDate}`,
    note: `Effective US federal funds rate of ${value}% on ${rate!.effectiveDate}, from the Federal Reserve Bank of New York.`,
  };
}

// --- Brent, from FRED -------------------------------------------------------

/**
 * With FRED_API_KEY this uses FRED's API, which is meant for servers. Without
 * it, the CSV behind FRED's charts, which its firewall may refuse to servers.
 */
async function fetchBrent(http: SourceReader): Promise<FetchResult> {
  const key = process.env.FRED_API_KEY;
  const last = key ? await fredObservation(http, key) : lastNumericCsvRow(await http.text("FRED", "https://fred.stlouisfed.org/graph/fredgraph.csv?id=DCOILBRENTEU"));
  if (!last) throw new Error("FRED returned no values for DCOILBRENTEU");
  return {
    value: fixed(inRange("Brent crude price", last.value, 5, 300), 2),
    asOf: `Official release · ${last.date}`,
    note: "Brent crude spot price (FOB Europe), US$ per barrel, from the US Energy Information Administration via FRED (DCOILBRENTEU).",
  };
}

async function fredObservation(http: SourceReader, key: string) {
  // The latest days are often blank.
  const query = new URLSearchParams({ series_id: "DCOILBRENTEU", file_type: "json", sort_order: "desc", limit: "15", api_key: key });
  const data = (await http.json("FRED's API", `https://api.stlouisfed.org/fred/series/observations?${query}`)) as {
    observations?: Array<{ date: string; value: string }>;
  } | null;
  for (const o of data?.observations ?? []) {
    const value = toNumber(o.value);
    if (value != null) return { date: o.date, value };
  }
  return null;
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
