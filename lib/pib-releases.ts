import type { FetchResult } from "./fetchers";
import type { SourceReader } from "./source-client";
import { fixed, formFields, inRange, indiaMonth, MONTHS, pageText, toNumber } from "./source-parsing";

/**
 * Ministry press releases on the Press Information Bureau's site: goods trade,
 * kharif sowing and the monsoon forecast.
 */

const RELEASE_LIST = "https://www.pib.gov.in/allRel.aspx?reg=3&lang=1";
const RELEASE_PAGE = "https://www.pib.gov.in/PressReleasePage.aspx?PRID=";
const FIELD = "ctl00$ContentPlaceHolder1$ddl";
/** PIB's own numbers for the ministries, from the list on its page. */
const MINISTRY = { commerce: "16", agriculture: "27", earthSciences: "67" };

type Release = { id: number; title: string };

/** One ministry's releases in one month (months counted from year 0), newest first. */
async function ministryReleases(http: SourceReader, ministry: string, month: number): Promise<Release[]> {
  const form = {
    ...formFields(await http.text("PIB", RELEASE_LIST)),
    __EVENTTARGET: `${FIELD}Month`,
    [`${FIELD}Ministry`]: ministry,
    [`${FIELD}day`]: "0", // all days
    [`${FIELD}Month`]: String((month % 12) + 1),
    [`${FIELD}Year`]: String(Math.floor(month / 12)),
  };
  const html = await http.text("PIB", RELEASE_LIST, form);
  // Without this check a refused filter would look like a month with no matching release.
  if (formFields(html)[`${FIELD}Ministry`] !== ministry) throw new Error("PIB's list of releases did not accept the filter");
  const titles = new Map<number, string>();
  for (const m of html.matchAll(/\bPRID=(\d+)[^>]*>([\s\S]*?)<\/a>/gi)) titles.set(Number(m[1]), pageText(m[2] ?? ""));
  return [...titles].map(([id, title]) => ({ id, title })).sort((a, b) => b.id - a.id);
}

/**
 * Reads the newest matching release of this month or the last one. Null when
 * there is none. A release that can't be parsed is passed over for the one
 * before it, and its error is reported only if none can be read.
 */
async function readNewest(
  http: SourceReader,
  ministry: string,
  title: RegExp,
  parse: (text: string, title: string) => FetchResult,
  now: Date,
): Promise<FetchResult | null> {
  let problem: unknown;
  for (const back of [0, 1]) {
    for (const release of await ministryReleases(http, ministry, indiaMonth(now) - back)) {
      if (!title.test(release.title)) continue;
      const text = pageText(await http.text("PIB", `${RELEASE_PAGE}${release.id}`));
      try {
        return parse(text, release.title);
      } catch (e) {
        problem ??= e;
      }
    }
  }
  if (problem) throw problem;
  return null;
}

// --- Merchandise trade ------------------------------------------------------

export function parseTradeDeficit(text: string): FetchResult {
  const flow = (name: string) => new RegExp(`Merchandise ${name} during ([A-Z][a-z]+ \\d{4})\\*? (?:were|was|is|are) US\\$ ?([\\d.]+) Billion`, "i").exec(text);
  const [exported, imported] = [flow("exports"), flow("imports")];
  if (exported?.[1] !== imported?.[1]) throw new Error("The trade release gives exports and imports for different months");
  const goods = (name: string, m: RegExpExecArray | null) => inRange(`Merchandise ${name} (US$ billion)`, toNumber(m?.[2]), 10, 300);
  const [x, m] = [goods("exports", exported), goods("imports", imported)];
  const value = fixed(inRange("Trade deficit (US$ billion)", m - x, -20, 100), 2);
  const month = exported![1]!;
  return {
    value,
    asOf: `${month}, Commerce Ministry (provisional)`,
    note: `India imported goods worth US$${m} billion and exported US$${x} billion in ${month}, a merchandise trade deficit of US$${value} billion, from the Commerce Ministry's monthly release.`,
  };
}

