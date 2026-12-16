// Singleton frequency-aware scheduler. Polls each indicator's source on its
// declared release cadence, appends to history.json on actual value changes,
// and broadcasts events to all SSE subscribers via lib/broadcaster.ts.
//
// Survives Next.js HMR by guarding on globalThis.

import * as fs from "node:fs";
import * as path from "node:path";
import { indicators, type Frequency } from "./indicators";
import { runFetcher } from "./fetchers";
import {
  appendIfChanged,
  readHistory,
  writeHistory,
  type HistoryStore,
} from "./history";
import { broadcast } from "./broadcaster";

const HISTORY_FILE_PATH = path.join(process.cwd(), "data", "history.json");

// Poll interval per published cadence. Tuned so live indicators feel
// real-time while slower ones don't hammer government scrapers.
const POLL_MS: Record<Frequency, number> = {
  "live": 90_000,             // every 90 s (FX updates daily on ECB anyway)
  "daily": 60 * 60_000,       // every hour
  "weekly": 12 * 60 * 60_000, // every 12 h
  "fortnightly": 12 * 60 * 60_000,
  "monthly": 12 * 60 * 60_000,
  "bi-monthly": 12 * 60 * 60_000,
  "quarterly": 24 * 60 * 60_000,
  "as-released": 12 * 60 * 60_000,
};

// Throttle "checked" heartbeats for manual indicators so we don't spam the SSE
// stream every tick. A heartbeat per indicator at most every 10 minutes.
const HEARTBEAT_MS = 10 * 60_000;

type GlobalRef = typeof globalThis & {
  __smpcSched?: {
    intervalId: ReturnType<typeof setInterval>;
    lastRun: Map<string, number>;
    lastHeartbeat: Map<string, number>;
    fetchInFlight: Set<string>;
  };
  __smpcHistoryWatcher?: {
    watcher: fs.FSWatcher;
    snapshot: HistoryStore;
    debounceId: ReturnType<typeof setTimeout> | null;
  };
};

// Watches data/history.json on disk. When the file changes (manual edit,
// scheduler write, anything), re-read it, diff vs the last snapshot, and
// broadcast "indicator-update" for any indicator whose latest entry moved.
// This makes EVERY indicator dynamic — auto-fetched OR manually edited.
function startHistoryWatcher(): void {
  const g = globalThis as GlobalRef;
  if (g.__smpcHistoryWatcher) return;

  const state: NonNullable<GlobalRef["__smpcHistoryWatcher"]> = {
    watcher: undefined as unknown as fs.FSWatcher,
    snapshot: {},
    debounceId: null,
  };

  void readHistory().then((snap) => {
    state.snapshot = snap;
  });

  const onChange = () => {
    if (state.debounceId) clearTimeout(state.debounceId);
    state.debounceId = setTimeout(async () => {
      try {
        const current = await readHistory();
        for (const id of Object.keys(current)) {
          const arr = current[id];
          if (!arr || arr.length === 0) continue;
          const latest = arr[arr.length - 1]!;
          const prevArr = state.snapshot[id];
          const prevLatest = prevArr && prevArr.length ? prevArr[prevArr.length - 1] : undefined;
          const changed =
            !prevLatest ||
            prevLatest.value !== latest.value ||
            prevLatest.asOf !== latest.asOf ||
            prevLatest.fetchedAt !== latest.fetchedAt ||
            (prevArr?.length ?? 0) !== arr.length;
          if (changed) {
            broadcast("indicator-update", {
              id,
              value: latest.value,
              asOf: latest.asOf,
              change: latest.change,
              trend: latest.trend,
              note: latest.note,
              fetchedAt: latest.fetchedAt,
              historyCount: arr.length,
            });
          }
        }
        state.snapshot = current;
      } catch (e) {
        console.error("[history-watcher] re-read failed", e);
      }
    }, 200);
  };

  try {
    state.watcher = fs.watch(HISTORY_FILE_PATH, { persistent: false }, (event) => {
      if (event === "change" || event === "rename") onChange();
    });
    g.__smpcHistoryWatcher = state;
    console.log("[history-watcher] started — watching", HISTORY_FILE_PATH);
  } catch (e) {
    console.error("[history-watcher] failed to start", e);
  }
}

export function startScheduler(): void {
  startHistoryWatcher();

  const g = globalThis as GlobalRef;
  if (g.__smpcSched) return; // already running

  const state = {
    intervalId: undefined as unknown as ReturnType<typeof setInterval>,
    lastRun: new Map<string, number>(),
    lastHeartbeat: new Map<string, number>(),
    fetchInFlight: new Set<string>(),
  };

  const tick = async () => {
    const now = Date.now();
    const due = indicators.filter((i) => {
      const interval = POLL_MS[i.frequency];
      const last = state.lastRun.get(i.id) ?? 0;
      return now - last >= interval && !state.fetchInFlight.has(i.id);
    });

    for (const indicator of due) {
      state.lastRun.set(indicator.id, now);

      // Manual indicators don't poll an upstream source. Emit a heartbeat at
      // most once per HEARTBEAT_MS so we don't spam the SSE stream.
      if (!indicator.fetcher) {
        const lastBeat = state.lastHeartbeat.get(indicator.id) ?? 0;
        if (now - lastBeat >= HEARTBEAT_MS) {
          state.lastHeartbeat.set(indicator.id, now);
          broadcast("checked", {
            id: indicator.id,
            frequency: indicator.frequency,
            ts: new Date().toISOString(),
          });
        }
        continue;
      }

      state.fetchInFlight.add(indicator.id);
      try {
        const result = await runFetcher(indicator.fetcher);
        if (!result) {
          broadcast("fetch-failed", { id: indicator.id, ts: new Date().toISOString() });
          continue;
        }

        const store = await readHistory();
        const fetchedAt = new Date().toISOString();
        const added = appendIfChanged(store, indicator.id, {
          value: result.value,
          asOf: result.asOf,
          note: result.note,
          fetchedAt,
          fetchedBy: "auto",
        });

        if (added) {
          // Only write the file when something actually changed. Skipping the
          // no-op write on every tick was the slowness culprit.
          await writeHistory(store);
          const arr = store[indicator.id]!;
          const latest = arr[arr.length - 1]!;
          broadcast("indicator-update", {
            id: indicator.id,
            value: latest.value,
            asOf: latest.asOf,
            change: latest.change,
            trend: latest.trend,
            note: latest.note,
            fetchedAt: latest.fetchedAt,
            historyCount: arr.length,
          });
        } else {
          // Value unchanged — emit a throttled "checked" so the UI knows the
          // fetcher ran successfully, but don't write the JSON file.
          const lastBeat = state.lastHeartbeat.get(indicator.id) ?? 0;
          if (now - lastBeat >= HEARTBEAT_MS) {
            state.lastHeartbeat.set(indicator.id, now);
            broadcast("checked", {
              id: indicator.id,
              value: result.value,
              frequency: indicator.frequency,
              ts: fetchedAt,
            });
          }
        }
      } catch (e) {
        console.error("[scheduler] tick failed for", indicator.id, e);
        broadcast("fetch-failed", { id: indicator.id, ts: new Date().toISOString() });
      } finally {
        state.fetchInFlight.delete(indicator.id);
      }
    }
  };

  // Stagger first run: 5 s after server start so the route is ready.
  setTimeout(tick, 5_000);
  // Tick every 60 s. Per-indicator throttling is enforced by lastRun + POLL_MS.
  state.intervalId = setInterval(tick, 60_000);

  g.__smpcSched = state;
  console.log("[scheduler] started");
}
