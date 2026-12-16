import { NextResponse } from "next/server";
import { indicators } from "@/lib/indicators";
import { readHistory, latest } from "@/lib/history";
import { runFetcher } from "@/lib/fetchers";
import type { IndicatorTrend } from "@/lib/indicators";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// --- Live overlay for auto-fetched cards ------------------------------------
// On Vercel the filesystem is read-only, so the scheduler cannot persist new
// values to history.json. Instead, the four fetcher-backed indicators are
// re-fetched live at request time and overlaid on top of the committed history
// baseline. A per-instance in-memory cache (TTL below) keeps us from hitting
// upstream sources on every page load; on failure we fall back to the last
// cached live value, then to history.json. This is what makes the live cards
// stay current in production without a redeploy.
const LIVE_TTL_MS = 30 * 60_000; // re-fetch each source at most every 30 minutes
const FETCH_TIMEOUT_MS = 5_000; // don't let a slow scrape stall the whole card grid

type LiveEntry = { value: string; asOf: string; note: string; at: number };

const liveCache: Map<string, LiveEntry> =
  ((globalThis as typeof globalThis & { __smpcLiveCache?: Map<string, LiveEntry> })
    .__smpcLiveCache ??= new Map());

async function getLive(id: string, fetcher: NonNullable<(typeof indicators)[number]["fetcher"]>): Promise<LiveEntry | null> {
  const cached = liveCache.get(id);
  if (cached && Date.now() - cached.at < LIVE_TTL_MS) return cached;
  try {
    const result = await Promise.race([
      runFetcher(fetcher),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), FETCH_TIMEOUT_MS)),
    ]);
    if (!result) return cached ?? null; // fall back to stale live value if any
    const entry: LiveEntry = {
      value: result.value,
      asOf: result.asOf,
      note: result.note,
      at: Date.now(),
    };
    liveCache.set(id, entry);
    return entry;
  } catch {
    return cached ?? null;
  }
}

function deltaVsPrev(prev: string | undefined, next: string): { change?: string; trend?: IndicatorTrend } {
  if (prev == null) return {};
  const p = parseFloat(prev.replace(/[, ]/g, ""));
  const n = parseFloat(next.replace(/[, ]/g, ""));
  if (Number.isNaN(p) || Number.isNaN(n)) return {};
  const diff = n - p;
  if (diff === 0) return { change: "Unchanged", trend: "flat" };
  const sign = diff > 0 ? "+" : "";
  return { change: `${sign}${diff.toFixed(2)} vs prev`, trend: diff > 0 ? "up" : "down" };
}

export async function GET() {
  const store = await readHistory();

  const out = await Promise.all(
    indicators.map(async (i) => {
      const last = latest(store, i.id);

      // Auto-fetched cards: overlay a fresh live value when we can get one.
      if (i.fetcher) {
        const live = await getLive(i.id, i.fetcher);
        if (live) {
          // If the live value matches the latest stored entry, keep that entry's
          // change/trend so we don't blank out a curated delta. Otherwise compute
          // the delta of the live value against the stored baseline.
          const sameAsStored = last && last.value === live.value;
          const delta = sameAsStored ? { change: last?.change, trend: last?.trend } : deltaVsPrev(last?.value, live.value);
          return {
            ...i,
            value: live.value,
            change: delta.change,
            trend: delta.trend,
            asOf: live.asOf,
            note: live.note,
            lastFetchedAt: new Date(live.at).toISOString(),
            historyCount: store[i.id]?.length ?? 0,
          };
        }
      }

      // Manual cards (and auto cards whose live fetch failed): serve history.
      return {
        ...i,
        value: last?.value ?? "N/A",
        change: last?.change,
        trend: last?.trend,
        asOf: last?.asOf ?? "No data yet",
        note: last?.note ?? i.description,
        lastFetchedAt: last?.fetchedAt,
        historyCount: store[i.id]?.length ?? 0,
      };
    })
  );

  return NextResponse.json({ indicators: out });
}
