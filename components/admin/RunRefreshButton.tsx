"use client";

import { runRefreshAction } from "@/app/admin/actions";
import { primaryButton } from "./styles";
import { SaveStatus, useSave } from "./ui";

export function RunRefreshButton() {
  const { pending, status, run } = useSave();
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <button type="button" className={primaryButton} disabled={pending} onClick={() => run(runRefreshAction, "Finished. Every source worked.")}>
        {pending ? "Refreshing…" : "Run refresh now"}
      </button>
      <SaveStatus status={status} />
    </div>
  );
}
