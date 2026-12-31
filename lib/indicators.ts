export type IndicatorTrend = "up" | "down" | "flat";

// Server-side fetcher tags. `lib/fetchers.ts` knows how to run each one.
export type FetcherTag =
  | "frankfurter-usd-inr"
  | "frankfurter-dxy"
  | "treasury-10y"
  | "nyfed-effr"
  | "fred-DCOILBRENTEU"
  | "rbi-repo-rate"
  | "mospi-cpi"
  | "mospi-cpi-core"
  | "mospi-cpi-food"
  | "mospi-cpi-fuel"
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
  | "rbi-m3"
  | "rbi-tbill-91d"
  | "rbi-cpi-projection"
  | "rbi-gdp-projection"
  | "rbi-gnpa"
  | "rbi-corporate-sales"
  | "rbi-current-account"
  | "rbi-household-expectations"
  | "nsdl-fpi"
  | "pib-trade-deficit"
  | "pib-kharif-area"
  | "pib-monsoon-forecast";

// Worked out from other cards after the fetchers have run. `lib/computed-indicators.ts` has the formulas.
export type ComputedTag = "computed-real-rate" | "computed-wacr-spread" | "computed-term-spread";

// The headings of the board, in display order.
export const categories = [
  "Policy rates & liquidity",
  "Inflation",
  "Growth & activity",
  "Money & credit",
  "Markets & external sector",
  "Monsoon & agriculture",
  "Global",
  "Projections",
  "Financial stability",
] as const;
export type Category = (typeof categories)[number];

/** Shown as large cards above the groups. The rest of the board is compact rows. */
export const headlineIds: readonly string[] = [
  "repo-rate", "cpi", "core-cpi", "gdp", "gsec-10y", "usd-inr", "fx-reserves", "laf",
];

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
  category: Category;
  unit?: string;
  source: string;
  sourceUrl: string;
  loggedBy: string;
  description: string;
  fetcher?: FetcherTag | ComputedTag;
  frequency: Frequency;
};

