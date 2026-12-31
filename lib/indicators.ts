export type IndicatorTrend = "up" | "down" | "flat";

// Server-side fetcher tags. `lib/fetchers.ts` knows how to run each one.
export type FetcherTag =
  | "frankfurter-usd-inr"
  | "fred-DGS10"
  | "rbi-repo-rate"
  | "mospi-cpi"
  | "mospi-iip"
  | "mospi-gdp"
  | "imf-gdp-forecast"
  | "rbi-crr"
  | "rbi-slr"
  | "rbi-gsec-10y"
  | "rbi-laf"
  | "rbi-wacr"
  | "rbi-fx-reserves"
  | "rbi-credit"
  | "rbi-m3";

// Cadence at which the underlying source actually publishes new data.
// Shown on each card; automatic cards are refreshed by the /api/refresh cron job.
export type Frequency =
  | "live"          // intraday / continuous (markets, FX during trading)
  | "daily"         // once per business day
  | "weekly"        // weekly bulletin
  | "fortnightly"   // every 2 weeks
  | "monthly"       // monthly print
  | "bi-monthly"    // every 2 months (RBI MPC)
  | "quarterly"     // quarterly print
  | "as-released";  // event-driven, irregular

export type Indicator = {
  id: string;
  label: string;
  category:
    | "Inflation"
    | "Policy"
    | "Growth"
    | "Markets"
    | "Liquidity"
    | "External"
    | "Rural"
    | "Stability";
  unit?: string;
  source: string;
  sourceUrl: string;
  loggedBy: string;
  description: string;
  fetcher?: FetcherTag;
  frequency: Frequency;
};

