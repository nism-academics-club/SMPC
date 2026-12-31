import type { FetchResult } from "./fetchers";
import type { FetcherTag } from "./indicators";

/**
 * Fetchers for India's official statistics: RBI pages, MoSPI's eSankhyiki API
 * and the IMF DataMapper API. None needs a key.
 *
 * Every fetcher throws an Error with a readable message when the source can't
 * be reached, its layout changed, or the value falls outside a plausible range.
 * The card then keeps its last value.
 */

type Reading = NonNullable<FetchResult>;
export type OfficialTag = Exclude<FetcherTag, "frankfurter-usd-inr" | "fred-DGS10" | "rbi-repo-rate">;

export const officialFetchers: Record<OfficialTag, (now?: Date) => Promise<Reading>> = {
  "mospi-cpi": fetchCpi,
  "mospi-iip": fetchIip,
  "mospi-gdp": fetchGdp,
  "imf-gdp-forecast": fetchImfForecast,
  "rbi-crr": async () => parseReserveRatio(await rbiHomepage(), "CRR"),
  "rbi-slr": async () => parseReserveRatio(await rbiHomepage(), "SLR"),
  "rbi-gsec-10y": async (now = new Date()) => parseGsec10y(await rbiHomepage(), now),
  "rbi-laf": async () => parseLaf(await firstRelease(MONEY_MARKET)),
  "rbi-wacr": fetchWacr,
  "rbi-fx-reserves": async () => parseFxReserves(await firstRelease(WSS)),
  "rbi-credit": async () => parseCredit(await firstRelease(WSS)),
  "rbi-m3": async () => parseM3(await firstRelease(WSS)),
};

// --- HTTP -------------------------------------------------------------------

const REQUEST_TIMEOUT_MS = 6_000;
const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
};

// Several cards read the same page. Requests in flight are shared, so one
// refresh asks for each page once; nothing is kept after a request ends.
const inFlight = new Map<string, Promise<string>>();

