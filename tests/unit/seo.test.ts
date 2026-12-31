import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { siteUrl } from "@/lib/site";
import { seedMeetings as meetings } from "@/lib/meetings";
import { isoDate, meetingLd } from "@/lib/seo";

afterEach(() => vi.unstubAllEnvs());

describe("siteUrl", () => {
  it("prefers NEXT_PUBLIC_SITE_URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://smpc.example.org");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "smpc.vercel.app");
    expect(siteUrl().href).toBe("https://smpc.example.org/");
  });

  it("falls back to the Vercel production domain", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "smpc.vercel.app");
    expect(siteUrl().href).toBe("https://smpc.vercel.app/");
  });
});

describe("sitemap and robots", () => {
  it("lists the home page and every completed meeting, but not the admin area", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://smpc.example.org");
    const urls = (await sitemap()).map((e) => e.url);
    expect([...urls, JSON.stringify(robots())].join(" ")).not.toContain("admin");
    expect(urls[0]).toBe("https://smpc.example.org/");
    expect(urls).toContain("https://smpc.example.org/resolutions");
    for (const m of meetings.filter((x) => x.status === "completed")) {
      expect(urls).toContain(`https://smpc.example.org/meetings/${m.number}`);
    }
  });

  it("keeps crawlers out of the API and points at the sitemap", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://smpc.example.org");
    const r = robots();
    expect(r.rules).toMatchObject({ disallow: "/api/" });
    expect(r.sitemap).toBe("https://smpc.example.org/sitemap.xml");
  });
});

describe("structured data", () => {
  it("dates an article only when the meeting has a full date", () => {
    expect(isoDate("5 October 2026")).toBe("2026-10-05");
    expect(isoDate("June 2026")).toBeUndefined();
    expect(isoDate("5 Octember 2026")).toBeUndefined();
  });

  it("describes completed meetings as articles, and upcoming ones only by breadcrumb", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://smpc.example.org");
    const types = (m: Parameters<typeof meetingLd>[0]) => meetingLd(m).map((n) => (n as { "@type": string })["@type"]);
    expect(types(meetings[0]!)).toEqual(["Article", "BreadcrumbList"]);
    expect(types({ number: 9, date: "April 2027", status: "upcoming" })).toEqual(["BreadcrumbList"]);
    expect(meetingLd(meetings[0]!)[0]).toMatchObject({ url: "https://smpc.example.org/meetings/1", datePublished: "2026-04-05" });
  });
});
