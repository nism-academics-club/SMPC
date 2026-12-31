import { shareCard, shareSize } from "@/components/ShareCard";
import { getBatches } from "@/lib/committee";

export const alt = "SMPC committee history";
export const size = shareSize;
export const contentType = "image/png";

export const revalidate = 300;

export default async function Image() {
  const current = (await getBatches()).find((b) => b.isCurrent);
  return shareCard({
    eyebrow: "SMPC · Committee history",
    title: "The students behind each decision",
    detail: current
      ? `${current.label}: ${current.members.map((m) => m.name).join(", ")}.`
      : "Every batch that has served, and the role each member held.",
  });
}
