export const DECISIONS = ["HOLD", "CUT", "HIKE"] as const;
export const STANCES = [
  "Accommodative",
  "Neutral",
  "Calibrated Tightening",
  "Withdrawal of Accommodation",
  "Restrictive",
  "Status Quo with Hawkish Watch",
] as const;
export const VOTES = ["Hold", "Cut", "Hike", "Abstain"] as const;
export const MEETING_STATUSES = ["completed", "upcoming"] as const;

export type MeetingDecision = (typeof DECISIONS)[number];
export type MeetingStance = (typeof STANCES)[number];
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export type MemberVote = {
  name: string;
  role: string;
  vote: (typeof VOTES)[number];
  statement: string;
};

export type DataPoint = {
  label: string;
  value: string;
  qualifier?: string;
};

/** An extra file attached to a meeting, such as a data pack or presentation. */
export type MeetingAttachment = { title: string; url: string };

export type Meeting = {
  number: number;
  date: string;             // ISO date or human-readable
  status: MeetingStatus;
  decision?: MeetingDecision;
  rate?: string;            // e.g. "5.25%"
  stance?: MeetingStance;
  vote?: string;            // e.g. "5-0"
  voteSummary?: string;     // e.g. "Unanimous"
  rationale?: string;
  memberVotes?: MemberVote[];
  dataPoints?: DataPoint[];
  postMeetingAnalysis?: string;
  next?: string;            // Note about next meeting
  documentUrl?: string;     // Link to the full official minutes (PDF in /public)
  attachments?: MeetingAttachment[]; // Other files for this meeting
  rbiMatched?: boolean;     // SMPC call matched the actual RBI MPC decision (shows the match bar + badge)
  rbiDecisionUrl?: string;  // Link to the RBI MPC's published resolution
  rbiMatchNote?: string;    // Plain-text body for the RBI comparison box
  confetti?: boolean;       // Fire a confetti burst when this card/modal is opened
};

