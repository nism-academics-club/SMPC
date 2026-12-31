"use client";

import { useState } from "react";
import { updateMemberAction } from "@/app/admin/actions";
import type { BatchMember } from "@/lib/committee";
import { MemberFields } from "./MemberFields";
import { primaryButton } from "./styles";
import { SaveStatus, useSave } from "./ui";

export function MemberForm({ member }: { member: BatchMember }) {
  const [draft, setDraft] = useState({
    name: member.name,
    photo: member.photo,
    linkedin: member.linkedin ?? "",
    message: member.message ?? "",
  });
  const [uploading, setUploading] = useState(false);
  const { pending, status, run } = useSave();

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateMemberAction({ id: member.id, ...draft }), "Saved.");
      }}
    >
      <MemberFields value={draft} onChange={(p) => setDraft((d) => ({ ...d, ...p }))} onBusy={setUploading} />
      <div className="flex flex-wrap items-center gap-4">
        <button className={primaryButton} disabled={pending || uploading}>{pending ? "Saving…" : "Save member"}</button>
        <SaveStatus status={status} />
      </div>
    </form>
  );
}
