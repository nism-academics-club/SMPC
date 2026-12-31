import type { FetcherTag } from "./indicators";
import { officialFetchers } from "./official-fetchers";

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
 * on /admin/refresh, so keep it readable and free of keys.
 */
export async function runFetcher(tag: FetcherTag): Promise<FetchResult> {
  switch (tag) {
    case "frankfurter-usd-inr":
      return fetchFrankfurter("USD", "INR");
    case "fred-DGS10":
      return fetchFredLatest("DGS10", "10-Year US Treasury Constant Maturity yield.");
    case "rbi-repo-rate":
      return fetchRbiRepoRate();
    default:
      return officialFetchers[tag]();
  }
}

// --- Frankfurter (ECB reference rates) -------------------------------------

async function fetchFrankfurter(from: string, to: string): Promise<FetchResult> {
  const res = await fetch(`https://api.frankfurter.app/latest?from=${from}&to=${to}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Frankfurter answered HTTP ${res.status}.`);
  const data = (await res.json()) as { date: string; rates: Record<string, number> };
  const v = data.rates[to];
  if (v == null) throw new Error(`Frankfurter returned no ${from}/${to} rate.`);
  return {
    value: v.toFixed(2),
    asOf: `ECB reference · ${data.date}`,
    note: `${from}/${to} official ECB reference rate for ${data.date}.`,
  };
}

// --- FRED (no API key — uses the public chart CSV endpoint) -----------------

async function fetchFredLatest(seriesId: string, note: string): Promise<FetchResult> {
  const res = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${seriesId}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`FRED answered HTTP ${res.status}.`);
  const csv = await res.text();
  const last = lastNumericCsvRow(csv);
  if (!last) throw new Error(`FRED returned no values for ${seriesId}.`);
  return {
    value: last.value.toFixed(2),
    asOf: `Official release · ${last.date}`,
    note: `${note} Data sourced from the official series publisher for ${seriesId}.`,
  };
}

// --- RBI Homepage scraper (Policy Repo Rate widget) -------------------------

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
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/\s+/g, " ");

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

async function fetchRbiRepoRate(): Promise<FetchResult> {
  const res = await fetch("https://www.rbi.org.in/", {
    cache: "no-store",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });
  if (!res.ok) throw new Error(`The RBI homepage answered HTTP ${res.status}.`);
  const parsed = parseRbiRepoRate(await res.text());
  if (!parsed) throw new Error("No plausible Policy Repo Rate found on the RBI homepage. Its layout may have changed.");
  const date = parsed.asAt ?? new Date().toISOString().slice(0, 10);
  return {
    value: parsed.value,
    asOf: `RBI homepage · ${date}`,
    note:
      "Official Policy Repo Rate from the RBI homepage 'Current Rates' section. The MPC reviews this rate bi-monthly under Section 45ZB of the RBI Act, 1934.",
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