// The first four reviews, from the committee's own resolutions and minutes.
// Meetings live in the database and are edited at /admin; this list is only the
// seed (npm run db:seed) and the read-only fallback without DATABASE_URL.
export const seedMeetings: Meeting[] = [
  {
    number: 1,
    date: "5 April 2026",
    status: "completed",
    decision: "HOLD",
    rate: "5.25%",
    stance: "Neutral",
    vote: "5-0",
    voteSummary: "Unanimous",
    rationale:
      "The committee maintained the policy repo rate at 5.25% under the Liquidity Adjustment Facility. The corridor (SDF 5.00% / MSF 5.50%) remained unchanged, with continued VRR operations directed at the system liquidity deficit. The decision reflected: (1) persistent supply-driven inflationary pressures, (2) elevated FII outflows of ₹2.54 lakh crore, and (3) currency depreciation risks (INR ~92.6 vs USD). The Governor noted that current global market volatility and FII outflows place undue pressure on the domestic liquidity framework.",
    memberVotes: [
      {
        name: "Vaishali Singh",
        role: "Governor",
        vote: "Hold",
        statement:
          "Growth remains robust but supply inflation warrants caution given FII pressures.",
      },
      {
        name: "Ananya Koshti",
        role: "Deputy Governor",
        vote: "Hold",
        statement:
          "WALR transmission shows 84% efficiency, but the system liquidity deficit demands restraint to protect inflation credibility.",
      },
      {
        name: "Rahul Yadav",
        role: "Chief Economist",
        vote: "Hold",
        statement:
          "GDP at 7.8% exceeds potential, yet CPI persistence above the 4% target justifies data-dependent caution.",
      },
      {
        name: "Vaibhav Avdhut",
        role: "External Member: Markets",
        vote: "Hold",
        statement:
          "Supply-side inflation from crude and El Niño cannot be addressed by rate action; external risks warrant holding policy.",
      },
      {
        name: "Nitesh Patil",
        role: "External Member: Rural",
        vote: "Hold",
        statement:
          "G-Sec stability favours unchanged policy to avoid yield volatility.",
      },
    ],
    dataPoints: [
      { label: "GDP Growth (FY26E)", value: "7.8%", qualifier: "Strong" },
      { label: "CPI Inflation", value: "3.40%", qualifier: "Anchored" },
      { label: "Manufacturing PMI", value: "53.9", qualifier: "Expansive" },
      { label: "System Liquidity", value: "-₹65,900 Cr", qualifier: "Deficit" },
      { label: "WALR Pass-Through", value: "84%", qualifier: "Efficient" },
      { label: "FII Outflows", value: "₹2.54 L Cr", qualifier: "Elevated" },
    ],
    postMeetingAnalysis:
      "The SMPC's decision achieved 100% alignment with the actual RBI MPC, which also held at 5.25%. The student committee's more conservative GDP read (6% vs the actual 7.6% on the new 2022-23 series) revealed greater sensitivity to supply-side risks. Future cycles will incorporate stronger global-risk modelling to refine the growth-vs-inflation trade-off.",
    next: "SMPC Review No. 2 scheduled for June 2026.",
    rbiMatched: true,
    rbiMatchNote:
      "The SMPC's debut call was fully vindicated: the actual RBI Monetary Policy Committee also held the policy repo rate unchanged at 5.25% in its April 2026 review, retaining a neutral stance — a 100% match on both the rate decision and the policy stance.",
  },
  {
    number: 2,
    date: "June 2026",
    status: "completed",
    decision: "HOLD",
    rate: "5.25%",
    stance: "Status Quo with Hawkish Watch",
    vote: "4-1",
    voteSummary: "Majority",
    rationale:
      "Convened on 30 May 2026 for the June 2026 review, the committee held the policy repo rate at 5.25% by a 4-1 majority, keeping the operating corridor unchanged (SDF 5.00% / MSF and Bank Rate 5.50%) and the stance at status quo with a hawkish watch. The hold rested on four pillars: (1) prevailing inflation pressures are primarily supply-side — crude oil volatility, a weaker rupee and monsoon-related food risks that a rate hike cannot correct; (2) headline CPI of 3.48% (April) remains below the 4% target, though sticky under-the-hood services inflation and the 6–8 week WPI pass-through warrant caution rather than complacency; (3) FY26 growth is robust at a provisional 7.6% with a roughly closed output gap and a three-month-high Manufacturing PMI of 55.0; and (4) a system liquidity surplus of about ₹1.74 lakh crore is already easing financial conditions, with the WACR near the SDF floor at ~5.24%. The lone dissent favoured a 25 bps hike to defend the rupee (₹95.01/$, FII outflows of ₹2.24 lakh crore in 2026) — pressures the majority preferred to counter through forex intervention and VRRR liquidity tools rather than the repo rate.",
    memberVotes: [
      {
        name: "Vaishali Singh",
        role: "Governor",
        vote: "Hold",
        statement:
          "Inflation risk is largely supply-side and cannot be corrected by a hike; with headline CPI at 3.48%, the right course is to pause at 5.25%, manage rupee volatility through forex and liquidity tools, and keep guidance cautious.",
      },
      {
        name: "Ananya Koshti",
        role: "Deputy Governor",
        vote: "Hold",
        statement:
          "With CPI at 3.48%, strong growth and a ~₹1.74 lakh crore liquidity surplus already holding the WACR near the SDF floor, the marginal case for a cut is weak; external risks — a ~₹95/$ rupee and ₹32,963 crore of May FII outflows — justify a patient hold.",
      },
      {
        name: "Rahul Yadav",
        role: "Chief Economist",
        vote: "Hold",
        statement:
          "Benign core inflation (~3.3%) masks sticky services inflation and a looming WPI pass-through; with the output gap roughly closed and the India–US yield spread compressed to ~2.5%, a cut is premature and a firm status quo is the prudent macro call.",
      },
      {
        name: "Vaibhav Avdhut",
        role: "External Member: Markets",
        vote: "Hike",
        statement:
          "The rupee's slide toward ₹95–97 and relentless FII outflows of ₹2.24 lakh crore demand pre-emptive action; I dissent and vote for a 25 bps hike to 5.50% to widen the yield spread, support capital flows and contain imported inflation.",
      },
      {
        name: "Nitesh Patil",
        role: "External Member: Rural",
        vote: "Hold",
        statement:
          "A 90%-of-LPA monsoon forecast and El Niño risk make food inflation asymmetrically upward, yet headline CPI is only 3.48% and growth is healthy; monetary policy should not add volatility, so a status quo is the most balanced response for the rural economy.",
      },
      {
        name: "Shivramana Dashman",
        role: "Research & Data Coordinator",
        vote: "Abstain",
        statement:
          "In an advisory and secretariat capacity, I compiled the pre-meeting data pack and these minutes so members could deliberate on consistent, verified macro and market data; I hold no vote.",
      },
    ],
    dataPoints: [
      { label: "GDP Growth (FY26P)", value: "7.6%", qualifier: "Strong" },
      { label: "Headline CPI", value: "3.48%", qualifier: "Below 4% target" },
      { label: "Manufacturing PMI", value: "55.0", qualifier: "3-month high" },
      { label: "System Liquidity", value: "+₹1.74 L Cr", qualifier: "Surplus" },
      { label: "Exchange Rate", value: "₹95.01/$", qualifier: "Depreciating" },
      { label: "FII Outflows (2026)", value: "₹2.24 L Cr", qualifier: "Elevated" },
    ],
    postMeetingAnalysis:
      "The SMPC's call proved correct: on 5 June 2026 the actual RBI Monetary Policy Committee also held the policy repo rate unchanged at 5.25% — a 100% match with the student committee's decision and the RBI's third straight hold. The committee reaffirmed data-dependent vigilance, flagging three watch-points: the generalisation of food and fuel shocks into wage-price expectations, the spatial spread of the kharif monsoon given the low 90%-of-LPA projection, and the widening trade deficit. Room to cut may open later in FY27 if currency markets stabilise, but the committee stands ready to act pre-emptively should incoming data materially shift the medium-term balance of risks. An intra-cycle review was scheduled within 15 days.",
    next: "SMPC Review No. 3 scheduled for August 2026.",
    documentUrl: "/documents/SMPC_Official_Document_June_2026.pdf",
    rbiMatched: true,
    rbiMatchNote:
      "Bingo! The RBI's MPC held the policy repo rate unchanged at 5.25% in its June 2026 review, keeping the operating corridor (SDF 5.00% / MSF 5.50%), in line with the SMPC's call and its third straight hold. The only divergence was on stance: the RBI moved to neutral, against the SMPC's hawkish watch.",
    rbiDecisionUrl: "https://rbidocs.rbi.org.in/rdocs/PressRelease/PDFs/PR3855508EB4A59FF46F9B57BBA200AA250B8.PDF",
  },
  {
    number: 3,
    date: "August 2026",
    status: "completed",
    decision: "HOLD",
    rate: "5.25%",
    stance: "Neutral",
    vote: "4-1",
    voteSummary: "Majority",
    rationale:
      "Convened 1-3 August 2026 with the resolution published on 4 August, the committee held the repo rate at 5.25% by a 4-1 majority, keeping the corridor unchanged (SDF 5.00% / MSF and Bank Rate 5.50%) and the stance neutral. Four judgments carried the hold: June CPI at 4.38% breached the 4% target, but core excluding precious metals held at 2.5-2.9%, marking the surge as supply-side; activity is resilient yet cooling at the margin, June IIP at 7.3% against a flash Composite PMI down to 54.3; the external sector has stabilised, reserves at $682.35 billion on $40.8 billion of swap and FCNR(B) inflows; and with a ₹1.3-1.4 lakh crore liquidity surplus and a 5.5-point credit-deposit gap, transmission rather than the policy rate is the binding constraint. Weather risk — kharif sowing 4.7% behind and a below-normal H2 monsoon call — argued for preserving optionality into October. The lone dissent favoured a pre-emptive 25 bps hike to 5.50%.",
    memberVotes: [
      {
        name: "Vaishali Singh",
        role: "Governor",
        vote: "Hold",
        statement:
          "Headline CPI at 4.38% rules out easing, but a hike is equally unjustified: core excluding precious metals is anchored at 2.5-2.9%, so the uptick is food, fuel and global metals — supply shocks policy cannot correct. Tightening would only drag on an economy already showing marginal growth moderation.",
      },
      {
        name: "Ananya Koshti",
        role: "Deputy Governor",
        vote: "Hold",
        statement:
          "Growth has surprised to the upside, liquidity is comfortably in surplus at ₹1.3-1.4 lakh crore with the WACR at 5.14-5.28%, and the external sector has stabilised. Inflation running hot removes the case for a cut; the supply-driven nature of it means the bar for a hike is not met. Transmission has flattened — only 40% pass-through to outstanding deposit rates against ~70% on loans.",
      },
      {
        name: "Rahul Yadav",
        role: "Chief Economist",
        vote: "Hike",
        statement:
          "I dissent and vote for a pre-emptive 25 bps hike to 5.50%. CPI has accelerated three months running (3.48%, 3.93%, 4.38%), the FY27 forecast is up to 5.1% with Q3 peaking at 5.9% — 10 bps below the tolerance ceiling — and core is projected at 4.7%. With the rupee down ~9.5% YoY, a $30.43 billion June trade deficit driven by non-oil imports, and IIP at 7.3% giving ample headroom, a fourth straight hold risks putting the committee behind the curve.",
      },
      {
        name: "Vaibhav Avdhut",
        role: "External Member: Markets",
        vote: "Hold",
        statement:
          "Structural interventions have removed the need for tightening. The Fed held for a fifth meeting, easing EM outflow pressure, and although the India-US 10Y spread compressed to 2.15 points (6.845% vs 4.697%), zero LTCG/STCG on specified G-Secs, expanded FAR limits and $40.8 billion of swap and FCNR(B) inflows have rebuilt reserves to $682.35 billion. FCNR inflows are a short-term defence — durable stability needs export competitiveness.",
      },
      {
        name: "Nitesh Patil",
        role: "External Member: Rural",
        vote: "Hold",
        statement:
          "Hard data is strong — June IIP 7.3% with capital goods +14.2% — but forward signals are cooling, with July Manufacturing PMI at 53.5, the lowest since August 2021, and new orders at a four-year low. Kharif sowing is 4.7% behind, reservoirs at 38.37% of FRL trail both last year and the decadal average, and rural CPI at 4.74% outpaces urban. Monsoon damage is a risk in formation, not realised loss, so holding preserves optionality.",
      },
      {
        name: "Shivramana Dashman",
        role: "Research & Data Coordinator",
        vote: "Abstain",
        statement:
          "In a non-voting advisory and secretariat capacity, I compiled the pre-meeting data pack integrating the RBI July Bulletin and post-Bulletin high-frequency releases through 1 August, and prepared these minutes.",
      },
    ],
    dataPoints: [
      { label: "Headline CPI", value: "4.38%", qualifier: "18-month high" },
      { label: "IIP (June)", value: "7.3%", qualifier: "23-month high" },
      { label: "Manufacturing PMI", value: "53.5", qualifier: "Lowest since Aug 2021" },
      { label: "System Liquidity", value: "+₹1.3-1.4 L Cr", qualifier: "Surplus" },
      { label: "FX Reserves", value: "$682.35 B", qualifier: "FCNR-boosted" },
      { label: "FPI Equity (July)", value: "+₹20,200 Cr", qualifier: "Four-month reversal" },
    ],
    postMeetingAnalysis:
      "The SMPC's call was vindicated: on 5 August 2026 the actual RBI Monetary Policy Committee also held the repo rate at 5.25% and retained the neutral stance, with the corridor unchanged at SDF 5.00% and MSF/Bank Rate 5.50% — a match on both the rate and the stance, and the RBI's fourth consecutive hold. The committees diverged on the vote rather than the outcome: the SMPC split 4-1 with the Chief Economist pressing for a pre-emptive 25 bps hike, while the RBI's six members were unanimous. The RBI's projections landed either side of the SMPC's working assumptions — FY27 real GDP was revised UP to 6.7% (Q1 7.0%, Q2 6.4%, Q3 6.5%, Q4 6.8%) against the 6.6% the committee had used, while FY27 CPI was trimmed to 5.0% (Q2 4.7%, Q3 5.9%, Q4 5.5%) with core at 4.3%, marginally below the 5.1% the dissent had built its case on. Notably the RBI flagged June inflation of 4.4% as 30 bps below its own Q1 projection, supporting the majority's reading that the breach was narrower than the headline implied. Watch-points into October: completion of kharif sowing, August-September rainfall distribution, pass-through of 9.9% WPI into retail prices, services PMI momentum, the Fed trajectory after three hike dissents, and the durability of the West Asia ceasefire.",
    next: "SMPC Review No. 4 scheduled for October 2026. The RBI's next MPC meets 5 to 7 October 2026.",
    documentUrl: "/documents/SMPC_MPC_Statement_August_2026.pdf",
    rbiMatched: true,
    rbiDecisionUrl: "https://www.rbi.org.in/press-releases/monetary-policy-statement-2026-27-resolution-monetary-policy-committee-august-3-5-2026-63287",
    rbiMatchNote:
      "Matched again: on 5 August 2026 the actual RBI Monetary Policy Committee held the policy repo rate at 5.25% and retained its neutral stance, exactly as the SMPC resolved a day earlier — the committee's third consecutive correct call. The RBI's vote was unanimous where the SMPC split 4-1, with the dissent arguing for a pre-emptive 25 bps hike.",
  },
  {
    number: 4,
    date: "5 October 2026",
    status: "completed",
    decision: "HIKE",
    rate: "5.50%",
    stance: "Neutral",
    vote: "5-0",
    voteSummary: "Unanimous",
    rationale:
      "The SMPC met on 5 October 2026 and voted 5–0 to raise the policy repo rate by 25 bps to 5.50%, keeping a neutral, data-dependent stance. Headline CPI rose to 4.82% in August with food inflation at 5.95%, and the Committee's Q3 CPI projection of 5.9% pushed the real policy rate to −0.65% at 5.25%. Growth stayed strong (Q1 FY27 GDP 7.8%, August IIP 8.0%, September PMI 55.1), giving room to tighten. A deficient monsoon (87% of LPA), FPI outflows of ₹58,443 crore, a rupee near 96.10 and a narrower India–US 10Y spread (~197 bps) added to the case.",
    memberVotes: [
      {
        name: "Vaishali Singh",
        role: "Governor",
        vote: "Hike",
        statement:
          "The case for action has become stronger: inflation is no longer just a transient issue, and the committee's focus must shift toward preventing second-round effects and rupee pass-through from becoming entrenched.",
      },
      {
        name: "Ananya Koshti",
        role: "Deputy Governor",
        vote: "Hike",
        statement:
          "The rise in food, fuel and imported inflation has outpaced the comfort zone. A 25 bps hike is appropriate to reinforce the transmission path and protect credibility without overreacting to a single data print.",
      },
      {
        name: "Rahul Yadav",
        role: "Chief Economist",
        vote: "Hike",
        statement:
          "I support the rate increase because inflation persistence has become the dominant risk. The real economy is cooling but not collapsing, which means the committee can tighten without creating a growth shock.",
      },
      {
        name: "Vaibhav Avdhut",
        role: "External Member: Markets",
        vote: "Hike",
        statement:
          "The market is already pricing a more hawkish path. A 25 bps hike is the prudent signal to anchor inflation expectations and protect external balance.",
      },
      {
        name: "Nitesh Patil",
        role: "External Member: Rural",
        vote: "Hike",
        statement:
          "Rural stress has not fully passed, and a sharper move in rates could amplify pressure on credit and farm demand. But the inflation trajectory has become sufficiently concerning to support a 25 bps hike now rather than later.",
      },
      {
        name: "Shivramana Dashman",
        role: "Research & Data Coordinator",
        vote: "Abstain",
        statement:
          "The combined October resolution reflects the committee's agreed decision to tighten by 25 bps and to send a clear anti-inflation signal while preserving flexibility into the next cycle.",
      },
    ],
    dataPoints: [
      { label: "Headline CPI", value: "4.8%", qualifier: "Above target" },
      { label: "Real GDP (FY27E)", value: "6.7%", qualifier: "Balanced" },
      { label: "Manufacturing PMI", value: "54.1", qualifier: "Expansionary" },
      { label: "System Liquidity", value: "+₹0.8 L Cr", qualifier: "Normalising" },
      { label: "FX Reserves", value: "$683 B", qualifier: "Stable" },
      { label: "Monsoon Progress", value: "94% of LPA", qualifier: "Improving" },
    ],
    postMeetingAnalysis:
      "The combined October resolution reflects a clear tightening move: the SMPC raised the policy repo rate by 25 bps to 5.50% with a unanimous 5-0 vote while retaining a neutral, data-dependent stance. The committee's view was consistent with the need to anchor inflation expectations, protect real-rate defence and reinforce transmission discipline without signalling a pre-committed tightening cycle. The decision was framed as a measured, pre-emptive response to broadening inflation and external pressures, rather than an attempt to over-correct cyclical growth conditions.",
    next: "SMPC Review No. 5 scheduled for December 2026. The RBI's next MPC meets 3-5 December 2026.",
    documentUrl: "/documents/SMPC_Combined_October_2026_Decision.pdf",
    rbiMatched: true,
    rbiDecisionUrl: "https://rbidocs.rbi.org.in/rdocs/PressRelease/PDFs/PR1264BEFCD8B9DE724239B1746EC9020C02AF.PDF",
    rbiMatchNote:
      "The RBI MPC also voted unanimously for a 25 bps hike to 5.50%, matching the SMPC's rate decision. The RBI described its stance as calibrated tightening rather than neutral, so the policy stances differed.",
    confetti: true,
  },
];

