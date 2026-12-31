import { shareCard, shareSize } from "@/components/ShareCard";

export const alt = "SMPC resolutions archive";
export const size = shareSize;
export const contentType = "image/png";

export default function Image() {
  return shareCard({
    eyebrow: "SMPC · Resolutions archive",
    title: "Every rate decision, vote and stance",
    detail: "Each resolution of the student committee, compared with the RBI MPC.",
  });
}
