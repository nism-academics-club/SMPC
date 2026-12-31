import type { FetchResult } from "./fetchers";
import type { FetcherTag } from "./indicators";
import { fetchFpiFlows } from "./nsdl-fpi";
import { fetchKharifArea, fetchMonsoonForecast, fetchTradeDeficit } from "./pib-releases";
import {
  BALANCE_OF_PAYMENTS,
  CORPORATE_SECTOR,
  fetchHouseholdExpectations,
  GOVERNORS_STATEMENT,
  MONEY_MARKET,
  MPC_RESOLUTION,
  parseCorporateSales,
  parseCredit,
  parseCurrentAccount,
  parseFxReserves,
  parseGnpa,
  parseLaf,
  parseM3,
  parseProjection,
  parseWacr,
  readRelease,
  WSS,
} from "./rbi-releases";
import type { SourceReader } from "./source-client";
import { fixed, indiaMonth, inRange, MONTHS, pageText, toNumber } from "./source-parsing";

/**
 * Fetchers for India's official statistics: RBI pages, MoSPI's eSankhyiki API
 * the IMF's data API, NSDL and ministry press releases. None needs a key.
 *
 * Every fetcher throws an Error with a readable message when the source can't
 * be reached, its layout changed, or the value falls outside a plausible range.
 * The card then keeps its last value. Null means that the source is fine but has
 * nothing to publish now, such as a sowing report in winter.
 */

export type OfficialTag = Extract<FetcherTag, `${"mospi" | "imf" | "rbi" | "pib" | "nsdl"}-${string}`>;

export const officialFetchers: Record<OfficialTag, (http: SourceReader, now: Date) => Promise<FetchResult | null>> = {
  "mospi-cpi": (http, now) => fetchCpi(http, now, CPI_SERIES.headline),
  "mospi-cpi-food": (http, now) => fetchCpi(http, now, CPI_SERIES.food),
  "mospi-cpi-fuel": (http, now) => fetchCpi(http, now, CPI_SERIES.fuel),
  "mospi-cpi-core": fetchCoreCpi,
  "mospi-iip": fetchIip,
  "mospi-gdp": fetchGdp,
  "imf-gdp-forecast": fetchImfForecast,
  "rbi-repo-rate": async (http, now) => parseRepoRate(await rbiHomepage(http), now),
  "rbi-crr": async (http) => parseReserveRatio(await rbiHomepage(http), "CRR"),
  "rbi-slr": async (http) => parseReserveRatio(await rbiHomepage(http), "SLR"),
  "rbi-tbill-91d": async (http) => parseTbill91(await rbiHomepage(http)),
  "rbi-gsec-10y": async (http, now) => parseGsec10y(await rbiHomepage(http), now),
  "rbi-laf": (http, now) => readRelease(http, MONEY_MARKET, parseLaf, now),
  "rbi-wacr": (http, now) => readRelease(http, MONEY_MARKET, parseWacr, now),
  "rbi-fx-reserves": (http, now) => readRelease(http, WSS, parseFxReserves, now),
  "rbi-credit": (http, now) => readRelease(http, WSS, parseCredit, now),
  "rbi-m3": (http, now) => readRelease(http, WSS, parseM3, now),
  "rbi-cpi-projection": (http, now) => readRelease(http, MPC_RESOLUTION, (html) => parseProjection(html, "cpi"), now),
  "rbi-gdp-projection": (http, now) => readRelease(http, MPC_RESOLUTION, (html) => parseProjection(html, "gdp"), now),
  "rbi-gnpa": (http, now) => readRelease(http, GOVERNORS_STATEMENT, parseGnpa, now),
  "rbi-corporate-sales": (http, now) => readRelease(http, CORPORATE_SECTOR, parseCorporateSales, now),
  "rbi-current-account": (http, now) => readRelease(http, BALANCE_OF_PAYMENTS, parseCurrentAccount, now),
  "rbi-household-expectations": fetchHouseholdExpectations,
  "nsdl-fpi": fetchFpiFlows,
  "pib-trade-deficit": fetchTradeDeficit,
  "pib-kharif-area": fetchKharifArea,
  "pib-monsoon-forecast": fetchMonsoonForecast,
};