/** URL of a meeting's own page. */
export function meetingPath(m: Pick<Meeting, "number">): string {
  return `/meetings/${m.number}`;
}

/** Parses a review number from the URL; undefined unless it is a positive whole number. */
export function parseMeetingNumber(raw: string): number | undefined {
  return /^[1-9]\d{0,4}$/.test(raw) ? Number(raw) : undefined;
}

/** The most recent completed meeting, or undefined before the first one. */
export function latestMeeting(meetings: Meeting[]): Meeting | undefined {
  return meetings.filter((m) => m.status === "completed").at(-1);
}

/** The meetings before and after this one, for previous/next links. */
export function adjacentMeetings(meetings: Meeting[], m: Pick<Meeting, "number">): { prev?: Meeting; next?: Meeting } {
  const i = meetings.findIndex((x) => x.number === m.number);
  return { prev: meetings[i - 1], next: meetings[i + 1] };
}

/** Tally of cast votes, largest first, e.g. "4-1". Abstentions don't count. */
export function tallyVotes(votes: Pick<MemberVote, "vote">[]): { vote: string; summary: string } | null {
  const counts = new Map<string, number>();
  for (const v of votes) if (v.vote !== "Abstain") counts.set(v.vote, (counts.get(v.vote) ?? 0) + 1);
  const sorted = [...counts.values()].sort((a, b) => b - a);
  if (sorted.length === 0) return null;
  if (sorted.length === 1) return { vote: `${sorted[0]}-0`, summary: "Unanimous" };
  return { vote: sorted.join("-"), summary: sorted[0]! > sorted[1]! ? "Majority" : "Tied, Governor's casting vote" };
}

/** Page and share title, e.g. "Review No. 4, 5 October 2026: HIKE to 5.50%". */
export function meetingTitle(m: Meeting): string {
  const decision = m.decision ? `: ${m.decision} ${m.decision === "HOLD" ? "at" : "to"} ${m.rate}` : "";
  return `Review No. ${m.number}, ${m.date}${decision}`;
}

/** One-line summary for page descriptions and share cards. */
export function meetingSummary(m: Meeting): string {
  if (!m.decision) return `SMPC Review No. ${m.number}, ${m.date}: ${m.next ?? "scheduled"}.`;
  const verb = m.decision === "HOLD" ? "held" : m.decision === "HIKE" ? "raised" : "cut";
  const vote = m.vote ? ` by a ${m.vote} vote` : "";
  const stance = m.stance ? `, stance ${m.stance.toLowerCase()}` : "";
  return `SMPC Review No. ${m.number} (${m.date}): the committee ${verb} the policy repo rate ${
    m.decision === "HOLD" ? "at" : "to"
  } ${m.rate}${vote}${stance}.`;
}
