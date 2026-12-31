import { existsSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RbiBadge } from "@/components/MeetingBadges";
import {
  adjacentMeetings,
  latestMeeting,
  meetingPath,
  meetingSummary,
  parseMeetingNumber,
  seedMeetings as meetings,
  tallyVotes,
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
    const octoberReview = meetings.find((m) => m.number === 4)!;
    const badge = renderToStaticMarkup(createElement(RbiBadge, { meeting: octoberReview }));

    expect(badge).toContain("Matched RBI MPC");
  });

  it("says the decision differed when the RBI comparison is in but didn't match", () => {
    const meeting = { ...meetings[0]!, rbiMatched: false, rbiMatchNote: "The RBI held instead." };
    const badge = renderToStaticMarkup(createElement(RbiBadge, { meeting }));

    expect(badge).toContain("Differed from RBI MPC");
  });
});

describe("meeting helpers", () => {
  it("builds and parses meeting paths", () => {
    expect(meetingPath(meetings[0]!)).toBe("/meetings/1");
    expect(parseMeetingNumber("12")).toBe(12);
    for (const bad of ["0", "01", "1.5", "-1", "abc", ""]) expect(parseMeetingNumber(bad), bad).toBeUndefined();
  });

  it("tallies votes without counting abstentions", () => {
    const votes = (...v: Array<"Hold" | "Hike" | "Cut" | "Abstain">) => v.map((vote) => ({ vote }));
    expect(tallyVotes(votes("Hold", "Hold", "Hold", "Hold", "Hike", "Abstain"))).toEqual({ vote: "4-1", summary: "Majority" });
    expect(tallyVotes(votes("Hike", "Hike", "Abstain"))).toEqual({ vote: "2-0", summary: "Unanimous" });
    expect(tallyVotes(votes("Hold", "Hike"))?.summary).toContain("Tied");
    expect(tallyVotes(votes("Abstain"))).toBeNull();
  });

  it("tallies every seeded meeting the same way as its record", () => {
    for (const m of meetings) expect(tallyVotes(m.memberVotes ?? [])?.vote, `meeting ${m.number}`).toBe(m.vote);
  });

  it("finds the latest completed meeting", () => {
    const completed = meetings.filter((m) => m.status === "completed");
    expect(latestMeeting(meetings)).toBe(completed.at(-1));
  });

  it("links to the previous and next meetings", () => {
    const first = meetings[0]!;
    expect(adjacentMeetings(meetings, first).prev).toBeUndefined();
    expect(adjacentMeetings(meetings, first).next).toBe(meetings[1]);
    const last = meetings.at(-1)!;
    expect(adjacentMeetings(meetings, last).next).toBeUndefined();
  });

  it("summarises a decision in one sentence", () => {
    const hike = meetings.find((m) => m.decision === "HIKE")!;
    expect(meetingSummary(hike)).toContain(`raised the policy repo rate to ${hike.rate}`);
    const hold = meetings.find((m) => m.decision === "HOLD")!;
    expect(meetingSummary(hold)).toContain(`held the policy repo rate at ${hold.rate}`);
  });
});
