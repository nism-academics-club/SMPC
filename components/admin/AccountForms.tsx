"use client";

import { useActionState, useState } from "react";
import { changePasswordAction, signInAction } from "@/app/admin/actions";
import { primaryButton } from "./styles";
import { SaveStatus, TextField, useSave } from "./ui";

export function LoginForm() {
  const [state, action, pending] = useActionState(signInAction, {});
  return (
    <form action={action} className="space-y-4">
      <TextField label="Admin ID" name="loginId" autoComplete="username" autoCapitalize="none" required />
      <TextField label="Password" name="password" type="password" autoComplete="current-password" required />
      <SaveStatus status={pending ? {} : state} />
      <button className={`${primaryButton} w-full`} disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

export function PasswordForm({ minLength }: { minLength: number }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const { pending, status, run } = useSave();
  return (
    <form
      className="max-w-sm space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => changePasswordAction(current, next), "Password changed. Other browsers were signed out.", () => {
          setCurrent("");
          setNext("");
        });
      }}
    >
      <TextField label="Current password" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
      <TextField label="New password" type="password" autoComplete="new-password" required minLength={minLength} hint={`At least ${minLength} characters.`} value={next} onChange={(e) => setNext(e.target.value)} />
      <button className={primaryButton} disabled={pending}>{pending ? "Saving…" : "Change password"}</button>
      <SaveStatus status={status} />
    </form>
  );
}
