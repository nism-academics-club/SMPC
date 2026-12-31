"use client";

import { useEffect, useState } from "react";
import { useDialog } from "./useDialog";
import type { Indicator } from "@/lib/indicators";
import type { HistoryEntry } from "@/lib/history";

type Props = {
  indicatorId: string;
  onClose: () => void;
};

type Resp = { indicator: Indicator; history: HistoryEntry[] };

export function HistoryModal({ indicatorId, onClose }: Props) {
  const [data, setData] = useState<Resp | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/history/${encodeURIComponent(indicatorId)}`, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return (await r.json()) as Resp;
      })
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setErr(String(e)));
    return () => {
      cancelled = true;
    };
  }, [indicatorId]);

  const panelRef = useDialog<HTMLDivElement>(onClose);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-ink-900/70 backdrop-blur-xs p-0 md:p-6"
      onClick={onClose}
    >
      <div
        className="relative w-full md:max-w-3xl max-h-[92vh] overflow-hidden rounded-t-2xl md:rounded-2xl bg-surface shadow-2xl flex flex-col"
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-title"
        aria-busy={!data && !err}
      >
        {!data && !err && (
          <div className="p-12 text-center text-fg-muted/70">
            <span id="history-title">Loading history…</span>
            <button type="button" onClick={onClose} className="sr-only focus:not-sr-only focus:mt-4 focus:block focus:mx-auto">Close</button>
          </div>
        )}
        {err && (
          <div className="p-12 text-center text-rose-600 dark:text-rose-400">
            <p id="history-title">Failed to load history. {err}</p>
            <button type="button" onClick={onClose} className="mt-4 rounded-md bg-fg/5 px-3 py-1.5 text-sm text-fg">Close</button>
          </div>
        )}
        {data && (
          <>
            <Header indicator={data.indicator} history={data.history} onClose={onClose} />
            <div className="overflow-y-auto px-6 md:px-8 pb-8">
              <Sparkline history={data.history} />
              <ChangeLog history={data.history} />
              <SourceFooter indicator={data.indicator} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Header({
  indicator,
  history,
  onClose,
}: {
  indicator: Indicator;
  history: HistoryEntry[];
  onClose: () => void;
}) {
  const last = history[history.length - 1];
  return (
    <div className="px-6 md:px-8 pt-6 pb-4 border-b border-fg/5 bg-linear-to-br from-accent/10 to-transparent">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-widest text-accent uppercase">
            {indicator.category}
          </p>
          <h2 id="history-title" className="mt-1 font-display text-2xl text-fg">{indicator.label}</h2>
          <p className="mt-2 text-sm text-fg-muted/70 max-w-xl">{indicator.description}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-full bg-fg/5 hover:bg-fg/10 text-fg-muted"
          aria-label="Close"
        >
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path d="M5.7 4.3L4.3 5.7 8.6 10l-4.3 4.3 1.4 1.4L10 11.4l4.3 4.3 1.4-1.4L11.4 10l4.3-4.3-1.4-1.4L10 8.6 5.7 4.3z" />
          </svg>
        </button>
      </div>
      {last && (
        <div className="mt-4 flex items-end gap-3">
          <span className="font-display text-4xl text-fg">{last.value}</span>
          {indicator.unit && <span className="text-fg-muted/70">{indicator.unit}</span>}
          {last.change && (
            <span
              className={`text-xs font-medium ${
                last.trend === "up"
                  ? "text-emerald-600"
                  : last.trend === "down"
                  ? "text-rose-600"
                  : "text-fg-muted/70"
              }`}
            >
              {last.change}
            </span>
          )}
          <span className="ml-auto text-xs text-fg-muted/70">{last.asOf}</span>
        </div>
      )}
    </div>
  );
}

type ChartPoint = {
  value: number;
  date: number;
  rawValue: string;
  rawAsOf: string;
};

// Strict-numeric parser. Rejects entries like "3 to 5 Jun 2026", "Pre-MPC",
// "Kerala due", "Mixed" — otherwise parseFloat would silently chart "3" as a
// data point, which is what was producing wrong-looking graphs.
function parseChartPoints(history: HistoryEntry[]): ChartPoint[] {
  const out: ChartPoint[] = [];
  for (const h of history) {
    const cleaned = h.value.replace(/[+, ]/g, "").trim();
    if (!/^-?\d+(\.\d+)?$/.test(cleaned)) continue;
    const value = parseFloat(cleaned);
    if (Number.isNaN(value)) continue;
    const date = new Date(h.fetchedAt).getTime();
    if (Number.isNaN(date)) continue;
    out.push({ value, date, rawValue: h.value, rawAsOf: h.asOf });
  }
  return out.sort((a, b) => a.date - b.date);
}

function fmtTickDate(t: number): string {
  return new Date(t).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "2-digit",
  });
}

function Sparkline({ history }: { history: HistoryEntry[] }) {
  const points = parseChartPoints(history);

  if (points.length === 0) {
    return (
      <div className="mt-6 rounded-lg border border-fg/5 bg-fg/2 p-6 text-center text-sm text-fg-muted/70">
        This indicator&apos;s values aren&apos;t numeric (event/date or qualitative),
        so a trend chart doesn&apos;t apply. See the change log below.
      </div>
    );
  }

  if (points.length === 1) {
    return (
      <div className="mt-6 rounded-lg border border-fg/5 bg-fg/2 p-6 text-center text-sm text-fg-muted/70">
        Only one numeric reading on record so far ({points[0]?.rawValue}). A trend
        chart will appear after the next release.
      </div>
    );
  }

  const firstPoint = points[0]!;
  const lastPoint = points[points.length - 1]!;

  // SVG layout. Fixed aspect ratio + meet so slopes never get squashed.
  const W = 640;
  const H = 220;
  const PAD_R = 16;
  const PAD_T = 14;
  const PAD_B = 32;
  const innerH = H - PAD_T - PAD_B;

  const values = points.map((p) => p.value);
  const dataMin = Math.min(...values);
  const dataMax = Math.max(...values);
  const dataRange = dataMax - dataMin;

  // Y range: include zero if data crosses it; otherwise pad ±10%.
  const showZero = dataMin < 0 && dataMax > 0;
  const pad = dataRange === 0 ? Math.max(Math.abs(dataMax) * 0.05, 0.5) : dataRange * 0.1;
  let yMin = dataMin - pad;
  let yMax = dataMax + pad;
  if (showZero) {
    yMin = Math.min(yMin, 0);
    yMax = Math.max(yMax, 0);
  }
  const yRange = yMax - yMin || 1;

  // 5 evenly spaced Y ticks across the padded range.
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => yMin + f * yRange);
  const yLabels = yTicks.map((v) => v.toFixed(yRange < 10 ? 2 : 1));
  // Room for the longest label: a 10px monospace character is about 6px wide.
  const PAD_L = Math.max(52, Math.max(...yLabels.map((l) => l.length)) * 6.2 + 12);
  const innerW = W - PAD_L - PAD_R;

  const tMin = firstPoint.date;
  const tMax = lastPoint.date;
  const tRange = tMax - tMin;

  const xAt = (t: number, idx: number) =>
    tRange === 0
      ? PAD_L + (idx / Math.max(1, points.length - 1)) * innerW
      : PAD_L + ((t - tMin) / tRange) * innerW;
  const yAt = (v: number) => PAD_T + (1 - (v - yMin) / yRange) * innerH;

  // Direction colour. Up = emerald, down = rose, flat = teal.
  const first = firstPoint.value;
  const last = lastPoint.value;
  const trendUp = last > first;
  const trendDown = last < first;
  const stroke = trendUp ? "#10b981" : trendDown ? "#ef4444" : "#0d7c8a";
  const fill = stroke;
  const gradId = `trendGrad-${trendUp ? "up" : trendDown ? "dn" : "flat"}`;

  const linePath = points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"}${xAt(p.date, i).toFixed(1)},${yAt(p.value).toFixed(1)}`
    )
    .join(" ");

  const xFirst = xAt(firstPoint.date, 0);
  const xLast = xAt(lastPoint.date, points.length - 1);
  const yBottom = PAD_T + innerH;
  const areaPath = `${linePath} L${xLast.toFixed(1)},${yBottom} L${xFirst.toFixed(1)},${yBottom} Z`;

  // X tick selection: up to 4 evenly spaced points by index.
  const xTickIdxs =
    points.length <= 4
      ? points.map((_, i) => i)
      : [0, Math.round((points.length - 1) / 3), Math.round((2 * (points.length - 1)) / 3), points.length - 1];

  return (
    <div className="mt-6">
      <div className="flex items-baseline justify-between">
        <p className="text-xs uppercase tracking-widest text-fg-muted/70">Trend</p>
        <p className="text-xs text-fg-muted/70">
          {points.length} numeric prints · {fmtTickDate(tMin)} to {fmtTickDate(tMax)}
        </p>
      </div>
      <div className="mt-2 rounded-lg border border-fg/5 bg-surface p-3">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label="History trend chart"
        >
          <defs>
            <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={fill} stopOpacity="0.28" />
              <stop offset="100%" stopColor={fill} stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Y gridlines + value labels */}
          {yTicks.map((v, i) => {
            const y = yAt(v);
            return (
              <g key={`yt-${i}`}>
                <line
                  x1={PAD_L}
                  x2={W - PAD_R}
                  y1={y}
                  y2={y}
                  stroke="var(--fg)"
                  strokeOpacity={0.06}
                  strokeWidth={1}
                />
                <text
                  x={PAD_L - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize={10}
                  fill="var(--fg-muted)"
                  fontFamily="ui-monospace, monospace"
                >
                  {yLabels[i]}
                </text>
              </g>
            );
          })}

          {/* Zero line if data crosses positive and negative */}
          {showZero && (
            <line
              x1={PAD_L}
              x2={W - PAD_R}
              y1={yAt(0)}
              y2={yAt(0)}
              stroke="var(--fg)"
              strokeOpacity={0.4}
              strokeWidth={1.25}
              strokeDasharray="4 4"
            />
          )}

          {/* Area + trendline */}
          <path d={areaPath} fill={`url(#${gradId})`} />
          <path
            d={linePath}
            fill="none"
            stroke={stroke}
            strokeWidth={2.25}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data points */}
          {points.map((p, i) => {
            const cx = xAt(p.date, i);
            const cy = yAt(p.value);
            const isLast = i === points.length - 1;
            return (
              <g key={`pt-${i}`}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={isLast ? 5 : 3.75}
                  fill="var(--surface)"
                  stroke={stroke}
                  strokeWidth={isLast ? 2.5 : 2}
                />
                <title>{`${fmtTickDate(p.date)} (${p.rawAsOf}): ${p.rawValue}`}</title>
              </g>
            );
          })}

          {/* X tick labels — date of the actual data point */}
          {xTickIdxs.map((idx, k) => {
            const p = points[idx];
            if (!p) return null;
            const cx = xAt(p.date, idx);
            const anchor =
              k === 0 ? "start" : k === xTickIdxs.length - 1 ? "end" : "middle";
            return (
              <text
                key={`xt-${k}`}
                x={cx}
                y={H - 8}
                fontSize={10}
                fill="var(--fg-muted)"
                textAnchor={anchor}
                fontFamily="ui-monospace, monospace"
              >
                {fmtTickDate(p.date)}
              </text>
            );
          })}

          {/* Axis lines */}
          <line
            x1={PAD_L}
            y1={PAD_T}
            x2={PAD_L}
            y2={yBottom}
            stroke="var(--fg)"
            strokeOpacity={0.15}
            strokeWidth={1}
          />
          <line
            x1={PAD_L}
            y1={yBottom}
            x2={W - PAD_R}
            y2={yBottom}
            stroke="var(--fg)"
            strokeOpacity={0.15}
            strokeWidth={1}
          />
        </svg>
        <div className="mt-2 flex justify-between text-[10px] text-fg-muted/70">
          <span>
            min <span className="text-fg-muted/85">{dataMin.toFixed(2)}</span>
          </span>
          <span>
            avg{" "}
            <span className="text-fg-muted/85">
              {(values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)}
            </span>
          </span>
          <span>
            max <span className="text-fg-muted/85">{dataMax.toFixed(2)}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

