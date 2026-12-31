import { and, asc, eq, ne } from "drizzle-orm";
import { diff, recordAudit } from "./audit";
import { getDb, withBuildFallback, type Db } from "./db";
import { batches, members, policySessions, roleAssignments, roleChanges } from "./db/schema";
import { UserError } from "./errors";
import { DatabaseNotConfiguredError } from "./history";
import { foundingBatch, foundingMembers, type Member } from "./members";
import type { MemberVote } from "./meetings";
import { batchRoleKeys, getRole, NEW_BATCH_ROLE_KEYS, type RoleKey } from "./roles";
import { compareSessions, sessionLabel, type PolicySession } from "./sessions";

type RoleText = Pick<Member, "roleKey" | "role" | "rbiEquivalent" | "focus" | "bio">;

/** One saved set of roles. `roles` is keyed by member id. */
export type RoleChange = {
  id: number;
  session: PolicySession;
  note?: string;
  changedBy: string;
  createdAt: string;
  roles: Record<number, RoleText>;
};

export type BatchMember = Member & { id: number; position: number };

export type Batch = {
  id: number;
  label: string;
  isCurrent: boolean;
  createdAt: string;
  /** Always in the batch's fixed display order, whatever their roles. */
  members: BatchMember[];
  /** Every saved role change, by session and then by when it was saved. */
  changes: RoleChange[];
};

function roleText(key: string): RoleText {
  const r = getRole(key);
  if (!r) throw new UserError("Choose a role from the list.");
  return { roleKey: r.key, role: r.title, rbiEquivalent: r.rbiEquivalent, focus: r.focus, bio: r.bio };
}

function bundledBatches(): Batch[] {
  const people = foundingMembers.map(({ role, ...m }, i) => ({ ...m, ...roleText(role), id: i + 1, position: i + 1 }));
  const createdAt = "2026-04-05T00:00:00.000Z";
  return [
    {
      id: 1,
      label: foundingBatch.label,
      isCurrent: true,
      createdAt,
      members: people,
      changes: [
        {
          id: 1,
          session: foundingBatch.session,
          changedBy: "seed",
          createdAt,
          roles: Object.fromEntries(foundingMembers.map((m, i) => [i + 1, roleText(m.role)])),
        },
      ],
    },
  ];
}

async function loadBatches(db: Db): Promise<Batch[]> {
  const [batchRows, memberRows, changeRows, assignmentRows] = await Promise.all([
    db.select().from(batches),
    db.select().from(members).orderBy(asc(members.position)),
    db
      .select({ change: roleChanges, year: policySessions.year, month: policySessions.month })
      .from(roleChanges)
      .innerJoin(policySessions, eq(policySessions.id, roleChanges.sessionId)),
    db.select().from(roleAssignments),
  ]);

  const rolesByChange = new Map<number, Record<number, RoleText>>();
  for (const a of assignmentRows) {
    const entry = rolesByChange.get(a.changeId) ?? {};
    entry[a.memberId] = { roleKey: a.roleKey, role: a.title, rbiEquivalent: a.rbiEquivalent, focus: a.focus, bio: a.bio };
    rolesByChange.set(a.changeId, entry);
  }

  return batchRows
    .map((b): Batch => {
      const changes = changeRows
        .filter((c) => c.change.batchId === b.id)
        .map(({ change: c, year, month }) => ({
          id: c.id,
          session: { year, month },
          note: c.note ?? undefined,
          changedBy: c.changedBy,
          createdAt: c.createdAt.toISOString(),
          roles: rolesByChange.get(c.id) ?? {},
        }))
        .sort((x, y) => compareSessions(x.session, y.session) || x.id - y.id);
      const current = changes.at(-1)?.roles ?? {};
      return {
        id: b.id,
        label: b.label,
        isCurrent: b.isCurrent,
        createdAt: b.createdAt.toISOString(),
        members: memberRows
          .filter((m) => m.batchId === b.id)
          .map((m) => ({
            id: m.id,
            position: m.position,
            name: m.name,
            photo: m.photo,
            message: m.message ?? undefined,
            linkedin: m.linkedin ?? undefined,
            ...(current[m.id] ?? { roleKey: "", role: "Member", rbiEquivalent: "SMPC Member", focus: "", bio: "" }),
          })),
        changes,
      };
    })
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.id - a.id);
}