// --- MoSPI eSankhyiki API ---------------------------------------------------

const MOSPI = "https://api.mospi.gov.in/api";

type MospiRow = Record<string, unknown>;

async function mospiRows(http: SourceReader, path: string, params: Record<string, string>): Promise<MospiRow[]> {
  const query = new URLSearchParams({ ...params, Format: "JSON" });
  const body = (await http.json("MoSPI", `${MOSPI}/${path}?${query}`)) as { data?: unknown; statusCode?: unknown } | null;
  if (body?.statusCode !== true || !Array.isArray(body.data)) throw new Error("MoSPI answered in an unexpected format");
  return body.data as MospiRow[];
}

/** Months since year 0, so readings from different years sort. */
function monthIndex(row: MospiRow): number {
  const month = MONTHS.indexOf(String(row.month));
  const year = Number(row.year);
  return month < 0 || !Number.isInteger(year) ? -1 : year * 12 + month;
}

const monthLabel = (index: number) => `${(MONTHS[index % 12] ?? "").slice(0, 3)} ${Math.floor(index / 12)}`;

function latestMonth(rows: MospiRow[], field: string): { index: number; value: number } | null {
  let best: { index: number; value: number } | null = null;
  for (const row of rows) {
    const index = monthIndex(row);
    const value = toNumber(row[field]);
    if (index >= 0 && value != null && (!best || index > best.index)) best = { index, value };
  }
  return best;
}

const CPI_SERIES = {
  headline: { code: null, name: "CPI inflation", min: -5, max: 25, about: "Headline CPI inflation" },
  food: { code: "01.1", name: "Food inflation", min: -20, max: 50, about: "Food inflation (CPI food group)" },
  fuel: { code: "04.5", name: "Fuel inflation", min: -30, max: 60, about: "Inflation in electricity, gas and other household fuels" },
};

/**
 * All-India, rural and urban combined CPI rows of one month: every division and
 * group, and for the transport division its classes too. Empty until the month
 * is published.
 */
async function cpiRows(http: SourceReader, month: number, transport = false): Promise<MospiRow[]> {
  const rows = await mospiRows(http, "cpi/getCPIData", {
    base_year: "2024",
    series: "Current",
    year: String(Math.floor(month / 12)),
    month_code: String((month % 12) + 1),
    state_code: "1",
    sector_code: "3",
    ...(transport && { division_code: "7" }),
    limit: "100",
  });
  return rows.filter((r) => r.state === "All India" && r.sector === "Combined" && !r.item && monthIndex(r) === month);
}

/** The newest published month. If any request fails this fails, so an older month never replaces a newer one. */
async function latestCpi(http: SourceReader, now: Date): Promise<{ month: number; rows: MospiRow[] }> {
  // The print for a month comes out around the 12th of the next one.
  const thisMonth = indiaMonth(now);
  const months = [thisMonth - 1, thisMonth - 2, thisMonth - 3];
  const pages = await Promise.all(months.map(async (month) => ({ month, rows: await cpiRows(http, month) })));
  const latest = pages.find((p) => p.rows.length);
  if (!latest) throw new Error("CPI was not found in the source for the last three months");
  return latest;
}

async function fetchCpi(http: SourceReader, now: Date, series: (typeof CPI_SERIES)[keyof typeof CPI_SERIES]): Promise<FetchResult> {
  const { month: index, rows } = await latestCpi(http, now);
  const row = rows.find((r) => (series.code ? r.code === series.code : r.division === "CPI (General)"));
  const value = fixed(inRange(series.name, toNumber(row?.inflation), series.min, series.max), 2);
  const month = monthLabel(index);
  return {
    value,
    asOf: `${month} print, MoSPI`,
    note: `${series.about} (All India, rural and urban combined, base 2024) was ${value}% year on year in ${month}, from MoSPI's eSankhyiki API.`,
  };
}

