import type { FetcherTag } from "./indicators";

export type FetchResult = {
  value: string;
  asOf: string;
  note: string;
} | null;

// All fetchers run server-side via /api/refresh. CORS is not a concern here.
// Each fetcher returns a single "current" value. Change detection happens in lib/history.ts.

export async function runFetcher(tag: FetcherTag): Promise<FetchResult> {
  try {
    if (tag === "frankfurter-usd-inr") return await fetchFrankfurter("USD", "INR");
    if (tag === "fred-FEDFUNDS") return await fetchFredLatest("FEDFUNDS", "Effective Federal Funds Rate, monthly average.");
    if (tag === "fred-DGS10") return await fetchFredLatest("DGS10", "10-Year US Treasury Constant Maturity yield.");
    if (tag === "fred-IND-CPI") return await fetchIndiaCpiYoY();
    if (tag === "worldbank-IND-GDP") return await fetchWorldBankGdp();
    if (tag === "rbi-repo-rate") return await fetchRbiRepoRate();
    if (tag === "yahoo-NSEI") return await fetchYahooChart("^NSEI", "NIFTY 50");
    if (tag === "yahoo-BSESN") return await fetchYahooChart("^BSESN", "BSE SENSEX");
  } catch (e) {
    console.error("Fetcher", tag, "failed:", e);
    return null;
  }
  return null;
}

// --- Yahoo Finance chart endpoint (no API key) -----------------------------

async function fetchYahooChart(symbol: string, label: string): Promise<FetchResult> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`;
  const res = await fetch(url, {
    cache: "no-store",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Accept: "application/json,text/plain,*/*",
    },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    chart?: {
      result?: Array<{
        meta?: {
          regularMarketPrice?: number;
          regularMarketTime?: number;
          exchangeName?: string;
          previousClose?: number;
        };
      }>;
    };
  };
  const meta = data?.chart?.result?.[0]?.meta;
  const price = meta?.regularMarketPrice;
  if (typeof price !== "number" || !isFinite(price)) return null;
  const tsDate = meta?.regularMarketTime
    ? new Date(meta.regularMarketTime * 1000)
    : new Date();
  const asOfDate = tsDate.toISOString().slice(0, 10);
  return {
    value: price.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }),
    asOf: `Yahoo Finance · ${asOfDate}`,
    note: `${label} market quote retrieved from Yahoo Finance. Quotes may be delayed; see the exchange website for official market information.`,
  };
}

// --- Frankfurter (ECB reference rates) -------------------------------------

async function fetchFrankfurter(from: string, to: string): Promise<FetchResult> {
  const res = await fetch(`https://api.frankfurter.app/latest?from=${from}&to=${to}`, {
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { date: string; rates: Record<string, number> };
  const v = data.rates[to];
  if (v == null) return null;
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
  if (!res.ok) return null;
  const csv = await res.text();
  const last = lastNumericCsvRow(csv);
  if (!last) return null;
  return {
    value: last.value.toFixed(2),
    asOf: `Official release · ${last.date}`,
    note: `${note} Data sourced from the official series publisher for ${seriesId}.`,
  };
}

async function fetchIndiaCpiYoY(): Promise<FetchResult> {
  // INDCPIALLMINMEI = India CPI All Items (index, monthly). Compute YoY %.
  const res = await fetch(
    "https://fred.stlouisfed.org/graph/fredgraph.csv?id=INDCPIALLMINMEI",
    { cache: "no-store" }
  );
  if (!res.ok) return null;
  const rows = parseCsvRows(await res.text());
  if (rows.length < 13) return null;
  const latest = rows[rows.length - 1];
  const yearAgo = rows[rows.length - 13];
  if (!latest || !yearAgo) return null;
  const yoy = ((latest.value - yearAgo.value) / yearAgo.value) * 100;
  return {
    value: yoy.toFixed(2),
    asOf: `MoSPI official CPI release · ${latest.date}`,
    note: "Year-on-year change in the official All-India CPI series published by MoSPI.",
  };
}

// --- World Bank -------------------------------------------------------------

async function fetchWorldBankGdp(): Promise<FetchResult> {
  const res = await fetch(
    "https://api.worldbank.org/v2/country/IND/indicator/NY.GDP.MKTP.KD.ZG?format=json&per_page=5",
    { cache: "no-store" }
  );
  if (!res.ok) return null;
  const data = (await res.json()) as unknown[];
  if (!Array.isArray(data) || data.length < 2) return null;
  const rows = data[1] as Array<{ date: string; value: number | null }>;
  const latest = rows.find((r) => r.value != null);
  if (!latest || latest.value == null) return null;
  return {
    value: latest.value.toFixed(2),
    asOf: `Official data release · FY ${latest.date}`,
    note: "Annual real GDP growth (%) from the official, published source series for India."
  };
}

// --- RBI Homepage scraper (Policy Repo Rate widget) -------------------------

async function fetchRbiRepoRate(): Promise<FetchResult> {
  const res = await fetch("https://www.rbi.org.in/", {
    cache: "no-store",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });
  if (!res.ok) return null;
  const html = await res.text();
  const stripped = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
  // The RBI homepage widget reads e.g.  "Policy Repo Rate : 5.25%"
  const m = stripped.match(/Policy\s+Repo\s+Rate[^0-9%]{0,60}(\d{1,2}(?:\.\d{1,3})?)\s*%/i);
  if (!m) return null;
  const value = parseFloat(m[1]).toFixed(2);
  const asAt = stripped.match(/as\s+at\s+([^A-Za-z]*[apAP][mM][^,]{0,40}\d{4})/);
  const asOf = asAt ? `RBI homepage · ${asAt[1].trim()}` : `RBI homepage · ${new Date().toISOString().slice(0, 10)}`;
  return {
    value,
    asOf,
    note:
      "Official Policy Repo Rate from the RBI homepage 'Current Rates' section. The MPC reviews this rate bi-monthly under Section 45ZB of the RBI Act, 1934.",
  };
}

// --- CSV helpers ------------------------------------------------------------

function parseCsvRows(csv: string): Array<{ date: string; value: number }> {
  const lines = csv.trim().split(/\r?\n/);
  const out: Array<{ date: string; value: number }> = [];
  for (let i = 1; i < lines.length; i++) {
    const [date, rawVal] = lines[i].split(",");
    if (!date || !rawVal || rawVal === "." ) continue;
    const v = parseFloat(rawVal);
    if (!Number.isNaN(v)) out.push({ date, value: v });
  }
  return out;
}

function lastNumericCsvRow(csv: string): { date: string; value: number } | null {
  const rows = parseCsvRows(csv);
  return rows.length ? rows[rows.length - 1] : null;
}
