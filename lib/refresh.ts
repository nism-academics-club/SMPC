import { desc, eq } from "drizzle-orm";
import { getDb } from "./db";
import { refreshRuns, type RefreshResult, type RefreshRunRow } from "./db/schema";
import { runFetcher } from "./fetchers";
import { DatabaseNotConfiguredError, recordFetched } from "./history";
import { indicators, type FetcherTag } from "./indicators";

const FETCH_TIMEOUT_MS = 15_000;
const MAX_ERROR_LENGTH = 300;

export type RefreshTrigger = RefreshRunRow["trigger"];

/** A short, storable message. URL queries are dropped because they can carry API keys. */
export function errorText(e: unknown): string {
  const message = e instanceof Error ? e.message : String(e);
  // Node reports network problems as "fetch failed" and puts the reason in `cause`.
  const cause = e instanceof Error && e.cause instanceof Error ? e.cause.message : "";
  return (cause ? `${message}: ${cause}` : message)
    .replace(/(https?:\/\/[^\s?#]+)[?#]\S*/g, "$1")
    .slice(0, MAX_ERROR_LENGTH);
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer within ${ms / 1000} seconds.`)), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

async function refreshOne(id: string, fetcher: FetcherTag): Promise<RefreshResult> {
  let result;
  try {
    result = await withTimeout(runFetcher(fetcher), FETCH_TIMEOUT_MS);
    if (!result) throw new Error("The source gave no usable value.");
  } catch (e) {
    console.error("[refresh] fetch failed for", id, e);
    return { id, status: "fetch-failed", error: errorText(e) };
  }
  try {
    const { changed, prev } = await recordFetched(id, result);
    return { id, status: changed ? "changed" : "unchanged", value: result.value, prev };
  } catch (e) {
    console.error("[refresh] write failed for", id, e);
    return { id, status: "write-error", value: result.value, error: "The value was fetched but could not be saved." };
  }
}

/** Keeps the run log from ever stopping the refresh itself. */
async function logRun<T>(write: () => Promise<T>): Promise<T | undefined> {
  try {
    return await write();
  } catch (e) {
    console.error("[refresh] could not record the run", e);
    return undefined;
  }
}

/**
 * Runs every automatic fetcher, stores changed values, and records the run in
 * refresh_runs. Used by /api/refresh and the button on /admin/refresh.
 */
export async function runRefresh(trigger: RefreshTrigger, startedBy?: string): Promise<RefreshResult[]> {
  const db = getDb();
  if (!db) throw new DatabaseNotConfiguredError();

  const run = await logRun(async () => {
    const [row] = await db
      .insert(refreshRuns)
      .values({ trigger, startedBy, startedAt: new Date() })
      .returning({ id: refreshRuns.id });
    return row;
  });
  const results = await Promise.all(
    indicators.flatMap((i) => (i.fetcher ? [refreshOne(i.id, i.fetcher)] : [])),
  );
  if (run) {
    await logRun(() => db.update(refreshRuns).set({ finishedAt: new Date(), results }).where(eq(refreshRuns.id, run.id)));
  }
  return results;
}

export const isFailed = (r: RefreshResult) => r.status === "fetch-failed" || r.status === "write-error";
export const failedResults = (results: RefreshResult[]) => results.filter(isFailed);

/** The latest runs, newest first. */
export async function getRecentRuns(limit: number): Promise<RefreshRunRow[]> {
  const db = getDb();
  if (!db) return [];
  return db.select().from(refreshRuns).orderBy(desc(refreshRuns.startedAt), desc(refreshRuns.id)).limit(limit);
}
