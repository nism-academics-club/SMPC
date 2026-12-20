import { shareCard, shareSize } from "@/components/ShareCard";
import { getMeeting, meetings } from "@/lib/meetings";

export const alt = "SMPC meeting decision";
export const size = shareSize;
export const contentType = "image/png";

export function generateStaticParams() {
  return meetings.map((m) => ({ number: String(m.number) }));
}

export default async function Image({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const m = getMeeting(number);
  if (!m) return shareCard({ eyebrow: "SMPC", title: "Meeting not found", detail: "" });
  return shareCard({
    eyebrow: `SMPC Review No. ${m.number} · ${m.date}`,
    title: m.decision ? `${m.decision} · repo rate ${m.rate}` : "Upcoming review",
    detail: m.decision
      ? `Stance: ${m.stance}. Vote ${m.vote}${m.voteSummary ? ` (${m.voteSummary.toLowerCase()})` : ""}.${
          m.rbiMatched ? " Matched the RBI MPC." : ""
        }`
      : (m.next ?? "Scheduled."),
  });
}
