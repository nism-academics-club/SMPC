"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { RatePoint } from "@/lib/rate-comparison";

const HEIGHT = 280;
const PAD = { top: 16, right: 84, bottom: 44, left: 48 };

const pct = (v: number) => `${v.toFixed(2)}%`;
const session = (p: RatePoint) => `${p.month} ${p.year}`;

function outcome(p: RatePoint): string {
  if (p.rbi === null) return "RBI decision not on record yet";
  const bps = Math.round((p.smpc - p.rbi) * 100);
  if (bps === 0) return "Same rate";
  return `SMPC ${Math.abs(bps)} bps ${bps > 0 ? "higher" : "lower"}`;
}

/** Round gridline values with a little room above and below the data. */
function ticks(values: number[]): number[] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const step = max - min <= 1.25 ? 0.25 : max - min <= 3 ? 0.5 : 1;
  const first = Math.floor(min / step) - 1;
  const last = Math.ceil(max / step) + 1;
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

/** A stepped line: each rate holds until the next meeting. Gaps stay gaps. */
function stepPath(values: (number | null)[], x: (i: number) => number, y: (v: number) => number): string {
  let d = "";
  values.forEach((v, i) => {
    if (v === null) return;
    const prev = values[i - 1] ?? null;
    d += prev === null ? `M${x(i)},${y(v)}` : `H${x(i)}V${y(v)}`;
  });
  return d;
}

