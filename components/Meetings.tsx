import Link from "next/link";
import { meetingPath, type Meeting } from "@/lib/meetings";
import type { RatePoint } from "@/lib/rate-comparison";
import { DecisionBadge, RbiBadge } from "./MeetingBadges";
import { RateChart } from "./RateChart";

export function Meetings({ meetings, rates }: { meetings: Meeting[]; rates: RatePoint[] }) {
  return (
    <section id="meetings" className="bg-surface border-t border-fg/5">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <p className="text-sm font-medium tracking-widest text-accent uppercase">Meeting Records</p>
            <h2 className="mt-3 font-display text-3xl md:text-4xl text-fg leading-tight">
              Resolutions, votes and discussion from prior SMPC cycles.
            </h2>
            <p className="mt-4 max-w-2xl text-fg-muted/75">
              Every SMPC meeting is published with its resolution, the vote tally, member statements
              and a post-meeting analysis comparing the committee&apos;s call to the actual RBI MPC.
              Open any meeting for the full record.
            </p>
          </div>
          <div className="text-right text-xs text-fg-muted/70">
            <div>
              {meetings.filter((m) => m.status === "completed").length} completed,{" "}
              {meetings.filter((m) => m.status === "upcoming").length} upcoming
            </div>
            <Link href="/resolutions" className="mt-1 inline-block whitespace-nowrap text-sm font-medium text-accent hover:text-accent-strong">
              Search all resolutions
            </Link>
          </div>
        </div>

        <div className="mt-10 grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {meetings.map((m) => (
            <article
              key={m.number}
              className={`group relative flex flex-col rounded-xl border border-fg/5 bg-surface p-5 shadow-card transition ${
                m.status === "completed"
                  ? "hover:border-accent/40 hover:shadow-lg hover:-translate-y-0.5 focus-within:border-accent/60"
                  : "opacity-75"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-block rounded-full bg-accent/10 text-accent-strong px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                  Review No. {m.number}
                </span>
                <span
                  className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                    m.status === "completed"
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"
                      : "bg-fg/5 text-fg-muted/70"
                  }`}
                >
                  {m.status}
                </span>
              </div>

              <h3 className="mt-3 font-display text-lg text-fg">
                {m.status === "completed" ? (
                  <Link href={meetingPath(m)} className="after:absolute after:inset-0 after:rounded-xl focus:outline-none">
                    {m.date}
                  </Link>
                ) : (
                  m.date
                )}
              </h3>

              {m.decision ? (
                <div className="mt-4 mb-5 space-y-2">
                  <div className="flex items-baseline gap-2">
                    <DecisionBadge decision={m.decision} />
                    <span className="font-display text-2xl text-fg">{m.rate}</span>
                  </div>
                  <p className="text-xs text-fg-muted/70">
                    <span className="text-fg-muted/90 font-medium">Stance</span>: {m.stance}
                  </p>
                  <p className="text-xs text-fg-muted/70">
                    <span className="text-fg-muted/90 font-medium">Vote</span>: {m.vote}
                    {m.voteSummary ? ` · ${m.voteSummary}` : ""}
                  </p>
                  <RbiBadge meeting={m} />
                </div>
              ) : (
                <p className="mt-4 text-sm text-fg-muted/70 italic">{m.next ?? "Scheduled."}</p>
              )}

              {m.status === "completed" && (
                <div aria-hidden className="mt-auto flex items-center gap-1 border-t border-fg/5 pt-4 text-xs font-medium text-accent">
                  View full record
                  <svg className="h-3 w-3 transition group-hover:translate-x-0.5" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M7 5l5 5-5 5V5z" />
                  </svg>
                </div>
              )}
            </article>
          ))}
        </div>

        {rates.length > 0 && (
          <div className="mt-10">
            <RateChart points={rates} />
          </div>
        )}

        <p className="mt-10 text-xs text-fg-muted/70 max-w-3xl">
          Meetings follow the nine-step framework set out in the Framework section: opening address,
          member presentations, deliberation, vote, and resolution. Minutes are published at
          T+3 and an SMPC-vs-RBI comparison at T+7.
        </p>
      </div>
    </section>
  );
}

