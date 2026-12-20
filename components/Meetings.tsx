"use client";

import { useEffect, useState } from "react";
import { meetings, type Meeting } from "@/lib/meetings";

// Fire a celebratory confetti burst. Dynamically imported so it stays
// client-only and out of the server bundle.
function fireConfetti() {
  void import("canvas-confetti").then(({ default: confetti }) => {
    const fire = (ratio: number, opts: Record<string, unknown>) =>
      confetti({
        origin: { y: 0.7 },
        colors: ["#0F8B8D", "#14B8B5", "#A7F3D0", "#FBBF24", "#ffffff"],
        particleCount: Math.floor(220 * ratio),
        ...opts,
      });
    fire(0.25, { spread: 26, startVelocity: 55 });
    fire(0.2, { spread: 60 });
    fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8 });
    fire(0.1, { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2 });
    fire(0.1, { spread: 120, startVelocity: 45 });
  });
}

const decisionColor: Record<NonNullable<Meeting["decision"]>, string> = {
  HOLD: "bg-amber-100 text-amber-700 ring-amber-200",
  CUT: "bg-emerald-100 text-emerald-700 ring-emerald-200",
  HIKE: "bg-rose-100 text-rose-700 ring-rose-200",
};

const voteColor: Record<NonNullable<Meeting["memberVotes"]>[number]["vote"], string> = {
  Hold: "bg-amber-50 text-amber-700 ring-amber-200",
  Cut: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  Hike: "bg-rose-50 text-rose-700 ring-rose-200",
  Abstain: "bg-ink-900/5 text-ink-800/70 ring-ink-900/10",
};

export function Meetings() {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
    <section id="meetings" className="bg-white border-t border-ink-900/5">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <p className="text-sm font-medium tracking-widest text-rbi-teal uppercase">Meeting Records</p>
            <h2 className="mt-3 font-display text-3xl md:text-4xl text-ink-900 leading-tight">
              Resolutions, votes and discussion from prior SMPC cycles.
            </h2>
            <p className="mt-4 max-w-2xl text-ink-800/75">
              Every SMPC meeting is published with its resolution, the vote tally, member statements
              and a post-meeting analysis comparing the committee&apos;s call to the actual RBI MPC.
              Click any card for the full record.
            </p>
          </div>
          <div className="text-right text-xs text-ink-800/55">
            <div>
              {meetings.filter((m) => m.status === "completed").length} completed,{" "}
              {meetings.filter((m) => m.status === "upcoming").length} upcoming
            </div>
          </div>
        </div>

        <div className="mt-10 grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {meetings.map((m, idx) => (
            <article
              key={m.number}
              onClick={() => {
                if (m.status !== "completed") return;
                if (m.confetti) fireConfetti();
                setOpenIdx(idx);
              }}
              className={`group flex flex-col rounded-xl border border-ink-900/5 bg-white p-5 shadow-card transition ${
                m.status === "completed"
                  ? "cursor-pointer hover:border-rbi-teal/40 hover:shadow-lg hover:-translate-y-0.5"
                  : "opacity-75"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-block rounded-full bg-rbi-teal/10 text-rbi-tealDark px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                  Review No. {m.number}
                </span>
                <span
                  className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                    m.status === "completed"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-ink-900/5 text-ink-800/55"
                  }`}
                >
                  {m.status}
                </span>
              </div>

              <h3 className="mt-3 font-display text-lg text-ink-900">{m.date}</h3>

              {m.decision ? (
                <div className="mt-4 space-y-2">
                  <div className="flex items-baseline gap-2">
                    <span
                      className={`inline-block rounded-md ring-1 px-2 py-0.5 text-xs font-semibold ${decisionColor[m.decision]}`}
                    >
                      {m.decision}
                    </span>
                    <span className="font-display text-2xl text-ink-900">{m.rate}</span>
                  </div>
                  <p className="text-xs text-ink-800/65">
                    <span className="text-ink-800/85 font-medium">Stance</span>: {m.stance}
                  </p>
                  <p className="text-xs text-ink-800/65">
                    <span className="text-ink-800/85 font-medium">Vote</span>: {m.vote}
                    {m.voteSummary ? ` · ${m.voteSummary}` : ""}
                  </p>
                  {m.rbiMatched ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                      🎉 Matched RBI MPC
                    </span>
                  ) : m.rbiDecisionUrl || m.rbiMatchNote ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-700 ring-1 ring-amber-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                      RBI comparison
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-ink-900/5 text-ink-800/75 ring-1 ring-ink-900/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                      Comparison pending
                    </span>
                  )}
                </div>
              ) : (
                <p className="mt-4 text-sm text-ink-800/55 italic">{m.next ?? "Scheduled."}</p>
              )}

              {m.status === "completed" && (
                <div className="mt-5 pt-4 border-t border-ink-900/5 inline-flex items-center gap-1 text-[11px] font-medium text-rbi-teal">
                  View full record
                  <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M7 5l5 5-5 5V5z" />
                  </svg>
                </div>
              )}
            </article>
          ))}
        </div>

        <p className="mt-10 text-xs text-ink-800/50 max-w-3xl">
          Each meeting follows the eight-step framework set out in the Framework section: opening
          address, member presentations, deliberation, vote, and resolution. Minutes are published at
          T+3 and an SMPC-vs-RBI comparison at T+7.
        </p>
      </div>

      {openIdx !== null && meetings[openIdx] && (
        <MeetingModal meeting={meetings[openIdx]} onClose={() => setOpenIdx(null)} />
      )}
    </section>
  );
}

