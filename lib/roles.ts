/**
 * The portfolios of the committee, from the SMPC Operational Framework & Role
 * Assignment Guide. Each batch fills six of them. A role carries its own description, so when people
 * swap roles in the admin area the right text follows the role. Each saved role
 * change stores a copy of this text, so editing it here never rewrites history.
 */
export const ROLE_KEYS = [
  "governor",
  "deputy-governor",
  "chief-economist",
  "external-markets",
  "external-rural",
  "external-employment",
  "research-coordinator",
] as const;

export type RoleKey = (typeof ROLE_KEYS)[number];

/**
 * The six roles a new batch gets. "research-coordinator" is retired: only
 * batches that already have it, such as the founding one, keep using it.
 */
export const NEW_BATCH_ROLE_KEYS = [
  "governor",
  "deputy-governor",
  "chief-economist",
  "external-markets",
  "external-rural",
  "external-employment",
] as const satisfies readonly RoleKey[];

export type Role = {
  key: RoleKey;
  title: string;
  /** Shorter title used next to a member's vote in meeting records. */
  voteTitle: string;
  rbiEquivalent: string;
  focus: string;
  bio: string;
};

export const roles: Role[] = [
  {
    key: "governor",
    title: "Governor & Chairperson",
    voteTitle: "Governor",
    rbiEquivalent: "SMPC Chair",
    focus: "Policy direction, final vote, presiding authority",
    bio: "Chairs every SMPC meeting, synthesises member inputs into a coherent narrative, and delivers the opening Monetary Policy Statement. Casts the deciding vote in case of a tie.",
  },
  {
    key: "deputy-governor",
    title: "Deputy Governor: Monetary Policy",
    voteTitle: "Deputy Governor",
    rbiEquivalent: "SMPC Deputy Governor",
    focus: "Monetary transmission, liquidity, banking system",
    bio: "Tracks LAF operations, CRR/SLR changes, MCLR/EBLR, and bank credit growth. Presents the case for a cut, hold or hike from the banking system's vantage point in every SMPC cycle.",
  },
  {
    key: "chief-economist",
    title: "Chief Economist",
    voteTitle: "Chief Economist",
    rbiEquivalent: "External SMPC Member",
    focus: "GDP, inflation forecasting, macro modelling",
    bio: "Builds the SMPC macroeconomic dashboard (CPI, WPI, GDP, IIP, PMI and trade) and presents an 8 to 10 minute inflation forecast with baseline and risk scenarios at every meeting.",
  },
  {
    key: "external-markets",
    title: "External Member: Markets & Financial Conditions",
    voteTitle: "External Member: Markets",
    rbiEquivalent: "External SMPC Member",
    focus: "Bond markets, forex, financial conditions",
    bio: "Tracks G-Sec yields, USD/INR, FII flows, FX reserves and the yield curve. Authors the SMPC Financial Conditions Report and presents the markets view at every cycle.",
  },
  {
    key: "external-rural",
    title: "External Member: Rural & Real Sector",
    voteTitle: "External Member: Rural",
    rbiEquivalent: "External SMPC Member",
    focus: "Agriculture, MSMEs, rural demand",
    bio: "Covers Kharif/Rabi sowing, MSPs, food inflation drivers, tractor and two-wheeler sales, GST collections and the MSME credit pulse. Represents the supply side at every SMPC table.",
  },
  {
    key: "external-employment",
    title: "External Member – Employment & Household Consumption",
    voteTitle: "External Member: Employment",
    rbiEquivalent: "External SMPC Member",
    focus: "Employment, wages, household income and consumption demand",
    bio: "Tracks jobs and unemployment data, rural and urban wage growth, household income and savings, and private consumption. Presents the household demand view at every SMPC cycle.",
  },
  {
    key: "research-coordinator",
    title: "Research & Data Coordinator",
    voteTitle: "Research & Data Coordinator",
    rbiEquivalent: "SMPC Research & Documentation",
    focus: "Data compilation, minutes, documentation",
    bio: "Compiles the SMPC Pre-Meeting Data Pack, circulates the agenda, records every member's vote, publishes the official minutes within T+3 days and the SMPC-vs-RBI comparison at T+7.",
  },
];

export function getRole(key: string): Role | undefined {
  return roles.find((r) => r.key === key);
}

/** The six roles a batch shares out: the ones its members hold now, in the usual order. */
export function batchRoleKeys(held: readonly string[]): RoleKey[] {
  const keys = ROLE_KEYS.filter((k) => held.includes(k));
  return keys.length === NEW_BATCH_ROLE_KEYS.length ? keys : [...NEW_BATCH_ROLE_KEYS];
}
