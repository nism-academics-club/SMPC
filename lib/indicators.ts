export type IndicatorTrend = "up" | "down" | "flat";

// Server-side fetcher tags. `lib/fetchers.ts` knows how to run each one.
export type FetcherTag =
  | "frankfurter-usd-inr"
  | "fred-FEDFUNDS"
  | "fred-IND-CPI"
  | "fred-DGS10"
  | "worldbank-IND-GDP"
  | "rbi-repo-rate"
  | "yahoo-NSEI"
  | "yahoo-BSESN";

// Cadence at which the underlying source actually publishes new data.
// The scheduler in lib/scheduler.ts maps each to a poll interval.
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

// Static metadata only. Latest value + history live in data/history.json
// and are appended to by the live scheduler (lib/scheduler.ts) on each
// indicator's published release cadence.
export const indicators: Indicator[] = [
  {
    id: "repo-rate",
    label: "Policy Repo Rate",
    category: "Policy",
    unit: "%",
    source: "RBI Current Rates / Official policy repo page",
    sourceUrl: "https://www.rbi.org.in/",
    loggedBy: "Deputy Governor: Ananya Koshti",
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
    source: "MoSPI CPI Press Release",
    sourceUrl: "https://www.mospi.gov.in/cpi",
    loggedBy: "Chief Economist: Rahul Yadav",
    description:
      "Year-on-year change in the All-India Consumer Price Index. This card follows the official MoSPI CPI release and the RBI's inflation target framework (4% ± 2%).",
    frequency: "monthly",
  },
  {
    id: "core-cpi",
    label: "Core CPI (ex food & fuel)",
    category: "Inflation",
    unit: "%",
    source: "MoSPI CPI release / official series",
    sourceUrl: "https://www.mospi.gov.in/cpi",
    loggedBy: "Chief Economist: Rahul Yadav",
    description:
      "Core CPI, excluding food and fuel, computed from the official MoSPI CPI release to isolate underlying inflation pressures.",
    frequency: "monthly",
  },
  {
    id: "gdp",
    label: "Real GDP Growth (YoY)",
    category: "Growth",
    unit: "%",
    source: "NSO National Accounts / MoSPI official release",
    sourceUrl: "https://www.mospi.gov.in/",
    loggedBy: "Chief Economist: Rahul Yadav",
    description:
      "Year-on-year real GDP growth from the official MoSPI/NSO national accounts releases, which are the primary source for India's quarterly GDP estimates.",
    frequency: "quarterly",
  },
  {
    id: "iip",
    label: "Industrial Production (IIP)",
    category: "Growth",
    unit: "%",
    source: "MoSPI IIP official release",
    sourceUrl: "https://www.mospi.gov.in/iip",
    loggedBy: "Chief Economist: Rahul Yadav",
    description:
      "Year-on-year growth in the Index of Industrial Production from the official MoSPI IIP release.",
    frequency: "monthly",
  },
  {
    id: "gsec-10y",
    label: "10Y G-Sec Yield",
    category: "Markets",
    unit: "%",
    source: "CCIL / FBIL",
    sourceUrl: "https://www.ccilindia.com/",
    loggedBy: "Markets: Vaibhav Avdhut",
    description:
      "Benchmark 10-year government bond yield. Reflects the market's view on rates, inflation and fiscal supply.",
    frequency: "daily",
  },
  {
    id: "usd-inr",
    label: "USD / INR",
    category: "Markets",
    source: "ECB reference rate via Frankfurter.app",
    sourceUrl: "https://www.frankfurter.app/",
    loggedBy: "Markets: Vaibhav Avdhut",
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
    sourceUrl:
      "https://www.rbi.org.in/Scripts/WSSViewDetail.aspx?TYPE=Section&PARAM1=2",
    loggedBy: "Markets: Vaibhav Avdhut",
    description:
      "RBI's headline foreign currency reserves, published every Friday in the WSS.",
    frequency: "weekly",
  },
  {
    id: "fii",
    label: "Net FPI Flows (Equity + Debt)",
    category: "Markets",
    unit: "₹ Cr",
    source: "NSDL FPI Data",
    sourceUrl: "https://www.fpi.nsdl.co.in/Reports/Yearwise.aspx?RptType=6",
    loggedBy: "Markets: Vaibhav Avdhut",
    description:
      "Net monthly Foreign Portfolio Investment across both the equity and debt segments. Equity and debt frequently move in opposite directions — debt inflows more than offset equity selling in June 2026 — so an equity-only read can invert the sign of the true external portfolio flow. Entries from June 2026 onward are on the combined basis; earlier entries in the log are equity-only and are labelled as such.",
    frequency: "monthly",
  },
  {
    id: "laf",
    label: "LAF Net Position",
    category: "Liquidity",
    unit: "L Cr",
    source: "RBI Press Release (LAF)",
    sourceUrl:
      "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=0",
    loggedBy: "Deputy Governor: Ananya Koshti",
    description:
      "Net liquidity absorbed / injected by the RBI under the Liquidity Adjustment Facility. Negative = banking system in deficit.",
    frequency: "daily",
  },
  {
    id: "credit",
    label: "Bank Credit Growth (YoY)",
    category: "Liquidity",
    unit: "%",
    source: "RBI Sectoral Deployment / WSS",
    sourceUrl:
      "https://www.rbi.org.in/Scripts/WSSViewDetail.aspx?TYPE=Section&PARAM1=2",
    loggedBy: "Deputy Governor: Ananya Koshti",
    description:
      "Year-on-year growth in non-food bank credit, from the RBI's Weekly Statistical Supplement.",
    frequency: "fortnightly",
  },
  {
    id: "monsoon",
    label: "IMD Monsoon Forecast",
    category: "Rural",
    unit: "% of LPA",
    source: "India Meteorological Department",
    sourceUrl: "https://mausam.imd.gov.in/",
    loggedBy: "Rural Sector: Nitesh Patil",
    description:
      "IMD's long-range forecast for the southwest monsoon, as a percentage of the long-period average.",
    frequency: "as-released",
  },
  {
    id: "wacr",
    label: "Weighted Avg Call Money Rate",
    category: "Liquidity",
    unit: "%",
    source: "CCIL India (Money Market)",
    sourceUrl: "https://www.ccilindia.com/",
    loggedBy: "Deputy Governor: Ananya Koshti",
    description:
      "Weighted average rate at which banks borrow overnight in the call money market. RBI's operating target, anchored within the LAF corridor.",
    frequency: "daily",
  },
  {
    id: "crr",
    label: "Cash Reserve Ratio (CRR)",
    category: "Liquidity",
    unit: "%",
    source: "RBI Homepage Policy Rates",
    sourceUrl: "https://www.rbi.org.in/",
    loggedBy: "Deputy Governor: Ananya Koshti",
    description:
      "Share of net demand and time liabilities (NDTL) that banks must park as reserves with the RBI. A direct lever on durable system liquidity; changed infrequently.",
    frequency: "as-released",
  },
  {
    id: "slr",
    label: "Statutory Liquidity Ratio (SLR)",
    category: "Liquidity",
    unit: "%",
    source: "RBI Homepage Policy Rates",
    sourceUrl: "https://www.rbi.org.in/",
    loggedBy: "Deputy Governor: Ananya Koshti",
    description:
      "Minimum share of NDTL banks must hold in liquid assets, mainly government securities. Anchors structural demand for G-Secs; changed infrequently.",
    frequency: "as-released",
  },
  {
    id: "trade-deficit",
    label: "Merchandise Trade Deficit",
    category: "External",
    unit: "$B",
    source: "DGFT / Ministry of Commerce",
    sourceUrl: "https://www.dgft.gov.in/CP/?opt=trade-statistics",
    loggedBy: "Markets: Vaibhav Avdhut",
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
    loggedBy: "Rural Sector: Nitesh Patil",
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
    loggedBy: "Chief Economist: Rahul Yadav",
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
    loggedBy: "Rural Sector: Nitesh Patil",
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
    loggedBy: "Chief Economist: Rahul Yadav",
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
    source: "IMF World Economic Outlook (IMF Data)",
    sourceUrl: "https://data.imf.org/en",
    loggedBy: "Chief Economist: Rahul Yadav",
    description:
      "IMF's projection of India's real GDP growth from the latest World Economic Outlook (WEO) round. A cross-check against the RBI's domestic projection.",
    frequency: "as-released",
  },
  {
    id: "m3-broad",
    label: "Broad Money (M3) YoY",
    category: "Liquidity",
    unit: "%",
    source: "RBI DBIE (Money Supply)",
    sourceUrl: "https://data.rbi.org.in/DBIE/",
    loggedBy: "Chief Economist: Rahul Yadav",
    description:
      "Year-on-year growth in M3 (currency + demand deposits + time deposits + other deposits with RBI). Published fortnightly by RBI. The broadest measure of monetary aggregates.",
    frequency: "fortnightly",
  },
  {
    id: "financial-stability",
    label: "Financial Stability (GNPA)",
    category: "Stability",
    unit: "%",
    source: "RBI Financial Stability Report",
    sourceUrl: "https://www.rbi.org.in/Scripts/FsReports.aspx",
    loggedBy: "Deputy Governor: Ananya Koshti",
    description:
      "Gross non-performing assets of scheduled commercial banks as a share of gross advances, the headline asset-quality gauge from the RBI's semi-annual Financial Stability Report (June and December). The card note carries the wider FSR read: slippage, sectoral concentration, profitability, stress-test outcomes and the vulnerabilities flagged for the cycle ahead.",
    frequency: "as-released",
  },
];
