"use client";

import { useId, useState, useTransition } from "react";
import type { Result } from "@/app/admin/actions";
import { inputClass, primaryButton, quietButton } from "./styles";

type FieldProps = { label: string; hint?: string };

export function TextField({ label, hint, ...props }: FieldProps & React.ComponentProps<"input">) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-fg">{label}</label>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={inputClass} {...props} />
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-fg-muted/75">{hint}</p>}
    </div>
  );
}

export function TextArea({ label, hint, ...props }: FieldProps & React.ComponentProps<"textarea">) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-fg">{label}</label>
      <textarea id={id} rows={4} aria-describedby={hint ? `${id}-hint` : undefined} className={inputClass} {...props} />
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-fg-muted/75">{hint}</p>}
    </div>
  );
}

export function SelectField({ label, hint, children, ...props }: FieldProps & React.ComponentProps<"select">) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-fg">{label}</label>
      <select id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={inputClass} {...props}>
        {children}
      </select>
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-fg-muted/75">{hint}</p>}
    </div>
  );
}

export function CheckField({ label, ...props }: { label: string } & React.ComponentProps<"input">) {
  return (
    <label className="flex items-center gap-2 text-sm text-fg">
      <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" {...props} />
      {label}
    </label>
  );
}

/** Runs a server action and tracks its progress, error and success message. */
export function useSave() {
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<{ error?: string; done?: string }>({});
  function run(action: () => Promise<Result>, done: string, onSaved?: () => void) {
    setStatus({});
    start(async () => {
      try {
        const res = await action();
        if (!res.ok) return setStatus({ error: res.error });
        setStatus({ done });
        onSaved?.();
      } catch {
        setStatus({ error: "Could not reach the server. Check your connection and try again." });
      }
    });
  }
  return { pending, status, run };
}

export function SaveStatus({ status }: { status: { error?: string; done?: string } }) {
  return (
    <div aria-live="polite" className="text-sm">
      {status.error && <p role="alert" className="font-medium text-rose-700 dark:text-rose-300">{status.error}</p>}
      {status.done && <p className="font-medium text-emerald-700 dark:text-emerald-300">{status.done}</p>}
    </div>
  );
}

/** A button that asks once more, in place, before doing something. */
export function ConfirmButton({ label, confirm, onConfirm, disabled }: {
  label: string;
  confirm: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return <button type="button" className={quietButton} disabled={disabled} onClick={() => setAsking(true)}>{label}</button>;
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm text-fg">
      {confirm}
      <button type="button" className={primaryButton} disabled={disabled} onClick={() => { setAsking(false); onConfirm(); }}>Yes</button>
      <button type="button" className={quietButton} onClick={() => setAsking(false)}>Cancel</button>
    </span>
  );
}
