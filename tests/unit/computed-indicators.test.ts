import { describe, expect, it } from "vitest";
import { compute, computed } from "@/lib/computed-indicators";
import { indicators } from "@/lib/indicators";

const latest = (values: Record<string, string>) => (id: string) => (values[id] === undefined ? undefined : { value: values[id], asOf: `${id} date` });

describe("computed cards", () => {
  const board = latest({ "repo-rate": "6.00", cpi: "6.17", wacr: "6.04", "gsec-10y": "7.27" });

  it("subtracts one card from another", () => {
    expect(compute("computed-real-rate", board)).toMatchObject({ value: "-0.17", asOf: "Computed · cpi date" });
    expect(compute("computed-wacr-spread", board)).toMatchObject({ value: "4", asOf: "Computed · wacr date" });
    expect(compute("computed-term-spread", board).value).toBe("127");
  });

  it("fails when a card has no number", () => {
    expect(() => compute("computed-real-rate", latest({ "repo-rate": "6.00" }))).toThrow('"cpi" has no number');
    expect(() => compute("computed-real-rate", latest({ "repo-rate": "6.00", cpi: "" }))).toThrow('"cpi" has no number');
    expect(() => compute("computed-real-rate", latest({ "repo-rate": "6.00", cpi: "Mixed" }))).toThrow('"cpi" has no number');
  });

  it("uses cards that exist", () => {
    const ids = new Set(indicators.map((i) => i.id));
    for (const { from } of Object.values(computed)) for (const id of from) expect(ids).toContain(id);
    expect(ids.size).toBe(indicators.length);
  });
});