/** Every batch: the current one first, then past ones, newest first. */
export async function getBatches(): Promise<Batch[]> {
  const db = getDb();
  if (!db) return bundledBatches();
  return withBuildFallback(() => loadBatches(db), bundledBatches);
}

export async function getCurrentBatch(): Promise<Batch | undefined> {
  return (await getBatches()).find((b) => b.isCurrent);
}

/** Blank vote rows for a new meeting record, one per member. */
export function blankVotes(batch: Batch | undefined): MemberVote[] {
  return (batch?.members ?? []).map((m) => ({
    name: m.name,
    role: getRole(m.roleKey)?.voteTitle ?? m.role,
    // The coordinator is the non-voting secretariat.
    vote: m.roleKey === "research-coordinator" ? "Abstain" : "Hold",
    statement: "",
  }));
}

/** The roles as they stood at the end of each session, oldest first. */
export function rolesBySession(batch: Pick<Batch, "changes">): RoleChange[] {
  const last = new Map<string, RoleChange>();
  for (const c of batch.changes) last.set(`${c.session.year}-${c.session.month}`, c);
  return [...last.values()];
}

/** Whether any member held a different role in one session than in another. */
export function rolesChanged(batch: Pick<Batch, "members" | "changes">): boolean {
  const [first, ...later] = rolesBySession(batch);
  return later.some((s) => batch.members.some((m) => s.roles[m.id]?.roleKey !== first!.roles[m.id]?.roleKey));
}

function requireDb(): Db {
  const db = getDb();
  if (!db) throw new DatabaseNotConfiguredError();
  return db;
}

