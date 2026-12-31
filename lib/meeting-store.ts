import { and, asc, eq, sql } from "drizzle-orm";
import { cache } from "react";
import { getDb, withBuildFallback, type Db } from "./db";
import { meetingsTable, type MeetingRow } from "./db/schema";
import { UserError } from "./errors";
import { DatabaseNotConfiguredError } from "./history";
import { seedMeetings, type Meeting } from "./meetings";

function toMeeting(row: MeetingRow): Meeting {
  return {
    number: row.number,
    date: row.date,
    status: row.status,
    decision: row.decision ?? undefined,
    rate: row.rate ?? undefined,
    stance: row.stance ?? undefined,
    vote: row.vote ?? undefined,
    voteSummary: row.voteSummary ?? undefined,
    rationale: row.rationale ?? undefined,
    memberVotes: row.memberVotes,
    dataPoints: row.dataPoints,
    postMeetingAnalysis: row.postMeetingAnalysis ?? undefined,
    next: row.next ?? undefined,
    documentUrl: row.documentUrl ?? undefined,
    attachments: row.attachments,
    rbiMatched: row.rbiMatched,
    rbiDecisionUrl: row.rbiDecisionUrl ?? undefined,
    rbiMatchNote: row.rbiMatchNote ?? undefined,
    confetti: row.confetti,
  };
}

/** Database values for a meeting: absent or empty fields become null or defaults. */
export function toMeetingValues(m: Meeting) {
  return {
    number: m.number,
    date: m.date,
    status: m.status,
    decision: m.decision || null,
    rate: m.rate || null,
    stance: m.stance || null,
    vote: m.vote || null,
    voteSummary: m.voteSummary || null,
    rationale: m.rationale || null,
    memberVotes: m.memberVotes ?? [],
    dataPoints: m.dataPoints ?? [],
    postMeetingAnalysis: m.postMeetingAnalysis || null,
    next: m.next || null,
    documentUrl: m.documentUrl || null,
    attachments: m.attachments ?? [],
    rbiMatched: m.rbiMatched ?? false,
    rbiDecisionUrl: m.rbiDecisionUrl || null,
    rbiMatchNote: m.rbiMatchNote || null,
    confetti: m.confetti ?? false,
  };
}

function requireDb(): Db {
  const db = getDb();
  if (!db) throw new DatabaseNotConfiguredError();
  return db;
}

/** Every meeting in review-number order. A page and its metadata share one query. */
export const getMeetings = cache(async (): Promise<Meeting[]> => {
  const db = getDb();
  if (!db) return seedMeetings;
  return withBuildFallback(
    async () => (await db.select().from(meetingsTable).orderBy(asc(meetingsTable.number))).map(toMeeting),
    () => seedMeetings,
  );
});

export async function createMeeting(m: Meeting): Promise<void> {
  const rows = await requireDb()
    .insert(meetingsTable)
    .values(toMeetingValues(m))
    .onConflictDoNothing()
    .returning({ number: meetingsTable.number });
  if (rows.length === 0) throw new UserError(`Review No. ${m.number} already exists. Edit it instead.`);
}

export async function updateMeeting(m: Meeting): Promise<void> {
  const rows = await requireDb()
    .update(meetingsTable)
    .set({ ...toMeetingValues(m), updatedAt: sql`now()` })
    .where(eq(meetingsTable.number, m.number))
    .returning({ number: meetingsTable.number });
  if (rows.length === 0) throw new UserError("That meeting no longer exists.");
}

/** Removes a scheduled meeting. Completed records can't be deleted. */
export async function deleteUpcomingMeeting(number: number): Promise<void> {
  const rows = await requireDb()
    .delete(meetingsTable)
    .where(and(eq(meetingsTable.number, number), eq(meetingsTable.status, "upcoming")))
    .returning({ number: meetingsTable.number });
  if (rows.length === 0) throw new UserError("Only upcoming meetings can be deleted.");
}
