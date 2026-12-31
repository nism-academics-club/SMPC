import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, integer, jsonb, pgTable, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { DECISIONS, MEETING_STATUSES, type MeetingAttachment, type DataPoint, type MemberVote, type MeetingStance } from "../meetings";

export const TRENDS = ["up", "down", "flat"] as const;
export const SOURCES = ["auto", "manual"] as const;
/** What started a refresh: the schedule, a call with a secret, or the /admin button. */
export const REFRESH_TRIGGERS = ["cron", "api", "admin"] as const;

/**
 * One row per logged value of an indicator. The latest row (highest id) is
 * what the card shows; the full list is the card's change log.
 *
 * Indicator metadata (label, source, cadence) stays in lib/indicators.ts, so
 * `indicator_id` is a plain text key rather than a foreign key.
 */
export const indicatorEntries = pgTable(
  "indicator_entries",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    indicatorId: text("indicator_id").notNull(),
    value: text("value").notNull(),
    asOf: text("as_of").notNull(),
    change: text("change"),
    trend: text("trend", { enum: TRENDS }),
    note: text("note").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
    fetchedBy: text("fetched_by", { enum: SOURCES }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("indicator_entries_indicator_id_id_idx").on(t.indicatorId, t.id),
    check("indicator_entries_trend_check", sql`${t.trend} in ('up', 'down', 'flat')`),
    check("indicator_entries_fetched_by_check", sql`${t.fetchedBy} in ('auto', 'manual')`),
  ],
).enableRLS();

export type IndicatorEntryRow = typeof indicatorEntries.$inferSelect;

const id = () => bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/** A committee of six. Batches are never deleted; exactly one is current. */
export const batches = pgTable(
  "batches",
  {
    id: id(),
    label: text("label").notNull().unique(),
    isCurrent: boolean("is_current").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("batches_one_current_idx").on(t.isCurrent).where(sql`${t.isCurrent}`)],
).enableRLS();

/** A policy session such as "February 2027". Role changes are tagged with one. */
export const policySessions = pgTable(
  "policy_sessions",
  { id: id(), year: integer("year").notNull(), month: integer("month").notNull(), createdAt: createdAt() },
  (t) => [
    unique("policy_sessions_year_month_key").on(t.year, t.month),
    check("policy_sessions_month_check", sql`${t.month} between 1 and 12`),
  ],
).enableRLS();