/** Weights of the twelve divisions in the 2024 basket, from MoSPI's CPI 2024 weighting diagram. */
const CPI_WEIGHTS: Record<string, number> = {
  "01": 36.753, "02": 2.989, "03": 6.383, "04": 17.665, "05": 4.469, "06": 6.1,
  "07": 8.796, "08": 3.609, "09": 1.516, "10": 3.333, "11": 3.348, "13": 5.038,
};
/** Household fuel, and petrol, diesel and other vehicle fuel. These sit inside divisions 04 and 07. */
const FUEL_WEIGHTS: Record<string, number> = { "04.5": 5.36, "07.2.2": 4.85 };

/** Index of everything except food and beverages, household fuel and vehicle fuel. */
export function coreIndex(rows: MospiRow[]): number {
  const index = (code: string | null) => {
    const value = toNumber(rows.find((r) => (r.code ?? null) === code)?.index);
    if (value == null) throw new Error(`CPI index ${code ?? "(General)"} was not found in the source`);
    return value;
  };
  const sum = (weights: Array<[string, number]>) => weights.reduce((total, [code, w]) => total + w * index(code), 0);
  const size = (weights: Array<[string, number]>) => weights.reduce((total, [, w]) => total + w, 0);

  // If the weights stop rebuilding the published headline, MoSPI changed the basket.
  const divisions = Object.entries(CPI_WEIGHTS);
  if (Math.abs(sum(divisions) / size(divisions) - index(null)) > 0.05) {
    throw new Error("The CPI weights no longer add up to the headline index, so core CPI can't be computed");
  }
  const nonFood = divisions.filter(([code]) => code !== "01");
  const fuels = Object.entries(FUEL_WEIGHTS);
  return (sum(nonFood) - sum(fuels)) / (size(nonFood) - size(fuels));
}

/** MoSPI publishes no core series, so this computes it from the published indices. */
async function fetchCoreCpi(http: SourceReader, now: Date): Promise<FetchResult> {
  const { month: index, rows } = await latestCpi(http, now);
  const [transport, yearAgo, yearAgoTransport] = await Promise.all([
    cpiRows(http, index, true),
    cpiRows(http, index - 12),
    cpiRows(http, index - 12, true),
  ]);
  const change = (coreIndex([...rows, ...transport]) / coreIndex([...yearAgo, ...yearAgoTransport]) - 1) * 100;
  const value = fixed(inRange("Core inflation", change, -5, 25), 1);
  const month = monthLabel(index);
  return {
    value,
    asOf: `${month} print, computed from MoSPI indices`,
    note: `CPI inflation excluding food and beverages, household fuel, and petrol, diesel and other vehicle fuel was ${value}% year on year in ${month}. MoSPI publishes no core figure; this is computed from its All-India indices (base 2024) and weights.`,
  };
}

async function fetchIip(http: SourceReader, now: Date): Promise<FetchResult> {
  const year = now.getUTCFullYear();
  const rows = await mospiRows(http, "iip/getIipData", {
    base_year: "2022-23",
    frequency: "Monthly",
    year: `${year - 1},${year}`,
    type: "General",
    limit: "50",
  });
  const latest = latestMonth(rows.filter((r) => r.category === "General"), "growth_rate");
  const value = inRange("IIP growth", latest?.value, -60, 150);
  const month = monthLabel(latest!.index);
  return {
    value: fixed(value, 1),
    asOf: `${month}, MoSPI (2022-23 base)`,
    note: `Industrial production grew ${fixed(value, 1)}% year on year in ${month} (General Index, base 2022-23), from MoSPI's eSankhyiki API. Recent months are provisional and get revised.`,
  };
}

