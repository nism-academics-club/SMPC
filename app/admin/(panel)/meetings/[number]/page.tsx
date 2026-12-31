import Link from "next/link";
import { notFound } from "next/navigation";
import { MeetingForm } from "@/components/admin/MeetingForm";
import { requireAdmin } from "@/lib/admin-session";
import { blankVotes, getCurrentBatch } from "@/lib/committee";
import { getMeetings } from "@/lib/meeting-store";
import { meetingPath } from "@/lib/meetings";

export default async function EditMeetingPage({ params }: PageProps<"/admin/meetings/[number]">) {
  await requireAdmin();
  const { number } = await params;
  const [batch, meetings] = await Promise.all([getCurrentBatch(), getMeetings()]);
  const m = meetings.find((x) => String(x.number) === number);
  if (!m) notFound();
  return (
    <>
      <p><Link href="/admin/meetings" className="text-sm text-accent hover:underline">← Meetings</Link></p>
      <h1 className="font-display text-3xl text-fg">Review No. {m.number}, {m.date}</h1>
      <p><Link href={meetingPath(m)} prefetch={false} className="text-sm text-accent hover:underline">See its public page</Link></p>
      <MeetingForm
        isNew={false}
        initial={{
          ...m,
          memberVotes: m.memberVotes?.length || m.status === "completed" ? (m.memberVotes ?? []) : blankVotes(batch),
          dataPoints: m.dataPoints ?? [],
          attachments: m.attachments ?? [],
          rbiMatched: m.rbiMatched ?? false,
          confetti: m.confetti ?? false,
        }}
      />
    </>
  );
}
