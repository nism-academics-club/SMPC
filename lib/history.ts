import { promises as fs } from "fs";
import path from "path";
import type { IndicatorTrend } from "./indicators";

export type HistoryEntry = {
  value: string;
  asOf: string;
  change?: string;
  trend?: IndicatorTrend;
  note: string;
  fetchedAt: string;
  fetchedBy: "auto" | "manual";
};

export type HistoryStore = Record<string, HistoryEntry[]>;

const FILE = path.join(process.cwd(), "data", "history.json");

export async function readHistory(): Promise<HistoryStore> {
  try {
    const raw = await fs.readFile(FILE, "utf8");
    return JSON.parse(raw) as HistoryStore;
  } catch {
    return {};
  }
}

export async function writeHistory(store: HistoryStore): Promise<void> {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(store, null, 2), "utf8");
}

export function latest(store: HistoryStore, id: string): HistoryEntry | undefined {
  const arr = store[id];
  return arr && arr.length ? arr[arr.length - 1] : undefined;
}

// Append a new history entry only if the value actually changed vs the previous entry.
// Returns true if a new entry was appended.
export function appendIfChanged(
  store: HistoryStore,
  id: string,
  entry: HistoryEntry
): boolean {
  const arr = (store[id] ||= []);
  const prev = arr[arr.length - 1];
  if (prev && prev.value === entry.value) {
    // Only refresh fetchedAt + asOf so the card shows "we checked".
    prev.fetchedAt = entry.fetchedAt;
    return false;
  }
  if (prev) {
    const delta = numericDelta(prev.value, entry.value);
    if (delta) {
      entry.change = delta.text;
      entry.trend = delta.trend;
    }
  }
  arr.push(entry);
  return true;
}

function numericDelta(prev: string, next: string): { text: string; trend: IndicatorTrend } | null {
  const p = parseFloat(prev.replace(/[, ]/g, ""));
  const n = parseFloat(next.replace(/[, ]/g, ""));
  if (Number.isNaN(p) || Number.isNaN(n)) return null;
  const diff = n - p;
  if (diff === 0) return { text: "Unchanged", trend: "flat" };
  const sign = diff > 0 ? "+" : "";
  const text = `${sign}${diff.toFixed(2)} vs prev`;
  return { text, trend: diff > 0 ? "up" : "down" };
}