/** SMPC repo-rate decisions against the RBI MPC's, meeting by meeting. */
export function RateChart({ points }: { points: RatePoint[] }) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [active, setActive] = useState<number | null>(null);
  const [tabStop, setTabStop] = useState(points.length - 1);

  // Draw at the real width so text keeps its size on small screens.
  useEffect(() => {
    if (!frame.current) return;
    const observer = new ResizeObserver(([entry]) => entry && setWidth(Math.max(260, entry.contentRect.width)));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const last = points.at(-1);
  if (!last) return null;

  const yTicks = ticks(points.flatMap((p) => (p.rbi === null ? [p.smpc] : [p.smpc, p.rbi])));
  const yMin = yTicks[0]!;
  const yMax = yTicks.at(-1)!;
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const slot = plotW / points.length;
  const x = (i: number) => PAD.left + slot * (i + 0.5);
  const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin)) * plotH;
  const labelEvery = Math.ceil(36 / slot);

  const known = points.filter((p) => p.rbi !== null);
  const same = known.filter((p) => p.rbi === p.smpc).length;
  const summary = known.length
    ? `The SMPC set the same rate as the RBI in ${same} of ${known.length} ${known.length === 1 ? "meeting" : "meetings"}.`
    : "The RBI's decisions are not on record yet.";

  const endLabels =
    last.rbi === null
      ? [{ text: "SMPC", v: last.smpc }]
      : last.rbi === last.smpc
        ? [{ text: "Both", v: last.smpc }]
        : [{ text: "SMPC", v: last.smpc }, { text: "RBI", v: last.rbi }];
  const endLabelsFit = endLabels.length < 2 || Math.abs(y(endLabels[0]!.v) - y(endLabels[1]!.v)) >= 16;

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") return setActive(null);
    const from = active ?? tabStop;
    const to = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: points.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const target = Math.min(points.length - 1, Math.max(0, to));
    e.currentTarget.querySelectorAll("button")[target]?.focus();
  }

  const shown = active === null ? undefined : points[active];

  return (
    <figure aria-labelledby="rate-chart-title" className="rounded-xl border border-fg/10 bg-surface p-4 shadow-card md:p-6">
      <figcaption>
        <h3 id="rate-chart-title" className="font-display text-xl text-fg">Repo rate: SMPC and RBI MPC decisions</h3>
        <p className="mt-1 text-sm text-fg-muted/80">{summary}</p>
      </figcaption>

      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-fg-muted/85">
        <li className="flex items-center gap-2">
          <svg width="26" height="16" aria-hidden>
            <path d="M0 8H26" stroke="var(--series-smpc)" strokeWidth="2" />
            <circle cx="13" cy="8" r="4" fill="var(--series-smpc)" />
          </svg>
          SMPC decision
        </li>
        <li className="flex items-center gap-2">
          <svg width="26" height="16" aria-hidden>
            <path d="M0 8H26" stroke="var(--series-rbi)" strokeOpacity="0.35" strokeWidth="7" />
            <circle cx="13" cy="8" r="6.5" fill="var(--surface)" stroke="var(--series-rbi)" strokeWidth="2" />
          </svg>
          RBI MPC decision
        </li>
      </ul>

      <div ref={frame} className="relative mt-2" onPointerLeave={() => setActive(null)}>
        <svg viewBox={`0 0 ${width} ${HEIGHT}`} className="block w-full" aria-hidden>
          {yTicks.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--fg)" strokeOpacity="0.1" />
              <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--fg-muted)" className="tabular-nums">
                {pct(v)}
              </text>
            </g>
          ))}
          {points.map((p, i) =>
            (points.length - 1 - i) % labelEvery === 0 ? (
              <text key={p.number} x={x(i)} y={HEIGHT - PAD.bottom + 18} textAnchor="middle" fontSize="11" fill="var(--fg-muted)">
                {p.month}
                <tspan x={x(i)} dy="14">{p.year}</tspan>
              </text>
            ) : null,
          )}
          {active !== null && (
            <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--fg)" strokeOpacity="0.35" />
          )}
          {/* The RBI's wide band sits under the thin SMPC line, so both show where the rates agree. */}
          <path d={stepPath(points.map((p) => p.rbi), x, y)} fill="none" stroke="var(--series-rbi)" strokeOpacity="0.35" strokeWidth="7" strokeLinejoin="round" />
          <path d={stepPath(points.map((p) => p.smpc), x, y)} fill="none" stroke="var(--series-smpc)" strokeWidth="2" strokeLinejoin="round" />
          {points.map((p, i) => (
            <g key={p.number}>
              {p.rbi !== null && <circle cx={x(i)} cy={y(p.rbi)} r="8" fill="var(--surface)" stroke="var(--series-rbi)" strokeWidth="2" />}
              <circle cx={x(i)} cy={y(p.smpc)} r="4.5" fill="var(--series-smpc)" stroke="var(--surface)" strokeWidth="1.5" />
            </g>
          ))}
          {endLabelsFit &&
            endLabels.map((l) => (
              <text key={l.text} x={x(points.length - 1) + 14} y={y(l.v) + 4} fontSize="12" fontWeight="600" fill="var(--fg)">
                {l.text} {pct(l.v)}
              </text>
            ))}
        </svg>

        <div role="group" aria-label="Rates by meeting. Use the arrow keys to move between meetings." onKeyDown={onKeyDown}>
          {points.map((p, i) => (
            <button
              key={p.number}
              type="button"
              tabIndex={i === tabStop ? 0 : -1}
              aria-label={`${session(p)}: SMPC ${pct(p.smpc)}, ${p.rbi === null ? "" : `RBI ${pct(p.rbi)}. `}${outcome(p)}`}
              onFocus={() => {
                setActive(i);
                setTabStop(i);
              }}
              onBlur={() => setActive(null)}
              onPointerEnter={() => setActive(i)}
              onClick={() => setActive(i)}
              className="absolute rounded-sm"
              style={{
                left: `${((x(i) - slot / 2) / width) * 100}%`,
                width: `${(slot / width) * 100}%`,
                top: PAD.top,
                height: plotH,
              }}
            />
          ))}
        </div>

        {shown && active !== null && (
          <div
            aria-hidden
            data-testid="rate-tooltip"
            className="pointer-events-none absolute top-0 z-10 w-44 rounded-lg border border-fg/15 bg-surface p-3 text-xs text-fg-muted/85 shadow-lg"
            style={{ left: Math.min(Math.max(0, x(active) + (x(active) > width / 2 ? -192 : 16)), width - 176) }}
          >
            <p className="font-medium text-fg">Review No. {shown.number}, {session(shown)}</p>
            <p className="mt-1.5 flex items-center gap-2">
              <span className="h-0.5 w-4" style={{ background: "var(--series-smpc)" }} />
              <strong className="text-sm text-fg">{pct(shown.smpc)}</strong> SMPC
            </p>
            {shown.rbi !== null && (
              <p className="mt-0.5 flex items-center gap-2">
                <span className="h-0.5 w-4" style={{ background: "var(--series-rbi)" }} />
                <strong className="text-sm text-fg">{pct(shown.rbi)}</strong> RBI MPC
              </p>
            )}
            <p className="mt-1.5">{outcome(shown)}</p>
          </div>
        )}
      </div>

      <details className="mt-3 text-sm text-fg-muted/85">
        <summary className="cursor-pointer text-accent hover:text-accent-strong">Show the rates as a table</summary>
        <table className="mt-3 w-full text-left tabular-nums">
          <caption className="sr-only">SMPC and RBI MPC repo rate by meeting</caption>
          <thead className="text-xs text-fg-muted/80">
            <tr>
              {["Meeting", "SMPC", "RBI MPC", "Difference"].map((h) => (
                <th key={h} scope="col" className="py-1.5 pr-3 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.number} className="border-t border-fg/10">
                <th scope="row" className="py-1.5 pr-3 font-normal text-fg">{session(p)}</th>
                <td className="py-1.5 pr-3">{pct(p.smpc)}</td>
                <td className="py-1.5 pr-3">{p.rbi === null ? "Pending" : pct(p.rbi)}</td>
                <td className="py-1.5">{p.rbi === null ? "Pending" : outcome(p)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