/** Out around the 15th, so last month's releases always hold one if this month's don't. */
export async function fetchTradeDeficit(http: SourceReader, now: Date): Promise<FetchResult> {
  const reading = await readNewest(http, MINISTRY.commerce, /exports? \(merchandise (?:&|and) services\)/i, parseTradeDeficit, now);
  if (!reading) throw new Error("PIB lists no monthly trade release for this month or the last");
  return reading;
}

// --- Kharif sowing ----------------------------------------------------------

export function parseKharifArea(text: string, title: string): FetchResult {
  // The columns change through the season, but this year's area, last year's and
  // the difference between them always stand side by side in the "Total" row.
  for (const [, row = ""] of text.matchAll(/\bTotal ((?:-?[\d,]+\.\d+ ){3,10})/g)) {
    const n = row.trim().split(" ").map((cell) => toNumber(cell) ?? Number.NaN);
    const at = n.findIndex((area, i) => i > 0 && area > 0 && n[i + 1]! > 0 && Math.abs(area - n[i + 1]! - n[i + 2]!) < 0.03);
    if (at < 0) continue;
    const area = inRange("Kharif area (lakh hectares)", n[at], 1, 1500);
    const lastYear = n[at + 1]!;
    const date = /as on (.+?)$/i.exec(title)?.[1]?.trim() ?? "latest week";
    const format = (value: number) => value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return {
      value: format(area),
      asOf: `Agriculture Ministry, ${date}`,
      note: `Kharif crops were sown on ${format(area)} lakh hectares as on ${date}, against ${format(lastYear)} lakh hectares a year earlier (${area < lastYear ? "" : "+"}${fixed((area / lastYear - 1) * 100, 1)}%).`,
    };
  }
  throw new Error("The kharif report's total area was not found or doesn't add up");
}

/** Weekly from July. Null outside the season, so the final figure stays on the card. */
export async function fetchKharifArea(http: SourceReader, now: Date): Promise<FetchResult | null> {
  const month = (indiaMonth(now) % 12) + 1;
  if (month < 7 || month > 10) return null;
  return readNewest(http, MINISTRY.agriculture, /(?=.*kharif)(?=.*(?:area coverage|sown))/i, parseKharifArea, now);
}

// --- Monsoon forecast -------------------------------------------------------

export function parseMonsoonForecast(text: string): FetchResult {
  // "... likely to be 90% of the Long Period Average (LPA) with a model error of ± 4%"
  const figures = [...text.matchAll(/\b(\d{2,3}) ?(?:%|per ?cent) of (?:the )?(?:Long Period Average|LPA)(?: \(LPA\))? with an? model error/gi)].map((m) => Number(m[1]));
  if (new Set(figures).size > 1) throw new Error("The monsoon release has more than one seasonal forecast");
  const value = String(inRange("Monsoon forecast (% of LPA)", figures[0], 70, 130));
  const issued = /Posted On: (\d{1,2} [A-Z]{3} \d{4})/i.exec(text)?.[1] ?? "";
  const date = issued.replace(/[A-Z]{3}/i, (m) => MONTHS.find((name) => name.slice(0, 3).toUpperCase() === m.toUpperCase())?.slice(0, 3) ?? m);
  return {
    value,
    asOf: `IMD forecast${date && `, ${date}`}`,
    note: `The India Meteorological Department expects June to September rainfall over the country at ${value}% of the long period average.`,
  };
}

/** Mid-April and the end of May. Null in other months, so later updates logged by hand stay on the card. */
export async function fetchMonsoonForecast(http: SourceReader, now: Date): Promise<FetchResult | null> {
  const month = (indiaMonth(now) % 12) + 1;
  if (month < 4 || month > 6) return null;
  return readNewest(http, MINISTRY.earthSciences, /long range forecast.*monsoon season/i, parseMonsoonForecast, now);
}
