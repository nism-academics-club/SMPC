import type { MetadataRoute } from "next";
import { meetingPath, meetings } from "@/lib/meetings";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    { url: new URL("/", base).href, changeFrequency: "daily", priority: 1 },
    ...meetings
      .filter((m) => m.status === "completed")
      .map((m) => ({ url: new URL(meetingPath(m), base).href, changeFrequency: "monthly" as const, priority: 0.8 })),
  ];
}
