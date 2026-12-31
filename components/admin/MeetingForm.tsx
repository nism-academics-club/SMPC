"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteMeetingAction, saveMeetingAction } from "@/app/admin/actions";
import type { MeetingInput } from "@/lib/admin-schemas";
import { DECISIONS, STANCES, tallyVotes, VOTES } from "@/lib/meetings";
import { FileUpload } from "./FileUpload";
import { cardClass, primaryButton, quietButton } from "./styles";
import { CheckField, ConfirmButton, SaveStatus, SelectField, TextArea, TextField, useSave } from "./ui";

type Vote = MeetingInput["memberVotes"][number];
type Point = MeetingInput["dataPoints"][number];

const replaceAt = <T,>(list: T[], i: number, patch: Partial<T>) => list.map((x, j) => (j === i ? { ...x, ...patch } : x));

export function MeetingForm({ initial, isNew }: { initial: MeetingInput; isNew: boolean }) {
  const router = useRouter();
  const [m, setM] = useState(initial);
  const [uploads, setUploads] = useState(0);
  const { pending, status, run } = useSave();
  const set = (patch: Partial<MeetingInput>) => setM((prev) => ({ ...prev, ...patch }));
  const onBusy = (busy: boolean) => setUploads((n) => n + (busy ? 1 : -1));

  // Changing who voted what refreshes the tally; it can still be edited by hand.
  function setVotes(memberVotes: Vote[]) {
    const tally = tallyVotes(memberVotes);
    set({ memberVotes, ...(tally && { vote: tally.vote, voteSummary: tally.summary }) });
  }
  const setPoints = (dataPoints: Point[]) => set({ dataPoints });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(
      // Before the meeting, the prefilled vote rows are still blank: leave those out.
      () =>
        saveMeetingAction(
          m.status === "upcoming" ? { ...m, memberVotes: m.memberVotes.filter((v) => v.statement.trim()) } : m,
          isNew,
        ),
      "Meeting saved. It is live on the site.",
      () => isNew && router.push(`/admin/meetings/${m.number}`),
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <section className={cardClass}>
        <h2 className="font-display text-lg text-fg">Meeting</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <TextField label="Review number" type="number" min={1} required disabled={!isNew} value={m.number || ""} onChange={(e) => set({ number: Number(e.target.value) })} />
          <TextField label="Date" required maxLength={60} placeholder="February 2027" value={m.date} onChange={(e) => set({ date: e.target.value })} />
          <SelectField label="Status" value={m.status} onChange={(e) => set({ status: e.target.value as MeetingInput["status"] })}>
            <option value="completed">Completed</option>
            <option value="upcoming">Upcoming</option>
          </SelectField>
        </div>
        <div className="mt-4">
          <TextField label="Note about the next meeting (optional)" maxLength={300} value={m.next ?? ""} onChange={(e) => set({ next: e.target.value })} />
        </div>
      </section>

      <section className={cardClass}>
        <h2 className="font-display text-lg text-fg">Records (PDF)</h2>
        <div className="mt-4 space-y-5">
          <div>
            <FileUpload kind="meetings" label="Official minutes" value={m.documentUrl} onChange={(documentUrl) => set({ documentUrl })} onBusy={onBusy} />
            {m.documentUrl && (
              <button type="button" className={`${quietButton} mt-2`} onClick={() => set({ documentUrl: undefined })}>Remove minutes</button>
            )}
          </div>
          {m.attachments.map((a, i) => (
            <div key={a.url} className="flex flex-wrap items-end gap-3">
              <div className="min-w-0 flex-1 basis-64">
                <TextField label={`File ${i + 1} title`} required maxLength={120} value={a.title} onChange={(e) => set({ attachments: replaceAt(m.attachments, i, { title: e.target.value }) })} />
              </div>
              <a href={a.url} target="_blank" rel="noreferrer" className={quietButton}>Open</a>
              <button type="button" className={quietButton} onClick={() => set({ attachments: m.attachments.filter((_, j) => j !== i) })}>Remove</button>
            </div>
          ))}
          <FileUpload
            kind="meetings"
            label="Add another file, such as a data pack or presentation"
            onChange={(url, name) => setM((prev) => ({ ...prev, attachments: [...prev.attachments, { title: name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " "), url }] }))}
            onBusy={onBusy}
          />
        </div>
      </section>

      {m.status === "completed" && (
        <>
          <section className={cardClass}>
            <h2 className="font-display text-lg text-fg">Decision</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <SelectField label="Decision" value={m.decision ?? ""} onChange={(e) => set({ decision: (e.target.value || undefined) as MeetingInput["decision"] })}>
                <option value="">Choose…</option>
                {DECISIONS.map((d) => <option key={d}>{d}</option>)}
              </SelectField>
              <TextField label="Repo rate" placeholder="5.50%" value={m.rate ?? ""} onChange={(e) => set({ rate: e.target.value })} />
              <SelectField label="Stance" value={m.stance ?? ""} onChange={(e) => set({ stance: (e.target.value || undefined) as MeetingInput["stance"] })}>
                <option value="">Choose…</option>
                {STANCES.map((s) => <option key={s}>{s}</option>)}
              </SelectField>
              <TextField label="Vote" placeholder="5-0" hint="Filled in from the votes below." value={m.vote ?? ""} onChange={(e) => set({ vote: e.target.value })} />
              <TextField label="Vote summary" placeholder="Unanimous" maxLength={60} value={m.voteSummary ?? ""} onChange={(e) => set({ voteSummary: e.target.value })} />
            </div>
            <div className="mt-4">
              <TextArea label="Resolution and key rationale" rows={6} maxLength={10000} value={m.rationale ?? ""} onChange={(e) => set({ rationale: e.target.value })} />
            </div>
          </section>

          <section className={cardClass}>
            <h2 className="font-display text-lg text-fg">Member votes</h2>
            <div className="mt-4 space-y-6">
              {m.memberVotes.map((v, i) => (
                <fieldset key={i} className="border-t border-fg/10 pt-4 first:border-t-0 first:pt-0">
                  <legend className="sr-only">Vote {i + 1}{v.name && `: ${v.name}`}</legend>
                  <div className="grid gap-4 md:grid-cols-3">
                    <TextField label="Name" required maxLength={80} value={v.name} onChange={(e) => setVotes(replaceAt(m.memberVotes, i, { name: e.target.value }))} />
                    <TextField label="Role" required maxLength={80} value={v.role} onChange={(e) => setVotes(replaceAt(m.memberVotes, i, { role: e.target.value }))} />
                    <SelectField label="Vote" value={v.vote} onChange={(e) => setVotes(replaceAt(m.memberVotes, i, { vote: e.target.value as Vote["vote"] }))}>
                      {VOTES.map((x) => <option key={x}>{x}</option>)}
                    </SelectField>
                  </div>
                  <div className="mt-3">
                    <TextArea label="Statement" required rows={3} maxLength={5000} value={v.statement} onChange={(e) => setVotes(replaceAt(m.memberVotes, i, { statement: e.target.value }))} />
                  </div>
                  <button type="button" className={`${quietButton} mt-2`} onClick={() => setVotes(m.memberVotes.filter((_, j) => j !== i))}>
                    Remove {v.name || `vote ${i + 1}`}
                  </button>
                </fieldset>
              ))}
              <button type="button" className={quietButton} onClick={() => setVotes([...m.memberVotes, { name: "", role: "", vote: "Hold", statement: "" }])}>
                Add a vote
              </button>
            </div>
          </section>

          <section className={cardClass}>
            <h2 className="font-display text-lg text-fg">Key data cited</h2>
            <div className="mt-4 space-y-4">
              {m.dataPoints.map((d, i) => (
                <div key={i} className="grid items-end gap-3 md:grid-cols-[1fr_1fr_1fr_auto]">
                  <TextField label={`Label ${i + 1}`} required maxLength={60} placeholder="Headline CPI" value={d.label} onChange={(e) => setPoints(replaceAt(m.dataPoints, i, { label: e.target.value }))} />
                  <TextField label={`Value ${i + 1}`} required maxLength={40} placeholder="4.8%" value={d.value} onChange={(e) => setPoints(replaceAt(m.dataPoints, i, { value: e.target.value }))} />
                  <TextField label={`Remark ${i + 1}`} maxLength={60} placeholder="Above target" value={d.qualifier ?? ""} onChange={(e) => setPoints(replaceAt(m.dataPoints, i, { qualifier: e.target.value }))} />
                  <button type="button" className={quietButton} aria-label={`Remove data point ${i + 1}`} onClick={() => setPoints(m.dataPoints.filter((_, j) => j !== i))}>Remove</button>
                </div>
              ))}
              <button type="button" className={quietButton} onClick={() => setPoints([...m.dataPoints, { label: "", value: "", qualifier: "" }])}>Add a data point</button>
            </div>
          </section>

          <section className={cardClass}>
            <h2 className="font-display text-lg text-fg">After the meeting</h2>
            <div className="mt-4 space-y-4">
              <TextArea label="Post-meeting analysis" rows={5} maxLength={10000} value={m.postMeetingAnalysis ?? ""} onChange={(e) => set({ postMeetingAnalysis: e.target.value })} />
              <TextArea label="Comparison with the RBI MPC" maxLength={5000} value={m.rbiMatchNote ?? ""} onChange={(e) => set({ rbiMatchNote: e.target.value })} />
              <TextField label="Link to the RBI MPC's decision" type="url" placeholder="https://www.rbi.org.in/…" value={m.rbiDecisionUrl ?? ""} onChange={(e) => set({ rbiDecisionUrl: e.target.value })} />
              <CheckField label="Our decision matched the RBI MPC" checked={m.rbiMatched} onChange={(e) => set({ rbiMatched: e.target.checked })} />
              <CheckField label="Show confetti on this meeting's page" checked={m.confetti} onChange={(e) => set({ confetti: e.target.checked })} />
            </div>
          </section>
        </>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button className={primaryButton} disabled={pending || uploads > 0}>{pending ? "Saving…" : "Save meeting"}</button>
        {!isNew && initial.status === "upcoming" && (
          <ConfirmButton
            label="Delete meeting"
            confirm={`Delete Review No. ${m.number}?`}
            disabled={pending}
            onConfirm={() => run(() => deleteMeetingAction(m.number), "Deleted.", () => router.push("/admin/meetings"))}
          />
        )}
        <SaveStatus status={status} />
      </div>
    </form>
  );
}