function assertAllRolesOnce(keys: string[], expected: readonly RoleKey[]) {
  if (keys.length !== expected.length || !expected.every((k) => keys.includes(k))) {
    throw new UserError("Give each of the batch's six roles to exactly one member.");
  }
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

async function insertRoleChange(
  tx: Tx,
  batchId: number,
  session: PolicySession,
  roles: Array<{ memberId: number; roleKey: RoleKey }>,
  changedBy: string,
  note?: string,
) {
  // The no-op update makes RETURNING give the id of an existing session too.
  const [s] = await tx
    .insert(policySessions)
    .values(session)
    .onConflictDoUpdate({ target: [policySessions.year, policySessions.month], set: { year: session.year } })
    .returning({ id: policySessions.id });
  const [change] = await tx
    .insert(roleChanges)
    .values({ batchId, sessionId: s!.id, note: note || null, changedBy })
    .returning({ id: roleChanges.id });
  await tx.insert(roleAssignments).values(
    roles.map(({ memberId, roleKey }) => {
      const { role, ...text } = roleText(roleKey);
      return { changeId: change!.id, memberId, title: role, ...text };
    }),
  );
}

export type NewMember = Pick<Member, "name" | "photo" | "message" | "linkedin"> & { roleKey: RoleKey };

/** Adds a batch of six and makes it current. Earlier batches stay as history. */
export async function createBatch(
  input: { label: string; session: PolicySession; members: NewMember[] },
  changedBy: string,
  db: Db = requireDb(),
  roleKeys: readonly RoleKey[] = NEW_BATCH_ROLE_KEYS,
): Promise<number> {
  assertAllRolesOnce(input.members.map((m) => m.roleKey), roleKeys);
  return db.transaction(async (tx) => {
    const [taken] = await tx.select({ id: batches.id }).from(batches).where(eq(batches.label, input.label));
    if (taken) throw new UserError("Another batch already has this name.");
    await tx.update(batches).set({ isCurrent: false }).where(eq(batches.isCurrent, true));
    const [batch] = await tx.insert(batches).values({ label: input.label, isCurrent: true }).returning({ id: batches.id });
    const rows = await tx
      .insert(members)
      .values(
        input.members.map((m, i) => ({
          batchId: batch!.id,
          position: i + 1,
          name: m.name,
          photo: m.photo,
          message: m.message || null,
          linkedin: m.linkedin || null,
        })),
      )
      .returning({ id: members.id, position: members.position });
    const roles = rows.map((r) => ({ memberId: r.id, roleKey: input.members[r.position - 1]!.roleKey }));
    await insertRoleChange(tx, batch!.id, input.session, roles, changedBy, "Batch created");
    await recordAudit(tx, {
      actor: changedBy,
      action: "batch.create",
      summary: `Added the batch "${input.label}" and made it current`,
      changes: input.members.map((m) => ({ field: roleText(m.roleKey).role, to: m.name })),
    });
    return batch!.id;
  });
}

/**
 * Saves a new set of roles for a batch, tagged to a session. Nothing is
 * overwritten and members keep their position.
 */
export async function changeRoles(
  input: {
    batchId: number;
    session: PolicySession;
    note?: string;
    roles: Array<{ memberId: number; roleKey: RoleKey }>;
  },
  changedBy: string,
): Promise<void> {
  const db = requireDb();
  const batch = (await loadBatches(db)).find((b) => b.id === input.batchId);
  if (!batch) throw new UserError("That batch no longer exists.");
  assertAllRolesOnce(input.roles.map((r) => r.roleKey), batchRoleKeys(batch.members.map((m) => m.roleKey)));
  const ids = new Set(input.roles.map((r) => r.memberId));
  if (ids.size !== batch.members.length || !batch.members.every((m) => ids.has(m.id))) {
    throw new UserError("Give a role to every member of the batch.");
  }
  const saved = rolesBySession(batch).find((c) => compareSessions(c.session, input.session) === 0);
  if (saved && input.roles.every((r) => saved.roles[r.memberId]?.roleKey === r.roleKey)) {
    throw new UserError("These roles are already saved for this session.");
  }
  const roleOf = new Map<number, string>(input.roles.map((r) => [r.memberId, roleText(r.roleKey).role]));
  await db.transaction(async (tx) => {
    await insertRoleChange(tx, input.batchId, input.session, input.roles, changedBy, input.note);
    await recordAudit(tx, {
      actor: changedBy,
      action: "roles.change",
      summary: `Changed roles in "${batch.label}" for the ${sessionLabel(input.session)}`,
      // Against the session's own roles when correcting it, else the current ones.
      changes: batch.members
        .map((m) => ({ field: m.name, from: saved?.roles[m.id]?.role ?? m.role, to: roleOf.get(m.id) }))
        .filter((c) => c.from !== c.to),
    });
  });
}

export async function renameBatch(batchId: number, label: string, actor: string): Promise<void> {
  await requireDb().transaction(async (tx) => {
    const [taken] = await tx
      .select({ id: batches.id })
      .from(batches)
      .where(and(eq(batches.label, label), ne(batches.id, batchId)));
    if (taken) throw new UserError("Another batch already has this name.");
    const [before] = await tx.select().from(batches).where(eq(batches.id, batchId)).for("update");
    if (!before) throw new UserError("That batch no longer exists.");
    await tx.update(batches).set({ label }).where(eq(batches.id, batchId));
    await recordAudit(tx, {
      actor,
      action: "batch.rename",
      summary: `Renamed the batch "${before.label}"`,
      changes: diff({ label: before.label }, { label }),
    });
  });
}

/** Shows another batch as the current committee, e.g. to undo a premature switch. */
export async function makeBatchCurrent(batchId: number, actor: string): Promise<void> {
  await requireDb().transaction(async (tx) => {
    const [before] = await tx
      .update(batches)
      .set({ isCurrent: false })
      .where(eq(batches.isCurrent, true))
      .returning({ label: batches.label });
    const [after] = await tx.update(batches).set({ isCurrent: true }).where(eq(batches.id, batchId)).returning({ label: batches.label });
    if (!after) throw new UserError("That batch no longer exists.");
    await recordAudit(tx, {
      actor,
      action: "batch.make-current",
      summary: `Made "${after.label}" the current batch`,
      changes: diff({ current: before?.label }, { current: after.label }),
    });
  });
}

export async function updateMember(
  memberId: number,
  input: Pick<Member, "name" | "photo" | "message" | "linkedin">,
  actor: string,
): Promise<void> {
  const values = { name: input.name, photo: input.photo, message: input.message || null, linkedin: input.linkedin || null };
  await requireDb().transaction(async (tx) => {
    const [before] = await tx.select().from(members).where(eq(members.id, memberId)).for("update");
    if (!before) throw new UserError("That member no longer exists.");
    await tx.update(members).set(values).where(eq(members.id, memberId));
    await recordAudit(tx, { actor, action: "member.update", summary: `Edited ${before.name}`, changes: diff(before, values) });
  });
}
