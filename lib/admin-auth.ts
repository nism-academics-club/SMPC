import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { recordAudit } from "./audit";
import { getDb, type Db } from "./db";
import { adminAuditLog, adminLoginAttempts, adminSessions, adminUsers } from "./db/schema";
import { UserError } from "./errors";
import { DatabaseNotConfiguredError } from "./history";
import { ID_LOCKS, IP_LOCKS, MAX_ATTEMPTS_TOTAL, remainingLock, TOTAL_WINDOW_MINUTES } from "./login-lock";
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from "./password";

/** How long a sign-in lasts. */
export const SESSION_HOURS = 12;

export type Admin = { userId: number; loginId: string };

function requireDb(): Db {
  const db = getDb();
  if (!db) throw new DatabaseNotConfiguredError();
  return db;
}

const sha256 = (s: string) => createHash("sha256").update(s).digest();
const tokenHash = (token: string) => sha256(token).toString("hex");
const sameText = (a: string, b: string) => timingSafeEqual(sha256(a), sha256(b));

/**
 * Creates the first admin from ADMIN_ID and ADMIN_PASSWORD when the table is
 * empty and the sign-in uses exactly those. Afterwards the variables are ignored.
 */
async function bootstrapFirstAdmin(db: Db, loginId: string, password: string): Promise<void> {
  const { ADMIN_ID, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_ID || !ADMIN_PASSWORD) return;
  const [existing] = await db.select({ id: adminUsers.id }).from(adminUsers).limit(1);
  if (existing || !sameText(loginId, ADMIN_ID) || !sameText(password, ADMIN_PASSWORD)) return;
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new UserError(`ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  await db.insert(adminUsers).values({ loginId, passwordHash: await hashPassword(password) }).onConflictDoNothing();
  await recordAudit(db, { actor: loginId, action: "admin.create", summary: "Created the first admin from ADMIN_ID and ADMIN_PASSWORD" });
}

let decoyHash: Promise<string> | undefined;

async function startSession(db: Db, userId: number): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3_600_000);
  await db.insert(adminSessions).values({ tokenHash: tokenHash(token), userId, expiresAt });
  return { token, expiresAt };
}

/** Failed attempts by one admin ID, compared without case or surrounding space. */
const loginKeyOf = (loginId: string) => sha256(loginId.trim().toLowerCase()).toString("hex");

/** Whether this admin has signed in from this address in the last 30 days. */
async function isKnownAddress(tx: Pick<Db, "select">, loginId: string, ip: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: adminAuditLog.id })
    .from(adminAuditLog)
    .where(
      and(
        eq(adminAuditLog.actor, loginId),
        eq(adminAuditLog.action, "login.success"),
        eq(adminAuditLog.ip, ip),
        gt(adminAuditLog.createdAt, sql`now() - interval '30 days'`),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/**
 * Counts this attempt, or refuses it while a lock is on. Everything is in the
 * database, so it holds across serverless instances. The attempt is counted
 * before the password is checked, and one at a time, so parallel guesses can't
 * slip through. Refused attempts aren't counted: retrying doesn't extend a lock.
 */
async function countAttempt(db: Db, loginId: string, ip: string): Promise<void> {
  const loginKey = loginKeyOf(loginId);
  const waitMinutes = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('admin_login_attempts'))`);
    const stats = (match: SQL) => ({
      count: sql<number>`(count(*) filter (where ${match}))::int`,
      minutesAgo: sql<number>`coalesce(extract(epoch from clock_timestamp() - max(${adminLoginAttempts.createdAt}) filter (where ${match})) / 60, 0)::float8`,
    });
    const ofIp = stats(eq(adminLoginAttempts.ip, ip));
    const ofId = stats(eq(adminLoginAttempts.loginKey, loginKey));
    const recent = gt(adminLoginAttempts.createdAt, sql`now() - make_interval(mins => ${TOTAL_WINDOW_MINUTES})`);
    const [row] = await tx
      .select({
        ipCount: ofIp.count,
        ipMinutesAgo: ofIp.minutesAgo,
        idCount: ofId.count,
        idMinutesAgo: ofId.minutesAgo,
        total: stats(recent).count,
      })
      .from(adminLoginAttempts)
      .where(gt(adminLoginAttempts.createdAt, sql`now() - interval '1 day'`));

    let wait = remainingLock(row!.ipCount, row!.ipMinutesAgo, IP_LOCKS);
    const shared = Math.max(
      remainingLock(row!.idCount, row!.idMinutesAgo, ID_LOCKS),
      row!.total >= MAX_ATTEMPTS_TOTAL ? TOTAL_WINDOW_MINUTES : 0,
    );
    // Strangers can trigger these two locks, so they don't apply where the admin
    // normally signs in. Otherwise anyone could keep the admin out on purpose.
    if (shared > wait && !(await isKnownAddress(tx, loginId, ip))) wait = shared;
    if (wait === 0) await tx.insert(adminLoginAttempts).values({ ip, loginKey });
    return wait;
  });
  if (waitMinutes > 0) {
    throw new UserError(`Too many attempts. Try again in ${waitMinutes} ${waitMinutes === 1 ? "minute" : "minutes"}.`);
  }
}

