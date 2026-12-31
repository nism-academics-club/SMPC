import { createHmac } from "node:crypto";
import { and, count, desc, eq, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit } from "./audit";
import { getDb, type Db } from "./db";
import { newsletterAttempts, newsletterSubscribers as subscribers } from "./db/schema";
import { UserError } from "./errors";
import { DatabaseNotConfiguredError } from "./history";
import { siteUrl } from "./site";

export type Subscriber = typeof subscribers.$inferSelect;
export type SubscriberStatus = "pending" | "confirmed" | "unsubscribed";

const WINDOW_MINUTES = 60;
// Generous per address, because a whole class can share the campus network.
const MAX_PER_IP = 30;
const MAX_TOTAL = 300;

export const emailInput = z
  .string({ error: "Enter your email address." })
  .trim()
  .toLowerCase()
  .min(1, "Enter your email address.")
  .max(254, "That email address is too long.")
  .pipe(z.email("Check your email address. It should look like name@example.com."));

const isToken = (raw: string) => z.uuid().safeParse(raw).success;

function requireDb(): Db {
  const db = getDb();
  if (!db) throw new DatabaseNotConfiguredError();
  return db;
}

export function subscriberStatus(s: Pick<Subscriber, "confirmedAt" | "unsubscribedAt">): SubscriberStatus {
  if (s.unsubscribedAt) return "unsubscribed";
  return s.confirmedAt ? "confirmed" : "pending";
}

/** The subscriber's private page for confirming and unsubscribing. Only ever send it to their own address. */
export function manageLink(s: Pick<Subscriber, "token">): string {
  return new URL(`/newsletter/${s.token}`, siteUrl()).href;
}

/**
 * A code for an address that changes daily and can't be turned back into it
 * without the server's secrets. The database URL is the key because every
 * server that can sign people up has it.
 */
export function hashIp(ip: string, now = new Date()): string {
  return createHmac("sha256", process.env.DATABASE_URL ?? "").update(`newsletter:${now.toISOString().slice(0, 10)}:${ip}`).digest("hex");
}

async function limitRate(db: Db, ip: string): Promise<void> {
  const ipHash = hashIp(ip);
  await db.delete(newsletterAttempts).where(lt(newsletterAttempts.createdAt, sql`now() - make_interval(mins => ${WINDOW_MINUTES})`));
  // Count this attempt before checking, so parallel requests can't slip through.
  await db.insert(newsletterAttempts).values({ ipHash });
  const [recent] = await db
    .select({ total: count(), fromIp: sql<number>`(count(*) filter (where ${newsletterAttempts.ipHash} = ${ipHash}))::int` })
    .from(newsletterAttempts);
  if (recent!.fromIp > MAX_PER_IP || recent!.total > MAX_TOTAL) {
    throw new UserError("Too many sign-ups right now. Please try again in an hour.");
  }
}

/**
 * Stores an address as pending. Says nothing about whether it was already
 * there, so the form can't be used to find out who subscribes. Someone who had
 * unsubscribed becomes pending again and has to confirm again.
 */
export async function subscribe(email: string, ip: string): Promise<void> {
  const db = requireDb();
  await limitRate(db, ip);
  await db
    .insert(subscribers)
    .values({ email })
    .onConflictDoUpdate({
      target: subscribers.email,
      set: { signedUpAt: sql`now()`, confirmedAt: null, unsubscribedAt: null },
      setWhere: isNotNull(subscribers.unsubscribedAt),
    });
}

export async function findSubscriber(token: string): Promise<Subscriber | null> {
  const db = getDb();
  if (!db || !isToken(token)) return null;
  const [row] = await db.select().from(subscribers).where(eq(subscribers.token, token));
  return row ?? null;
}

/** Confirms a pending address. An unsubscribed one stays unsubscribed. */
export async function confirmByToken(token: string): Promise<void> {
  if (!isToken(token)) return;
  await requireDb()
    .update(subscribers)
    .set({ confirmedAt: sql`now()` })
    .where(and(eq(subscribers.token, token), isNull(subscribers.confirmedAt), isNull(subscribers.unsubscribedAt)));
}

export async function unsubscribeByToken(token: string): Promise<void> {
  if (!isToken(token)) return;
  await requireDb()
    .update(subscribers)
    .set({ unsubscribedAt: sql`now()` })
    .where(and(eq(subscribers.token, token), isNull(subscribers.unsubscribedAt)));
}

/* Admin. Callers check the sign-in. */

export async function getSubscribers(limit?: number): Promise<Subscriber[]> {
  const query = requireDb().select().from(subscribers).orderBy(desc(subscribers.signedUpAt), desc(subscribers.id)).$dynamic();
  return limit ? query.limit(limit) : query;
}

export async function getSubscriberCounts(): Promise<Record<SubscriberStatus, number>> {
  const active = isNull(subscribers.unsubscribedAt);
  const [row] = await requireDb()
    .select({
      pending: sql<number>`(count(*) filter (where ${and(active, isNull(subscribers.confirmedAt))}))::int`,
      confirmed: sql<number>`(count(*) filter (where ${and(active, isNotNull(subscribers.confirmedAt))}))::int`,
      unsubscribed: sql<number>`(count(*) filter (where ${isNotNull(subscribers.unsubscribedAt)}))::int`,
    })
    .from(subscribers);
  return row!;
}

export async function unsubscribeById(id: number, actor: string): Promise<void> {
  await requireDb().transaction(async (tx) => {
    const [row] = await tx
      .update(subscribers)
      .set({ unsubscribedAt: sql`coalesce(${subscribers.unsubscribedAt}, now())` })
      .where(eq(subscribers.id, id))
      .returning({ id: subscribers.id });
    if (!row) throw new UserError("That subscriber no longer exists.");
    await recordAudit(tx, { actor, action: "subscriber.unsubscribe", summary: `Unsubscribed newsletter subscriber no. ${id}` });
  });
}

/**
 * Removes the address completely, for people who ask for their data to be
 * erased. The audit log therefore gets the row's number, never the address.
 */
export async function deleteSubscriber(id: number, actor: string): Promise<void> {
  await requireDb().transaction(async (tx) => {
    const [row] = await tx.delete(subscribers).where(eq(subscribers.id, id)).returning({ id: subscribers.id });
    if (!row) throw new UserError("That subscriber no longer exists.");
    await recordAudit(tx, { actor, action: "subscriber.delete", summary: `Erased newsletter subscriber no. ${id}` });
  });
}

/** Quotes a value, and stops spreadsheets from running one that looks like a formula. */
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function subscribersCsv(rows: Subscriber[]): string {
  const lines = rows.map((s) => [
    s.email,
    subscriberStatus(s),
    s.signedUpAt.toISOString(),
    s.confirmedAt?.toISOString() ?? "",
    s.unsubscribedAt?.toISOString() ?? "",
    manageLink(s),
  ]);
  const header = ["email", "status", "signed_up_at", "confirmed_at", "unsubscribed_at", "manage_link"];
  return [header, ...lines].map((cells) => cells.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