async function fetchGdp(http: SourceReader): Promise<FetchResult> {
  const rows = await mospiRows(http, "nas/getNASData", {
    base_year: "2022-23",
    series: "Current",
    frequency_code: "Quarterly",
    indicator_code: "22",
    limit: "100",
  });
  let latest: { order: number; period: string; value: number } | null = null;
  for (const row of rows) {
    const start = /^(\d{4})-\d{2}$/.exec(String(row.year))?.[1];
    const quarter = /^Q([1-4])$/.exec(String(row.quarter))?.[1];
    const value = toNumber(row.constant_price);
    if (row.indicator !== "GDP Growth Rate" || !start || !quarter || value == null) continue;
    const order = Number(start) * 4 + Number(quarter);
    if (!latest || order > latest.order) latest = { order, period: `Q${quarter} FY${row.year}`, value };
  }
  const value = inRange("Real GDP growth", latest?.value, -30, 30);
  const { period } = latest!;
  return {
    value: fixed(value, 1),
    asOf: `${period}, NSO quarterly estimate`,
    note: `Real GDP (constant prices, base 2022-23) grew ${fixed(value, 1)}% year on year in ${period}, from MoSPI's eSankhyiki API.`,
  };
}

// --- IMF data API (SDMX 3.0) ------------------------------------------------

// "+" asks for the latest World Economic Outlook that has been released.
const IMF_WEO = "https://api.imf.org/external/sdmx/3.0/data/dataflow/IMF.RES/WEO/+/IND.NGDP_RPCH.A";

type SdmxJson = {
  data?: {
    dataSets?: Array<{ series?: Record<string, { observations?: Record<string, unknown[]> }> }>;
    structures?: Array<{ dimensions?: { observation?: Array<{ id?: string; values?: Array<{ id?: string; value?: string }> }> } }>;
  };
};

/** Year to value. SDMX-JSON keeps the years apart from the values and links them by position. */
function yearlyObservations(body: SdmxJson | null): Map<string, number> {
  const years = body?.data?.structures?.[0]?.dimensions?.observation?.find((d) => d.id === "TIME_PERIOD")?.values;
  const series = Object.values(body?.data?.dataSets?.[0]?.series ?? {});
  if (!years || series.length !== 1) throw new Error("IMF answered in an unexpected format");
  const out = new Map<string, number>();
  for (const [position, [raw]] of Object.entries(series[0]?.observations ?? {})) {
    const year = years[Number(position)];
    const value = toNumber(raw);
    if (year && value != null) out.set(String(year.value ?? year.id), value);
  }
  return out;
}

async function fetchImfForecast(http: SourceReader, now: Date): Promise<FetchResult> {
  const forecasts = yearlyObservations((await http.json("IMF", IMF_WEO)) as SdmxJson | null);
  // The IMF reports India by fiscal year: "2026" is April 2026 to March 2027.
  const year = now.getUTCMonth() >= 3 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const value = inRange("IMF growth forecast", forecasts.get(String(year)), -15, 20);
  const fiscalYear = `FY${year}-${String((year + 1) % 100).padStart(2, "0")}`;
  return {
    value: fixed(value, 1),
    asOf: `IMF WEO, ${fiscalYear} projection`,
    note: `The IMF World Economic Outlook database puts India's real GDP growth at ${fixed(value, 1)}% in ${fiscalYear}.`,
  };
}

// --- RBI homepage "Current Rates" -------------------------------------------

const rbiHomepage = (http: SourceReader) => http.text("RBI", "https://www.rbi.org.in/");

// Plausible bounds for India's policy repo rate. Anything outside this range is
// almost certainly a mis-parse (a date, a different rate, a stray number), so
// we treat it as a failed fetch and fall back to the committed history.
const REPO_RATE_MIN = 2;
const REPO_RATE_MAX = 12;

/**
 * Pull the Policy Repo Rate out of the RBI homepage HTML. Exported so it can be
 * unit-tested against saved snapshots of the page.
 *
 * The homepage "Current Rates" widget reads e.g. "Policy Repo Rate : 6.00%".
 * The match must be the first percentage after the label, with no other digits
 * or rate labels (SDF, MSF, Bank Rate, CRR, ...) in between, so a layout change
 * can't silently pick up a neighbouring rate.
 */
