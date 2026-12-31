import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RateChart } from "@/components/RateChart";
import { seedMeetings, type Meeting } from "@/lib/meetings";
import { compareRates, getRepoRateEntries, type RepoRateEntry } from "@/lib/rate-comparison";
import { filterOptions, filterResolutions, NO_FILTERS, toResolutions } from "@/lib/resolutions";
import { parseMonthYear } from "@/lib/sessions";

const meeting = (number: number, date: string, rate: string, extra: Partial<Meeting> = {}): Meeting => ({
  number, date, rate, status: "completed", decision: "HIKE", stance: "Neutral", vote: "5-0", ...extra,
});
const entry = (value: string, asOf: string, loggedAt: string, checkedAt = loggedAt): RepoRateEntry => ({
  value, asOf, loggedAt: new Date(loggedAt), checkedAt: new Date(checkedAt),
});

describe("parseMonthYear", () => {
  it.each([
    ["5 April 2026", { year: 2026, month: 4 }],
    ["Dec 2026 RBI MPC (4 Dec)", { year: 2026, month: 12 }],
    ["RBI homepage · 2026-12-31", null],
    ["Soon", null],
  ])("reads %s", (text, expected) => expect(parseMonthYear(text)).toEqual(expected));
});

describe("compareRates", () => {
  it("pairs the bundled meetings with the RBI's decisions", async () => {
    const points = compareRates(seedMeetings, await getRepoRateEntries());
    expect(points.map((p) => [p.month, p.year, p.smpc, p.rbi])).toEqual([
      ["Apr", 2026, 5.25, 5.25],
      ["Jun", 2026, 5.25, 5.25],
      ["Aug", 2026, 5.25, 5.25],
      ["Oct", 2026, 5.5, 5.5],
    ]);
  });

  it("shows where the committees differed", async () => {
    const [p] = compareRates([meeting(5, "December 2026", "5.75%")], await getRepoRateEntries());
    expect(p).toMatchObject({ smpc: 5.75, rbi: 6 });
  });

  it("keeps a decision in its session after the daily refresh relabels it", () => {
    const entries = [
      entry("5.50", "Oct 2026 RBI MPC (7 Oct)", "2026-12-20"),
      entry("6.00", "RBI homepage · 2027-01-15", "2026-12-20", "2027-01-15"),
    ];
    const points = compareRates([meeting(4, "5 October 2026", "5.50%"), meeting(5, "December 2026", "5.75%")], entries);
    expect(points.map((p) => p.rbi)).toEqual([5.5, 6]);
  });

  it("waits for the RBI's decision, then carries an unchanged rate forward", () => {
    const feb = [meeting(6, "February 2027", "6.00%")];
    const checked = (at: string) => [entry("6.00", `RBI homepage · ${at}`, "2026-12-20", at)];
    expect(compareRates(feb, checked("2027-02-03"))[0]?.rbi).toBeNull();
    expect(compareRates(feb, checked("2027-03-01"))[0]?.rbi).toBe(6);
    expect(compareRates([{ ...feb[0]!, rbiMatched: true }], checked("2027-02-03"))[0]?.rbi).toBe(6);
  });

  it("counts a meeting held just before the session month towards that session", () => {
    const [p] = compareRates([meeting(6, "31 January 2027", "6.25%")], [entry("6.25", "Feb 2027 RBI MPC", "2027-02-05")]);
    expect(p).toMatchObject({ month: "Feb", year: 2027, rbi: 6.25 });
  });

  it("skips upcoming meetings and ones without a usable date or rate", () => {
    expect(compareRates([meeting(6, "To be decided", "6.00%"), meeting(7, "April 2027", "", {}), meeting(8, "June 2027", "6.00%", { status: "upcoming" })], [])).toEqual([]);
  });
});

describe("RateChart", () => {
  it("summarises the match and marks undecided meetings as pending", () => {
    const html = renderToStaticMarkup(createElement(RateChart, {
      points: [
        { number: 4, month: "Oct", year: 2026, smpc: 5.5, rbi: 5.5 },
        { number: 5, month: "Dec", year: 2026, smpc: 5.75, rbi: 6 },
        { number: 6, month: "Feb", year: 2027, smpc: 6, rbi: null },
      ],
    }));
    expect(html).toContain("same rate as the RBI in 1 of 2 meetings");
    expect(html).toContain("SMPC 25 bps lower");
    expect(html).toContain("Pending");
  });

  it("renders nothing without meetings", () => {
    expect(renderToStaticMarkup(createElement(RateChart, { points: [] }))).toBe("");
  });
});

describe("resolutions archive", () => {
  const all = toResolutions([...seedMeetings, meeting(5, "February 2027", "5.75%", { stance: "Calibrated Tightening" }), meeting(6, "April 2027", "", { status: "upcoming" })]);
  const numbers = (f: Partial<typeof NO_FILTERS>) => filterResolutions(all, { ...NO_FILTERS, ...f }).map((r) => r.number);

  it("lists completed meetings, newest first", () => expect(numbers({})).toEqual([5, 4, 3, 2, 1]));

  it("filters by year, decision and stance together", () => {
    expect(numbers({ year: "2026" })).toEqual([4, 3, 2, 1]);
    expect(numbers({ year: "2026", decision: "HIKE" })).toEqual([4]);
    expect(numbers({ decision: "HOLD", stance: "Neutral" })).toEqual([3, 1]);
  });

  it("finds resolutions containing every search word", () => {
    expect(numbers({ query: "  HIKE 5.75% " })).toEqual([5]);
    expect(numbers({ query: "kharif" })).toEqual([3]);
    expect(numbers({ query: "no such words" })).toEqual([]);
  });

  it("offers only choices that occur", () => {
    expect(filterOptions(all)).toEqual({
      years: [2027, 2026],
      decisions: ["HIKE", "HOLD"],
      stances: ["Calibrated Tightening", "Neutral", "Status Quo with Hawkish Watch"],
    });
  });
});
