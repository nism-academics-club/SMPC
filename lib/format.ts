/** A date and time in Indian Standard Time, e.g. "31 Dec 2026, 7:05 pm". */
export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso));
}
