import { describe, expect, it } from "vitest";
import seed from "@/data/history.json";
import {
  appendManual,
  DatabaseNotConfiguredError,
  deleteEntry,
  getHistory,
  getLatestAll,
  numericDelta,
  recordFetched,
} from "@/lib/history";
import { indicators } from "@/lib/indicators";

describe("numericDelta", () => {
  it("reports a rise with a sign and two decimals", () => {
    expect(numericDelta("5.50", "6.00")).toEqual({ text: "+0.50 vs prev", trend: "up" });
  });

  it("reports a fall", () => {
    expect(numericDelta("92.10", "91.85")).toEqual({ text: "-0.25 vs prev", trend: "down" });
  });

  it("treats equal values as unchanged", () => {
    expect(numericDelta("4.20", "4.2")).toEqual({ text: "Unchanged", trend: "flat" });
  });

  it("ignores thousands separators", () => {
    expect(numericDelta("40,031", "58,443")).toEqual({ text: "+18412.00 vs prev", trend: "up" });
  });

  it("returns null for non-numeric values", () => {
    expect(numericDelta("Mixed", "5.0")).toBeNull();
    expect(numericDelta("5.0", "N/A")).toBeNull();
  });
});

describe("history without a database", () => {
  const store = seed as Record<string, Array<{ value: string }>>;

  it("serves the latest seed entry and count for every indicator with history", async () => {
    const latest = await getLatestAll();
    for (const [id, entries] of Object.entries(store)) {
      expect(latest.get(id)?.latest.value).toBe(entries.at(-1)?.value);
      expect(latest.get(id)?.count).toBe(entries.length);
    }
  });

  it("serves an indicator's full history, oldest first", async () => {
    const history = await getHistory("repo-rate");
    expect(history.length).toBe(store["repo-rate"]?.length);
    expect(history.at(-1)?.value).toBe(store["repo-rate"]?.at(-1)?.value);
  });

  it("returns an empty history for an unknown indicator", async () => {
    expect(await getHistory("does-not-exist")).toEqual([]);
  });

  it("refuses writes", async () => {
    await expect(recordFetched("repo-rate", { value: "6.00", asOf: "x", note: "x" })).rejects.toBeInstanceOf(
      DatabaseNotConfiguredError,
    );
    await expect(appendManual("cpi", { value: "1", asOf: "x", note: "x" }, "x")).rejects.toBeInstanceOf(
      DatabaseNotConfiguredError,
    );
    await expect(deleteEntry("cpi", 1, "x")).rejects.toBeInstanceOf(DatabaseNotConfiguredError);
  });
});

describe("seed data", () => {
  it("has history for every indicator card", () => {
    const store = seed as Record<string, unknown[]>;
    for (const i of indicators) expect(store[i.id], i.id).toBeDefined();
  });

  it("has no history for indicators that don't exist", () => {
    const ids = new Set(indicators.map((i) => i.id));
    for (const id of Object.keys(seed)) expect(ids.has(id), id).toBe(true);
  });
});
