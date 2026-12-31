import Link from "next/link";
import { cardClass } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin-session";
import { getBatches } from "@/lib/committee";
import { indicators } from "@/lib/indicators";
import { getMeetings } from "@/lib/meeting-store";
import { latestMeeting } from "@/lib/meetings";
import { getSubscriberCounts } from "@/lib/newsletter";
import { sessionLabel } from "@/lib/sessions";
import { uploadsConfigured } from "@/lib/storage";

export default async function AdminHome() {
  await requireAdmin();
  const [batches, meetings, subscribers] = await Promise.all([getBatches(), getMeetings(), getSubscriberCounts()]);
  const current = batches.find((b) => b.isCurrent);
  const session = current?.changes.at(-1)?.session;
  const latest = latestMeeting(meetings);
  const manual = indicators.filter((i) => !i.fetcher).length;

  const cards = [
    {
      href: "/admin/committee",
      title: "Committee",
      status: current ? `${current.label}, roles from the ${session ? sessionLabel(session) : "start"}` : "No batch yet",
      detail: "Change roles, edit members and photos, or add a new batch.",
    },
    {
      href: "/admin/indicators",
      title: "Indicators",
      status: `${manual} updated by hand, ${indicators.length - manual} automatic`,
      detail: "Log new values and correct old ones.",
    },
    {
      href: "/admin/meetings",
      title: "Meetings",
      status: latest ? `Latest: Review No. ${latest.number}, ${latest.date}` : "No meetings yet",
      detail: "Add a meeting, upload its minutes, and record votes.",
    },
    {
      href: "/admin/subscribers",
      title: "Subscribers",
      status: `${subscribers.confirmed} confirmed, ${subscribers.pending} pending`,
      detail: "See who signed up for the newsletter, export the list, or unsubscribe someone.",
    },
  ];

  return (
    <>
      <h1 className="font-display text-3xl text-fg">What would you like to update?</h1>
      {!uploadsConfigured() && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
          Photo and PDF uploads are off until SUPABASE_URL and SUPABASE_SECRET_KEY are set on the server. Everything else works.
        </p>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className={`${cardClass} block transition hover:border-accent/50`}>
            <h2 className="font-display text-xl text-fg">{c.title}</h2>
            <p className="mt-2 text-sm text-fg-muted/85">{c.detail}</p>
            <p className="mt-4 text-xs text-fg-muted/75">{c.status}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