/** Checks an ID and password. Returns a new session token, or throws a UserError. */
export async function signIn(loginId: string, password: string, ip: string): Promise<{ token: string; expiresAt: Date }> {
  const db = requireDb();
  await countAttempt(db, loginId, ip);

  await bootstrapFirstAdmin(db, loginId, password);
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.loginId, loginId));
  // Hash against a decoy for unknown IDs, so timing doesn't reveal which IDs exist.
  decoyHash ??= hashPassword(randomBytes(16).toString("hex"));
  const ok = await verifyPassword(password, user?.passwordHash ?? (await decoyHash));
  if (!user || !ok) {
    // An unknown ID isn't written down: it may be a password typed in the wrong box.
    await recordAudit(db, {
      actor: user?.loginId ?? "unknown",
      action: "login.failure",
      summary: user ? "Failed sign-in: wrong password" : "Failed sign-in: unknown admin ID",
      ip,
    });
    throw new UserError("Wrong admin ID or password.");
  }

  await db.delete(adminLoginAttempts).where(or(eq(adminLoginAttempts.ip, ip), eq(adminLoginAttempts.loginKey, loginKeyOf(loginId))));
  await db.delete(adminLoginAttempts).where(lt(adminLoginAttempts.createdAt, sql`now() - interval '1 day'`));
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, sql`now()`));
  const session = await startSession(db, user.id);
  await recordAudit(db, { actor: user.loginId, action: "login.success", summary: "Signed in", ip });
  return session;
}

/** The admin a session token belongs to, or null when it is unknown or expired. */
export async function findSession(token: string | undefined): Promise<Admin | null> {
  const db = getDb();
  if (!db || !token) return null;
  const [row] = await db
    .select({ userId: adminUsers.id, loginId: adminUsers.loginId })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminUsers.id, adminSessions.userId))
    .where(and(eq(adminSessions.tokenHash, tokenHash(token)), gt(adminSessions.expiresAt, sql`now()`)));
  return row ?? null;
}

export async function endSession(token: string | undefined): Promise<void> {
  const admin = await findSession(token);
  if (!token || !admin) return;
  const db = requireDb();
  await db.delete(adminSessions).where(eq(adminSessions.tokenHash, tokenHash(token)));
  await recordAudit(db, { actor: admin.loginId, action: "login.sign-out", summary: "Signed out" });
}

/** Changes a password after checking the old one, and signs out every other browser. */
export async function changePassword(admin: Admin, current: string, next: string, keepToken: string | undefined): Promise<void> {
  const db = requireDb();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, admin.userId));
  if (!user || !(await verifyPassword(current, user.passwordHash))) throw new UserError("Your current password is wrong.");
  await setPassword(user.loginId, next, db);
  await db
    .delete(adminSessions)
    .where(and(eq(adminSessions.userId, user.id), ne(adminSessions.tokenHash, tokenHash(keepToken ?? ""))));
  await recordAudit(db, {
    actor: user.loginId,
    action: "admin.password",
    summary: "Changed their password and signed out their other browsers",
  });
}

/** Creates an admin, or replaces the password of an existing one. */
export async function setPassword(loginId: string, password: string, db: Db = requireDb()): Promise<void> {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new UserError(`Use a password of at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  const passwordHash = await hashPassword(password);
  await db
    .insert(adminUsers)
    .values({ loginId, passwordHash })
    .onConflictDoUpdate({ target: adminUsers.loginId, set: { passwordHash, updatedAt: sql`now()` } });
}
