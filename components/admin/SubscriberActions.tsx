"use client";

import { deleteSubscriberAction, unsubscribeAction } from "@/app/admin/actions";
import { ConfirmButton, SaveStatus, useSave } from "./ui";

export function SubscriberActions({ id, unsubscribed }: { id: number; unsubscribed: boolean }) {
  const { pending, status, run } = useSave();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!unsubscribed && (
        <ConfirmButton label="Unsubscribe" confirm="Unsubscribe?" disabled={pending} onConfirm={() => run(() => unsubscribeAction(id), "Unsubscribed.")} />
      )}
      <ConfirmButton label="Delete" confirm="Erase for good?" disabled={pending} onConfirm={() => run(() => deleteSubscriberAction(id), "Deleted.")} />
      <SaveStatus status={status} />
    </div>
  );
}
