"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Frequency, Indicator } from "@/lib/indicators";
import { HistoryModal } from "./HistoryModal";

type IndicatorView = Indicator & {
  value: string;
  change?: string;
  trend?: "up" | "down" | "flat";
  asOf: string;
  note: string;
  lastFetchedAt?: string;
  historyCount: number;
};

type StreamUpdate = {
  id: string;
  value: string;
  asOf: string;
  change?: string;
  trend?: "up" | "down" | "flat";
  note: string;
  fetchedAt: string;
  historyCount: number;
};

type StreamCheck = {
  id: string;
  frequency?: Frequency;
  value?: string;
  ts: string;
};

const categories: Indicator["category"][] = [
  "Policy",
  "Inflation",
  "Growth",
  "Markets",
  "Liquidity",
  "External",
  "Rural",
  "Stability",
];

const categoryColor: Record<Indicator["category"], string> = {
  Policy: "bg-rbi-teal text-white",
  Inflation: "bg-rose-100 text-rose-700",
  Growth: "bg-emerald-100 text-emerald-700",
  Markets: "bg-indigo-100 text-indigo-700",
  Liquidity: "bg-amber-100 text-amber-700",
  External: "bg-sky-100 text-sky-700",
  Rural: "bg-lime-100 text-lime-700",
  Stability: "bg-violet-100 text-violet-700",
};

const frequencyLabel: Record<Frequency, string> = {
  live: "Live",
  daily: "Daily",
  weekly: "Weekly",
  fortnightly: "Fortnightly",
  monthly: "Monthly",
  "bi-monthly": "Bi-monthly",
  quarterly: "Quarterly",
  "as-released": "As released",
};

function TrendArrow({ trend }: { trend?: IndicatorView["trend"] }) {
  if (trend === "up")
    return (
      <svg className="h-4 w-4 text-emerald-600" viewBox="0 0 20 20" fill="currentColor">
        <path d="M3 14l5-6 4 4 5-7v5h-2V8.7l-3 4.2-4-4-3.5 4.2L3 14z" />
      </svg>
    );
  if (trend === "down")
    return (
      <svg className="h-4 w-4 text-rose-600" viewBox="0 0 20 20" fill="currentColor">
        <path d="M3 6l5 6 4-4 5 7V10h-2v1.3l-3-4.2-4 4-3.5-4.2L3 6z" />
      </svg>
    );
  return <span className="inline-block h-1 w-3 rounded bg-ink-800/40" />;
}

