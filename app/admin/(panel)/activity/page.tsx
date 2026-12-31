import Link from "next/link";
import { cardClass, quietButton } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin-session";
import { getAuditLog, type AuditFilter } from "@/lib/audit";
import { formatDateTime } from "@/lib/format";

const filters: Array<{ key: AuditFilter; label: string }> = [
  { key: "all", label: "Everything" },
  { key: "changes", label: "Changes" },
  { key: "sign-ins", label: "Sign-ins" },
];

function show(value: unknown): string {
  if (value === undefined || value === null) return "(empty)";
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > 400 ? `${text.slice(0, 400)}…` : text;
}

/** "rbiMatchNote" as "rbi match note". Names of people and roles contain spaces and stay as they are. */
const fieldLabel = (field: string) => (field.includes(" ") ? field : field.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`));

export default async function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  await requireAdmin();
  const params = await searchParams;
  const filter = filters.find((f) => f.key === params.show)?.key ?? "all";
  const before = Number(params.before);
  const { rows, next } = await getAuditLog(filter, Number.isSafeInteger(before) && before > 0 ? before : undefined);

  return (
    <>
      <h1 className="font-display text-3xl text-fg">Activity</h1>
      <p className="text-sm text-fg-muted/85">
        Every change made in the admin area and every sign-in, newest first. Times are in IST. Nothing here can be edited.
      </p>
      <nav aria-label="Filter" className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link
            key={f.key}
            href={`/admin/activity?show=${f.key}`}
            aria-current={f.key === filter ? "page" : undefined}
            className={`${quietButton} aria-[current=page]:border-accent aria-[current=page]:text-accent`}
          >
            {f.label}
          </Link>
        ))}
      </nav>
      <section aria-label="Log" className={cardClass}>
        {rows.length === 0 && <p className="text-sm text-fg-muted">Nothing here yet.</p>}
        <ul className="divide-y divide-fg/10">
          {rows.map((r) => (
            <li key={r.id} className="py-3 text-sm first:pt-0 last:pb-0">
              <p className="text-fg">{r.summary}</p>
              <p className="mt-0.5 text-xs text-fg-muted/85">
                {r.actor}, {formatDateTime(r.createdAt.toISOString())}
                {r.ip && `, from ${r.ip}`}
              </p>
              {r.changes.length > 0 && (
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs text-accent">
                    {r.changes.length} {r.changes.length === 1 ? "field" : "fields"}
                  </summary>
                  <dl className="mt-2 space-y-2 text-xs">
                    {r.changes.map((c) => (
                      <div key={c.field}>
                        <dt className="font-semibold text-fg">{fieldLabel(c.field)}</dt>
                        <dd className="break-words text-fg-muted">
                          {"from" in c && <><del>{show(c.from)}</del>{" "}</>}
                          <ins className="no-underline">{show(c.to)}</ins>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
            </li>
          ))}
        </ul>
      </section>
      {next && (
        <Link href={`/admin/activity?show=${filter}&before=${next}`} className={quietButton}>
          Older activity
        </Link>
      )}
    </>
  );
}
