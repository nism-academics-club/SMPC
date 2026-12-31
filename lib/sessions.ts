const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** The RBI MPC meets every second month, so the SMPC has six sessions a year. */
export const SESSION_MONTHS = [2, 4, 6, 8, 10, 12] as const;

/** A policy session, identified by its month: February 2027, April 2027, ... */
export type PolicySession = { year: number; month: number };

export function monthName(month: number): string {
  return MONTHS[month - 1] ?? "";
}

export function sessionLabel(s: PolicySession): string {
  return `${monthName(s.month)} ${s.year} session`;
}

/** Negative when `a` is earlier than `b`. */
export function compareSessions(a: PolicySession, b: PolicySession): number {
  return a.year - b.year || a.month - b.month;
}

/** The session under way or coming up next, used as the form default. */
export function upcomingSession(now = new Date()): PolicySession {
  const month = now.getMonth() + 1;
  return { year: now.getFullYear(), month: month % 2 === 0 ? month : month + 1 };
}
