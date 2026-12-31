"use client";

import { useState } from "react";
import { changeRolesAction } from "@/app/admin/actions";
import type { Batch } from "@/lib/committee";
import { batchRoleKeys, type RoleKey } from "@/lib/roles";
import { compareSessions, sessionLabel, type PolicySession } from "@/lib/sessions";
import { RoleSelect, swapRole } from "./RoleSelect";
import { SessionFields } from "./SessionFields";
import { primaryButton } from "./styles";
import { SaveStatus, TextField, useSave } from "./ui";

export function RolesForm({ batch, defaultSession }: { batch: Batch; defaultSession: PolicySession }) {
  const options = batchRoleKeys(batch.members.map((m) => m.roleKey));
  const [roles, setRoles] = useState(batch.members.map((m, i) => (m.roleKey || options[i]!) as RoleKey));
  const [session, setSession] = useState(defaultSession);
  const [note, setNote] = useState("");
  const { pending, status, run } = useSave();
  const latest = batch.changes.at(-1)?.session;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(
      () =>
        changeRolesAction({
          batchId: batch.id,
          session,
          note,
          roles: batch.members.map((m, i) => ({ memberId: m.id, roleKey: roles[i]! })),
        }),
      `Roles saved for the ${sessionLabel(session)}.`,
      () => setNote(""),
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <p className="text-sm text-fg-muted/80">
        Picking a role that someone else holds swaps the two people. Members stay in the same order on the site.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {batch.members.map((m, i) => (
          <RoleSelect key={m.id} label={m.name} value={roles[i]!} options={options} onChange={(r) => setRoles((prev) => swapRole(prev, i, r))} />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <SessionFields value={session} onChange={setSession} />
        <TextField label="Note (optional)" placeholder="Why the roles changed" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      {latest && compareSessions(session, latest) < 0 && (
        <p className="text-sm text-amber-800 dark:text-amber-200">
          This is earlier than the {sessionLabel(latest)}. It will be added to the history, and the site keeps showing the later roles.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button className={primaryButton} disabled={pending}>{pending ? "Saving…" : "Save roles"}</button>
        <SaveStatus status={status} />
      </div>
    </form>
  );
}