function MeetingModal({ meeting, onClose }: { meeting: Meeting; onClose: () => void }) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  useEffect(() => {
    if (meeting.confetti) {
      const t = window.setTimeout(fireConfetti, 250);
      return () => window.clearTimeout(t);
    }
  }, [meeting.confetti]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-ink-900/70 backdrop-blur-xs p-0 md:p-6"
      onClick={onClose}
    >
      <div
        className="relative w-full md:max-w-3xl max-h-[92vh] overflow-hidden rounded-t-2xl md:rounded-2xl bg-white shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="px-6 md:px-8 pt-6 pb-4 border-b border-ink-900/5 bg-linear-to-br from-rbi-teal/10 to-transparent">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold tracking-widest text-rbi-teal uppercase">
                SMPC Review No. {meeting.number}
              </p>
              <h3 className="mt-1 font-display text-2xl text-ink-900">{meeting.date}</h3>
              {meeting.decision && (
                <div className="mt-3 flex items-center gap-3">
                  <span
                    className={`inline-block rounded-md ring-1 px-2.5 py-1 text-xs font-semibold ${decisionColor[meeting.decision]}`}
                  >
                    {meeting.decision} {meeting.rate}
                  </span>
                  <span className="text-xs text-ink-800/70">
                    Stance: <span className="font-medium text-ink-800">{meeting.stance}</span>
                  </span>
                  <span className="text-xs text-ink-800/70">
                    Vote: <span className="font-medium text-ink-800">{meeting.vote}</span>
                    {meeting.voteSummary ? ` (${meeting.voteSummary})` : ""}
                  </span>
                </div>
              )}
            </div>
            <button
              onClick={onClose}
              className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-full bg-ink-900/5 hover:bg-ink-900/10 text-ink-800"
              aria-label="Close"
            >
              <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path d="M5.7 4.3L4.3 5.7 8.6 10l-4.3 4.3 1.4 1.4L10 11.4l4.3 4.3 1.4-1.4L11.4 10l4.3-4.3-1.4-1.4L10 8.6 5.7 4.3z" />
              </svg>
            </button>
          </div>
        </div>

        <div className="overflow-y-auto px-6 md:px-8 pb-8">
          {meeting.rationale && (
            <section className="mt-6">
              <p className="text-xs uppercase tracking-widest text-ink-800/55">Resolution & Key Rationale</p>
              <p className="mt-3 text-sm text-ink-800/85 leading-relaxed">{meeting.rationale}</p>
            </section>
          )}

          {meeting.rbiMatched ? (
            <section className="mt-6">
              <div className="rounded-lg bg-emerald-50 ring-1 ring-emerald-200 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg leading-none">🎉</span>
                  <p className="text-sm font-semibold text-emerald-800">
                    Decision matched the RBI MPC
                  </p>
                </div>
                {meeting.rbiMatchNote ? (
                  <p className="mt-2 text-sm text-emerald-900/80 leading-relaxed">
                    {meeting.rbiMatchNote}
                  </p>
                ) : (
                  <>
                    <p className="mt-2 text-sm text-emerald-900 leading-relaxed">
                      <span className="font-semibold">Bingo!</span> The RBI&apos;s MPC has{" "}
                      <em className="font-medium not-italic underline decoration-emerald-300 underline-offset-2">
                        held policy rates steady
                      </em>
                      , in line with the projections of our SMPC. Notably, while our committee maintains a{" "}
                      <em className="font-semibold not-italic">hawkish</em> outlook, the RBI&apos;s official stance
                      has shifted toward <em className="font-semibold not-italic">neutral</em>, marking a slight
                      divergence in our macroeconomic outlooks.
                    </p>
                    <p className="mt-2 text-sm text-emerald-900/80 leading-relaxed">
                      On the rate call the two committees matched exactly: the RBI also held the repo rate
                      unchanged at {meeting.rate} in its June 2026 review, keeping the operating corridor
                      (SDF 5.00% / MSF 5.50%) — its third straight hold. The divergence was only on stance,
                      with the RBI on neutral against the SMPC&apos;s hawkish watch.
                    </p>
                  </>
                )}
                {meeting.rbiDecisionUrl && (
                  <a
                    href={meeting.rbiDecisionUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-900"
                  >
                    Read the RBI MPC&apos;s decision
                    <span aria-hidden>↗</span>
                  </a>
                )}
              </div>
            </section>
          ) : meeting.rbiMatchNote || meeting.rbiDecisionUrl ? (
            <section className="mt-6">
              <div className="rounded-lg bg-amber-50 ring-1 ring-amber-200 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg leading-none">📊</span>
                  <p className="text-sm font-semibold text-amber-800">
                    RBI comparison available
                  </p>
                </div>
                {meeting.rbiMatchNote ? (
                  <p className="mt-2 text-sm text-amber-900/80 leading-relaxed">
                    {meeting.rbiMatchNote}
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-amber-900/80 leading-relaxed">
                    The official RBI MPC decision is available and shows a different stance from the SMPC call,
                    even though the rate action aligns. Review the published decision for the exact wording.
                  </p>
                )}
                {meeting.rbiDecisionUrl && (
                  <a
                    href={meeting.rbiDecisionUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 hover:text-amber-900"
                  >
                    Read the RBI MPC&apos;s decision
                    <span aria-hidden>↗</span>
                  </a>
                )}
              </div>
            </section>
          ) : (
            <section className="mt-6">
              <div className="rounded-lg bg-ink-900/5 ring-1 ring-ink-900/10 px-4 py-3">
                <p className="text-sm font-semibold text-ink-800/75">Comparison pending</p>
                <p className="mt-2 text-sm text-ink-800/70 leading-relaxed">
                  The official RBI MPC outcome for this cycle has not yet been published in the repo, so the
                  comparison block remains pending until the announcement is added.
                </p>
              </div>
            </section>
          )}

          {meeting.dataPoints && meeting.dataPoints.length > 0 && (
            <section className="mt-8">
              <p className="text-xs uppercase tracking-widest text-ink-800/55">Key Data Cited</p>
              <div className="mt-3 grid grid-cols-2 md:grid-cols-3 gap-3">
                {meeting.dataPoints.map((d) => (
                  <div
                    key={d.label}
                    className="rounded-lg border border-ink-900/5 bg-ink-900/2 px-3 py-2.5"
                  >
                    <p className="text-[10px] uppercase tracking-wider text-ink-800/55">{d.label}</p>
                    <p className="mt-1 font-display text-lg text-ink-900">{d.value}</p>
                    {d.qualifier && (
                      <p className="text-[10px] text-rbi-teal font-medium mt-0.5">{d.qualifier}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {meeting.memberVotes && meeting.memberVotes.length > 0 && (
            <section className="mt-8">
              <p className="text-xs uppercase tracking-widest text-ink-800/55">Member Statements & Votes</p>
              <ul className="mt-3 space-y-3">
                {meeting.memberVotes.map((mv) => (
                  <li
                    key={mv.name}
                    className="rounded-lg border border-ink-900/5 bg-white p-4"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <div>
                        <p className="font-display text-base text-ink-900">{mv.name}</p>
                        <p className="text-[11px] text-rbi-teal font-medium">{mv.role}</p>
                      </div>
                      <span
                        className={`shrink-0 inline-block rounded-md ring-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${voteColor[mv.vote]}`}
                      >
                        Voted {mv.vote}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-ink-800/80 leading-relaxed">
                      &ldquo;{mv.statement}&rdquo;
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {meeting.postMeetingAnalysis && (
            <section className="mt-8">
              <p className="text-xs uppercase tracking-widest text-ink-800/55">Post-Meeting Analysis</p>
              <blockquote className="mt-3 rounded-lg bg-rbi-teal/5 border-l-4 border-rbi-teal px-4 py-3 text-sm text-ink-800/85 leading-relaxed">
                {meeting.postMeetingAnalysis}
              </blockquote>
            </section>
          )}

          {meeting.documentUrl && (
            <section className="mt-8">
              <p className="text-xs uppercase tracking-widest text-ink-800/55">Full Official Minutes</p>
              <div className="mt-3 overflow-hidden rounded-lg border border-ink-900/10 bg-ink-900/2">
                <object
                  data={meeting.documentUrl}
                  type="application/pdf"
                  className="block h-[70vh] w-full"
                  aria-label="SMPC June 2026 official minutes (PDF)"
                >
                  <iframe
                    src={meeting.documentUrl}
                    title="SMPC June 2026 official minutes (PDF)"
                    className="block h-[70vh] w-full border-0"
                  />
                </object>
              </div>
            </section>
          )}

          {meeting.next && (
            <p className="mt-6 text-xs text-ink-800/55 italic">{meeting.next}</p>
          )}
        </div>
      </div>
    </div>
  );
}
