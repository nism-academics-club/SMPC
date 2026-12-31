"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { meetingPath } from "@/lib/meetings";
import { filterOptions, filterResolutions, NO_FILTERS, type Resolution, type ResolutionFilters } from "@/lib/resolutions";
import { DecisionBadge } from "./MeetingBadges";

const control = "mt-1 block w-full rounded-md border border-fg/40 bg-surface px-3 py-2 text-sm text-fg";
const COLUMNS = ["Review", "Date", "Decision", "Vote", "Stance", "Records"];

function Select({ label, all, value, options, onChange }: {
  label: string;
  all: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-xs font-medium text-fg-muted/85">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={control}>
        <option value="">{all}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

/** A table cell that becomes a labelled line on small screens. */
function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <td role="cell" className="flex gap-3 py-1 md:table-cell md:px-4 md:py-3.5">
      <span aria-hidden className="w-20 shrink-0 text-xs leading-5 text-fg-muted/75 md:hidden">{label}</span>
      <span>{children}</span>
    </td>
  );
}

const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

/** Every past resolution, with search and filters. */
export function ResolutionsArchive({ resolutions }: { resolutions: Resolution[] }) {
  const searchId = useId();
  const [filters, setFilters] = useState<ResolutionFilters>(NO_FILTERS);
  const set = (patch: Partial<ResolutionFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const options = filterOptions(resolutions);
  const shown = filterResolutions(resolutions, filters);
  const filtered = Object.values(filters).some(Boolean);

  return (
    <>
      <form role="search" aria-label="Resolutions" onSubmit={(e) => e.preventDefault()} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Select label="Year" all="All years" value={filters.year} onChange={(year) => set({ year })}
          options={options.years.map((y) => ({ value: String(y), label: String(y) }))} />
        <Select label="Decision" all="All decisions" value={filters.decision} onChange={(decision) => set({ decision })}
          options={options.decisions.map((d) => ({ value: d, label: titleCase(d) }))} />
        <Select label="Stance" all="All stances" value={filters.stance} onChange={(stance) => set({ stance })}
          options={options.stances.map((s) => ({ value: s, label: s }))} />
        <div>
          <label htmlFor={searchId} className="text-xs font-medium text-fg-muted/85">Search resolutions</label>
          <input id={searchId} type="search" value={filters.query} onChange={(e) => set({ query: e.target.value })}
            placeholder="Try monsoon or 5.50%" className={`${control} placeholder:text-fg-muted/75`} />
        </div>
      </form>

      <div className="mt-5 flex min-h-6 items-center gap-4 text-sm text-fg-muted/80">
        <p role="status">Showing {shown.length} of {resolutions.length} resolutions</p>
        {filtered && (
          <button type="button" onClick={() => setFilters(NO_FILTERS)} className="font-medium text-accent hover:text-accent-strong">
            Clear filters
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="mt-3 rounded-xl border border-fg/10 bg-surface p-8 text-center text-fg-muted/80">
          {filtered ? "No resolution matches these filters." : "No resolutions have been published yet."}
        </p>
      ) : (
        // Explicit roles keep the table semantics where small screens restyle it as cards.
        <table role="table" className="mt-3 block w-full text-left text-sm text-fg-muted/85 md:table md:overflow-hidden md:rounded-xl md:bg-surface md:shadow-card">
          <caption className="sr-only">Past SMPC resolutions, newest first</caption>
          <thead role="rowgroup" className="hidden bg-fg/5 text-xs md:table-header-group">
            <tr role="row">
              {COLUMNS.map((c) => <th key={c} role="columnheader" scope="col" className="px-4 py-3 font-medium">{c}</th>)}
            </tr>
          </thead>
          <tbody role="rowgroup" className="grid gap-4 md:table-row-group">
            {shown.map((r) => (
              <tr key={r.number} role="row" className="block rounded-xl border border-fg/10 bg-surface p-4 md:table-row md:rounded-none md:border-0 md:border-t">
                <th role="rowheader" scope="row" className="block pb-2 font-medium md:table-cell md:whitespace-nowrap md:px-4 md:py-3.5">
                  <Link href={meetingPath(r)} className="text-accent hover:underline">Review No. {r.number}</Link>
                </th>
                <Cell label="Date">{r.date}</Cell>
                <Cell label="Decision">{r.decision && <DecisionBadge decision={r.decision} rate={r.rate} />}</Cell>
                <Cell label="Vote">{r.vote}{r.voteSummary && ` (${r.voteSummary})`}</Cell>
                <Cell label="Stance">{r.stance}</Cell>
                <Cell label="Records">
                  {r.documentUrl ? (
                    <a href={r.documentUrl} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                      Minutes (PDF)<span className="sr-only"> of Review No. {r.number}, opens in a new tab</span>
                    </a>
                  ) : (
                    "No PDF"
                  )}
                </Cell>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
