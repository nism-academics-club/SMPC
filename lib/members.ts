export type Member = {
  name: string;
  photo: string;
  role: string;
  rbiEquivalent: string;
  focus: string;
  bio: string;
  message?: string;
  linkedin?: string;
};

// Roles are taken from the SMPC Operational Framework & Role Assignment Guide.
// To re-assign a person to a different role, just swap the `name`/`photo` fields
// between members. Everything else (cards, bios, headings) updates automatically.
export const members: Member[] = [
  {
    name: "Vaishali Singh",
    photo: "/members/vaishali-singh.jpeg",
    role: "Governor & Chairperson",
    rbiEquivalent: "SMPC Chair",
    focus: "Policy direction, final vote, presiding authority",
    bio: "Chairs every SMPC meeting, synthesises member inputs into a coherent narrative, and delivers the opening Monetary Policy Statement. Casts the deciding vote in case of a tie.",
    message:
      "Our cycle prioritises credibility over comfort. Each rate call we make is published with the same transparency as the RBI's: minutes, vote tally, dissents and all. We are not here to predict the RBI; we are here to think like it.",
    linkedin: "https://www.linkedin.com/in/vaishalisingh1234",
  },
  {
    name: "Ananya Koshti",
    photo: "/members/ananya-koshti.jpeg",
    role: "Deputy Governor: Monetary Policy",
    rbiEquivalent: "SMPC Deputy Governor",
    focus: "Monetary transmission, liquidity, banking system",
    bio: "Tracks LAF operations, CRR/SLR changes, MCLR/EBLR, and bank credit growth. Presents the case for a cut, hold or hike from the banking system's vantage point in every SMPC cycle.",
    message:
      "Rate decisions only matter if they transmit. My focus this cycle: how fast deposit rates are repricing, and whether the LAF corridor is doing what we think it is.",
    linkedin: "https://www.linkedin.com/in/ananya-k03",
  },
  {
    name: "Rahul Yadav",
    photo: "/members/rahul-yadav.jpeg",
    role: "Chief Economist",
    rbiEquivalent: "External SMPC Member",
    focus: "GDP, inflation forecasting, macro modelling",
    bio: "Builds the SMPC macroeconomic dashboard (CPI, WPI, GDP, IIP, PMI and trade) and presents an 8 to 10 minute inflation forecast with baseline and risk scenarios at every meeting.",
    message:
      "Every forecast we publish is shown with its full assumption stack and a downside scenario. We will be wrong sometimes, but never lazy. The discipline is to ask not 'what is the print?' but 'why is the print?'.",
    linkedin: "https://www.linkedin.com/in/ryfin",
  },
  {
    name: "Vaibhav Avdhut",
    photo: "/members/vaibhav-avdhut.jpeg",
    role: "External Member: Markets & Financial Conditions",
    rbiEquivalent: "External SMPC Member",
    focus: "Bond markets, forex, financial conditions",
    bio: "Tracks G-Sec yields, USD/INR, FII flows, FX reserves and the yield curve. Authors the SMPC Financial Conditions Report and presents the markets view at every cycle.",
    message:
      "Rate decisions are only as good as their transmission, and transmission shows up first in the bond and FX markets. My weekly Financial Conditions Report tells us whether the market believes the stance, not just whether it agrees with it.",
    linkedin: "https://www.linkedin.com/in/vaibhav-avdhut",
  },
  {
    name: "Nitesh Patil",
    photo: "/members/nitesh-patil.jpeg",
    role: "External Member: Rural & Real Sector",
    rbiEquivalent: "External SMPC Member",
    focus: "Agriculture, MSMEs, rural demand",
    bio: "Covers Kharif/Rabi sowing, MSPs, food inflation drivers, tractor and two-wheeler sales, GST collections and the MSME credit pulse. Represents the supply side at every SMPC table.",
    message:
      "India's monetary policy still rises and falls on the monsoon. Tracking sowing, MSP signals and the MSME credit pulse keeps the rural side of the economy in every rate debate, where it deserves to be.",
    linkedin: "https://www.linkedin.com/in/nitesh-patil-860675183",
  },
  {
    name: "Shivramana Dashman",
    photo: "/members/shivramana-dashman.jpeg",
    role: "Research & Data Coordinator",
    rbiEquivalent: "SMPC Research & Documentation",
    focus: "Data compilation, minutes, documentation",
    bio: "Compiles the SMPC Pre-Meeting Data Pack, circulates the agenda, records every member's vote, publishes the official minutes within T+3 days and the SMPC-vs-RBI comparison at T+7.",
    message:
      "Every vote we cast is on the record, with the reasoning attached. The minutes published at T+3 and the SMPC-vs-RBI comparison at T+7 are how we hold ourselves accountable to the community we are learning from.",
    linkedin: "https://www.linkedin.com/in/shivaraman-dashman-b0915417b",
  },
];
