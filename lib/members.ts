import type { RoleKey } from "./roles";

/** A committee member as shown on the site, with the role they hold now. */
export type Member = {
  id?: number;
  name: string;
  photo: string;
  message?: string;
  linkedin?: string;
  roleKey: string;
  role: string;
  rbiEquivalent: string;
  focus: string;
  bio: string;
};

type FoundingMember = Pick<Member, "name" | "photo" | "message" | "linkedin"> & { role: RoleKey };

// The founding batch. Committees live in the database and are edited at /admin;
// this list is only the seed (npm run db:seed) and the read-only fallback when
// DATABASE_URL is not set.
export const foundingBatch = { label: "Founding batch (2026)", session: { year: 2026, month: 4 } };

export const foundingMembers: FoundingMember[] = [
  {
    name: "Vaishali Singh",
    photo: "/members/vaishali-singh.jpeg",
    role: "governor",
    message:
      "Our cycle prioritises credibility over comfort. Each rate call we make is published with the same transparency as the RBI's: minutes, vote tally, dissents and all. We are not here to predict the RBI; we are here to think like it.",
    linkedin: "https://www.linkedin.com/in/vaishalisingh1234",
  },
  {
    name: "Ananya Koshti",
    photo: "/members/ananya-koshti.jpeg",
    role: "deputy-governor",
    message:
      "Rate decisions only matter if they transmit. My focus this cycle: how fast deposit rates are repricing, and whether the LAF corridor is doing what we think it is.",
    linkedin: "https://www.linkedin.com/in/ananya-k03",
  },
  {
    name: "Rahul Yadav",
    photo: "/members/rahul-yadav.jpeg",
    role: "chief-economist",
    message:
      "Every forecast we publish is shown with its full assumption stack and a downside scenario. We will be wrong sometimes, but never lazy. The discipline is to ask not 'what is the print?' but 'why is the print?'.",
    linkedin: "https://www.linkedin.com/in/ryfin",
  },
  {
    name: "Vaibhav Avdhut",
    photo: "/members/vaibhav-avdhut.jpeg",
    role: "external-markets",
    message:
      "Rate decisions are only as good as their transmission, and transmission shows up first in the bond and FX markets. My weekly Financial Conditions Report tells us whether the market believes the stance, not just whether it agrees with it.",
    linkedin: "https://www.linkedin.com/in/vaibhav-avdhut",
  },
  {
    name: "Nitesh Patil",
    photo: "/members/nitesh-patil.jpeg",
    role: "external-rural",
    message:
      "India's monetary policy still rises and falls on the monsoon. Tracking sowing, MSP signals and the MSME credit pulse keeps the rural side of the economy in every rate debate, where it deserves to be.",
    linkedin: "https://www.linkedin.com/in/nitesh-patil-860675183",
  },
  {
    name: "Shivramana Dashman",
    photo: "/members/shivramana-dashman.jpeg",
    role: "research-coordinator",
    message:
      "Every vote we cast is on the record, with the reasoning attached. The minutes published at T+3 and the SMPC-vs-RBI comparison at T+7 are how we hold ourselves accountable to the community we are learning from.",
    linkedin: "https://www.linkedin.com/in/shivaraman-dashman-b0915417b",
  },
];