function getText(source: string, url: string): Promise<string> {
  const running = inFlight.get(url);
  if (running) return running;
  const request = (async () => {
    const res = await fetch(url, {
      cache: "no-store",
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`${source} answered HTTP ${res.status}`);
    return res.text();
  })().finally(() => inFlight.delete(url));
  inFlight.set(url, request);
  return request;
}

async function getJson(source: string, url: string): Promise<unknown> {
  const body = await getText(source, url);
  try {
    return JSON.parse(body);
  } catch {
    throw new Error(`${source} did not answer with JSON`);
  }
}

// --- Validation -------------------------------------------------------------

/** Parses a published number ("23,407,081", "-28,064.80", 7), or null for blanks and dashes. */
export function toNumber(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  if (typeof raw !== "string") return null;
  const s = raw.replace(/[,\s]/g, "").replace(/^[−–]/, "-");
  return /^[+-]?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

function inRange(label: string, value: number | null | undefined, min: number, max: number): number {
  if (value == null) throw new Error(`${label} was not found in the source`);
  if (value < min || value > max) throw new Error(`${label} of ${value} is outside the plausible range ${min} to ${max}`);
  return value;
}

/** toFixed without "-0.00". */
const fixed = (value: number, digits: number) => value.toFixed(digits).replace(/^-(0(?:\.0+)?)$/, "$1");

// --- MoSPI eSankhyiki API ---------------------------------------------------

const MOSPI = "https://api.mospi.gov.in/api";
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

type MospiRow = Record<string, unknown>;

async function mospiRows(path: string, params: Record<string, string>): Promise<MospiRow[]> {
  const query = new URLSearchParams({ ...params, Format: "JSON" });
  const body = (await getJson("MoSPI", `${MOSPI}/${path}?${query}`)) as { data?: unknown; statusCode?: unknown } | null;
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

async function fetchCpi(now = new Date()): Promise<Reading> {
  // A year holds tens of thousands of item rows with the headline rows first in
  // each month, so ask month by month. The print for a month comes out around
  // the 12th of the next one. If any request fails the whole fetch fails, so an
  // older month never replaces a newer one.
  const thisMonth = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const pages = await Promise.all(
    [1, 2, 3].map((back) => {
      const index = thisMonth - back;
      return mospiRows("cpi/getCPIData", {
        base_year: "2024",
        series: "Current",
        year: String(Math.floor(index / 12)),
        month_code: String((index % 12) + 1),
        limit: "20",
      });
    }),
  );
  const headline = pages
    .flat()
    .filter((r) => r.state === "All India" && r.sector === "Combined" && r.division === "CPI (General)" && !r.group && !r.item);
  const latest = latestMonth(headline, "inflation");
  const value = inRange("CPI inflation", latest?.value, -5, 25);
  const month = monthLabel(latest!.index);
  return {
    value: fixed(value, 2),
    asOf: `${month} print, MoSPI`,
    note: `Headline CPI inflation (All India, rural and urban combined, base 2024) was ${fixed(value, 2)}% year on year in ${month}, from MoSPI's eSankhyiki API.`,
  };
}

async function fetchIip(now = new Date()): Promise<Reading> {
  const year = now.getUTCFullYear();
  const rows = await mospiRows("iip/getIipData", {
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

async function fetchGdp(): Promise<Reading> {
  const rows = await mospiRows("nas/getNASData", {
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

// --- IMF DataMapper API -----------------------------------------------------

async function fetchImfForecast(now = new Date()): Promise<Reading> {
  const body = (await getJson("IMF", "https://www.imf.org/external/datamapper/api/v1/NGDP_RPCH/IND")) as {
    values?: { NGDP_RPCH?: { IND?: Record<string, unknown> } };
  } | null;
  // The IMF reports India by fiscal year: "2026" is April 2026 to March 2027.
  const year = now.getUTCMonth() >= 3 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const value = inRange("IMF growth forecast", toNumber(body?.values?.NGDP_RPCH?.IND?.[year]), -15, 20);
  const fiscalYear = `FY${year}-${String((year + 1) % 100).padStart(2, "0")}`;
  return {
    value: fixed(value, 1),
    asOf: `IMF WEO, ${fiscalYear} projection`,
    note: `The IMF World Economic Outlook database puts India's real GDP growth at ${fixed(value, 1)}% in ${fiscalYear}.`,
  };
}

// --- RBI homepage "Current Rates" -------------------------------------------

const rbiHomepage = () => getText("RBI", "https://www.rbi.org.in/");

export function pageText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&#39;|&rsquo;|’/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseReserveRatio(html: string, ratio: "CRR" | "SLR"): Reading {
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

export function parseGsec10y(html: string, now: Date): Reading {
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

// --- RBI press releases -----------------------------------------------------

const PRESS_RELEASES = "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx";
const MONEY_MARKET = { name: "Money Market Operations", title: /^Money Market Operations as on / };
const WSS = { name: "Weekly Statistical Supplement", title: /Weekly Statistical Supplement\s*[–-]\s*Extract/ };
type ReleaseKind = typeof MONEY_MARKET | typeof WSS;

/** Links to press releases of one kind on RBI's list of this month's releases, newest first. */
export function findReleases(html: string, kind: { title: RegExp }): string[] {
  const ids = new Set<number>();
  for (const m of html.matchAll(/<a\b[^>]*\bprid=(\d+)[^>]*>([\s\S]*?)<\/a>/gi)) {
    if (kind.title.test(pageText(m[2] ?? "").replace(/&ndash;|&#8211;/g, "–"))) ids.add(Number(m[1]));
  }
  return [...ids].sort((a, b) => b - a).map((id) => `${PRESS_RELEASES}?prid=${id}`);
}

async function listReleases(kind: ReleaseKind): Promise<string[]> {
  const urls = findReleases(await getText("RBI", PRESS_RELEASES), kind);
  // RBI's list starts empty each month, so this is normal in the first days.
  if (!urls.length) throw new Error(`RBI has not listed a ${kind.name} release yet this month`);
  return urls;
}

async function firstRelease(kind: ReleaseKind): Promise<string> {
  const [url] = await listReleases(kind);
  return getText("RBI", url!);
}

/** The non-empty cells of every table row. Copes with nested tables and missing end tags. */
export function tableRows(html: string): string[][] {
  return html
    .split(/<tr\b[^>]*>/i)
    .slice(1)
    .map((row) =>
      (row.split(/<\/tr>/i)[0] ?? "")
        .split(/<t[dh]\b[^>]*>/i)
        .slice(1)
        .map(pageText)
        .filter(Boolean),
    );
}

/** Numbers to the right of a row label, with null for dashes and ranges. */
function rowNumbers(html: string, label: RegExp): Array<number | null> | null {
  for (const cells of tableRows(html)) {
    const at = cells.findIndex((c) => label.test(c));
    if (at >= 0 && at < cells.length - 1) return cells.slice(at + 1).map(toNumber);
  }
  return null;
}

const moneyMarketDate = (html: string) =>
  /Money Market Operations as on ([A-Za-z]+ \d{1,2}, \d{4})/.exec(pageText(html))?.[1] ?? "latest";

export function parseLaf(html: string): Reading {
  const numbers = rowNumbers(html, /Net liquidity injected \(outstanding including today's operations\)/i);
  const crore = numbers?.find((n) => n != null);
  // RBI reports injection as positive. The card shows the system's surplus, so
  // the sign flips: money parked with RBI is a surplus.
  const value = fixed(-inRange("Net liquidity (₹ crore)", crore, -1_500_000, 1_500_000) / 100_000, 2);
  const date = moneyMarketDate(html);
  return {
    value,
    asOf: `RBI Money Market Operations · ${date}`,
    note: `RBI's operations, including outstanding ones, left a net ${value.startsWith("-") ? "deficit" : "surplus"} of ₹${value.replace("-", "")} lakh crore on ${date}. Positive means RBI absorbed surplus liquidity.`,
  };
}

/** Null when no call money was traded that day, as on some holidays. */
export function parseWacr(html: string): Reading | null {
  const numbers = rowNumbers(html, /(^|\s)Call Money$/i);
  if (!numbers) throw new Error("Call money rate was not found in the source");
  const [volume, rate] = numbers;
  if (!volume || !rate) return null;
  const value = fixed(inRange("Call money rate", rate, 1, 15), 2);
  const date = moneyMarketDate(html);
  return {
    value,
    asOf: `RBI Money Market Operations · ${date}`,
    note: `Weighted average overnight call money rate of ${value}% on ${date}, from RBI's daily Money Market Operations release.`,
  };
}

async function fetchWacr(): Promise<Reading> {
  for (const url of (await listReleases(MONEY_MARKET)).slice(0, 4)) {
    const reading = parseWacr(await getText("RBI", url));
    if (reading) return reading;
  }
  throw new Error("RBI's recent Money Market Operations releases have no call money rate");
}

// --- RBI Weekly Statistical Supplement (extract) ----------------------------

/** The first "as on <date>" after a table's title. */
function wssDate(html: string, title: string): string {
  const text = pageText(html);
  const at = text.indexOf(title);
  const date = at < 0 ? null : /as on ([A-Za-z]{3,9}\.? \d{1,2}, \d{4})/i.exec(text.slice(at, at + 600))?.[1];
  return date?.replace(".", "") ?? "latest";
}

/** Year-on-year % from the outstanding amount and its change over the year. */
function yoyPercent(label: string, outstanding: number | null | undefined, change: number | null | undefined): number {
  if (outstanding == null || change == null || outstanding - change <= 0) throw new Error(`${label} was not found in the source`);
  return (change / (outstanding - change)) * 100;
}

export function parseFxReserves(html: string): Reading {
  // Columns: ₹ crore, US$ million, then variations.
  const usdMillion = rowNumbers(html, /(^|\s)Total Reserves$/i)?.[1];
  const value = fixed(inRange("FX reserves (US$ billion)", usdMillion == null ? null : usdMillion / 1000, 200, 2000), 2);
  const date = wssDate(html, "Foreign Exchange Reserves");
  return {
    value,
    asOf: `RBI WSS, week ended ${date}`,
    note: `India's foreign exchange reserves stood at US$${value} billion as on ${date}, from RBI's Weekly Statistical Supplement.`,
  };
}

export function parseCredit(html: string): Reading {
  // Columns: outstanding, then variation over the fortnight, last and this
  // financial year so far, and year on year for last year and this year.
  const numbers = rowNumbers(html, /(^|\s)Non-food credit$/i);
  if (numbers?.length !== 6) throw new Error("Non-food credit was not found in the source");
  const value = fixed(inRange("Credit growth", yoyPercent("Non-food credit", numbers[0], numbers[5]), -10, 50), 1);
  const date = wssDate(html, "Scheduled Commercial Banks");
  return {
    value,
    asOf: `RBI WSS, fortnight ended ${date}`,
    note: `Non-food bank credit grew ${value}% year on year as on ${date}, computed from the amounts in RBI's Weekly Statistical Supplement.`,
  };
}

export function parseM3(html: string): Reading {
  // Columns: outstanding (March, latest), then amount and % for each of
  // fortnight, last and this financial year, and year on year for both years.
  const numbers = rowNumbers(html, /^M3$/);
  if (numbers?.length !== 12) throw new Error("M3 was not found in the source");
  const reported = inRange("M3 growth", numbers[11], 0, 40);
  if (Math.abs(yoyPercent("M3", numbers[1], numbers[10]) - reported) > 0.2) {
    throw new Error("M3 growth does not match the amounts beside it");
  }
  const value = fixed(reported, 1);
  // M3 and bank credit are published for the same fortnight.
  const date = wssDate(html, "Scheduled Commercial Banks");
  return {
    value,
    asOf: `RBI WSS, fortnight ended ${date}`,
    note: `Broad money (M3) grew ${value}% year on year in the fortnight ended ${date}, from RBI's Weekly Statistical Supplement.`,
  };
}
