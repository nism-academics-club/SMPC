import type { FetchResult } from "./fetchers";
import type { SourceReader } from "./source-client";
import { formFields, indiaMonth, inRange, MONTHS, tableRows, toNumber } from "./source-parsing";

const REPORT = "https://www.fpi.nsdl.co.in/web/Reports/Yearwise.aspx?RptType=6";

export function parseFpiMonth(html: string, month: number): FetchResult {
  const year = Math.floor(month / 12);
  const name = MONTHS[month % 12]!;
  if (!html.includes(`Calendar Year - ${year}`) || !html.includes("INR Crores")) throw new Error(`NSDL did not show ${year} in ₹ crore`);
  // Equity, debt, hybrid, mutual fund and AIF columns, then their total.
  const cells = tableRows(html).find((row) => row[0]?.replace(/[\s*]+$/, "") === name)?.slice(1).map(toNumber) ?? [];
  const total = inRange(`Net FPI flows in ${name} ${year} (₹ crore)`, cells.at(-1), -500_000, 500_000);
  const parts = cells.slice(0, -1).reduce<number>((sum, n) => sum + (n ?? Number.NaN), 0);
  // Each column is rounded on its own.
  if (!(Math.abs(parts - total) <= cells.length)) throw new Error("NSDL's columns don't add up to its total");
  const amount = Math.abs(total).toLocaleString("en-IN");
  return {
    value: `${total < 0 ? "-" : "+"}${amount}`,
    asOf: `NSDL, ${name.slice(0, 3)} ${year} (all segments)`,
    note: `Foreign portfolio investors were net ${total < 0 ? "sellers" : "buyers"} of ₹${amount} crore of Indian securities in ${name} ${year}, across equity, debt, hybrid, mutual fund and AIF segments, from NSDL.`,
  };
}

/** The last full month. The running month's total still changes every day. */
export async function fetchFpiFlows(http: SourceReader, now: Date): Promise<FetchResult> {
  const month = indiaMonth(now) - 1;
  const form = { ...formFields(await http.text("NSDL", REPORT)), __EVENTTARGET: "ddl", ddl: String(Math.floor(month / 12)) };
  return parseFpiMonth(await http.text("NSDL", REPORT, form), month);
}
