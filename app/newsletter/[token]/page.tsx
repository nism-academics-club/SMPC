import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Nav } from "@/components/Nav";
import { confirmAction, unsubscribeAction } from "@/app/newsletter/actions";
import { findSubscriber, subscriberStatus } from "@/lib/newsletter";

// The address is a private key, so keep it out of search results and referrers.
export const metadata: Metadata = {
  title: "Your newsletter subscription",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const copy = {
  pending: { heading: "Confirm your subscription", body: "Press the button to start getting the SMPC newsletter at this address." },
  confirmed: { heading: "You're subscribed", body: "Your address is confirmed and you'll get the SMPC newsletter. You can leave any time." },
  unsubscribed: { heading: "You're unsubscribed", body: "You won't get the SMPC newsletter any more. To come back, sign up again on the home page." },
};

/**
 * Changes happen only when a button is pressed: mail scanners open every link
 * in an email, and that alone must not confirm or unsubscribe anyone.
 */
export default async function SubscriptionPage({ params }: PageProps<"/newsletter/[token]">) {
  const { token } = await params;
  const subscriber = await findSubscriber(token);
  if (!subscriber) notFound();
  const status = subscriberStatus(subscriber);
  return (
    <>
      <Nav solid />
      <main id="main" className="flex min-h-screen items-center justify-center bg-canvas px-6">
        <div className="w-full max-w-md rounded-2xl border border-fg/10 bg-surface p-8 text-center shadow-card">
          <h1 className="font-display text-3xl text-fg">{copy[status].heading}</h1>
          <p className="mt-3 text-fg-muted/80">{copy[status].body}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {status === "pending" && (
              <form action={confirmAction.bind(null, token)}>
                <button className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-surface hover:bg-accent-strong">Confirm</button>
              </form>
            )}
            {status !== "unsubscribed" && (
              <form action={unsubscribeAction.bind(null, token)}>
                <button className="rounded-full border border-fg/20 px-5 py-2.5 text-sm font-semibold text-fg hover:bg-fg/5">Unsubscribe</button>
              </form>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
