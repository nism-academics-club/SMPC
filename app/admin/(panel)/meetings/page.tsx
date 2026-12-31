import Link from "next/link";
import { cardClass, primaryButton } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin-session";
import { getMeetings } from "@/lib/meeting-store";

export default async function MeetingsPage() {
  await requireAdmin();
  const meetings = (await getMeetings()).toReversed();
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl text-fg">Meetings</h1>
        <Link href="/admin/meetings/new" className={primaryButton}>Add a meeting</Link>
      </div>
      <ul className={`${cardClass} divide-y divide-fg/10`}>
        {meetings.map((m) => (
          <li key={m.number} className="relative flex flex-wrap items-baseline justify-between gap-x-4 py-3 hover:bg-fg/3">
            <Link href={`/admin/meetings/${m.number}`} className="font-medium text-fg after:absolute after:inset-0">
              Review No. {m.number}, {m.date}
            </Link>
            <span className="text-sm text-fg-muted/85">
              {m.decision ? `${m.decision} at ${m.rate}` : "Upcoming"}
              {m.status === "completed" && !m.documentUrl && " · no minutes uploaded"}
            </span>
          </li>
        ))}
        {meetings.length === 0 && <li className="text-sm text-fg-muted/85">No meetings yet.</li>}
      </ul>
    </>
  );
}
