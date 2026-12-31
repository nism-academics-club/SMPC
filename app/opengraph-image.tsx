import { shareCard, shareSize } from "@/components/ShareCard";
import { getMeetings } from "@/lib/meeting-store";
import { latestMeeting } from "@/lib/meetings";

export const alt = "Student Monetary Policy Committee at NISM";
export const size = shareSize;
export const contentType = "image/png";

export const revalidate = 300;

export default async function Image() {
  const latest = latestMeeting(await getMeetings());
  return shareCard({
    eyebrow: "SMPC · NISM",
    title: "Student Monetary Policy Committee",
    detail: latest
      ? `A student-run mirror of the RBI's MPC. Latest decision: ${latest.decision} at ${latest.rate} (${latest.date}).`
      : "A student-run mirror of the RBI's Monetary Policy Committee.",
  });
}