// Static metadata only. Values and history live in the database
// (indicator_entries, see lib/history.ts). data/history.json is the seed and
// the read-only fallback when DATABASE_URL is not set.
export const indicators: Indicator[] = [
  {
    id: "repo-rate",
    label: "Policy Repo Rate",
    category: "Policy",
    unit: "%",
    source: "RBI Current Rates / Official policy repo page",
    sourceUrl: "https://www.rbi.org.in/",
    loggedBy: "Deputy Governor",
    description:
      "The rate at which the RBI lends short-term funds to commercial banks. Set by the MPC bi-monthly and published on the RBI's official Current Rates page.",
    fetcher: "rbi-repo-rate",
    frequency: "bi-monthly",
  },
  {
    id: "cpi",
    label: "Headline CPI Inflation (YoY)",
    category: "Inflation",
    unit: "%",
    source: "MoSPI eSankhyiki (CPI, base 2024)",
    sourceUrl: "https://esankhyiki.mospi.gov.in/",
    loggedBy: "Chief Economist",
    description:
      "Year-on-year change in the All-India Consumer Price Index. This card follows the official MoSPI CPI release and the RBI's inflation target framework (4% ± 2%).",
    fetcher: "mospi-cpi",
    frequency: "monthly",
  },
  {
    id: "core-cpi",
    label: "Core CPI (ex food & fuel)",
    category: "Inflation",
    unit: "%",
    source: "MoSPI CPI release / official series",
    sourceUrl: "https://www.mospi.gov.in/cpi",
    loggedBy: "Chief Economist",
    description:
      "Core CPI, excluding food and fuel, computed from the official MoSPI CPI release to isolate underlying inflation pressures.",
    frequency: "monthly",
  },
  {
    id: "gdp",
    label: "Real GDP Growth (YoY)",
    category: "Growth",
    unit: "%",
    source: "MoSPI eSankhyiki (National Accounts, base 2022-23)",
    sourceUrl: "https://esankhyiki.mospi.gov.in/",
    loggedBy: "Chief Economist",
    description:
      "Year-on-year real GDP growth in the latest quarter, from the official MoSPI/NSO national accounts. Some earlier entries in the log are annual estimates or RBI projections and are labelled as such.",
    fetcher: "mospi-gdp",
    frequency: "quarterly",
  },
  {
    id: "iip",
    label: "Industrial Production (IIP)",
    category: "Growth",
    unit: "%",
    source: "MoSPI eSankhyiki (IIP, base 2022-23)",
    sourceUrl: "https://esankhyiki.mospi.gov.in/",
    loggedBy: "Chief Economist",
    description:
      "Year-on-year growth in the Index of Industrial Production from the official MoSPI IIP release.",
    fetcher: "mospi-iip",
    frequency: "monthly",
  },
  {
    id: "gsec-10y",
    label: "10Y G-Sec Yield",
    category: "Markets",
    unit: "%",
    source: "RBI Current Rates",
    sourceUrl: "https://www.rbi.org.in/",
    loggedBy: "Markets",
    description:
      "Benchmark 10-year government bond yield. Reflects the market's view on rates, inflation and fiscal supply.",
    fetcher: "rbi-gsec-10y",
    frequency: "daily",
  },
  {
    id: "usd-inr",
    label: "USD / INR",
    category: "Markets",
    source: "ECB reference rate via Frankfurter.app",
    sourceUrl: "https://www.frankfurter.app/",
    loggedBy: "Markets",
    description:
      "Indian rupee against the US dollar, tracked from the official ECB reference-rate feed via Frankfurter.app for live market movement.",
    fetcher: "frankfurter-usd-inr",
    frequency: "live",
  },
  {
    id: "fx-reserves",
    label: "FX Reserves",
    category: "External",
    unit: "$B",
    source: "RBI Weekly Statistical Supplement",
    sourceUrl: "https://www.rbi.org.in/Scripts/BS_viewWssExtract.aspx",
    loggedBy: "Markets",
    description:
      "RBI's headline foreign currency reserves, published every Friday in the WSS.",
    fetcher: "rbi-fx-reserves",
    frequency: "weekly",
  },
  {
    id: "fii",
    label: "Net FPI Flows (Equity + Debt)",
    category: "Markets",
    unit: "₹ Cr",
    source: "NSDL FPI Data",
    sourceUrl: "https://www.fpi.nsdl.co.in/Reports/Yearwise.aspx?RptType=6",
    loggedBy: "Markets",
    description:
      "Net monthly Foreign Portfolio Investment across both the equity and debt segments. Equity and debt frequently move in opposite directions — debt inflows more than offset equity selling in June 2026 — so an equity-only read can invert the sign of the true external portfolio flow. Entries from June 2026 onward are on the combined basis; earlier entries in the log are equity-only and are labelled as such.",
    frequency: "monthly",
  },
  {
    id: "laf",
    label: "LAF Net Position",
    category: "Liquidity",
    unit: "L Cr",
    source: "RBI Money Market Operations",
    sourceUrl: "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx",
    loggedBy: "Deputy Governor",
    description:
      "Net liquidity absorbed / injected by the RBI under the Liquidity Adjustment Facility, including outstanding operations. Negative = banking system in deficit.",
    fetcher: "rbi-laf",
    frequency: "daily",
  },
  {
    id: "credit",
    label: "Bank Credit Growth (YoY)",
    category: "Liquidity",
    unit: "%",
    source: "RBI Weekly Statistical Supplement",
    sourceUrl: "https://www.rbi.org.in/Scripts/BS_viewWssExtract.aspx",
    loggedBy: "Deputy Governor",
    description:
      "Year-on-year growth in non-food bank credit, from the RBI's Weekly Statistical Supplement.",
    fetcher: "rbi-credit",
    frequency: "fortnightly",
  },
  {
    id: "monsoon",
    label: "IMD Monsoon Forecast",
    category: "Rural",
    unit: "% of LPA",
    source: "India Meteorological Department",
    sourceUrl: "https://mausam.imd.gov.in/",
    loggedBy: "Rural Sector",
    description:
      "IMD's long-range forecast for the southwest monsoon, as a percentage of the long-period average.",
    frequency: "as-released",
  },
  {
    id: "wacr",
    label: "Weighted Avg Call Money Rate",
    category: "Liquidity",
    unit: "%",
    source: "RBI Money Market Operations",
    sourceUrl: "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx",
    loggedBy: "Deputy Governor",
    description:
      "Weighted average rate at which banks borrow overnight in the call money market. RBI's operating target, anchored within the LAF corridor.",
    fetcher: "rbi-wacr",
    frequency: "daily",
  },
  {
    id: "crr",
    label: "Cash Reserve Ratio (CRR)",
    category: "Liquidity",
    unit: "%",
    source: "RBI Homepage Policy Rates",
    sourceUrl: "https://www.rbi.org.in/",
    loggedBy: "Deputy Governor",
    description:
      "Share of net demand and time liabilities (NDTL) that banks must park as reserves with the RBI. A direct lever on durable system liquidity; changed infrequently.",
    fetcher: "rbi-crr",
    frequency: "as-released",
  },
  {
    id: "slr",
    label: "Statutory Liquidity Ratio (SLR)",
    category: "Liquidity",
    unit: "%",
    source: "RBI Homepage Policy Rates",
    sourceUrl: "https://www.rbi.org.in/",
    loggedBy: "Deputy Governor",
    description:
      "Minimum share of NDTL banks must hold in liquid assets, mainly government securities. Anchors structural demand for G-Secs; changed infrequently.",
    fetcher: "rbi-slr",
    frequency: "as-released",
  },
  {
    id: "trade-deficit",
    label: "Merchandise Trade Deficit",
    category: "External",
    unit: "$B",
    source: "DGFT / Ministry of Commerce",
    sourceUrl: "https://www.dgft.gov.in/CP/?opt=trade-statistics",
    loggedBy: "Markets",
    description:
      "Monthly merchandise trade deficit (exports minus imports). Released by DGFT and the Ministry of Commerce around the 15th of each month.",
    frequency: "monthly",
  },
  {
    id: "reservoir-storage",
    label: "Reservoir Live Storage",
    category: "Rural",
    unit: "% of capacity",
    source: "CWC Reservoir Storage Bulletin",
    sourceUrl: "https://rsms.cwc.gov.in/frameWork/web/public-dashboard",
    loggedBy: "Rural Sector",
    description:
      "Live storage in India's 166 major reservoirs, expressed as a percentage of total live capacity. Published weekly by the Central Water Commission (Ministry of Jal Shakti).",
    frequency: "weekly",
  },
  {
    id: "pmi-mfg",
    label: "Manufacturing PMI",
    category: "Growth",
    source: "HSBC India PMI (S&P Global)",
    sourceUrl: "https://www.pmi.spglobal.com/",
    loggedBy: "Chief Economist",
    description:
      "HSBC India Manufacturing Purchasing Managers' Index, compiled by S&P Global. Reading >50 = expansion, <50 = contraction. Monthly release on the 1st-2nd business day.",
    frequency: "monthly",
  },
  {
    id: "kharif-sowing",
    label: "Kharif Sowing Area",
    category: "Rural",
    unit: "lakh ha",
    source: "Ministry of Agriculture & Farmers Welfare",
    sourceUrl: "https://agriwelfare.gov.in/",
    loggedBy: "Rural Sector",
    description:
      "Cumulative area sown under Kharif crops (rice, pulses, oilseeds, cotton, sugarcane, etc.). Released weekly by the Ministry of Agriculture during the June-September sowing window.",
    frequency: "weekly",
  },
  {
    id: "us-10y",
    label: "US 10Y Treasury Yield",
    category: "External",
    unit: "%",
    source: "FRED (St. Louis Fed) — DGS10",
    sourceUrl: "https://fred.stlouisfed.org/series/DGS10",
    loggedBy: "Chief Economist",
    description:
      "Constant-maturity 10-Year US Treasury yield. The global risk-free benchmark; anchors EM term premia and FII bond flows into India.",
    fetcher: "fred-DGS10",
    frequency: "daily",
  },
  {
    id: "imf-gdp-fcst",
    label: "IMF India GDP Forecast",
    category: "Growth",
    unit: "%",
    source: "IMF World Economic Outlook (DataMapper)",
    sourceUrl: "https://www.imf.org/external/datamapper/NGDP_RPCH@WEO/IND",
    loggedBy: "Chief Economist",
    description:
      "IMF's projection of India's real GDP growth from the latest World Economic Outlook (WEO) round. A cross-check against the RBI's domestic projection.",
    fetcher: "imf-gdp-forecast",
    frequency: "as-released",
  },
  {
    id: "m3-broad",
    label: "Broad Money (M3) YoY",
    category: "Liquidity",
    unit: "%",
    source: "RBI Weekly Statistical Supplement",
    sourceUrl: "https://www.rbi.org.in/Scripts/BS_viewWssExtract.aspx",
    loggedBy: "Chief Economist",
    description:
      "Year-on-year growth in M3 (currency + demand deposits + time deposits + other deposits with RBI). Published fortnightly by RBI. The broadest measure of monetary aggregates.",
    fetcher: "rbi-m3",
    frequency: "fortnightly",
  },
  {
    id: "financial-stability",
    label: "Financial Stability (GNPA)",
    category: "Stability",
    unit: "%",
    source: "RBI Financial Stability Report",
    sourceUrl: "https://www.rbi.org.in/Scripts/FsReports.aspx",
    loggedBy: "Deputy Governor",
    description:
      "Gross non-performing assets of scheduled commercial banks as a share of gross advances, the headline asset-quality gauge from the RBI's semi-annual Financial Stability Report (June and December). The card note carries the wider FSR read: slippage, sectoral concentration, profitability, stress-test outcomes and the vulnerabilities flagged for the cycle ahead.",
    frequency: "as-released",
  },
];