// Static metadata only. Values and history live in the database
// (indicator_entries, see lib/history.ts). data/history.json is the seed and
// the read-only fallback when DATABASE_URL is not set.
export const indicators: Indicator[] = [
  // Policy rates & liquidity
  {
    id: "repo-rate",
    label: "Policy Repo Rate",
    category: "Policy rates & liquidity",
    unit: "%",
    source: "RBI Current Rates",
    sourceUrl: "https://www.rbi.org.in/current-rates",
    loggedBy: "Deputy Governor",
    description:
      "The rate at which the RBI lends short-term funds to commercial banks. Set by the MPC bi-monthly and published on the RBI's official Current Rates page.",
    fetcher: "rbi-repo-rate",
    frequency: "bi-monthly",
  },
  {
    id: "laf",
    label: "LAF Net Position",
    category: "Policy rates & liquidity",
    unit: "L Cr",
    source: "RBI Money Market Operations",
    sourceUrl: "https://www.rbi.org.in/press-releases?q=Money+Market+Operations",
    loggedBy: "Deputy Governor",
    description:
      "Net liquidity absorbed / injected by the RBI under the Liquidity Adjustment Facility, including outstanding operations. Negative = banking system in deficit.",
    fetcher: "rbi-laf",
    frequency: "daily",
  },
  {
    id: "wacr",
    label: "Weighted Average Call Rate (WACR)",
    category: "Policy rates & liquidity",
    unit: "%",
    source: "RBI Money Market Operations",
    sourceUrl: "https://www.rbi.org.in/press-releases?q=Money+Market+Operations",
    loggedBy: "Deputy Governor",
    description:
      "Weighted average rate at which banks borrow overnight in the call money market. RBI's operating target, anchored within the LAF corridor.",
    fetcher: "rbi-wacr",
    frequency: "daily",
  },
  {
    id: "wacr-spread",
    label: "WACR - Repo Spread",
    category: "Policy rates & liquidity",
    unit: "bps",
    source: "Computed from the call rate and the repo rate",
    sourceUrl: "https://www.rbi.org.in/press-releases?q=Money+Market+Operations",
    loggedBy: "Deputy Governor",
    description:
      "Weighted average call rate minus the policy repo rate, in basis points. Near zero means money market rates follow the policy rate; well below zero means surplus liquidity is keeping them lower.",
    fetcher: "computed-wacr-spread",
    frequency: "daily",
  },
  {
    id: "crr",
    label: "Cash Reserve Ratio (CRR)",
    category: "Policy rates & liquidity",
    unit: "%",
    source: "RBI Homepage Policy Rates",
    sourceUrl: "https://www.rbi.org.in/current-rates",
    loggedBy: "Deputy Governor",
    description:
      "Share of net demand and time liabilities (NDTL) that banks must park as reserves with the RBI. A direct lever on durable system liquidity; changed infrequently.",
    fetcher: "rbi-crr",
    frequency: "as-released",
  },
  {
    id: "slr",
    label: "Statutory Liquidity Ratio (SLR)",
    category: "Policy rates & liquidity",
    unit: "%",
    source: "RBI Homepage Policy Rates",
    sourceUrl: "https://www.rbi.org.in/current-rates",
    loggedBy: "Deputy Governor",
    description:
      "Minimum share of NDTL banks must hold in liquid assets, mainly government securities. Anchors structural demand for G-Secs; changed infrequently.",
    fetcher: "rbi-slr",
    frequency: "as-released",
  },
  {
    id: "tbill-91d",
    label: "91-Day Treasury Bill Yield",
    category: "Policy rates & liquidity",
    unit: "%",
    source: "RBI Current Rates",
    sourceUrl: "https://www.rbi.org.in/current-rates",
    loggedBy: "Markets",
    description:
      "Cut-off yield on three-month government debt at the RBI's weekly auction. Shows where the market expects short-term rates to be.",
    fetcher: "rbi-tbill-91d",
    frequency: "weekly",
  },
  {
    id: "real-rate",
    label: "Real Policy Rate (Repo - CPI)",
    category: "Policy rates & liquidity",
    unit: "%",
    source: "Computed from the repo rate and headline CPI",
    sourceUrl: "https://esankhyiki.mospi.gov.in/",
    loggedBy: "Chief Economist",
    description:
      "The policy repo rate minus the latest headline CPI inflation. A simple measure of how tight policy is once inflation is taken out.",
    fetcher: "computed-real-rate",
    frequency: "monthly",
  },
  {
    id: "term-spread",
    label: "Term Spread (10Y G-Sec - Repo)",
    category: "Policy rates & liquidity",
    unit: "bps",
    source: "Computed from the 10-year yield and the repo rate",
    sourceUrl: "https://www.rbi.org.in/current-rates",
    loggedBy: "Markets",
    description:
      "10-year government bond yield minus the policy repo rate, in basis points. Reflects what the bond market expects for growth, inflation and rates.",
    fetcher: "computed-term-spread",
    frequency: "daily",
  },
  // Inflation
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
    label: "Core CPI Inflation (ex Food & Fuel)",
    category: "Inflation",
    unit: "%",
    source: "Computed from MoSPI eSankhyiki (CPI, base 2024)",
    sourceUrl: "https://esankhyiki.mospi.gov.in/",
    loggedBy: "Chief Economist",
    description:
      "Year-on-year CPI inflation without food and beverages, household fuel, and petrol and diesel. MoSPI publishes no core figure, so it is computed from the official indices and weights. Entries logged before it became automatic may use a slightly different definition.",
    fetcher: "mospi-cpi-core",
    frequency: "monthly",
  },
  {
    id: "food-inflation",
    label: "Food Inflation (YoY)",
    category: "Inflation",
    unit: "%",
    source: "MoSPI eSankhyiki (CPI, base 2024)",
    sourceUrl: "https://esankhyiki.mospi.gov.in/",
    loggedBy: "Chief Economist",
    description:
      "Year-on-year change in the food group of the All-India CPI. Volatile and mostly driven by supply, but it shapes what households expect.",
    fetcher: "mospi-cpi-food",
    frequency: "monthly",
  },
  {
    id: "fuel-inflation",
    label: "Fuel Inflation (YoY)",
    category: "Inflation",
    unit: "%",
    source: "MoSPI eSankhyiki (CPI, base 2024)",
    sourceUrl: "https://esankhyiki.mospi.gov.in/",
    loggedBy: "Chief Economist",
    description:
      "Year-on-year change in the electricity, gas and other household fuels group of the All-India CPI. Petrol and diesel are counted under transport.",
    fetcher: "mospi-cpi-fuel",
    frequency: "monthly",
  },
  {
    id: "inflation-expectations",
    label: "Household Inflation Expectations (1 Year Ahead)",
    category: "Inflation",
    unit: "%",
    source: "RBI Inflation Expectations Survey of Households",
    sourceUrl: "https://www.rbi.org.in/publications/inflation-expectations-survey-households-bi-monthly",
    loggedBy: "Chief Economist",
    description:
      "Median inflation that urban households expect a year from now, from the RBI's survey released with each MPC decision. The level runs above actual inflation, so watch the direction.",
    fetcher: "rbi-household-expectations",
    frequency: "bi-monthly",
  },
  // Growth & activity
  {
    id: "gdp",
    label: "Real GDP Growth (YoY)",
    category: "Growth & activity",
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
    label: "Industrial Production (IIP, YoY)",
    category: "Growth & activity",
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
    id: "pmi-mfg",
    label: "Manufacturing PMI (HSBC India)",
    category: "Growth & activity",
    source: "HSBC India PMI (S&P Global)",
    sourceUrl: "https://www.pmi.spglobal.com/",
    loggedBy: "Chief Economist",
    description:
      "HSBC India Manufacturing Purchasing Managers' Index, compiled by S&P Global. Reading >50 = expansion, <50 = contraction. Monthly release on the 1st-2nd business day.",
    frequency: "monthly",
  },
  {
    id: "corporate-sales",
    label: "Corporate Sales Growth (YoY)",
    category: "Growth & activity",
    unit: "%",
    source: "RBI, private corporate business sector release",
    sourceUrl: "https://www.rbi.org.in/press-releases?q=Performance+of+Private+Corporate+Business+Sector",
    loggedBy: "Chief Economist",
    description:
      "Year-on-year growth in the sales of listed private non-financial companies, published by the RBI about two months after each quarter.",
    fetcher: "rbi-corporate-sales",
    frequency: "quarterly",
  },
  {
    id: "corporate-profit",
    label: "Corporate Operating Profit Growth (YoY)",
    category: "Growth & activity",
    unit: "%",
    source: "RBI Database on Indian Economy, Corporate Sector",
    sourceUrl: "https://data.rbi.org.in/",
    loggedBy: "Chief Economist",
    description:
      "Year-on-year growth in the operating profit of listed private non-financial companies. The RBI's press release gives it only by sector, so the total is logged from its database.",
    frequency: "quarterly",
  },
  // Money & credit
  {
    id: "credit",
    label: "Bank Credit Growth (YoY)",
    category: "Money & credit",
    unit: "%",
    source: "RBI Weekly Statistical Supplement",
    sourceUrl: "https://www.rbi.org.in/press-releases?q=Weekly+Statistical+Supplement",
    loggedBy: "Deputy Governor",
    description:
      "Year-on-year growth in non-food bank credit, from the RBI's Weekly Statistical Supplement.",
    fetcher: "rbi-credit",
    frequency: "fortnightly",
  },
  {
    id: "m3-broad",
    label: "Broad Money (M3) Growth (YoY)",
    category: "Money & credit",
    unit: "%",
    source: "RBI Weekly Statistical Supplement",
    sourceUrl: "https://www.rbi.org.in/press-releases?q=Weekly+Statistical+Supplement",
    loggedBy: "Chief Economist",
    description:
      "Year-on-year growth in M3 (currency + demand deposits + time deposits + other deposits with RBI). Published fortnightly by RBI. The broadest measure of monetary aggregates.",
    fetcher: "rbi-m3",
    frequency: "fortnightly",
  },
  // Markets & external sector
  {
    id: "gsec-10y",
    label: "10-Year G-Sec Yield",
    category: "Markets & external sector",
    unit: "%",
    source: "RBI Current Rates",
    sourceUrl: "https://www.rbi.org.in/current-rates",
    loggedBy: "Markets",
    description:
      "Benchmark 10-year government bond yield. Reflects the market's view on rates, inflation and fiscal supply.",
    fetcher: "rbi-gsec-10y",
    frequency: "daily",
  },
  {
    id: "usd-inr",
    label: "USD/INR Exchange Rate",
    category: "Markets & external sector",
    source: "ECB reference rate via Frankfurter.app",
    sourceUrl: "https://www.frankfurter.app/",
    loggedBy: "Markets",
    description:
      "Indian rupee against the US dollar, tracked from the official ECB reference-rate feed via Frankfurter.app for live market movement.",
    fetcher: "frankfurter-usd-inr",
    frequency: "live",
  },
  {
    id: "fii",
    label: "Net FPI Flows (Equity + Debt)",
    category: "Markets & external sector",
    unit: "₹ Cr",
    source: "NSDL, FPI net investment",
    sourceUrl: "https://www.fpi.nsdl.co.in/web/Reports/Yearwise.aspx?RptType=6",
    loggedBy: "Markets",
    description:
      "Net monthly Foreign Portfolio Investment across both the equity and debt segments. Equity and debt frequently move in opposite directions — debt inflows more than offset equity selling in June 2026 — so an equity-only read can invert the sign of the true external portfolio flow. Entries from June 2026 onward are on the combined basis; earlier entries in the log are equity-only and are labelled as such.",
    fetcher: "nsdl-fpi",
    frequency: "monthly",
  },
  {
    id: "fx-reserves",
    label: "Foreign Exchange Reserves",
    category: "Markets & external sector",
    unit: "$B",
    source: "RBI Weekly Statistical Supplement",
    sourceUrl: "https://www.rbi.org.in/press-releases?q=Weekly+Statistical+Supplement",
    loggedBy: "Markets",
    description:
      "RBI's headline foreign currency reserves, published every Friday in the WSS.",
    fetcher: "rbi-fx-reserves",
    frequency: "weekly",
  },
  {
    id: "trade-deficit",
    label: "Merchandise Trade Deficit",
    category: "Markets & external sector",
    unit: "$B",
    source: "Commerce Ministry release (PIB)",
    sourceUrl: "https://www.pib.gov.in/allRel.aspx?reg=3&lang=1",
    loggedBy: "Markets",
    description:
      "Monthly merchandise trade deficit (imports minus exports), from the Commerce Ministry's release around the 15th of each month. The latest month is provisional and gets revised.",
    fetcher: "pib-trade-deficit",
    frequency: "monthly",
  },
  {
    id: "current-account",
    label: "Current Account Balance (% of GDP)",
    category: "Markets & external sector",
    unit: "%",
    source: "RBI Balance of Payments release",
    sourceUrl: "https://www.rbi.org.in/press-releases?q=Balance+of+Payments+during",
    loggedBy: "Markets",
    description:
      "India's quarterly current account balance as a share of GDP. Negative means a deficit that has to be financed by capital inflows or reserves.",
    fetcher: "rbi-current-account",
    frequency: "quarterly",
  },
  // Monsoon & agriculture
  {
    id: "monsoon",
    label: "IMD Monsoon Forecast (% of LPA)",
    category: "Monsoon & agriculture",
    unit: "% of LPA",
    source: "India Meteorological Department (PIB)",
    sourceUrl: "https://www.pib.gov.in/allRel.aspx?reg=3&lang=1",
    loggedBy: "Rural Sector",
    description:
      "IMD's long-range forecast for the southwest monsoon, as a percentage of the long-period average. Fetched from April to June, when the seasonal forecasts come out. Later outlooks and the season's actual rainfall are logged by hand.",
    fetcher: "pib-monsoon-forecast",
    frequency: "as-released",
  },
  {
    id: "reservoir-storage",
    label: "Reservoir Live Storage (% of Capacity)",
    category: "Monsoon & agriculture",
    unit: "% of capacity",
    source: "CWC Reservoir Storage Bulletin",
    sourceUrl: "https://rsms.cwc.gov.in/frameWork/web/public-dashboard",
    loggedBy: "Rural Sector",
    description:
      "Live storage in India's 166 major reservoirs, expressed as a percentage of total live capacity. Published weekly by the Central Water Commission (Ministry of Jal Shakti).",
    frequency: "weekly",
  },
  {
    id: "kharif-sowing",
    label: "Kharif Sowing Area",
    category: "Monsoon & agriculture",
    unit: "lakh ha",
    source: "Agriculture Ministry weekly report (PIB)",
    sourceUrl: "https://www.pib.gov.in/allRel.aspx?reg=3&lang=1",
    loggedBy: "Rural Sector",
    description:
      "Cumulative area sown under Kharif crops (rice, pulses, oilseeds, cotton, sugarcane and others). Fetched weekly from July to October; the season's final figure then stays on the card.",
    fetcher: "pib-kharif-area",
    frequency: "weekly",
  },
  // Global
  {
    id: "us-10y",
    label: "US 10-Year Treasury Yield",
    category: "Global",
    unit: "%",
    source: "US Treasury, daily par yield curve",
    sourceUrl: "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve",
    loggedBy: "Chief Economist",
    description:
      "Constant-maturity 10-Year US Treasury yield. The global risk-free benchmark; anchors EM term premia and FII bond flows into India.",
    fetcher: "treasury-10y",
    frequency: "daily",
  },
  {
    id: "fed-funds",
    label: "US Fed Funds Rate",
    category: "Global",
    unit: "%",
    source: "Federal Reserve Bank of New York, EFFR",
    sourceUrl: "https://www.newyorkfed.org/markets/reference-rates/effr",
    loggedBy: "Chief Economist",
    description:
      "The effective US federal funds rate. The gap to India's repo rate affects capital flows and the rupee.",
    fetcher: "nyfed-effr",
    frequency: "daily",
  },
  {
    id: "dxy",
    label: "US Dollar Index (DXY)",
    category: "Global",
    source: "Computed from ECB reference rates via Frankfurter.app",
    sourceUrl: "https://www.frankfurter.app/",
    loggedBy: "Markets",
    description:
      "The US dollar against six major currencies, computed with ICE's published formula. A stronger dollar usually puts pressure on the rupee and other emerging market currencies.",
    fetcher: "frankfurter-dxy",
    frequency: "daily",
  },
  {
    id: "brent",
    label: "Brent Crude Oil Price",
    category: "Global",
    unit: "$/bbl",
    source: "FRED (US EIA) — DCOILBRENTEU",
    sourceUrl: "https://fred.stlouisfed.org/series/DCOILBRENTEU",
    loggedBy: "Markets",
    description:
      "Spot price of Brent crude. India imports most of its oil, so this feeds into inflation, the trade deficit and the rupee. FRED posts it a few days late.",
    fetcher: "fred-DCOILBRENTEU",
    frequency: "daily",
  },
  {
    id: "india-vix",
    label: "India VIX (Volatility Index)",
    category: "Global",
    source: "NSE India",
    sourceUrl: "https://www.nseindia.com/reports-indices-historical-vix",
    loggedBy: "Markets",
    description:
      "The stock market volatility that Nifty options imply for the next 30 days. A jump signals stress in domestic markets.",
    frequency: "weekly",
  },
  // Projections
  {
    id: "imf-gdp-fcst",
    label: "IMF India GDP Growth Forecast",
    category: "Projections",
    unit: "%",
    source: "IMF World Economic Outlook",
    sourceUrl: "https://www.imf.org/external/datamapper/NGDP_RPCH@WEO/IND",
    loggedBy: "Chief Economist",
    description:
      "IMF's projection of India's real GDP growth from the latest World Economic Outlook (WEO) round. A cross-check against the RBI's domestic projection.",
    fetcher: "imf-gdp-forecast",
    frequency: "as-released",
  },
  {
    id: "rbi-cpi-projection",
    label: "RBI CPI Inflation Projection (Current FY)",
    category: "Projections",
    unit: "%",
    source: "RBI MPC resolution",
    sourceUrl: "https://www.rbi.org.in/press-releases?q=Resolution+of+the+Monetary+Policy+Committee",
    loggedBy: "Chief Economist",
    description:
      "The RBI's own projection of average CPI inflation for the financial year, updated at each MPC meeting.",
    fetcher: "rbi-cpi-projection",
    frequency: "bi-monthly",
  },
  {
    id: "rbi-gdp-projection",
    label: "RBI GDP Growth Projection (Current FY)",
    category: "Projections",
    unit: "%",
    source: "RBI MPC resolution",
    sourceUrl: "https://www.rbi.org.in/press-releases?q=Resolution+of+the+Monetary+Policy+Committee",
    loggedBy: "Chief Economist",
    description:
      "The RBI's own projection of real GDP growth for the financial year, updated at each MPC meeting.",
    fetcher: "rbi-gdp-projection",
    frequency: "bi-monthly",
  },
  // Financial stability
  {
    id: "financial-stability",
    label: "Gross NPA Ratio (Scheduled Commercial Banks)",
    category: "Financial stability",
    unit: "%",
    source: "RBI Governor's Statement",
    sourceUrl: "https://www.rbi.org.in/press-releases?q=Governor%E2%80%99s+Statement",
    loggedBy: "Deputy Governor",
    description:
      "Gross non-performing assets of scheduled commercial banks as a share of gross advances, the headline measure of asset quality. The RBI Governor's Statement quotes the latest quarter at most MPC meetings. Earlier entries come from the half-yearly Financial Stability Report.",
    fetcher: "rbi-gnpa",
    frequency: "quarterly",
  },
];
