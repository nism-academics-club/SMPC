import type { FetchResult } from "./fetchers";
import type { SourceReader } from "./source-client";
import { fixed, formFields, indiaMonth, inRange, pageText, rowNumbers, tableRows, toNumber } from "./source-parsing";

/**
 * RBI press releases: finding the newest one of a kind, and reading the
 * numbers in it.
 */

type Parser = (html: string) => FetchResult | null;
type ReleaseKind = { name: string; title: RegExp };

const PRESS_RELEASES = "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx";
export const MONEY_MARKET: ReleaseKind = { name: "Money Market Operations", title: /^Money Market Operations as on / };
export const WSS: ReleaseKind = { name: "Weekly Statistical Supplement", title: /Weekly Statistical Supplement\s*[–-]\s*Extract/ };
export const MPC_RESOLUTION: ReleaseKind = {
  name: "Monetary Policy Statement",
  title: /^Monetary Policy Statement.*Resolution of the Monetary Policy Committee/,
};
export const GOVERNORS_STATEMENT: ReleaseKind = { name: "Governor's Statement", title: /^Governor's Statement/ };
export const CORPORATE_SECTOR: ReleaseKind = {
  name: "Private Corporate Business Sector",
  title: /^Performance of Private Corporate Business Sector during Q[1-4]/,
};
export const BALANCE_OF_PAYMENTS: ReleaseKind = {
  name: "quarterly Balance of Payments",
  title: /^Developments in India's Balance of Payments during the \w+ Quarter/,
};

// --- Finding releases -------------------------------------------------------

/** How many releases to open before giving up on finding a figure. */
const RELEASES_TRIED = 4;

/** Links to press releases of one kind on one of RBI's lists, newest first. */
export function findReleases(html: string, kind: { title: RegExp }): string[] {
  const ids = new Set<number>();
  for (const m of html.matchAll(/<a\b[^>]*\bprid=(\d+)[^>]*>([\s\S]*?)<\/a>/gi)) {
    if (kind.title.test(pageText(m[2] ?? "").replace(/&ndash;|&#8211;/g, "–"))) ids.add(Number(m[1]));
  }
  return [...ids].sort((a, b) => b - a).map((id) => `${PRESS_RELEASES}?prid=${id}`);
}

/**
 * Releases of one kind, newest first. RBI's plain list has only the current
 * month and starts empty, so this carries on with the archive: all releases of
 * this year, then of last year. Each is asked for only when the search gets there.
 */
async function* releases(http: SourceReader, kind: ReleaseKind, now: Date): AsyncGenerator<string> {
  const seen = new Set<string>();
  const fresh = (html: string) => findReleases(html, kind).filter((url) => !seen.has(url) && seen.add(url));

  const thisMonth = await http.text("RBI", PRESS_RELEASES);
  yield* fresh(thisMonth);

  const month = indiaMonth(now);
  const year = Math.floor(month / 12);
  // In January the plain list already is this year's.
  for (const y of month % 12 === 0 ? [year - 1] : [year, year - 1]) {
    // hdnMonth "0" is the site's "All Months".
    yield* fresh(await http.text("RBI", PRESS_RELEASES, { ...formFields(thisMonth), hdnYear: String(y), hdnMonth: "0" }));
  }
}

/**
 * Reads the newest release that has the figure. A release that can't be parsed,
 * or for which `parse` returns null, is passed over for the one before it, so
 * one odd release doesn't stop a card. If RBI fails to serve a release this
 * fails instead: an older figure could replace a newer one already saved.
 */
export async function readRelease(http: SourceReader, kind: ReleaseKind, parse: Parser, now = new Date()): Promise<FetchResult> {
  let problem: unknown;
  let tried = 0;
  for await (const url of releases(http, kind, now)) {
    const html = await http.text("RBI", url);
    try {
      const reading = parse(html);
      if (reading) return reading;
    } catch (e) {
      problem ??= e;
    }
    if (++tried === RELEASES_TRIED) break;
  }
  throw problem ?? new Error(tried ? `RBI's recent ${kind.name} releases don't have this figure` : `RBI's archive lists no ${kind.name} release`);
}

// --- Money Market Operations ------------------------------------------------

const moneyMarketDate = (html: string) =>
  /Money Market Operations as on ([A-Za-z]+ \d{1,2}, \d{4})/.exec(pageText(html))?.[1] ?? "latest";

export function parseLaf(html: string): FetchResult {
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
export function parseWacr(html: string): FetchResult | null {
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

export function parseFxReserves(html: string): FetchResult {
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

export function parseCredit(html: string): FetchResult {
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

export function parseM3(html: string): FetchResult {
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

// --- MPC resolution and Governor's statement --------------------------------

const PERCENT = String.raw`(-?\d{1,2}(?:\.\d{1,2})?) per ?cent`;

const PROJECTIONS = {
  // "CPI inflation for 2026-27 is projected to be 5.3 per cent" or "CPI inflation
  // is projected to be 5.2 per cent for 2026-27". Quarters and core come separately.
  cpi: { label: "CPI inflation", text: "(?<!core )CPI inflation", min: -2, max: 15 },
  gdp: { label: "Real GDP growth", text: "real GDP growth", min: -15, max: 15 },
};

export function parseProjection(html: string, which: keyof typeof PROJECTIONS): FetchResult {
  const { label, text, min, max } = PROJECTIONS[which];
  const page = pageText(html);
  const m = new RegExp(
    `${text} (?:for (\\d{4}-\\d{2}) )?is (?:now )?projected (?:to be |at )+${PERCENT}(?: for (\\d{4}-\\d{2}))?`, "i",
  ).exec(page);
  const year = m?.[1] ?? m?.[3];
  const value = fixed(inRange(`RBI's ${label} projection`, year ? toNumber(m?.[2]) : null, min, max), 1);
  const meeting = /Resolution of the Monetary Policy Committee ([A-Z][a-z]+ [^.]{3,30}? \d{4})\b/.exec(page)?.[1];
  return {
    value,
    asOf: `FY${year}, RBI MPC${meeting ? `, ${meeting}` : ""}`,
    note: `RBI's Monetary Policy Committee projects ${which === "cpi" ? "CPI inflation" : "real GDP growth"} of ${value}% for FY${year}, from its resolution${meeting ? ` of ${meeting}` : ""}.`,
  };
}

/** Null when the statement doesn't quote the ratio, which some don't. */
export function parseGnpa(html: string): FetchResult | null {
  const m = new RegExp(`GNPA ratio (?:at|of|was|stood at) ${PERCENT} in ([A-Z][a-z]+ \\d{4})`).exec(pageText(html));
  if (!m) return null;
  const value = fixed(inRange("Gross NPA ratio", toNumber(m[1]), 0.3, 20), 2);
  return {
    value,
    asOf: `${m[2]}, RBI Governor's Statement`,
    note: `Gross non-performing assets of scheduled commercial banks were ${value}% of advances in ${m[2]}, as quoted in the RBI Governor's Statement.`,
  };
}

// --- Quarterly releases -----------------------------------------------------

export function parseCorporateSales(html: string): FetchResult {
  const text = pageText(html);
  // The first sentence under "Highlights" is about all listed private non-financial companies.
  const highlights = text.slice(Math.max(0, text.search(/\bHighlights\b/)));
  const m = new RegExp(
    `aggregate level,(?=[^.]*sales growth)(?=[^.]*listed private non-financial companies)(?:(?! per cent).){0,250}? ${PERCENT} \\(y-o-y\\) during (Q[1-4]):(\\d{4}-\\d{2})`,
  ).exec(highlights);
  const value = fixed(inRange("Corporate sales growth", toNumber(m?.[1]), -50, 100), 1);
  const period = `${m![2]} FY${m![3]}`;
  return {
    value,
    asOf: `${period}, RBI`,
    note: `Sales of listed private non-financial companies ${value.startsWith("-") ? "fell" : "grew"} ${value.replace("-", "")}% year on year in ${period}, from RBI's quarterly release on the private corporate sector.`,
  };
}

export function parseCurrentAccount(html: string): FetchResult {
  const m = new RegExp(
    `current account (?:balance )?(?:recorded a |registered a )?(deficit|surplus) (?:stood at |of |was )?US\\$ ?([\\d.]+) billion \\(${PERCENT} of GDP\\) in (Q[1-4]):(\\d{4}-\\d{2})`, "i",
  ).exec(pageText(html));
  const size = inRange("Current account balance (% of GDP)", toNumber(m?.[3]), 0, 10);
  const [, side = "", billion, , quarter, year] = m!;
  const period = `${quarter} FY${year}`;
  return {
    value: fixed(side.toLowerCase() === "deficit" ? -size : size, 1),
    asOf: `${period}, RBI Balance of Payments`,
    note: `India ran a current account ${side.toLowerCase()} of US$${billion} billion, ${fixed(size, 1)}% of GDP, in ${period}, from RBI's Balance of Payments release. Negative means a deficit.`,
  };
}

// --- Household inflation expectations survey --------------------------------

const PUBLICATIONS = "https://www.rbi.org.in/Scripts/PublicationsView.aspx";
const SURVEY_LIST =
  "https://www.rbi.org.in/Scripts/BimonthlyPublications.aspx?head=Inflation%20Expectations%20Survey%20of%20Households%20-%20Bi-monthly";

export function parseHouseholdExpectations(html: string): FetchResult {
  // Table 3 has a row for each survey round: the mean and median, each with its
  // standard error, of current inflation and of inflation three months and one year ahead.
  const at = html.search(/Table 3:\s*Household Inflation Expectations/i);
  const rounds = at < 0 ? [] : tableRows(html.slice(at)).filter((cells) => cells.length === 13 && /^[A-Z][a-z]{2}-\d{2}$/.test(cells[0] ?? ""));
  const order = (label: string) => Date.parse(`1 ${label.slice(0, 3)} 20${label.slice(4)} UTC`);
  const latest = rounds.sort((a, b) => order(b[0]!) - order(a[0]!))[0];
  const value = fixed(inRange("Expected inflation", toNumber(latest?.[11]), 2, 20), 1);
  const round = latest![0]!.replace("-", " 20");
  return {
    value,
    asOf: `${round} survey round, RBI`,
    note: `Households expect inflation of ${value}% a year from now (median), from the ${round} round of RBI's Inflation Expectations Survey of Households.`,
  };
}

export async function fetchHouseholdExpectations(http: SourceReader): Promise<FetchResult> {
  const list = await http.text("RBI", SURVEY_LIST);
  const ids = [...list.matchAll(/PublicationsView\.aspx\?id=(\d+)/gi)].map((m) => Number(m[1]));
  if (!ids.length) throw new Error("RBI's list of Inflation Expectations Surveys is empty or its layout changed");
  return parseHouseholdExpectations(await http.text("RBI", `${PUBLICATIONS}?id=${Math.max(...ids)}`));
}
