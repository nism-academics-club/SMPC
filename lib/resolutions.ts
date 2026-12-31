import type { Meeting, MeetingDecision, MeetingStance } from "./meetings";
import { parseMonthYear } from "./sessions";

/** A past resolution as listed in the archive. */
export type Resolution = {
  number: number;
  date: string;
  year?: number;
  decision?: MeetingDecision;
  rate?: string;
  stance?: MeetingStance;
  vote?: string;
  voteSummary?: string;
  documentUrl?: string;
  /** Lower-case text the search box looks through. */
  searchText: string;
};

export type ResolutionFilters = { query: string; year: string; decision: string; stance: string };

export const NO_FILTERS: ResolutionFilters = { query: "", year: "", decision: "", stance: "" };

/** Completed meetings, newest first. */
export function toResolutions(meetings: Meeting[]): Resolution[] {
  return meetings
    .filter((m) => m.status === "completed")
    .map((m) => ({
      number: m.number,
      date: m.date,
      year: parseMonthYear(m.date)?.year,
      decision: m.decision,
      rate: m.rate,
      stance: m.stance,
      vote: m.vote,
      voteSummary: m.voteSummary,
      documentUrl: m.documentUrl,
      searchText: [`review no. ${m.number}`, m.date, m.decision, m.rate, m.stance, m.vote, m.voteSummary, m.rationale]
        .filter(Boolean)
        .join(" ")
        .toLowerCase(),
    }))
    .sort((a, b) => b.number - a.number);
}

/** Resolutions that meet every filter and contain every search word. */
export function filterResolutions(resolutions: Resolution[], f: ResolutionFilters): Resolution[] {
  const words = f.query.toLowerCase().split(/\s+/).filter(Boolean);
  return resolutions.filter(
    (r) =>
      (!f.year || String(r.year) === f.year) &&
      (!f.decision || r.decision === f.decision) &&
      (!f.stance || r.stance === f.stance) &&
      words.every((w) => r.searchText.includes(w)),
  );
}

/** The choices for each filter: only values that occur, so none leads nowhere. */
export function filterOptions(resolutions: Resolution[]) {
  const distinct = <T,>(values: (T | undefined)[]) => [...new Set(values.filter((v): v is T => v !== undefined))];
  return {
    years: distinct(resolutions.map((r) => r.year)).sort((a, b) => b - a),
    decisions: distinct(resolutions.map((r) => r.decision)),
    stances: distinct(resolutions.map((r) => r.stance)).sort(),
  };
}
