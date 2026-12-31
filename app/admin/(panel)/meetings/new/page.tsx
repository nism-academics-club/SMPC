import { MeetingForm } from "@/components/admin/MeetingForm";
import { requireAdmin } from "@/lib/admin-session";
import { blankVotes, getCurrentBatch } from "@/lib/committee";
import { getMeetings } from "@/lib/meeting-store";
import { monthName, upcomingSession } from "@/lib/sessions";

export default async function NewMeetingPage() {
  await requireAdmin();
  const [batch, meetings] = await Promise.all([getCurrentBatch(), getMeetings()]);
  const session = upcomingSession();
  return (
    <>
      <h1 className="font-display text-3xl text-fg">Add a meeting</h1>
      <MeetingForm
        isNew
        initial={{
          number: (meetings.at(-1)?.number ?? 0) + 1,
          date: `${monthName(session.month)} ${session.year}`,
          status: "completed",
          memberVotes: blankVotes(batch),
          dataPoints: [],
          attachments: [],
          rbiMatched: false,
          confetti: false,
        }}
      />
    </>
  );
}
