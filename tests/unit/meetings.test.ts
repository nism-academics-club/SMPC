import { existsSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RbiBadge } from "@/components/MeetingBadges";
import {
  adjacentMeetings,
  getMeeting,
  latestMeeting,
  meetingPath,
  meetings,
  meetingSummary,
} from "@/lib/meetings";

describe("meeting data", () => {
  it("numbers meetings 1, 2, 3... in order", () => {
    expect(meetings.map((m) => m.number)).toEqual(meetings.map((_, i) => i + 1));
  });

  it("gives every completed meeting a decision, rate, stance and vote", () => {
    for (const m of meetings.filter((x) => x.status === "completed")) {
      expect(m.decision, `meeting ${m.number}`).toBeDefined();
      expect(m.rate, `meeting ${m.number}`).toMatch(/^\d+\.\d{2}%$/);
      expect(m.stance, `meeting ${m.number}`).toBeDefined();
      expect(m.vote, `meeting ${m.number}`).toMatch(/^\d-\d$/);
    }
  });

  it("has a vote tally that matches the member votes", () => {
    for (const m of meetings) {
      if (!m.vote || !m.memberVotes) continue;
      const voting = m.memberVotes.filter((v) => v.vote !== "Abstain");
      const [major, minor] = m.vote.split("-").map(Number);
      expect(voting.length, `meeting ${m.number}`).toBe((major ?? 0) + (minor ?? 0));
    }
  });

  it("links only to documents that exist in public/", () => {
    for (const m of meetings) {
      if (!m.documentUrl) continue;
      const file = path.join(process.cwd(), "public", decodeURIComponent(m.documentUrl));
      expect(existsSync(file), m.documentUrl).toBe(true);
    }
  });

  it("shows Review 4 as matched when its RBI rate decision aligns", () => {
    const octoberReview = getMeeting(4)!;
    const badge = renderToStaticMarkup(createElement(RbiBadge, { meeting: octoberReview }));

    expect(badge).toContain("Matched RBI MPC");
  });
});

describe("meeting helpers", () => {
  it("builds and resolves meeting paths", () => {
    const m = meetings[0]!;
    expect(meetingPath(m)).toBe("/meetings/1");
    expect(getMeeting("1")).toBe(m);
    expect(getMeeting(1)).toBe(m);
  });

  it("rejects unknown or malformed meeting numbers", () => {
    expect(getMeeting("999")).toBeUndefined();
    expect(getMeeting("1.5")).toBeUndefined();
    expect(getMeeting("abc")).toBeUndefined();
  });

  it("finds the latest completed meeting", () => {
    const completed = meetings.filter((m) => m.status === "completed");
    expect(latestMeeting()).toBe(completed.at(-1));
  });

  it("links to the previous and next meetings", () => {
    const first = meetings[0]!;
    expect(adjacentMeetings(first).prev).toBeUndefined();
    expect(adjacentMeetings(first).next).toBe(meetings[1]);
    const last = meetings.at(-1)!;
    expect(adjacentMeetings(last).next).toBeUndefined();
  });

  it("summarises a decision in one sentence", () => {
    const hike = meetings.find((m) => m.decision === "HIKE")!;
    expect(meetingSummary(hike)).toContain(`raised the policy repo rate to ${hike.rate}`);
    const hold = meetings.find((m) => m.decision === "HOLD")!;
    expect(meetingSummary(hold)).toContain(`held the policy repo rate at ${hold.rate}`);
  });
});
