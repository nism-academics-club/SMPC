import type { FetchResult } from "./fetchers";
import type { ComputedTag, FetcherTag } from "./indicators";
import { fixed } from "./source-parsing";

/** Cards that are worked out from the latest values of two others: the first minus the second. */
type Computed = { from: [string, string]; unit: "%" | "bps"; note: string; /** Which of the two sets the card's date. */ dated: 0 | 1 };

export const computed: Record<ComputedTag, Computed> = {
  "computed-real-rate": {
    from: ["repo-rate", "cpi"],
    unit: "%",
    dated: 1,
    note: "Policy repo rate minus the latest headline CPI inflation. Negative means the policy rate is below inflation.",
  },
  "computed-wacr-spread": {
    from: ["wacr", "repo-rate"],
    unit: "bps",
    dated: 0,
    note: "Weighted average call rate minus the policy repo rate, in basis points. Near zero means the call rate, RBI's operating target, is close to the repo rate.",
  },
  "computed-term-spread": {
    from: ["gsec-10y", "repo-rate"],
    unit: "bps",
    dated: 0,
    note: "10-year G-Sec yield minus the policy repo rate, in basis points.",
  },
};

export const isComputed = (tag: FetcherTag | ComputedTag): tag is ComputedTag => tag in computed;

type Value = { value: string; asOf: string };

/** Throws when either card has no usable number yet. */
export function compute(tag: ComputedTag, latest: (id: string) => Value | undefined): FetchResult {
  const { from, unit, note, dated } = computed[tag];
  const inputs = from.map((id) => {
    const entry = latest(id);
    const number = Number(entry?.value.replace(/[,%\s]/g, "") || Number.NaN);
    if (!entry || !Number.isFinite(number)) throw new Error(`"${id}" has no number to compute this from`);
    return { ...entry, number };
  });
  const [a, b] = [inputs[0]!, inputs[1]!];
  const difference = a.number - b.number;
  return {
    value: unit === "bps" ? fixed(difference * 100, 0) : fixed(difference, 2),
    asOf: `Computed · ${inputs[dated]!.asOf}`,
    note: `${note} From ${a.value}% (${a.asOf}) and ${b.value}% (${b.asOf}).`,
  };
}
