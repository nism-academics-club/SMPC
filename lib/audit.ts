import { and, desc, like, lt, notLike } from "drizzle-orm";
import { getDb, type Db } from "./db";
import { adminAuditLog, type AuditChange, type AuditRow } from "./db/schema";

export type AuditEntry = {
  actor: string;
  action: string;
  summary: string;
  changes?: AuditChange[];
  ip?: string;
};

/**
 * Adds a row to the admin audit log. Pass the transaction that makes the
 * change, so the change and its record are saved together or not at all.
 * Never put passwords, tokens or other secrets in an entry.
 */
export async function recordAudit(db: Pick<Db, "insert">, entry: AuditEntry): Promise<void> {
  await db.insert(adminAuditLog).values(entry);
}

const isEmpty = (v: unknown) => v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);

/** JSON with sorted keys, because jsonb columns don't keep the order of keys. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
  );
}

/**
 * The fields that differ. With values on both sides only the fields of `after`
 * count, so ids and timestamps of a database row are left out.
 */
export function diff(before: Record<string, unknown>, after: Record<string, unknown>): AuditChange[] {
  const fields = Object.keys(Object.keys(after).length ? after : before);
  return fields.flatMap((field) => {
    const from = before[field];
    const to = after[field];
    if ((isEmpty(from) && isEmpty(to)) || canonical(from) === canonical(to)) return [];
    return [{ field, ...(isEmpty(from) ? {} : { from }), ...(isEmpty(to) ? {} : { to }) }];
  });
}

export const AUDIT_PAGE_SIZE = 50;
export type AuditFilter = "all" | "changes" | "sign-ins";

/** One page of the log, newest first. `before` is the last id of the previous page. */
export async function getAuditLog(filter: AuditFilter, before?: number): Promise<{ rows: AuditRow[]; next?: number }> {
  const db = getDb();
  if (!db) return { rows: [] };
  const signIns = "login.%";
  const rows = await db
    .select()
    .from(adminAuditLog)
    .where(
      and(
        before ? lt(adminAuditLog.id, before) : undefined,
        filter === "sign-ins" ? like(adminAuditLog.action, signIns) : undefined,
        filter === "changes" ? notLike(adminAuditLog.action, signIns) : undefined,
      ),
    )
    .orderBy(desc(adminAuditLog.id))
    .limit(AUDIT_PAGE_SIZE + 1);
  const page = rows.slice(0, AUDIT_PAGE_SIZE);
  return { rows: page, next: rows.length > AUDIT_PAGE_SIZE ? page.at(-1)!.id : undefined };
}
