"use client";

import { useActionState } from "react";
import { subscribeAction } from "@/app/newsletter/actions";

export function NewsletterForm() {
  const [state, action, pending] = useActionState(subscribeAction, {});
  return (
    <div className="rounded-2xl border border-fg/10 bg-surface p-6 shadow-card md:p-8">
      <div aria-live="polite">
        {state.done && (
          <p className="font-medium text-fg">
            Thanks, you&rsquo;re on the list. When the newsletter starts, we&rsquo;ll email you a link to confirm your address.
          </p>
        )}
      </div>
      {!state.done && (
        <form action={action}>
          <label htmlFor="newsletter-email" className="text-sm font-medium text-fg">Email address</label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <input
              id="newsletter-email"
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              placeholder="name@example.com"
              defaultValue={state.email}
              aria-invalid={state.error ? true : undefined}
              aria-describedby={state.error ? "newsletter-error newsletter-privacy" : "newsletter-privacy"}
              className="min-w-0 flex-1 rounded-md border border-fg/20 bg-surface px-3 py-2.5 text-fg placeholder:text-fg-muted/70"
            />
            <button disabled={pending} className="rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-surface hover:bg-accent-strong disabled:opacity-60">
              {pending ? "Signing up…" : "Sign up"}
            </button>
          </div>
          {/* Trap for bots: hidden from everyone else, including screen readers and the Tab key. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor="newsletter-website">Leave this empty</label>
            <input id="newsletter-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>
          {state.error && (
            <p id="newsletter-error" role="alert" className="mt-3 text-sm font-medium text-rose-700 dark:text-rose-300">{state.error}</p>
          )}
        </form>
      )}
      <p id="newsletter-privacy" className="mt-4 text-xs leading-relaxed text-fg-muted/80">
        Privacy: we keep your email address and the dates you join, confirm or leave, and use them only for this newsletter.
        Every issue will have an unsubscribe link. To block spam, we also keep a scrambled code of your network address for a short time.
      </p>
    </div>
  );
}