export function parseRbiRepoRate(html: string): { value: string; asAt?: string } | null {
  const text = pageText(html);

  const m = text.match(/Policy\s+Repo\s+Rate\s*[:\-–]?\s*(\d{1,2}(?:\.\d{1,2})?)\s*%/i);
  const raw = m?.[1];
  if (!raw) return null;
  const n = Number.parseFloat(raw);
  if (!Number.isFinite(n) || n < REPO_RATE_MIN || n > REPO_RATE_MAX) return null;

  // Repo rate moves in 25 bp steps; anything else is a mis-parse.
  if (Math.round(n * 100) % 25 !== 0) return null;

  const asAt = text.match(/as\s+(?:at|on)\s+([A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})/i)?.[1]?.trim();
  return { value: n.toFixed(2), asAt };
}

function parseRepoRate(html: string, now: Date): FetchResult {
  const parsed = parseRbiRepoRate(html);
  if (!parsed) throw new Error("No plausible Policy Repo Rate found on the RBI homepage. Its layout may have changed.");
  return {
    value: parsed.value,
    asOf: `RBI homepage · ${parsed.asAt ?? now.toISOString().slice(0, 10)}`,
    note:
      "Official Policy Repo Rate from the RBI homepage 'Current Rates' section. The MPC reviews this rate bi-monthly under Section 45ZB of the RBI Act, 1934.",
  };
}

export function parseReserveRatio(html: string, ratio: "CRR" | "SLR"): FetchResult {
  const m = new RegExp(`\\b${ratio}\\s*:\\s*(\\d{1,2}(?:\\.\\d{1,2})?)\\s*%`).exec(pageText(html));
  const [name, min, max] =
    ratio === "CRR" ? (["Cash Reserve Ratio", 0, 15] as const) : (["Statutory Liquidity Ratio", 10, 40] as const);
  const value = fixed(inRange(ratio, toNumber(m?.[1]), min, max), 2);
  return {
    value,
    asOf: "RBI homepage, Current Rates",
    note: `${name} at ${value}% of net demand and time liabilities, from the RBI homepage 'Current Rates' section.`,
  };
}

/** Cut-off yield at the last weekly auction, e.g. "91 day T-bills : 6.0870%*". */
export function parseTbill91(html: string): FetchResult {
  const text = pageText(html);
  const m = /\b91[ -]day T-bills?\s*:\s*(\d{1,2}\.\d{1,4})\s*%/i.exec(text);
  const value = fixed(inRange("91-day T-bill yield", toNumber(m?.[1]), 1, 15), 2);
  return {
    value,
    asOf: "RBI homepage, last auction cut-off",
    note: `Cut-off yield of ${value}% on 91-day Treasury bills at the last weekly auction, from the RBI homepage 'Current Rates' section.`,
  };
}

export function parseGsec10y(html: string, now: Date): FetchResult {
  const text = pageText(html);
  // Rows read "6.94% GS 2036 : 7.2699% #". The benchmark is the listed bond
  // maturing closest to ten years from now.
  const target = now.getUTCFullYear() + 10;
  const bonds = [...text.matchAll(/(\d{1,2}\.\d{1,2})\s*%\s*GS\s*(20\d{2})\s*:\s*(\d{1,2}\.\d{1,4})\s*%/g)]
    .map((m) => ({ name: `${m[1]}% GS ${m[2]}`, gap: Math.abs(Number(m[2]) - target), yield: Number(m[3]), end: m.index + m[0].length }))
    .sort((a, b) => a.gap - b.gap);
  const bond = bonds[0];
  if (!bond || bond.gap > 1) throw new Error("RBI homepage lists no government bond maturing in about ten years");
  const value = fixed(inRange("10-year G-Sec yield", bond.yield, 3, 15), 2);
  const date = /as\s+on\s+([A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})/i.exec(text.slice(bond.end))?.[1];
  return {
    value,
    asOf: `RBI homepage · ${date ?? "latest"}`,
    note: `Yield on the ${bond.name}, the government bond closest to ten years listed on the RBI homepage.`,
  };
}
