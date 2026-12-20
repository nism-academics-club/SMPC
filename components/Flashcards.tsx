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

const POLL_MS = 5 * 60_000;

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
  return <span className="inline-block h-1 w-3 rounded-sm bg-ink-800/40" />;
}

function Card({
  indicator,
  onOpen,
  flashing,
}: {
  indicator: IndicatorView;
  onOpen: (id: string) => void;
  flashing: boolean;
}) {
  const isAuto = Boolean(indicator.fetcher);

  return (
    <article
      onClick={() => onOpen(indicator.id)}
      className={`group relative flex flex-col rounded-2xl border bg-white p-4 text-left shadow-card transition duration-200 cursor-pointer ring-1 ring-ink-900/5 ${
        flashing
          ? "border-rbi-teal ring-2 ring-rbi-tealLight shadow-[0_0_0_1px_rgba(28,184,212,0.25)]"
          : "border-ink-900/10 hover:border-rbi-teal/60"
      }`}
    >
      <div className="absolute inset-x-4 top-0 h-1 rounded-full bg-linear-to-r from-rbi-teal via-sky-400 to-indigo-400" />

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

      <div className="mt-5 rounded-2xl border border-ink-900/10 bg-ink-900/3 p-4">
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

async function fetchIndicators(): Promise<IndicatorView[] | null> {
  try {
    const r = await fetch("/api/indicators", { cache: "no-store" });
    if (!r.ok) return null;
    const j = (await r.json()) as { indicators?: IndicatorView[] };
    return Array.isArray(j?.indicators) ? j.indicators : null;
  } catch (e) {
    console.warn("[Flashcards] load failed", e);
    return null;
  }
}

export function Flashcards() {
  const [filter, setFilter] = useState<Indicator["category"] | "All">("All");
  const [data, setData] = useState<IndicatorView[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshMsg, setRefreshMsg] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<"loading" | "ok" | "error">("loading");
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null);
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    const list = await fetchIndicators();
    if (list) setData(list);
    return list !== null;
  }, []);

  // Values change at most a few times a day (cron refresh or a member logging
  // a value), so poll quietly every few minutes and whenever the tab regains
  // focus, and flash any card whose value moved.
  useEffect(() => {
    const flash = (ids: string[]) => {
      if (ids.length === 0) return;
      setFlashIds((prev) => new Set([...prev, ...ids]));
      window.setTimeout(() => {
        setFlashIds((prev) => {
          const next = new Set(prev);
          for (const id of ids) next.delete(id);
          return next;
        });
      }, 2400);
    };

    const poll = async () => {
      const list = await fetchIndicators();
      if (!list) {
        setSyncState("error");
        return;
      }
      setSyncState("ok");
      setLastSyncAt(new Date());
      setData((prev) => {
        const before = new Map(prev.map((i) => [i.id, i.value]));
        flash(list.filter((i) => before.has(i.id) && before.get(i.id) !== i.value).map((i) => i.id));
        return list;
      });
    };

    void poll();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void poll();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Re-pulls the card grid from /api/indicators. Writing new history entries
  // (/api/refresh) needs the server secret, so it isn't exposed to visitors.
  async function onRefresh() {
    setRefreshing(true);
    setRefreshMsg(null);
    try {
      const ok = await load();
      setRefreshMsg(
        ok ? `Values reloaded at ${new Date().toLocaleTimeString()}.` : "Reload failed. Try again shortly."
      );
    } catch (e) {
      setRefreshMsg(`Reload failed: ${String(e)}`);
    } finally {
      setRefreshing(false);
    }
  }

  const visible = useMemo(
    () => (filter === "All" ? data : data.filter((i) => i.category === filter)),
    [filter, data]
  );

  const streamDot =
    syncState === "ok" ? "bg-emerald-400" : syncState === "loading" ? "bg-amber-400" : "bg-rose-500";
  const streamLabel =
    syncState === "ok" ? "Up to date" : syncState === "loading" ? "Loading…" : "Can't reach server";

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
              The SMPC indicator board. The repo rate, USD/INR and the US 10-year yield are
              refreshed automatically from their official sources; the rest are logged by
              committee members as each release comes out. Click any card for the full change
              log.
            </p>
          </div>
          <div className="text-right text-xs text-ink-800/60">
            <div className="inline-flex items-center gap-2 rounded-md bg-ink-900/5 ring-1 ring-ink-900/10 px-3 py-1.5">
              <span className={`live-dot inline-block h-1.5 w-1.5 rounded-full ${streamDot}`} />
              <span className="text-ink-800/80">{streamLabel}</span>
              {lastSyncAt && (
                <span className="text-ink-800/50">· checked {lastSyncAt.toLocaleTimeString()}</span>
              )}
            </div>
            <div className="mt-2">
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                className="inline-flex items-center gap-2 rounded-md bg-ink-900/5 ring-1 ring-ink-900/15 hover:bg-ink-900/10 disabled:opacity-50 px-3 py-2 text-xs font-medium text-ink-900 transition"
              >
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-rbi-tealLight" />
                {refreshing ? "Reloading…" : "Reload values"}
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
