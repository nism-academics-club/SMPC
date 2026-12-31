"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { clientIp } from "@/lib/client-ip";
import { UserError } from "@/lib/errors";
import { DatabaseNotConfiguredError } from "@/lib/history";
import { confirmByToken, emailInput, subscribe, unsubscribeByToken } from "@/lib/newsletter";

export type SignupState = { done?: boolean; error?: string; email?: string };

export async function subscribeAction(_prev: SignupState, form: FormData): Promise<SignupState> {
  const raw = form.get("email");
  const email = typeof raw === "string" ? raw : "";
  // People never see this field, so only bots fill it in. Let them think it worked.
  if (form.get("website")) return { done: true };
  const parsed = emailInput.safeParse(email);
  if (!parsed.success) return { error: parsed.error.issues[0]!.message, email };
  try {
    await subscribe(parsed.data, clientIp(await headers()));
    return { done: true };
  } catch (e) {
    if (e instanceof DatabaseNotConfiguredError) return { error: "Sign-ups aren't open yet. Please try again later.", email };
    if (e instanceof UserError) return { error: e.message, email };
    // Not the error object: a failed query's message includes the email address.
    console.error("[newsletter] sign-up failed:", e instanceof Error ? e.name : "unknown error");
    return { error: "Something went wrong and you weren't signed up. Please try again.", email };
  }
}

export async function confirmAction(token: string): Promise<void> {
  await confirmByToken(token);
  redirect(`/newsletter/${encodeURIComponent(token)}`);
}

export async function unsubscribeAction(token: string): Promise<void> {
  await unsubscribeByToken(token);
  redirect(`/newsletter/${encodeURIComponent(token)}`);
}