function ChangeLog({ history }: { history: HistoryEntry[] }) {
  if (!history.length) {
    return (
      <p className="mt-6 text-sm text-fg-muted/70">
        No history logged yet. Automatic cards are filled by the daily refresh job; the rest are logged by committee members.
      </p>
    );
  }
  const reversed = [...history].reverse();
  return (
    <div className="mt-6">
      <p className="text-xs uppercase tracking-widest text-fg-muted/70">Change Log</p>
      <ol className="mt-3 relative border-l border-fg/10 pl-5 space-y-5">
        {reversed.map((h, i) => (
          <li key={i} className="relative">
            <span
              className={`absolute left-[-27px] top-1 inline-flex h-3 w-3 rounded-full ring-4 ring-surface ${
                h.trend === "up"
                  ? "bg-emerald-500"
                  : h.trend === "down"
                  ? "bg-rose-500"
                  : h.trend === "flat"
                  ? "bg-amber-500"
                  : "bg-rbi-teal"
              }`}
            />
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-display text-xl text-fg">{h.value}</span>
              {h.change && (
                <span
                  className={`text-xs font-medium ${
                    h.trend === "up"
                      ? "text-emerald-600"
                      : h.trend === "down"
                      ? "text-rose-600"
                      : "text-fg-muted/70"
                  }`}
                >
                  {h.change}
                </span>
              )}
              <span className="text-xs text-fg-muted/70 ml-auto">{h.asOf}</span>
            </div>
            <p className="mt-1.5 text-sm text-fg-muted/75 leading-relaxed">{h.note}</p>
            <p className="mt-1 text-[11px] text-fg-muted/65">
              Fetched {new Date(h.fetchedAt).toLocaleString()} ·{" "}
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wider ${
                  h.fetchedBy === "auto"
                    ? "bg-accent/10 text-accent"
                    : "bg-fg/5 text-fg-muted/70"
                }`}
              >
                {h.fetchedBy}
              </span>
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function SourceFooter({ indicator }: { indicator: Indicator }) {
  return (
    <div className="mt-8 rounded-lg border border-fg/5 bg-fg/3 p-4 text-xs text-fg-muted/70 space-y-2">
      <div className="flex justify-between gap-3">
        <span className="text-fg-muted/70">Source</span>
        <a
          href={indicator.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="text-accent hover:text-accent-strong text-right truncate max-w-[60%]"
        >
          {indicator.source} ↗
        </a>
      </div>
      <div className="flex justify-between gap-3">
        <span className="text-fg-muted/70">Auto-fetch</span>
        <span className="text-right">{indicator.fetcher ? `yes (${indicator.fetcher})` : "manual"}</span>
      </div>
    </div>
  );
}
