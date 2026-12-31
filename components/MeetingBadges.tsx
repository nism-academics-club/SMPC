import type { Meeting, MeetingDecision, MemberVote } from "@/lib/meetings";

const decisionColor: Record<MeetingDecision, string> = {
  HOLD: "bg-amber-100 text-amber-800 ring-amber-200 dark:bg-amber-400/15 dark:text-amber-200 dark:ring-amber-400/30",
  CUT: "bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-400/15 dark:text-emerald-200 dark:ring-emerald-400/30",
  HIKE: "bg-rose-100 text-rose-800 ring-rose-200 dark:bg-rose-400/15 dark:text-rose-200 dark:ring-rose-400/30",
};

export const voteColor: Record<MemberVote["vote"], string> = {
  Hold: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/30",
  Cut: "bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/30",
  Hike: "bg-rose-50 text-rose-800 ring-rose-200 dark:bg-rose-400/10 dark:text-rose-200 dark:ring-rose-400/30",
  Abstain: "bg-fg/5 text-fg-muted/80 ring-fg/10",
};

export function DecisionBadge({ decision, rate, large = false }: { decision: MeetingDecision; rate?: string; large?: boolean }) {
  return (
    <span
      className={`inline-block rounded-md ring-1 font-semibold ${large ? "px-2.5 py-1 text-sm" : "px-2 py-0.5 text-xs"} ${decisionColor[decision]}`}
    >
      {decision}
      {rate ? ` ${rate}` : ""}
    </span>
  );
}

const pill = "inline-flex items-center gap-1 rounded-full ring-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider";

/** Whether the SMPC's call matched the actual RBI MPC decision. */
export function RbiBadge({ meeting }: { meeting: Meeting }) {
  if (meeting.rbiMatched)
    return (
      <span className={`${pill} bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-400/15 dark:text-emerald-200 dark:ring-emerald-400/30`}>
        <span aria-hidden>🎉</span> Matched RBI MPC
      </span>
    );
  if (meeting.rbiDecisionUrl || meeting.rbiMatchNote)
    return (
      <span className={`${pill} bg-amber-100 text-amber-800 ring-amber-200 dark:bg-amber-400/15 dark:text-amber-200 dark:ring-amber-400/30`}>
        <span aria-hidden>⚖️</span> Differed from RBI MPC
      </span>
    );
  return <span className={`${pill} bg-fg/5 text-fg-muted/80 ring-fg/10`}>Comparison pending</span>;
}
