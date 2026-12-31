import type { RefreshResult, RefreshRunRow } from "./db/schema";
import type { HistoryEntry } from "./history";
import type { Frequency, Indicator } from "./indicators";
import { isFailed } from "./refresh";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** Automatic cards are checked twice a day, so this means at least two missed or failed checks. */
export const AUTO_STALE_HOURS = 36;

/** A run with no end after this long was cut off; the server stops one after 60 seconds. */
const RUN_LIMIT_MS = 5 * 60_000;

/**
 * Days without a new entry before a manual card is flagged: its publishing
 * cadence plus time for the release and for someone to log it. Null never warns.
 */
const MANUAL_STALE_DAYS: Record<Frequency, number | null> = {
  live: 4,
  daily: 4,
  weekly: 10,
  fortnightly: 21,
  monthly: 45,
  "bi-monthly": 75,
  quarterly: 120,
  "as-released": null,
};

/** Cards whose source only publishes in some months (first and last, 1-12). */
const SEASONS: Record<string, [number, number]> = { "kharif-sowing": [6, 9] };

export type LastFetch = { at: string; ok: boolean; error?: string };

export type IndicatorStatus = {
  id: string;
  label: string;
  automatic: boolean;
  /** When the value on the site was last checked automatically or entered by hand. */
  updatedAt?: string;
  /** Where the value on the site came from. */
  source?: HistoryEntry["fetchedBy"];
  /** The latest recorded automatic attempt. */
  lastFetch?: LastFetch;
  warning?: string;
};

function autoWarning(lastSuccess: Date | undefined, now: Date): string | undefined {
  if (!lastSuccess) return "No successful automatic fetch on record";
  const hours = (now.getTime() - lastSuccess.getTime()) / HOUR_MS;
  return hours > AUTO_STALE_HOURS ? `Not refreshed for ${hours < 72 ? `${Math.floor(hours)} hours` : `${Math.floor(hours / 24)} days`}` : undefined;
}

function manualWarning(indicator: Indicator, updatedAt: string | undefined, now: Date): string | undefined {
  if (!updatedAt) return "No value logged yet";
  const season = SEASONS[indicator.id];
  const month = now.getUTCMonth() + 1;
  if (season && (month < season[0] || month > season[1])) return undefined;
  const limit = MANUAL_STALE_DAYS[indicator.frequency];
  const days = (now.getTime() - Date.parse(updatedAt)) / DAY_MS;
  return limit !== null && days > limit ? `No new value for ${Math.floor(days)} days` : undefined;
}

/** Status of each indicator, from its latest entry and the recent runs (newest first). */
export function indicatorStatuses(
  indicators: Indicator[],
  latest: Map<string, { latest: HistoryEntry }>,
  runs: RefreshRunRow[],
  now: Date,
): IndicatorStatus[] {
  return indicators.map((i) => {
    const entry = latest.get(i.id)?.latest;
    const status: IndicatorStatus = {
      id: i.id,
      label: i.label,
      automatic: Boolean(i.fetcher),
      updatedAt: entry?.fetchedAt,
      source: entry?.fetchedBy,
    };
    if (!i.fetcher) return { ...status, warning: manualWarning(i, entry?.fetchedAt, now) };

    const attempts = runs.flatMap((run) => {
      const result = run.results.find((r) => r.id === i.id);
      return result ? [{ at: run.startedAt, result }] : [];
    });
    const last = attempts[0];
    // A manual override doesn't count as a successful fetch. Entries fetched
    // before runs were recorded, or by a run too old to be in the list, do.
    const success =
      attempts.find((a) => !isFailed(a.result))?.at ??
      (entry?.fetchedBy === "auto" ? new Date(entry.fetchedAt) : undefined);
    return {
      ...status,
      lastFetch: last && { at: last.at.toISOString(), ok: !isFailed(last.result), error: last.result.error },
      warning: autoWarning(success, now),
    };
  });
}

/** One line on how a run went, e.g. "2 of 3 sources worked, 1 value changed". */
export function runOutcome(run: RefreshRunRow, now: Date): { text: string; ok: boolean } {
  if (!run.finishedAt) {
    const cutOff = now.getTime() - run.startedAt.getTime() > RUN_LIMIT_MS;
    return cutOff ? { text: "Did not finish", ok: false } : { text: "Running", ok: true };
  }
  const count = (test: (r: RefreshResult) => boolean) => run.results.filter(test).length;
  const failed = count(isFailed);
  const changed = count((r) => r.status === "changed");
  const total = run.results.length;
  return {
    text: `${total - failed} of ${total} sources worked, ${changed} ${changed === 1 ? "value" : "values"} changed`,
    ok: failed === 0,
  };
}