/** People of a batch. `position` is the display order; role changes never touch it. */
export const members = pgTable(
  "members",
  {
    id: id(),
    batchId: bigint("batch_id", { mode: "number" }).notNull().references(() => batches.id),
    position: integer("position").notNull(),
    name: text("name").notNull(),
    photo: text("photo").notNull(),
    message: text("message"),
    linkedin: text("linkedin"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("members_batch_position_key").on(t.batchId, t.position),
    check("members_position_check", sql`${t.position} between 1 and 6`),
  ],
).enableRLS();

/**
 * One saved set of roles for a batch in a session. Append-only: the current
 * roles are the last change of the latest session, everything else is history.
 */
export const roleChanges = pgTable(
  "role_changes",
  {
    id: id(),
    batchId: bigint("batch_id", { mode: "number" }).notNull().references(() => batches.id),
    sessionId: bigint("session_id", { mode: "number" }).notNull().references(() => policySessions.id),
    note: text("note"),
    changedBy: text("changed_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("role_changes_batch_id_idx").on(t.batchId),
    index("role_changes_session_id_idx").on(t.sessionId),
  ],
).enableRLS();

/** Who held which role in a role change, with the role's text as it was then. */
export const roleAssignments = pgTable(
  "role_assignments",
  {
    id: id(),
    changeId: bigint("change_id", { mode: "number" }).notNull().references(() => roleChanges.id),
    memberId: bigint("member_id", { mode: "number" }).notNull().references(() => members.id),
    roleKey: text("role_key").notNull(),
    title: text("title").notNull(),
    rbiEquivalent: text("rbi_equivalent").notNull(),
    focus: text("focus").notNull(),
    bio: text("bio").notNull(),
  },
  (t) => [
    unique("role_assignments_change_member_key").on(t.changeId, t.memberId),
    unique("role_assignments_change_role_key").on(t.changeId, t.roleKey),
    index("role_assignments_member_id_idx").on(t.memberId),
  ],
).enableRLS();

export const meetingsTable = pgTable(
  "meetings",
  {
    number: integer("number").primaryKey(),
    date: text("date").notNull(),
    status: text("status", { enum: MEETING_STATUSES }).notNull(),
    decision: text("decision", { enum: DECISIONS }),
    rate: text("rate"),
    stance: text("stance").$type<MeetingStance>(),
    vote: text("vote"),
    voteSummary: text("vote_summary"),
    rationale: text("rationale"),
    memberVotes: jsonb("member_votes").$type<MemberVote[]>().notNull().default([]),
    dataPoints: jsonb("data_points").$type<DataPoint[]>().notNull().default([]),
    postMeetingAnalysis: text("post_meeting_analysis"),
    next: text("next"),
    documentUrl: text("document_url"),
    attachments: jsonb("attachments").$type<MeetingAttachment[]>().notNull().default([]),
    rbiMatched: boolean("rbi_matched").notNull().default(false),
    rbiDecisionUrl: text("rbi_decision_url"),
    rbiMatchNote: text("rbi_match_note"),
    confetti: boolean("confetti").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("meetings_number_check", sql`${t.number} > 0`),
    check("meetings_status_check", sql`${t.status} in ('completed', 'upcoming')`),
    check("meetings_decision_check", sql`${t.decision} in ('HOLD', 'CUT', 'HIKE')`),
  ],
).enableRLS();

/** People who can sign in at /admin. Passwords are stored as scrypt hashes. */
export const adminUsers = pgTable("admin_users", {
  id: id(),
  loginId: text("login_id").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

/** Signed-in browsers. Only a SHA-256 of the cookie's random token is stored. */
export const adminSessions = pgTable(
  "admin_sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: bigint("user_id", { mode: "number" }).notNull().references(() => adminUsers.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("admin_sessions_user_id_idx").on(t.userId)],
).enableRLS();

/**
 * Recent sign-in attempts that weren't followed by a success, for lockouts.
 * Rows older than a day are pruned. `loginKey` is a hash of the ID typed,
 * because people sometimes type their password in the wrong box.
 */
export const adminLoginAttempts = pgTable(
  "admin_login_attempts",
  { id: id(), ip: text("ip").notNull(), loginKey: text("login_key"), createdAt: createdAt() },
  (t) => [index("admin_login_attempts_created_at_idx").on(t.createdAt)],
).enableRLS();

/** One source's outcome in a refresh run. */
export type RefreshResult = {
  id: string;
  status: "changed" | "unchanged" | "fetch-failed" | "write-error";
  value?: string;
  prev?: string;
  error?: string;
  /** Requests it took to get an answer, or to give up. Absent for computed cards and in older runs. */
  attempts?: number;
};

/**
 * One row per run of the automatic fetchers. The row is added when the run
 * starts, so a run that was cut off stays visible with no `finished_at`.
 */
export const refreshRuns = pgTable(
  "refresh_runs",
  {
    id: id(),
    trigger: text("trigger", { enum: REFRESH_TRIGGERS }).notNull(),
    /** Login ID of the admin who pressed the button, for "admin" runs. */
    startedBy: text("started_by"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    results: jsonb("results").$type<RefreshResult[]>().notNull().default([]),
  },
  (t) => [
    index("refresh_runs_started_at_idx").on(t.startedAt),
    check("refresh_runs_trigger_check", sql`${t.trigger} in ('cron', 'api', 'admin')`),
  ],
).enableRLS();

export type RefreshRunRow = typeof refreshRuns.$inferSelect;
/**
 * Newsletter sign-ups. The email address and dates are the only personal data;
 * `token` is a random key for the private confirm/unsubscribe link. An address
 * is pending until its owner confirms it through a link sent to it.
 */
export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: id(),
  email: text("email").notNull().unique(),
  token: uuid("token").notNull().unique().defaultRandom(),
  signedUpAt: timestamp("signed_up_at", { withTimezone: true }).notNull().defaultNow(),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
}).enableRLS();

/** Recent newsletter sign-ups, for rate limiting. Holds a keyed hash, never an IP address. */
export const newsletterAttempts = pgTable(
  "newsletter_attempts",
  { id: id(), ipHash: text("ip_hash").notNull(), createdAt: createdAt() },
  (t) => [index("newsletter_attempts_created_at_idx").on(t.createdAt)],
).enableRLS();

/** One field that an admin changed. Values are kept in full, so an edit can be undone by hand. */
export type AuditChange = { field: string; from?: unknown; to?: unknown };

/** Who changed what, and when. The app only ever adds rows. Never holds passwords, tokens or secrets. */
export const adminAuditLog = pgTable(
  "admin_audit_log",
  {
    id: id(),
    createdAt: createdAt(),
    /** The admin's ID, or what acted instead: "API", "script", "unknown". Not a foreign key, so it outlives the account. */
    actor: text("actor").notNull(),
    /** For example "member.update" or "login.failure". */
    action: text("action").notNull(),
    summary: text("summary").notNull(),
    changes: jsonb("changes").$type<AuditChange[]>().notNull().default([]),
    /** Sign-in events only. */
    ip: text("ip"),
  },
  (t) => [index("admin_audit_log_actor_id_idx").on(t.actor, t.id)],
).enableRLS();

export type AuditRow = typeof adminAuditLog.$inferSelect;
export type MeetingRow = typeof meetingsTable.$inferSelect;
