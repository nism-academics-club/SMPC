import type { Meeting } from "@/lib/meetings";
import { voteColor } from "./MeetingBadges";

function SectionLabel({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <h2 id={id} className="text-xs font-semibold uppercase tracking-widest text-fg-muted/70">
      {children}
    </h2>
  );
}

function RbiComparison({ meeting }: { meeting: Meeting }) {
  const link = meeting.rbiDecisionUrl && (
    <a
      href={meeting.rbiDecisionUrl}
      target="_blank"
      rel="noreferrer"
      className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium underline-offset-2 hover:underline"
    >
      Read the RBI MPC&apos;s decision
      <span aria-hidden>↗</span>
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );

  if (meeting.rbiMatched) {
    return (
      <div className="rounded-xl bg-emerald-50 px-5 py-4 ring-1 ring-emerald-200 dark:bg-emerald-400/10 dark:ring-emerald-400/30">
        <p className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-200">
          <span aria-hidden>🎉</span> Decision matched the RBI MPC
        </p>
        <p className="mt-2 text-sm leading-relaxed text-emerald-900/85 dark:text-emerald-100/85">
          {meeting.rbiMatchNote ??
            `The RBI's Monetary Policy Committee reached the same decision as the SMPC: ${meeting.decision} at ${meeting.rate}.`}
        </p>
        <div className="text-emerald-800 dark:text-emerald-200">{link}</div>
      </div>
    );
  }

  if (meeting.rbiMatchNote || meeting.rbiDecisionUrl) {
    return (
      <div className="rounded-xl bg-amber-50 px-5 py-4 ring-1 ring-amber-200 dark:bg-amber-400/10 dark:ring-amber-400/30">
        <p className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
          <span aria-hidden>⚖️</span> Decision differed from the RBI MPC
        </p>
        <p className="mt-2 text-sm leading-relaxed text-amber-950/85 dark:text-amber-100/85">
          {meeting.rbiMatchNote ??
            "The official RBI MPC decision is available and differs from the SMPC call. Review the published decision for the exact wording."}
        </p>
        <div className="text-amber-900 dark:text-amber-200">{link}</div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-fg/5 px-5 py-4 ring-1 ring-fg/10">
      <p className="font-semibold text-fg-muted/85">Comparison pending</p>
      <p className="mt-2 text-sm leading-relaxed text-fg-muted/75">
        The RBI MPC&apos;s decision for this cycle hasn&apos;t been added yet.
      </p>
    </div>
  );
}

/** The full record of one meeting: rationale, RBI comparison, data, votes, analysis and minutes. */
export function MeetingRecord({ meeting }: { meeting: Meeting }) {
  return (
    <div className="space-y-12">
      {meeting.rationale && (
        <section aria-labelledby="rationale">
          <SectionLabel id="rationale">Resolution and key rationale</SectionLabel>
          <p className="mt-3 text-base leading-relaxed text-fg-muted/90">{meeting.rationale}</p>
        </section>
      )}

      {meeting.decision && (
        <section aria-label="Comparison with the RBI MPC">
          <RbiComparison meeting={meeting} />
        </section>
      )}

      {meeting.dataPoints && meeting.dataPoints.length > 0 && (
        <section aria-labelledby="data">
          <SectionLabel id="data">Key data cited</SectionLabel>
          <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            {meeting.dataPoints.map((d) => (
              <div key={d.label} className="rounded-lg border border-fg/10 bg-surface px-4 py-3">
                <dt className="text-[11px] uppercase tracking-wider text-fg-muted/70">{d.label}</dt>
                <dd className="mt-1 font-display text-xl text-fg">{d.value}</dd>
                {d.qualifier && <dd className="mt-0.5 text-xs font-medium text-accent">{d.qualifier}</dd>}
              </div>
            ))}
          </dl>
        </section>
      )}

      {meeting.memberVotes && meeting.memberVotes.length > 0 && (
        <section aria-labelledby="votes">
          <SectionLabel id="votes">Member statements and votes</SectionLabel>
          <ul className="mt-4 space-y-3">
            {meeting.memberVotes.map((mv) => (
              <li key={mv.name} className="rounded-xl border border-fg/10 bg-surface p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div>
                    <p className="font-display text-lg text-fg">{mv.name}</p>
                    <p className="text-xs font-medium text-accent">{mv.role}</p>
                  </div>
                  <span
                    className={`shrink-0 inline-block rounded-md ring-1 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${voteColor[mv.vote]}`}
                  >
                    {mv.vote === "Abstain" ? "Abstained" : `Voted ${mv.vote}`}
                  </span>
                </div>
                <blockquote className="mt-3 text-sm leading-relaxed text-fg-muted/85">
                  &ldquo;{mv.statement}&rdquo;
                </blockquote>
              </li>
            ))}
          </ul>
        </section>
      )}

      {meeting.postMeetingAnalysis && (
        <section aria-labelledby="analysis">
          <SectionLabel id="analysis">Post-meeting analysis</SectionLabel>
          <p className="mt-4 rounded-r-lg border-l-4 border-accent bg-accent/5 px-5 py-4 text-sm leading-relaxed text-fg-muted/90">
            {meeting.postMeetingAnalysis}
          </p>
        </section>
      )}

      {meeting.documentUrl && (
        <section aria-labelledby="minutes">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <SectionLabel id="minutes">Full official minutes</SectionLabel>
            <a
              href={meeting.documentUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-strong"
            >
              Open PDF <span aria-hidden>↗</span>
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </div>
          {/* Phones mostly can't render inline PDFs, so they get the link above only. */}
          <div className="mt-4 hidden overflow-hidden rounded-xl border border-fg/10 bg-fg/2 md:block">
            <iframe
              src={meeting.documentUrl}
              title={`SMPC Review No. ${meeting.number} (${meeting.date}) official minutes, PDF`}
              loading="lazy"
              className="block h-[80vh] w-full border-0"
            />
          </div>
        </section>
      )}

      {meeting.attachments && meeting.attachments.length > 0 && (
        <section aria-labelledby="files">
          <SectionLabel id="files">Other files</SectionLabel>
          <ul className="mt-3 space-y-2 text-sm">
            {meeting.attachments.map((a) => (
              <li key={a.url}>
                <a href={a.url} target="_blank" rel="noreferrer" className="font-medium text-accent hover:text-accent-strong">
                  {a.title} (PDF) <span aria-hidden>↗</span>
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {meeting.next && <p className="text-sm italic text-fg-muted/70">{meeting.next}</p>}
    </div>
  );
}
