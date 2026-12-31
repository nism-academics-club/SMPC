import { asc, eq } from "drizzle-orm";
import seedHistory from "@/data/history.json";
import { getDb, withBuildFallback } from "./db";
import { indicatorEntries } from "./db/schema";
import type { Meeting } from "./meetings";
import { compareSessions, monthName, parseMonthYear, type PolicySession } from "./sessions";

/** One repo-rate log entry, reduced to what the comparison needs. */
export type RepoRateEntry = {
  value: string;
  asOf: string;
  /** When the value was last confirmed. */
  checkedAt: Date;
  /** When the value was first logged. */
  loggedAt: Date;
};

/** The SMPC and RBI repo rates for one meeting, in percent. */
export type RatePoint = {
  number: number;
  /** e.g. "Dec" */
  month: string;
  year: number;
  smpc: number;
  /** Null until the RBI's decision for that session is on record. */
  rbi: number | null;
};

function parsePercent(text: string | undefined): number | null {
  const m = text?.trim().match(/^(\d{1,2}(?:\.\d+)?)\s*%?$/);
  return m ? Number(m[1]) : null;
}

/** Sessions fall in even months. The SMPC can convene just before one, so odd months round up. */
function meetingSession(date: string): PolicySession | null {
  const s = parseMonthYear(date);
  if (!s || s.month % 2 === 0) return s;
  return { year: s.year, month: s.month + 1 };
}

/**
 * The session an entry's value was decided in. Entries logged by hand name it
 * ("Oct 2026 RBI MPC"). The daily refresh replaces that label with the date it
 * last checked, so those go by when the value was first logged instead.
 */
function entrySession(e: RepoRateEntry): PolicySession {
  const named = /\bMPC\b/.test(e.asOf) ? parseMonthYear(e.asOf) : null;
  if (named) return named;
  const year = e.loggedAt.getUTCFullYear();
  const month = e.loggedAt.getUTCMonth() + 1;
  if (month % 2 === 0) return { year, month };
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

/** The RBI's rate after a session, or null while that decision isn't on record. */
function rbiRateFor(session: PolicySession, smpc: number, matched: boolean, entries: RepoRateEntry[]): number | null {
  const upTo = entries.filter((e) => compareSessions(entrySession(e), session) <= 0);
  const standing = upTo.at(-1);
  if (standing && compareSessions(entrySession(standing), session) === 0) return parsePercent(standing.value);
  if (matched) return smpc;
  // No entry for the session itself means the RBI held, but only once a later
  // entry or a check after that month shows the decision has been made.
  const monthEnd = new Date(Date.UTC(session.year, session.month, 1));
  const settled = upTo.length < entries.length || (standing && standing.checkedAt >= monthEnd);
  return settled && standing ? parsePercent(standing.value) : null;
}

/** One point per completed meeting, oldest first. */
export function compareRates(meetings: Meeting[], entries: RepoRateEntry[]): RatePoint[] {
  return meetings.flatMap((m) => {
    const session = meetingSession(m.date);
    const smpc = parsePercent(m.rate);
    if (m.status !== "completed" || !session || smpc === null) return [];
    return [
      {
        number: m.number,
        month: monthName(session.month).slice(0, 3),
        year: session.year,
        smpc,
        rbi: rbiRateFor(session, smpc, m.rbiMatched ?? false, entries),
      },
    ];
  });
}

function bundledEntries(): RepoRateEntry[] {
  return seedHistory["repo-rate"].map((e) => ({
    value: e.value,
    asOf: e.asOf,
    checkedAt: new Date(e.fetchedAt),
    loggedAt: new Date(e.fetchedAt),
  }));
}

/** The repo-rate log, oldest first. Uses the bundled data without a database. */
export async function getRepoRateEntries(): Promise<RepoRateEntry[]> {
  const db = getDb();
  if (!db) return bundledEntries();
  return withBuildFallback(
    () =>
      db
        .select({
          value: indicatorEntries.value,
          asOf: indicatorEntries.asOf,
          checkedAt: indicatorEntries.fetchedAt,
          loggedAt: indicatorEntries.createdAt,
        })
        .from(indicatorEntries)
        .where(eq(indicatorEntries.indicatorId, "repo-rate"))
        .orderBy(asc(indicatorEntries.id)),
    bundledEntries,
  );
}
