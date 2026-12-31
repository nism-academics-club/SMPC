"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { IndicatorView } from "@/lib/board";
import { categories, headlineIds, type Category } from "@/lib/indicators";

// Only needed once a card is opened, so it stays out of the first download.
const HistoryModal = dynamic(() => import("./HistoryModal").then((m) => m.HistoryModal), { ssr: false });

const POLL_MS = 5 * 60_000;

function TrendArrow({ trend }: { trend?: IndicatorView["trend"] }) {
  if (trend === "up")
    return (
      <svg className="h-4 w-4 text-emerald-600 dark:text-emerald-400" viewBox="0 0 20 20" fill="currentColor" aria-label="up">
        <path d="M3 14l5-6 4 4 5-7v5h-2V8.7l-3 4.2-4-4-3.5 4.2L3 14z" />
      </svg>
    );
  if (trend === "down")
    return (
      <svg className="h-4 w-4 text-rose-600 dark:text-rose-400" viewBox="0 0 20 20" fill="currentColor" aria-label="down">
        <path d="M3 6l5 6 4-4 5 7V10h-2v1.3l-3-4.2-4 4-3.5-4.2L3 6z" />
      </svg>
    );
  return <span className="inline-block h-1 w-3 rounded-sm bg-fg-muted/40" />;
}

type ItemProps = { indicator: IndicatorView; onOpen: (id: string) => void; flashing: boolean };

/** The name, stretched over its whole card or row, so a click anywhere opens the history. */
function OpenButton({ indicator, onOpen, className }: Omit<ItemProps, "flashing"> & { className: string }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(indicator.id)}
      aria-haspopup="dialog"
      className={`text-left after:absolute after:inset-0 focus:outline-none ${className}`}
    >
      {indicator.label}
    </button>
  );
}

function Change({ indicator }: { indicator: IndicatorView }) {
  if (!indicator.change) return null;
  return (
    <span className="inline-flex max-w-full items-center gap-1 text-[11px] font-medium text-fg-muted/85">
      <TrendArrow trend={indicator.trend} />
      <span className="truncate">{indicator.change.replace(/ vs prev$/, "")}</span>
    </span>
  );
}

const hasValue = (i: IndicatorView) => i.historyCount > 0;

function HeadlineCard({ indicator, onOpen, flashing }: ItemProps) {
  return (
    <article
      data-indicator={indicator.id}
      className={`relative flex flex-col justify-between rounded-2xl border bg-surface p-4 shadow-card transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/40 ${
        flashing ? "border-accent ring-2 ring-rbi-tealLight" : "border-fg/10 hover:border-accent/60"
      }`}
    >
      <h3 className="text-sm font-semibold leading-snug text-fg">
        <OpenButton indicator={indicator} onOpen={onOpen} className="after:rounded-2xl" />
      </h3>
      <div>
        <p className="mt-4 flex flex-wrap items-baseline gap-x-1.5">
          <span className={`font-display text-3xl leading-none ${flashing ? "text-accent" : "text-fg"}`}>{hasValue(indicator) ? indicator.value : "–"}</span>
          {indicator.unit && <span className="text-sm text-fg-muted/75">{indicator.unit}</span>}
        </p>
        <div className="mt-2 h-4"><Change indicator={indicator} /></div>
        <p className="mt-2 text-[11px] leading-snug text-fg-muted/75">{indicator.asOf}</p>
      </div>
    </article>
  );
}

