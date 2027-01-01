/**
 * Committee history, meetings and admin sign-in against a real Postgres
 * database. Skipped unless TEST_DATABASE_URL is set. Everything it creates is
 * named "__vitest__" and removed again, and the current batch is restored.
 */
import { and, eq, inArray, like, or } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { NEW_BATCH_ROLE_KEYS, type RoleKey } from "@/lib/roles";

const url = process.env.TEST_DATABASE_URL;
const T = "__vitest__";
const MEETING = 9999;
const PASSWORD = "a-long-test-password";

describe.skipIf(!url)("admin data against Postgres", async () => {
  process.env.DATABASE_URL = url ?? "";
  const { getDb, schema } = await import("@/lib/db");
  const auth = await import("@/lib/admin-auth");
  const committee = await import("@/lib/committee");
  const store = await import("@/lib/meeting-store");
  const db = getDb()!;

  let previousCurrent: number | undefined;

  async function clean() {
    const ours = (await db.select().from(schema.batches)).filter((b) => b.label.startsWith(T)).map((b) => b.id);
    if (ours.length) {
      const changes = db.select({ id: schema.roleChanges.id }).from(schema.roleChanges).where(inArray(schema.roleChanges.batchId, ours));
      await db.delete(schema.roleAssignments).where(inArray(schema.roleAssignments.changeId, changes));
      await db.delete(schema.roleChanges).where(inArray(schema.roleChanges.batchId, ours));
      await db.delete(schema.members).where(inArray(schema.members.batchId, ours));
      await db.delete(schema.batches).where(inArray(schema.batches.id, ours));
    }
    await db.delete(schema.policySessions).where(eq(schema.policySessions.year, 2099));
    await db.delete(schema.meetingsTable).where(eq(schema.meetingsTable.number, MEETING));
    await db.delete(schema.adminUsers).where(eq(schema.adminUsers.loginId, T));
    await db.delete(schema.adminLoginAttempts).where(like(schema.adminLoginAttempts.ip, `${T}%`));
    await db.delete(schema.adminAuditLog).where(or(eq(schema.adminAuditLog.actor, T), like(schema.adminAuditLog.ip, `${T}%`)));
  }

  const logOf = async (action: string) =>
    (await db.select().from(schema.adminAuditLog).where(and(eq(schema.adminAuditLog.actor, T), eq(schema.adminAuditLog.action, action))));

  beforeAll(async () => {
    await clean();
    previousCurrent = (await committee.getCurrentBatch())?.id;
  });
  afterEach(() => vi.unstubAllEnvs());
  afterAll(async () => {
    await clean();
    if (previousCurrent) await committee.makeBatchCurrent(previousCurrent, T);
    await db.$client.end();
    delete (globalThis as { __smpcDb?: unknown }).__smpcDb;
  });

  const people = (tag: string) =>
    NEW_BATCH_ROLE_KEYS.map((roleKey, i) => ({ name: `${tag}${i + 1}`, photo: "/members/x.jpeg", roleKey: roleKey as RoleKey }));

  // Password hashing is slow on purpose, and some tests do more than ten on a CI machine.
  vi.setConfig({ testTimeout: 20_000 });

  it("keeps old batches, member order and every role change", async () => {
    const first = await committee.createBatch({ label: `${T}A`, session: { year: 2099, month: 2 }, members: people("a") }, T);
    let batch = (await committee.getBatches()).find((b) => b.id === first)!;
    expect(batch.isCurrent).toBe(true);
    const ids = batch.members.map((m) => m.id);
    const swapped: RoleKey[] = ["chief-economist", "deputy-governor", "governor", "external-markets", "external-rural", "external-employment"];
    const roles = (keys: readonly RoleKey[]) => ids.map((memberId, i) => ({ memberId, roleKey: keys[i]! }));

    await committee.changeRoles({ batchId: first, session: { year: 2099, month: 4 }, roles: roles(swapped) }, T);
    batch = (await committee.getBatches()).find((b) => b.id === first)!;
    expect(batch.members.map((m) => m.name)).toEqual(["a1", "a2", "a3", "a4", "a5", "a6"]);
    expect(batch.members[0]!.role).toBe("Chief Economist");
    expect(batch.changes.map((c) => c.session.month)).toEqual([2, 4]);
    expect(batch.changes[0]!.roles[ids[0]!]!.roleKey).toBe("governor");

    await expect(
      committee.changeRoles({ batchId: first, session: { year: 2099, month: 4 }, roles: roles(swapped) }, T),
    ).rejects.toThrow("already saved");
    await expect(
      committee.changeRoles({ batchId: first, session: { year: 2099, month: 6 }, roles: roles(Array(6).fill("governor")) }, T),
    ).rejects.toThrow("exactly one member");

    const retired: RoleKey[] = [...swapped.slice(0, 5), "research-coordinator"];
    await expect(
      committee.changeRoles({ batchId: first, session: { year: 2099, month: 6 }, roles: roles(retired) }, T),
    ).rejects.toThrow("exactly one member");

    // Filling in an earlier session is history only; the later roles stay current.
    await committee.changeRoles({ batchId: first, session: { year: 2099, month: 2 }, roles: roles(swapped), note: "fix" }, T);
    batch = (await committee.getBatches()).find((b) => b.id === first)!;
    expect(batch.changes).toHaveLength(3);
    expect(batch.changes.at(-1)!.session.month).toBe(4);

    const second = await committee.createBatch({ label: `${T}B`, session: { year: 2099, month: 8 }, members: people("b") }, T);
    const all = await committee.getBatches();
    expect(all[0]!.id).toBe(second);
    expect(all.filter((b) => b.isCurrent)).toHaveLength(1);
    expect(all.find((b) => b.id === first)).toMatchObject({ isCurrent: false, label: `${T}A` });
    expect(all.find((b) => b.id === first)!.members).toHaveLength(6);
    await expect(
      committee.createBatch({ label: `${T}B`, session: { year: 2099, month: 8 }, members: people("c") }, T),
    ).rejects.toThrow("already has this name");
  });

  it("lets a batch that has the retired coordinator role keep it, and not take the new one", async () => {
    const old: RoleKey[] = [...NEW_BATCH_ROLE_KEYS.slice(0, 5), "research-coordinator"];
    const input = { label: `${T}Old`, session: { year: 2099, month: 2 }, members: people("o").map((p, i) => ({ ...p, roleKey: old[i]! })) };
    await expect(committee.createBatch(input, T)).rejects.toThrow("exactly one member");
    const id = await committee.createBatch(input, T, db, old); // as the seed does
    const load = async () => (await committee.getBatches()).find((b) => b.id === id)!;
    const members = (await load()).members;
    const save = (keys: RoleKey[]) =>
      committee.changeRoles(
        { batchId: id, session: { year: 2099, month: 4 }, roles: members.map((m, i) => ({ memberId: m.id, roleKey: keys[i]! })) },
        T,
      );
    const rest = NEW_BATCH_ROLE_KEYS.slice(1, 5);
    await expect(save(["external-employment", ...rest, "governor"])).rejects.toThrow("exactly one member");
    await save(["research-coordinator", ...rest, "governor"]);
    expect((await load()).members.map((m) => m.roleKey)).toEqual(["research-coordinator", ...rest, "governor"]);
  });

  it("creates, updates and guards meetings", async () => {
    const m = { number: MEETING, date: "Someday", status: "upcoming" as const };
    await store.createMeeting(m, T);
    await expect(store.createMeeting(m, T)).rejects.toThrow("already exists");
    await store.updateMeeting({ ...m, status: "completed", decision: "HOLD", rate: "5.50%", documentUrl: "/documents/x.pdf" }, T);
    expect((await store.getMeetings()).at(-1)).toMatchObject({ number: MEETING, decision: "HOLD", documentUrl: "/documents/x.pdf" });
    await expect(store.deleteUpcomingMeeting(MEETING, T)).rejects.toThrow("Only upcoming");
  });

  it("signs in, finds and ends sessions, and changes the password", async () => {
    await auth.setPassword(T, PASSWORD);
    await expect(auth.signIn(T, "wrong", T)).rejects.toThrow("Wrong admin ID or password");
    await expect(auth.signIn("nobody", PASSWORD, T)).rejects.toThrow("Wrong admin ID or password");
    const a = await auth.signIn(T, PASSWORD, T);
    const b = await auth.signIn(T, PASSWORD, T);
    const admin = (await auth.findSession(a.token))!;
    expect(admin.loginId).toBe(T);
    expect(await auth.findSession("forged")).toBeNull();

    await expect(auth.changePassword(admin, "wrong", "another-long-password", a.token)).rejects.toThrow("current password");
    await expect(auth.changePassword(admin, PASSWORD, "short", a.token)).rejects.toThrow("at least");
    await auth.changePassword(admin, PASSWORD, "another-long-password", a.token);
    expect(await auth.findSession(a.token)).not.toBeNull();
    expect(await auth.findSession(b.token)).toBeNull();
    await expect(auth.signIn(T, PASSWORD, T)).rejects.toThrow("Wrong");

    await db.update(schema.adminSessions).set({ expiresAt: new Date(0) }).where(eq(schema.adminSessions.userId, admin.userId));
    expect(await auth.findSession(a.token)).toBeNull();
    const c = await auth.signIn(T, "another-long-password", T);
    await auth.endSession(c.token);
    expect(await auth.findSession(c.token)).toBeNull();
  });

  it("records each change with its author and the values before and after", async () => {
    const id = await committee.createBatch({ label: `${T}Log`, session: { year: 2099, month: 2 }, members: people("l") }, T);
    const load = async () => (await committee.getBatches()).find((b) => b.id === id)!;
    const [first] = (await load()).members;
    await committee.updateMember(first!.id, { name: "l1", photo: first!.photo, message: "Hello" }, T);
    expect((await logOf("member.update")).at(-1)).toMatchObject({ summary: "Edited l1", changes: [{ field: "message", to: "Hello" }] });
    await committee.renameBatch(id, `${T}Log2`, T);
    expect((await logOf("batch.rename")).at(-1)!.changes).toEqual([{ field: "label", from: `${T}Log`, to: `${T}Log2` }]);

    const keys = [NEW_BATCH_ROLE_KEYS[1]!, NEW_BATCH_ROLE_KEYS[0]!, ...NEW_BATCH_ROLE_KEYS.slice(2)];
    const roles = (await load()).members.map((m, i) => ({ memberId: m.id, roleKey: keys[i]! }));
    await committee.changeRoles({ batchId: id, session: { year: 2099, month: 4 }, roles }, T);
    expect((await logOf("roles.change")).at(-1)!.changes).toEqual([
      { field: "l1", from: "Governor & Chairperson", to: "Deputy Governor: Monetary Policy" },
      { field: "l2", from: "Deputy Governor: Monetary Policy", to: "Governor & Chairperson" },
    ]);

    // A refused change leaves no trace, and neither half is saved without the other.
    const before = (await logOf("batch.make-current")).length;
    await expect(committee.makeBatchCurrent(-1, T)).rejects.toThrow("no longer exists");
    expect(await logOf("batch.make-current")).toHaveLength(before);
    expect((await load()).isCurrent).toBe(true);

    const m = { number: MEETING, date: "Someday", status: "upcoming" as const };
    await db.delete(schema.meetingsTable).where(eq(schema.meetingsTable.number, MEETING));
    await store.createMeeting(m, T);
    await store.updateMeeting({ ...m, date: "Later", dataPoints: [{ label: "CPI", value: "5" }] }, T);
    expect((await logOf("meeting.update")).at(-1)!.changes).toEqual([
      { field: "date", from: "Someday", to: "Later" },
      { field: "dataPoints", to: [{ label: "CPI", value: "5" }] },
    ]);
    await store.deleteUpcomingMeeting(MEETING, T);
    expect((await logOf("meeting.delete")).at(-1)!.changes).toContainEqual({ field: "date", from: "Later" });
  });

  it("logs sign-ins without the password or an unknown ID", async () => {
    await auth.setPassword(T, PASSWORD);
    await expect(auth.signIn(T, "secret-wrong-guess", T)).rejects.toThrow("Wrong");
    await expect(auth.signIn("typed-my-password-here", "x", T)).rejects.toThrow("Wrong");
    await auth.signIn(T, PASSWORD, T);
    const rows = await db.select().from(schema.adminAuditLog).where(eq(schema.adminAuditLog.ip, T));
    expect(rows.slice(-3).map((r) => [r.actor, r.action])).toEqual([[T, "login.failure"], ["unknown", "login.failure"], [T, "login.success"]]);
    const everything = JSON.stringify([rows, await db.select().from(schema.adminLoginAttempts)]);
    for (const secret of ["secret-wrong-guess", "typed-my-password-here", PASSWORD]) expect(everything).not.toContain(secret);
  });

  it("locks an admin ID after ten failures from different addresses, except where the admin signs in", async () => {
    await auth.setPassword(T, PASSWORD);
    await auth.signIn(T, PASSWORD, `${T}home`);
    for (let i = 0; i < 10; i++) await expect(auth.signIn(T, "wrong", `${T}${i}`)).rejects.toThrow("Wrong");
    await expect(auth.signIn(` ${T.toUpperCase()}`, PASSWORD, `${T}new`)).rejects.toThrow("Too many attempts. Try again in 15 minutes.");
    await auth.signIn(T, PASSWORD, `${T}home`);
    // Signing in clears the count.
    await auth.signIn(T, PASSWORD, `${T}new`);
  });

  it("waits an hour after ten failures from one address, and lets go afterwards", async () => {
    await auth.setPassword(T, PASSWORD);
    const attempts = eq(schema.adminLoginAttempts.ip, T);
    const age = (minutes: number) => db.update(schema.adminLoginAttempts).set({ createdAt: new Date(Date.now() - minutes * 60_000) }).where(attempts);
    await db.delete(schema.adminLoginAttempts).where(attempts);
    await db.insert(schema.adminLoginAttempts).values(Array.from({ length: 10 }, () => ({ ip: T })));
    await expect(auth.signIn(T, PASSWORD, T)).rejects.toThrow("Try again in 60 minutes.");
    await age(20);
    await expect(auth.signIn(T, PASSWORD, T)).rejects.toThrow("Too many attempts");
    await age(61);
    await auth.signIn(T, PASSWORD, T);
    expect(await db.select().from(schema.adminLoginAttempts).where(attempts)).toHaveLength(0);
  });

  it("counts parallel guesses one by one", async () => {
    await auth.setPassword(T, PASSWORD);
    const tries = await Promise.allSettled(Array.from({ length: 12 }, () => auth.signIn(T, "wrong", T)));
    const messages = tries.map((t) => (t.status === "rejected" ? String(t.reason.message) : "signed in"));
    expect(messages.filter((m) => m.startsWith("Wrong"))).toHaveLength(5);
    expect(messages.filter((m) => m.startsWith("Too many"))).toHaveLength(7);
    await db.delete(schema.adminLoginAttempts).where(eq(schema.adminLoginAttempts.ip, T));
  });

  it("blocks further attempts after five, even with the right password", async () => {
    await auth.setPassword(T, PASSWORD);
    const tries = await Promise.allSettled(Array.from({ length: 5 }, () => auth.signIn(T, "wrong", T)));
    expect(tries.every((t) => t.status === "rejected")).toBe(true);
    await expect(auth.signIn(T, PASSWORD, T)).rejects.toThrow("Too many attempts");
    await db.delete(schema.adminLoginAttempts).where(eq(schema.adminLoginAttempts.ip, T));
  });

  it("creates the first admin from the environment, and only the first", async ({ skip }) => {
    await db.delete(schema.adminUsers).where(eq(schema.adminUsers.loginId, T));
    if ((await db.select().from(schema.adminUsers)).length > 0) skip();
    vi.stubEnv("ADMIN_ID", T);
    vi.stubEnv("ADMIN_PASSWORD", PASSWORD);
    await expect(auth.signIn(T, "not-that-one", T)).rejects.toThrow("Wrong");
    expect(await db.select().from(schema.adminUsers)).toHaveLength(0);
    await auth.signIn(T, PASSWORD, T);
    const [user] = await db.select().from(schema.adminUsers);
    expect(user!.passwordHash).toMatch(/^scrypt\$/);
    // Later changes to the variables don't open a second way in.
    vi.stubEnv("ADMIN_PASSWORD", "changed-in-the-env");
    await expect(auth.signIn(T, "changed-in-the-env", T)).rejects.toThrow("Wrong");
  });
});