function Card({
  indicator,
  onOpen,
  flashing,
  pulsing,
}: {
  indicator: IndicatorView;
  onOpen: (id: string) => void;
  flashing: boolean;
  pulsing: boolean;
}) {
  const isAuto = Boolean(indicator.fetcher);

  return (
    <article
      onClick={() => onOpen(indicator.id)}
      className={`group relative flex flex-col rounded-2xl border bg-white p-4 text-left shadow-card transition duration-200 cursor-pointer ring-1 ring-ink-900/5 ${
        flashing
          ? "border-rbi-teal ring-2 ring-rbi-tealLight shadow-[0_0_0_1px_rgba(28,184,212,0.25)]"
          : pulsing
          ? "border-rbi-teal/50"
          : "border-ink-900/10 hover:border-rbi-teal/60"
      }`}
    >
      <div className="absolute inset-x-4 top-0 h-1 rounded-full bg-gradient-to-r from-rbi-teal via-sky-400 to-indigo-400" />

      <div className="mt-2 flex items-start justify-between gap-2">
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] ${categoryColor[indicator.category]}`}
        >
          {indicator.category}
        </span>
        <div className="flex items-center gap-1.5">
          <span className="inline-block rounded-full bg-ink-900/5 px-2 py-0.5 text-[10px] font-medium text-ink-800/70">
            {frequencyLabel[indicator.frequency]}
          </span>
          {isAuto && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-rbi-teal">
              <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-rbi-teal" />
              Auto
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-ink-800/50">Indicator</p>
          <h3 className="mt-2 text-base font-semibold leading-snug text-ink-900">{indicator.label}</h3>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-ink-900/10 bg-ink-900/[0.03] p-4">
        <div className="flex items-end justify-between gap-3">
          <div className="flex items-end gap-2">
            <span
              className={`font-display text-3xl leading-none transition ${
                flashing ? "text-rbi-teal" : "text-ink-900"
              }`}
            >
              {indicator.value}
            </span>
            {indicator.unit && <span className="mb-1 text-sm text-ink-800/60">{indicator.unit}</span>}
          </div>

          {indicator.change && (
            <div className="flex items-center gap-1.5 rounded-full bg-ink-900/5 px-2 py-1 text-[11px] font-medium text-ink-800/85">
              <TrendArrow trend={indicator.trend} />
              <span>{indicator.change}</span>
            </div>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-ink-800/55">
          <span>As of</span>
          <span className="text-right text-ink-800/75">{indicator.asOf}</span>
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-ink-800/75 line-clamp-3">{indicator.note}</p>

      <div className="mt-5 border-t border-ink-900/10 pt-4 text-[11px] text-ink-800/55">
        <div className="flex items-start justify-between gap-2">
          <span>Source</span>
          <a
            href={indicator.sourceUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-[60%] truncate text-right text-rbi-teal hover:text-rbi-tealDark transition"
          >
            {indicator.source} ↗
          </a>
        </div>
      </div>

      <div className="mt-5 inline-flex items-center gap-1 text-[11px] font-medium text-rbi-teal">
        View full history ({indicator.historyCount})
        <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path d="M7 5l5 5-5 5V5z" /></svg>
      </div>
    </article>
  );
}

export function Flashcards() {
  const [filter, setFilter] = useState<Indicator["category"] | "All">("All");
  const [data, setData] = useState<IndicatorView[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshMsg, setRefreshMsg] = useState<string | null>(null);
  const [streamState, setStreamState] = useState<"connecting" | "connected" | "disconnected">(
    "connecting"
  );
  const [lastStreamEventAt, setLastStreamEventAt] = useState<Date | null>(null);
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());
  const [pulseIds, setPulseIds] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/indicators", { cache: "no-store" });
      if (!r.ok) return;
      const j = (await r.json()) as { indicators?: IndicatorView[] };
      if (Array.isArray(j?.indicators)) setData(j.indicators);
    } catch (e) {
      console.warn("[Flashcards] load failed", e);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Live stream — SSE. Browser EventSource reconnects automatically.
  useEffect(() => {
    let es: EventSource | null = null;
    try {
      es = new EventSource("/api/stream");
    } catch {
      setStreamState("disconnected");
      return;
    }

    const safeJson = <T,>(raw: unknown): T | null => {
      try {
        return JSON.parse(String(raw)) as T;
      } catch {
        return null;
      }
    };

    es.addEventListener("hello", () => {
      setStreamState("connected");
      setLastStreamEventAt(new Date());
    });

    es.addEventListener("ping", () => {
      setLastStreamEventAt(new Date());
    });

    es.addEventListener("indicator-update", (ev) => {
      const u = safeJson<StreamUpdate>((ev as MessageEvent).data);
      if (!u || typeof u.id !== "string") return;
      setLastStreamEventAt(new Date());
      setData((prev) =>
        prev.map((i) =>
          i.id === u.id
            ? {
                ...i,
                value: typeof u.value === "string" ? u.value : i.value,
                asOf: typeof u.asOf === "string" ? u.asOf : i.asOf,
                change: u.change ?? i.change,
                trend: u.trend ?? i.trend,
                note: typeof u.note === "string" ? u.note : i.note,
                lastFetchedAt: u.fetchedAt ?? i.lastFetchedAt,
                historyCount:
                  typeof u.historyCount === "number" ? u.historyCount : i.historyCount,
              }
            : i
        )
      );
      setFlashIds((prev) => {
        const next = new Set(prev);
        next.add(u.id);
        return next;
      });
      window.setTimeout(() => {
        setFlashIds((prev) => {
          if (!prev.has(u.id)) return prev;
          const next = new Set(prev);
          next.delete(u.id);
          return next;
        });
      }, 2400);
    });

    es.addEventListener("checked", (ev) => {
      const c = safeJson<StreamCheck>((ev as MessageEvent).data);
      if (!c || typeof c.id !== "string") return;
      setLastStreamEventAt(new Date());
      setPulseIds((prev) => {
        if (prev.has(c.id)) return prev;
        const next = new Set(prev);
        next.add(c.id);
        return next;
      });
      window.setTimeout(() => {
        setPulseIds((prev) => {
          if (!prev.has(c.id)) return prev;
          const next = new Set(prev);
          next.delete(c.id);
          return next;
        });
      }, 1200);
    });

    es.onerror = () => {
      setStreamState("disconnected");
    };

    return () => {
      try {
        es?.close();
      } catch {
        // already closed
      }
    };
  }, []);

  async function onRefresh() {
    setRefreshing(true);
    setRefreshMsg(null);
    try {
      const r = await fetch("/api/refresh", { method: "POST" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = (await r.json()) as {
        changedCount?: number;
        summary?: Array<{ status?: string }>;
      };
      const summary = Array.isArray(j?.summary) ? j.summary : [];
      const fetched = summary.filter((s) => s?.status === "changed" || s?.status === "unchanged").length;
      const failed = summary.filter((s) => s?.status === "fetch-failed").length;
      const changed = typeof j?.changedCount === "number" ? j.changedCount : 0;
      setRefreshMsg(
        `Scanned ${fetched} live source${fetched === 1 ? "" : "s"}: ${changed} new entr${
          changed === 1 ? "y" : "ies"
        } logged${failed ? `, ${failed} unreachable` : ""}.`
      );
      await load();
    } catch (e) {
      setRefreshMsg(`Refresh failed: ${String(e)}`);
    } finally {
      setRefreshing(false);
    }
  }

  const visible = useMemo(
    () => (filter === "All" ? data : data.filter((i) => i.category === filter)),
    [filter, data]
  );

  const streamDot =
    streamState === "connected"
      ? "bg-emerald-400"
      : streamState === "connecting"
      ? "bg-amber-400"
      : "bg-rose-500";
  const streamLabel =
    streamState === "connected"
      ? "Live stream"
      : streamState === "connecting"
      ? "Connecting…"
      : "Reconnecting";

  return (
    <section id="flashcards" className="bg-white text-ink-900">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <p className="text-sm font-medium tracking-widest text-rbi-teal uppercase">Live Policy Board</p>
            <h2 className="mt-3 font-display text-3xl md:text-4xl leading-tight">
              Market &amp; Policy Insights: Macroeconomic Flashcards
            </h2>
            <p className="mt-4 max-w-2xl text-ink-800/70">
              The SMPC live indicator stream. The server polls each source at its declared
              release cadence (live for FX, daily for indices, weekly for the WSS, monthly
              for CPI, etc.) and pushes updates to your browser the instant something
              changes. Click any card for the full change log.
            </p>
          </div>
          <div className="text-right text-xs text-ink-800/60">
            <div className="inline-flex items-center gap-2 rounded-md bg-ink-900/5 ring-1 ring-ink-900/10 px-3 py-1.5">
              <span className={`live-dot inline-block h-1.5 w-1.5 rounded-full ${streamDot}`} />
              <span className="text-ink-800/80">{streamLabel}</span>
              {lastStreamEventAt && (
                <span className="text-ink-800/50">· last event {lastStreamEventAt.toLocaleTimeString()}</span>
              )}
            </div>
            <div className="mt-2">
              <button
                onClick={onRefresh}
                disabled={refreshing}
                className="inline-flex items-center gap-2 rounded-md bg-ink-900/5 ring-1 ring-ink-900/15 hover:bg-ink-900/10 disabled:opacity-50 px-3 py-2 text-xs font-medium text-ink-900 transition"
              >
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-rbi-tealLight" />
                {refreshing ? "Scanning sources…" : "Force scan now"}
              </button>
            </div>
            {refreshMsg && <div className="mt-1 text-ink-800/80">{refreshMsg}</div>}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-2">
          {(["All", ...categories] as const).map((c) => (
            <button
              key={c}
              onClick={() => setFilter(c)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                filter === c
                  ? "bg-ink-900 text-white"
                  : "bg-ink-900/5 text-ink-800/75 ring-1 ring-ink-900/15 hover:bg-ink-900/10"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {data.length === 0 ? (
          <div className="mt-8 rounded-xl bg-ink-900/5 ring-1 ring-ink-900/10 p-10 text-center text-ink-800/60">
            Loading indicators…
          </div>
        ) : (
          <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {visible.map((i) => (
              <Card
                key={i.id}
                indicator={i}
                onOpen={(id) => setOpenId(id)}
                flashing={flashIds.has(i.id)}
                pulsing={pulseIds.has(i.id)}
              />
            ))}
          </div>
        )}

        <p className="mt-10 text-xs text-ink-800/50">
          Disclaimer: Student academic simulation. Auto-fetched values come from public,
          key-free endpoints (ECB via Frankfurter, FRED CSV, RBI homepage scrape). Other
          values are logged by committee members from primary RBI / MoSPI / NSDL / IMD
          releases. Not investment advice.
        </p>
      </div>

      {openId && <HistoryModal indicatorId={openId} onClose={() => setOpenId(null)} />}
    </section>
  );
}