function Row({ indicator, onOpen, flashing }: ItemProps) {
  return (
    <li
      data-indicator={indicator.id}
      className={`relative flex items-start justify-between gap-4 px-4 py-3 transition focus-within:bg-accent/10 hover:bg-fg/4 ${flashing ? "bg-accent/10" : ""}`}
    >
      <div className="min-w-0">
        <OpenButton indicator={indicator} onOpen={onOpen} className="text-sm font-medium leading-snug text-fg" />
        <p className="mt-0.5 text-[11px] leading-snug text-fg-muted/75">
          {indicator.asOf}
          {!indicator.fetcher && " · Logged by hand"}
        </p>
      </div>
      <div className="flex max-w-[45%] shrink-0 flex-col items-end">
        <p className="whitespace-nowrap">
          <span className={`text-base font-semibold tabular-nums ${flashing ? "text-accent" : "text-fg"}`}>{hasValue(indicator) ? indicator.value : "–"}</span>
          {indicator.unit && hasValue(indicator) && <span className="ml-1 text-xs text-fg-muted/75">{indicator.unit}</span>}
        </p>
        <Change indicator={indicator} />
      </div>
    </li>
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

export function Flashcards({ initial = [] }: { initial?: IndicatorView[] }) {
  const [filter, setFilter] = useState<Category | "All">("All");
  const [data, setData] = useState<IndicatorView[]>(initial);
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
  // focus, and highlight any indicator whose value moved.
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

  // Re-pulls the board from /api/indicators. Writing new history entries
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

  // "All" lifts the headline indicators out of their groups; a single group shows everything in it.
  const headlines = useMemo(
    () => (filter === "All" ? headlineIds.flatMap((id) => data.find((i) => i.id === id) ?? []) : []),
    [filter, data]
  );
  const groups = useMemo(
    () =>
      categories
        .filter((c) => filter === "All" || filter === c)
        .map((name) => ({ name, items: data.filter((i) => i.category === name && !(filter === "All" && headlineIds.includes(i.id))) }))
        .filter((g) => g.items.length > 0),
    [filter, data]
  );
  const item = (i: IndicatorView) => ({ indicator: i, onOpen: setOpenId, flashing: flashIds.has(i.id) });

  const streamDot =
    syncState === "ok" ? "bg-emerald-400" : syncState === "loading" ? "bg-amber-400" : "bg-rose-500";
  const streamLabel =
    syncState === "ok" ? "Up to date" : syncState === "loading" ? "Loading…" : "Can't reach server";

  return (
    <section id="flashcards" className="bg-surface text-fg">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <p className="text-sm font-medium tracking-widest text-accent uppercase">Live Policy Board</p>
            <h2 className="mt-3 font-display text-3xl md:text-4xl leading-tight">
              Market &amp; Policy Insights: Macroeconomic Flashcards
            </h2>
            <p className="mt-4 max-w-2xl text-fg-muted/70">
              The SMPC indicator board. Values are refreshed twice a day from their official
              sources, except the few marked as logged by hand. Click any indicator for its
              source and full history.
            </p>
          </div>
          <div className="text-right text-xs text-fg-muted/70">
            <div role="status" className="inline-flex items-center gap-2 rounded-md bg-fg/5 ring-1 ring-fg/10 px-3 py-1.5">
              <span className={`live-dot inline-block h-1.5 w-1.5 rounded-full ${streamDot}`} />
              <span className="text-fg-muted/80">{streamLabel}</span>
              {lastSyncAt && (
                <span className="text-fg-muted/70">· checked {lastSyncAt.toLocaleTimeString()}</span>
              )}
            </div>
            <div className="mt-2">
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                className="inline-flex items-center gap-2 rounded-md bg-fg/5 ring-1 ring-fg/15 hover:bg-fg/10 disabled:opacity-50 px-3 py-2 text-xs font-medium text-fg transition"
              >
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-rbi-tealLight" />
                {refreshing ? "Reloading…" : "Reload values"}
              </button>
            </div>
            <div aria-live="polite" className="mt-1 text-fg-muted/80">{refreshMsg}</div>
          </div>
        </div>

        <div role="group" aria-label="Filter by category" className="mt-8 flex flex-wrap gap-2">
          {(["All", ...categories] as const).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={filter === c}
              onClick={() => setFilter(c)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                filter === c
                  ? "bg-fg text-surface"
                  : "bg-fg/5 text-fg-muted/75 ring-1 ring-fg/15 hover:bg-fg/10"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {data.length === 0 ? (
          <div className="mt-8 rounded-xl bg-fg/5 ring-1 ring-fg/10 p-10 text-center text-fg-muted/70">
            Loading indicators…
          </div>
        ) : (
          <>
            {headlines.length > 0 && (
              <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {headlines.map((i) => <HeadlineCard key={i.id} {...item(i)} />)}
              </div>
            )}
            <div className={`mt-8 gap-5 ${groups.length > 1 ? "lg:columns-2" : "max-w-3xl"}`}>
              {groups.map((g) => (
                <section key={g.name} aria-label={g.name} className="mb-5 break-inside-avoid overflow-hidden rounded-2xl border border-fg/10 bg-surface shadow-card">
                  <h3 className="border-b border-fg/10 bg-fg/3 px-4 py-2.5 text-sm font-semibold text-accent">{g.name}</h3>
                  <ul className="divide-y divide-fg/10">{g.items.map((i) => <Row key={i.id} {...item(i)} />)}</ul>
                </section>
              ))}
            </div>
          </>
        )}

        <p className="mt-10 text-xs text-fg-muted/70">
          Disclaimer: Student academic simulation. Automatic values come from public
          RBI, MoSPI, IMF, FRED and ECB data. Other values are logged by committee members
          from the primary releases. Not investment advice.
        </p>
      </div>

      {openId && <HistoryModal indicatorId={openId} onClose={() => setOpenId(null)} />}
    </section>
  );
}
