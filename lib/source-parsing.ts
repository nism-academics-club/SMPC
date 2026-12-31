/** Helpers for reading numbers and tables out of published pages. */

/** Parses a published number ("23,407,081", "-28,064.80", 7), or null for blanks and dashes. */
export function toNumber(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  if (typeof raw !== "string") return null;
  const s = raw.replace(/[,\s]/g, "").replace(/^[−–]/, "-");
  return /^[+-]?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

export function inRange(label: string, value: number | null | undefined, min: number, max: number): number {
  if (value == null) throw new Error(`${label} was not found in the source`);
  if (value < min || value > max) throw new Error(`${label} of ${value} is outside the plausible range ${min} to ${max}`);
  return value;
}

/** toFixed without "-0.00". */
export const fixed = (value: number, digits: number) => value.toFixed(digits).replace(/^-(0(?:\.0+)?)$/, "$1");

export function pageText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&#39;|&rsquo;|’/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** The non-empty cells of every table row. Copes with nested tables and missing end tags. */
export function tableRows(html: string): string[][] {
  return html
    .split(/<tr\b[^>]*>/i)
    .slice(1)
    .map((row) =>
      (row.split(/<\/tr>/i)[0] ?? "")
        .split(/<t[dh]\b[^>]*>/i)
        .slice(1)
        .map(pageText)
        .filter(Boolean),
    );
}

/** Numbers to the right of a row label, with null for dashes and ranges. */
export function rowNumbers(html: string, label: RegExp): Array<number | null> | null {
  for (const cells of tableRows(html)) {
    const at = cells.findIndex((c) => label.test(c));
    if (at >= 0 && at < cells.length - 1) return cells.slice(at + 1).map(toNumber);
  }
  return null;
}

/** What an ASP.NET page's form would send: its hidden fields and the choice in each list. */
export function formFields(html: string): Record<string, string> {
  const decode = (s = "") => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  const attribute = (tag: string, name: string) => new RegExp(`\\b${name}=["']([^"']*)["']`, "i").exec(tag)?.[1];
  const fields: Record<string, string> = {};
  for (const [tag] of html.matchAll(/<input\b[^>]*\btype="hidden"[^>]*>/gi)) {
    const name = attribute(tag, "name");
    if (name) fields[name] = decode(attribute(tag, "value"));
  }
  for (const [, open = "", options = ""] of html.matchAll(/<select\b([^>]*)>([\s\S]*?)<\/select>/gi)) {
    const name = attribute(open, "name");
    const tags = options.match(/<option\b[^>]*>/gi) ?? [];
    if (name) fields[name] = decode(attribute(tags.find((t) => /\bselected\b/i.test(t)) ?? tags[0] ?? "", "value"));
  }
  return fields;
}

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** The current month in India, counted from year 0. */
export function indiaMonth(now: Date): number {
  const india = new Date(now.getTime() + 5.5 * 3_600_000);
  return india.getUTCFullYear() * 12 + india.getUTCMonth();
}
