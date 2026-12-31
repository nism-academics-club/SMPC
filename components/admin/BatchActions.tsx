"use client";

import { useState } from "react";
import { makeBatchCurrentAction, renameBatchAction } from "@/app/admin/actions";
import { quietButton } from "./styles";
import { ConfirmButton, SaveStatus, TextField, useSave } from "./ui";

export function BatchActions({ id, label, isCurrent }: { id: number; label: string; isCurrent: boolean }) {
  const [name, setName] = useState(label);
  const { pending, status, run } = useSave();
  return (
    <div className="space-y-3">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => renameBatchAction(id, name), "Renamed.");
        }}
      >
        <TextField label="Batch name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <button className={quietButton} disabled={pending || name === label}>Rename</button>
        {!isCurrent && (
          <ConfirmButton
            label="Make this the current batch"
            confirm={`Show ${label} as the current committee?`}
            disabled={pending}
            onConfirm={() => run(() => makeBatchCurrentAction(id), "This is now the current batch.")}
          />
        )}
      </form>
      <SaveStatus status={status} />
    </div>
  );
}
