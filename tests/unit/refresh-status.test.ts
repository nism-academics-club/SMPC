import { describe, expect, it } from "vitest";
import type { RefreshResult, RefreshRunRow } from "@/lib/db/schema";
import type { HistoryEntry } from "@/lib/history";
import { indicators } from "@/lib/indicators";
import { errorText } from "@/lib/refresh";
import { indicatorStatuses, runOutcome } from "@/lib/refresh-status";

const now = new Date("2026-12-31T12:00:00Z");
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);

const entry = (hours: number, fetchedBy: "auto" | "manual"): { latest: HistoryEntry } => ({
  latest: { value: "1", asOf: "x", note: "n", fetchedAt: hoursAgo(hours).toISOString(), fetchedBy },
});
const run = (hours: number, results: RefreshResult[], finished = true): RefreshRunRow => ({
  id: 1,
  trigger: "cron",
  startedBy: null,
  startedAt: hoursAgo(hours),
  finishedAt: finished ? hoursAgo(hours) : null,
  results,
});
const ok: RefreshResult = { id: "usd-inr", status: "unchanged", value: "1" };
const failed: RefreshResult = { id: "usd-inr", status: "fetch-failed", error: "Frankfurter answered HTTP 503." };

function status(id: string, latest?: { latest: HistoryEntry }, runs: RefreshRunRow[] = [], at = now) {
  const map = new Map(latest ? [[id, latest]] : []);
  return indicatorStatuses(indicators.filter((i) => i.id === id), map, runs, at)[0]!;
}

describe("automatic indicators", () => {
  it("shows the last failure without a warning while a success is recent", () => {
    const s = status("usd-inr", entry(14, "auto"), [run(1, [failed]), run(14, [ok])]);
    expect(s).toMatchObject({ automatic: true, source: "auto", lastFetch: { ok: false, error: failed.error } });
    expect(s.warning).toBeUndefined();
  });

  it("warns only after 36 hours without a successful fetch", () => {
    expect(status("usd-inr", entry(36, "auto"), [run(36, [ok])]).warning).toBeUndefined();
    expect(status("usd-inr", entry(37, "auto"), [run(1, [failed]), run(37, [ok])]).warning).toBe("Not refreshed for 37 hours");
  });

  it("doesn't let a manual override hide a failing source", () => {
    const s = status("usd-inr", entry(1, "manual"), [run(2, [failed]), run(100, [ok])]);
    expect(s).toMatchObject({ source: "manual", warning: "Not refreshed for 4 days" });
  });

  it("uses the entry's own time when no run is recorded", () => {
    expect(status("usd-inr", entry(5, "auto"))).toMatchObject({ lastFetch: undefined, warning: undefined });
    expect(status("usd-inr", entry(5, "manual")).warning).toBe("No successful automatic fetch on record");
  });
});

describe("manual indicators", () => {
  it("warns by publishing cadence", () => {
    expect(status("core-cpi", entry(24 * 40, "manual")).warning).toBeUndefined();
    expect(status("core-cpi", entry(24 * 50, "manual")).warning).toBe("No new value for 50 days");
    expect(status("monsoon", entry(24 * 400, "manual")).warning).toBeUndefined();
    expect(status("core-cpi").warning).toBe("No value logged yet");
  });

  it("expects Kharif sowing values only in season", () => {
    const old = { latest: { ...entry(0, "manual").latest, fetchedAt: "2026-06-01T00:00:00Z" } };
    expect(status("kharif-sowing", old, [], new Date("2026-07-15T00:00:00Z")).warning).toBe("No new value for 44 days");
    expect(status("kharif-sowing", old).warning).toBeUndefined();
  });
});

describe("runOutcome", () => {
  it("counts sources and spots a run that was cut off", () => {
    expect(runOutcome(run(1, [ok, failed, { id: "us-10y", status: "changed" }]), now)).toEqual({ text: "2 of 3 sources worked, 1 value changed", ok: false });
    expect(runOutcome(run(0, [], false), now)).toEqual({ text: "Running", ok: true });
    expect(runOutcome(run(1, [], false), now)).toEqual({ text: "Did not finish", ok: false });
  });
});

describe("errorText", () => {
  it("adds the network cause and drops URL queries, which can hold keys", () => {
    expect(errorText(new TypeError("fetch failed", { cause: new Error("getaddrinfo ENOTFOUND example.org") }))).toBe("fetch failed: getaddrinfo ENOTFOUND example.org");
    expect(errorText(new Error("Bad answer from https://example.org/x?api_key=abc now"))).toBe("Bad answer from https://example.org/x now");
    expect(errorText("x".repeat(1000))).toHaveLength(300);
  });
});
