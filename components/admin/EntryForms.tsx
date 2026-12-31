"use client";

import { useState } from "react";
import { addEntryAction, deleteEntryAction, updateEntryAction } from "@/app/admin/actions";
import type { EntryInput } from "@/lib/admin-schemas";
import type { HistoryEntry } from "@/lib/history";
import { primaryButton, quietButton } from "./styles";
import { ConfirmButton, SaveStatus, SelectField, TextArea, TextField, useSave } from "./ui";

const empty: EntryInput = { value: "", asOf: "", note: "", change: "" };

function EntryFields({ value, onChange, unit, computed }: {
  value: EntryInput;
  onChange: (patch: Partial<EntryInput>) => void;
  unit?: string;
  /** New entries work out the change on their own when it is left empty. */
  computed?: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <TextField label={unit ? `Value (${unit})` : "Value"} required maxLength={64} value={value.value} onChange={(e) => onChange({ value: e.target.value })} />
        <TextField label="As of" required maxLength={200} placeholder="Dec 2026 print, MoSPI" value={value.asOf} onChange={(e) => onChange({ asOf: e.target.value })} />
        <TextField
          label="Change (optional)"
          maxLength={64}
          hint={computed ? "Left empty, it is worked out from the previous value." : undefined}
          value={value.change ?? ""}
          onChange={(e) => onChange({ change: e.target.value })}
        />
        <SelectField
          label="Trend"
          value={value.trend ?? ""}
          onChange={(e) => onChange({ trend: (e.target.value || undefined) as EntryInput["trend"] })}
        >
          <option value="">{computed ? "Work it out" : "None"}</option>
          <option value="up">Up</option>
          <option value="down">Down</option>
          <option value="flat">Flat</option>
        </SelectField>
      </div>
      <TextArea label="Commentary" required maxLength={5000} value={value.note} onChange={(e) => onChange({ note: e.target.value })} />
    </div>
  );
}

export function NewEntryForm({ indicatorId, unit }: { indicatorId: string; unit?: string }) {
  const [draft, setDraft] = useState(empty);
  const { pending, status, run } = useSave();
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => addEntryAction(indicatorId, draft), "New value saved. It is live on the site.", () => setDraft(empty));
      }}
    >
      <EntryFields value={draft} onChange={(p) => setDraft((d) => ({ ...d, ...p }))} unit={unit} computed />
      <div className="flex flex-wrap items-center gap-4">
        <button className={primaryButton} disabled={pending}>{pending ? "Saving…" : "Save new value"}</button>
        <SaveStatus status={status} />
      </div>
    </form>
  );
}

export function EntryRow({ indicatorId, entry, unit }: { indicatorId: string; entry: HistoryEntry; unit?: string }) {
  const [draft, setDraft] = useState<EntryInput | null>(null);
  const { pending, status, run } = useSave();
  const entryId = entry.entryId;

  return (
    <li className="py-4">
      {draft && entryId ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => updateEntryAction(indicatorId, entryId, draft), "Corrected.", () => setDraft(null));
          }}
        >
          <EntryFields value={draft} onChange={(p) => setDraft((d) => d && { ...d, ...p })} unit={unit} />
          <div className="flex gap-3">
            <button className={primaryButton} disabled={pending}>{pending ? "Saving…" : "Save correction"}</button>
            <button type="button" className={quietButton} onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-64">
            <p className="text-fg">
              <strong className="font-semibold">{entry.value}</strong>
              {entry.change && <span className="ml-2 text-sm text-fg-muted/80">{entry.change}</span>}
            </p>
            <p className="text-xs text-fg-muted/75">
              {entry.asOf} · {entry.fetchedBy === "auto" ? "fetched automatically" : "logged by hand"}
            </p>
            <p className="mt-1 line-clamp-2 text-sm text-fg-muted/85">{entry.note}</p>
          </div>
          {entryId && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={quietButton}
                onClick={() =>
                  setDraft({ value: entry.value, asOf: entry.asOf, note: entry.note, change: entry.change ?? "", trend: entry.trend })
                }
              >
                Correct
              </button>
              <ConfirmButton
                label="Delete"
                confirm="Delete this entry for good?"
                disabled={pending}
                onConfirm={() => run(() => deleteEntryAction(indicatorId, entryId), "Deleted.")}
              />
            </div>
          )}
        </div>
      )}
      <SaveStatus status={status} />
    </li>
  );
}
