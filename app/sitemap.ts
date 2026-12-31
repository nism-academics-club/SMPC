import type { MetadataRoute } from "next";
import { getMeetings } from "@/lib/meeting-store";
import { meetingPath } from "@/lib/meetings";
import { siteUrl } from "@/lib/site";

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const meetings = await getMeetings();
  return [
    { url: new URL("/", base).href, changeFrequency: "daily", priority: 1 },
    { url: new URL("/committee", base).href, changeFrequency: "monthly", priority: 0.6 },
    { url: new URL("/resolutions", base).href, changeFrequency: "monthly", priority: 0.8 },
    ...meetings
      .filter((m) => m.status === "completed")
      .map((m) => ({ url: new URL(meetingPath(m), base).href, changeFrequency: "monthly" as const, priority: 0.8 })),
  ];
}
