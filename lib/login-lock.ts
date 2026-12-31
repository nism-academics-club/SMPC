/** `[failed attempts in the last day, minutes to wait after the latest one]`, mildest first. */
type LockSteps = ReadonlyArray<readonly [attempts: number, minutes: number]>;

/** From one address. */
export const IP_LOCKS: LockSteps = [[5, 15], [10, 60]];
/** Against one admin ID, from any address. */
export const ID_LOCKS: LockSteps = [[10, 15], [20, 60]];

/** A ceiling across all addresses and IDs. */
export const TOTAL_WINDOW_MINUTES = 15;
export const MAX_ATTEMPTS_TOTAL = 100;

/** Whole minutes left of a lock, or 0. After a lock ends, each further failure starts it again. */
export function remainingLock(attempts: number, minutesSinceLast: number, steps: LockSteps): number {
  const minutes = steps.findLast(([n]) => attempts >= n)?.[1];
  if (!minutes) return 0;
  return Math.max(0, Math.ceil(minutes - minutesSinceLast));
}
