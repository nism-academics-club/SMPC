import Image from "next/image";
import Link from "next/link";
import { BatchActions } from "@/components/admin/BatchActions";
import { RolesForm } from "@/components/admin/RolesForm";
import { cardClass, primaryButton } from "@/components/admin/styles";
import { RoleHistoryTable } from "@/components/RoleHistoryTable";
import { requireAdmin } from "@/lib/admin-session";
import { getBatches, type Batch } from "@/lib/committee";
import { formatDateTime } from "@/lib/format";
import { compareSessions, sessionLabel, upcomingSession } from "@/lib/sessions";

function MemberList({ batch }: { batch: Batch }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {batch.members.map((m) => (
        <li key={m.id} className="flex items-center gap-3">
          <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-fg/10">
            <Image src={m.photo} alt="" fill sizes="48px" className="object-cover object-[center_15%]" />
          </span>
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-medium text-fg">{m.name}</span>
            <span className="block text-fg-muted/80">{m.role}</span>
          </span>
          <Link href={`/admin/committee/members/${m.id}`} className="text-sm text-accent hover:underline">
            Edit<span className="sr-only"> {m.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Every save, including ones later replaced within the same session. */
function ChangeLog({ batch }: { batch: Batch }) {
  return (
    <details>
      <summary className="cursor-pointer text-sm font-medium text-accent">Every saved change ({batch.changes.length})</summary>
      <ol className="mt-3 space-y-3">
        {batch.changes.toReversed().map((c) => (
          <li key={c.id} className="rounded-lg border border-fg/10 p-3 text-sm">
            <p className="font-medium text-fg">{sessionLabel(c.session)}{c.note && `: ${c.note}`}</p>
            <p className="text-xs text-fg-muted/75">Saved {formatDateTime(c.createdAt)} by {c.changedBy}</p>
            <p className="mt-1 text-fg-muted/85">
              {batch.members.map((m) => `${m.name}: ${c.roles[m.id]?.role ?? "not recorded"}`).join("; ")}
            </p>
          </li>
        ))}
      </ol>
    </details>
  );
}

export default async function CommitteePage() {
  await requireAdmin();
  const batches = await getBatches();
  const current = batches.find((b) => b.isCurrent);
  const past = batches.filter((b) => !b.isCurrent);

  // Default to the coming session, or the latest saved one if that is later.
  const latest = current?.changes.at(-1)?.session;
  const coming = upcomingSession();
  const defaultSession = latest && compareSessions(latest, coming) > 0 ? latest : coming;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl text-fg">Committee</h1>
        <Link href="/admin/committee/new" className={primaryButton}>Add a new batch</Link>
      </div>
      {current && (
        <>
          <section className={`${cardClass} space-y-5`}>
            <h2 className="font-display text-xl text-fg">Current batch: {current.label}</h2>
            <MemberList batch={current} />
            <BatchActions key={current.label} id={current.id} label={current.label} isCurrent />
          </section>
          <section className={`${cardClass} space-y-5`}>
            <h2 className="font-display text-xl text-fg">Change roles</h2>
            <RolesForm key={current.changes.at(-1)?.id} batch={current} defaultSession={defaultSession} />
          </section>
          <section className={`${cardClass} space-y-5`}>
            <h2 className="font-display text-xl text-fg">Role history</h2>
            <RoleHistoryTable batch={current} />
            <ChangeLog batch={current} />
          </section>
        </>
      )}
      {past.map((b) => (
        <section key={b.id} className={`${cardClass} space-y-5`}>
          <h2 className="font-display text-xl text-fg">Past batch: {b.label}</h2>
          <MemberList batch={b} />
          <RoleHistoryTable batch={b} />
          <ChangeLog batch={b} />
          <BatchActions key={b.label} id={b.id} label={b.label} isCurrent={false} />
        </section>
      ))}
    </>
  );
}
