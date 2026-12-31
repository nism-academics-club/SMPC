"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createBatchAction } from "@/app/admin/actions";
import { NEW_BATCH_ROLE_KEYS } from "@/lib/roles";
import type { PolicySession } from "@/lib/sessions";
import { MemberFields, type MemberDraft } from "./MemberFields";
import { RoleSelect, swapRole } from "./RoleSelect";
import { SessionFields } from "./SessionFields";
import { cardClass, primaryButton } from "./styles";
import { SaveStatus, TextField, useSave } from "./ui";

const emptyMember: MemberDraft = { name: "", photo: "", linkedin: "", message: "" };

export function BatchForm({ defaultSession }: { defaultSession: PolicySession }) {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [session, setSession] = useState(defaultSession);
  const [people, setPeople] = useState<MemberDraft[]>(NEW_BATCH_ROLE_KEYS.map(() => emptyMember));
  const [roles, setRoles] = useState([...NEW_BATCH_ROLE_KEYS]);
  const [uploads, setUploads] = useState(0);
  const { pending, status, run } = useSave();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(
      () => createBatchAction({ label, session, members: people.map((p, i) => ({ ...p, roleKey: roles[i]! })) }),
      "Batch added.",
      () => router.push("/admin/committee"),
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className={`${cardClass} grid gap-4 md:grid-cols-2`}>
        <TextField label="Batch name" placeholder="Batch of 2027" required maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} />
        <SessionFields value={session} onChange={setSession} />
      </div>
      {people.map((p, i) => (
        <fieldset key={i} className={cardClass}>
          <legend className="sr-only">Member {i + 1}</legend>
          <h2 aria-hidden className="mb-4 font-display text-lg text-fg">Member {i + 1}</h2>
          <div className="space-y-4">
            <RoleSelect label="Role" value={roles[i]!} options={NEW_BATCH_ROLE_KEYS} onChange={(r) => setRoles((prev) => swapRole(prev, i, r))} />
            <MemberFields
              value={p}
              onChange={(patch) => setPeople((all) => all.map((x, j) => (j === i ? { ...x, ...patch } : x)))}
              onBusy={(busy) => setUploads((n) => n + (busy ? 1 : -1))}
            />
          </div>
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center gap-4">
        <button className={primaryButton} disabled={pending || uploads > 0}>
          {pending ? "Adding…" : "Add batch and make it current"}
        </button>
        <SaveStatus status={status} />
      </div>
    </form>
  );
}
