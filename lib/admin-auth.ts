import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, count, eq, gt, lt, ne, sql } from "drizzle-orm";
import { getDb, type Db } from "./db";
import { adminLoginAttempts, adminSessions, adminUsers } from "./db/schema";
import { UserError } from "./errors";
import { DatabaseNotConfiguredError } from "./history";
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from "./password";

/** How long a sign-in lasts. */
export const SESSION_HOURS = 12;

const WINDOW_MINUTES = 15;
const MAX_ATTEMPTS_PER_IP = 5;
// A ceiling across all addresses, so spreading guesses over many IPs doesn't help.
const MAX_ATTEMPTS_TOTAL = 100;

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
}

let decoyHash: Promise<string> | undefined;

async function startSession(db: Db, userId: number): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3_600_000);
  await db.insert(adminSessions).values({ tokenHash: tokenHash(token), userId, expiresAt });
  return { token, expiresAt };
}

/** Checks an ID and password. Returns a new session token, or throws a UserError. */
export async function signIn(loginId: string, password: string, ip: string): Promise<{ token: string; expiresAt: Date }> {
  const db = requireDb();
  // Count this attempt before checking it, so parallel guesses can't slip through.
  await db.insert(adminLoginAttempts).values({ ip });
  const [recent] = await db
    .select({
      total: count(),
      fromIp: sql<number>`(count(*) filter (where ${adminLoginAttempts.ip} = ${ip}))::int`,
    })
    .from(adminLoginAttempts)
    .where(gt(adminLoginAttempts.createdAt, sql`now() - make_interval(mins => ${WINDOW_MINUTES})`));
  if (recent!.fromIp > MAX_ATTEMPTS_PER_IP || recent!.total > MAX_ATTEMPTS_TOTAL) {
    throw new UserError(`Too many attempts. Wait ${WINDOW_MINUTES} minutes and try again.`);
  }

  await bootstrapFirstAdmin(db, loginId, password);
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.loginId, loginId));
  // Hash against a decoy for unknown IDs, so timing doesn't reveal which IDs exist.
  decoyHash ??= hashPassword(randomBytes(16).toString("hex"));
  const ok = await verifyPassword(password, user?.passwordHash ?? (await decoyHash));
  if (!user || !ok) throw new UserError("Wrong admin ID or password.");

  await db.delete(adminLoginAttempts).where(eq(adminLoginAttempts.ip, ip));
  await db.delete(adminLoginAttempts).where(lt(adminLoginAttempts.createdAt, sql`now() - interval '1 day'`));
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, sql`now()`));
  return startSession(db, user.id);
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
  if (token) await requireDb().delete(adminSessions).where(eq(adminSessions.tokenHash, tokenHash(token)));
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
