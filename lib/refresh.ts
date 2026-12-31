import { desc, eq } from "drizzle-orm";
import { getDb } from "./db";
import { refreshRuns, type RefreshResult, type RefreshRunRow } from "./db/schema";
import { compute, isComputed } from "./computed-indicators";
import { runFetcher, type FetchResult } from "./fetchers";
import { DatabaseNotConfiguredError, getLatestAll, recordFetched } from "./history";
import { indicators } from "./indicators";
import { SourceClient, SourceReader } from "./source-client";

/**
 * The longest one card may take, including waiting for its turn and retries.
 * Leaves room in the routes' `maxDuration` for saving and the computed cards.
 */
const FETCH_TIMEOUT_MS = 120_000;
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

/** Never throws, so one failing source can't stop the others. `attempts` is read once `read` has ended. */
async function refreshOne(id: string, read: () => Promise<FetchResult | null>, attempts?: () => number): Promise<RefreshResult> {
  let result;
  const tried = () => (attempts ? { attempts: attempts() } : {});
  try {
    result = await withTimeout(read(), FETCH_TIMEOUT_MS);
  } catch (e) {
    console.error("[refresh] fetch failed for", id, e);
    return { id, status: "fetch-failed", error: errorText(e), ...tried() };
  }
  if (!result) return { id, status: "unchanged", ...tried() };
  try {
    const { changed, prev } = await recordFetched(id, result);
    return { id, status: changed ? "changed" : "unchanged", value: result.value, prev, ...tried() };
  } catch (e) {
    console.error("[refresh] write failed for", id, e);
    return { id, status: "write-error", value: result.value, error: "The value was fetched but could not be saved.", ...tried() };
  }
}

/** Fetches every automatic card, then works out the computed ones from what is saved by then. */
async function refreshAll(): Promise<RefreshResult[]> {
  const client = new SourceClient();
  const fetched = indicators.flatMap(({ id, fetcher }) => {
    if (!fetcher || isComputed(fetcher)) return [];
    const http = new SourceReader(client);
    return [refreshOne(id, () => runFetcher(fetcher, http), () => http.attempts)];
  });
  const results = await Promise.all(fetched);

  const latest = getLatestAll();
  // Each computed card awaits `latest` itself and reports the failure.
  latest.catch(() => {});
  const computed = indicators.flatMap(({ id, fetcher }) =>
    fetcher && isComputed(fetcher)
      ? [refreshOne(id, async () => { const values = await latest; return compute(fetcher, (from) => values.get(from)?.latest); })]
      : [],
  );
  return [...results, ...(await Promise.all(computed))];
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
  const results = await refreshAll();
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
