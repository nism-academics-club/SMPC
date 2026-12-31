import Link from "next/link";
import { RunRefreshButton } from "@/components/admin/RunRefreshButton";
import { cardClass } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin-session";
import type { RefreshRunRow } from "@/lib/db/schema";
import { formatDateTime } from "@/lib/format";
import { getLatestAll } from "@/lib/history";
import { indicators } from "@/lib/indicators";
import { failedResults, getRecentRuns } from "@/lib/refresh";
import { AUTO_STALE_HOURS, indicatorStatuses, runOutcome, type IndicatorStatus } from "@/lib/refresh-status";

// "Run refresh now" runs inside this route, and retries of slow sources can take minutes.
export const maxDuration = 180;

// Enough to look back a month at two runs a day.
const RUNS_READ = 60;
const RUNS_SHOWN = 10;

const good = "font-medium text-emerald-700 dark:text-emerald-300";
const bad = "font-medium text-rose-700 dark:text-rose-300";
const warn = "font-medium text-amber-800 dark:text-amber-200";
const labelOf = new Map(indicators.map((i) => [i.id, i.label]));
const triggerText = { cron: "Scheduled", api: "Script", admin: "Admin button" };

function StatusRow({ s }: { s: IndicatorStatus }) {
  return (
    <li className="py-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Link href={`/admin/indicators/${s.id}`} className="font-medium text-fg hover:text-accent">{s.label}</Link>
        <span className="text-fg-muted/85">
          {s.updatedAt ? `${s.source === "auto" ? "Auto fetch" : "Entered by hand"}, ${formatDateTime(s.updatedAt)}` : "No value yet"}
        </span>
      </div>
      {s.automatic && (
        <p className="mt-1 text-fg-muted/85">
          {s.lastFetch ? (
            <>
              Last automatic fetch <span className={s.lastFetch.ok ? good : bad}>{s.lastFetch.ok ? "succeeded" : "failed"}</span>,{" "}
              {formatDateTime(s.lastFetch.at)}
              {s.lastFetch.error && <span className="block wrap-anywhere">{s.lastFetch.error}</span>}
            </>
          ) : "No automatic fetch recorded yet"}
        </p>
      )}
      {s.warning && <p className={`mt-1 ${warn}`}>{s.warning}</p>}
    </li>
  );
}

function RunRow({ run, now }: { run: RefreshRunRow; now: Date }) {
  const outcome = runOutcome(run, now);
  return (
    <li className="py-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-fg">
          {formatDateTime(run.startedAt.toISOString())}
          <span className="ml-3 text-fg-muted/85">{triggerText[run.trigger]}{run.startedBy && ` (${run.startedBy})`}</span>
        </span>
        <span className={outcome.ok ? good : bad}>{outcome.text}</span>
      </div>
      {failedResults(run.results).map((r) => (
        <p key={r.id} className="mt-1 wrap-anywhere text-fg-muted/85">{labelOf.get(r.id) ?? r.id}: {r.error}{(r.attempts ?? 1) > 1 && ` (after ${r.attempts} attempts)`}</p>
      ))}
    </li>
  );
}

export default async function RefreshStatusPage() {
  await requireAdmin();
  const [latest, runs] = await Promise.all([getLatestAll(), getRecentRuns(RUNS_READ)]);
  const now = new Date();
  const statuses = indicatorStatuses(indicators, latest, runs, now);
  const warnings = statuses.filter((s) => s.warning).length;
  const automatic = statuses.filter((s) => s.automatic);

  return (
    <>
      <h1 className="font-display text-3xl text-fg">Refresh status</h1>
      <p className="text-sm text-fg-muted/85">
        {warnings ? `${warnings} of ${statuses.length} indicators need attention.` : "Every indicator is up to date."} Times are in IST.
      </p>
      <section className={cardClass}>
        <h2 className="font-display text-xl text-fg">Automatic indicators</h2>
        <p className="mt-1 mb-4 text-sm text-fg-muted/85">
          Checked twice a day. You see a warning after {AUTO_STALE_HOURS} hours without a successful fetch.
        </p>
        <RunRefreshButton />
        <ul className="mt-3 divide-y divide-fg/10">{automatic.map((s) => <StatusRow key={s.id} s={s} />)}</ul>
      </section>
      <section className={cardClass}>
        <h2 className="font-display text-xl text-fg">Recent runs</h2>
        {runs.length ? (
          <ul className="divide-y divide-fg/10">{runs.slice(0, RUNS_SHOWN).map((r) => <RunRow key={r.id} run={r} now={now} />)}</ul>
        ) : (
          <p className="mt-1 text-sm text-fg-muted/85">No runs recorded yet.</p>
        )}
      </section>
      <section className={cardClass}>
        <h2 className="font-display text-xl text-fg">Indicators updated by hand</h2>
        <p className="mt-1 text-sm text-fg-muted/85">The warning depends on how often the source publishes. Irregular releases never warn.</p>
        <ul className="divide-y divide-fg/10">
          {statuses.filter((s) => !s.automatic).map((s) => <StatusRow key={s.id} s={s} />)}
        </ul>
      </section>
    </>
  );
}
