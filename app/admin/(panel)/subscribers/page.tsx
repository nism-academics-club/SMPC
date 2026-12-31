import { SubscriberActions } from "@/components/admin/SubscriberActions";
import { cardClass, primaryButton } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin-session";
import { getSubscriberCounts, getSubscribers, subscriberStatus } from "@/lib/newsletter";

const MAX_SHOWN = 500;
const day = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
const labels = { pending: "Pending", confirmed: "Confirmed", unsubscribed: "Unsubscribed" };

export default async function SubscribersPage() {
  await requireAdmin();
  const [rows, counts] = await Promise.all([getSubscribers(MAX_SHOWN), getSubscriberCounts()]);
  const total = counts.pending + counts.confirmed + counts.unsubscribed;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl text-fg">Newsletter subscribers</h1>
        {/* A plain link: this is a file download, not a page. */}
        {total > 0 && <a href="/api/admin/subscribers" download className={primaryButton}>Export CSV</a>}
      </div>
      <p className="text-sm text-fg-muted/85">
        {counts.confirmed} confirmed, {counts.pending} pending, {counts.unsubscribed} unsubscribed. The site doesn&rsquo;t send
        email yet, so new sign-ups stay pending. Send issues only to confirmed addresses.
      </p>
      <section aria-label="Subscribers" className={cardClass}>
        {rows.length === 0 ? (
          <p className="text-sm text-fg-muted/85">Nobody has signed up yet.</p>
        ) : (
          <ul className="divide-y divide-fg/10">
            {rows.map((s) => {
              const status = subscriberStatus(s);
              return (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                  <div className="min-w-0">
                    <p className="break-all font-medium text-fg">{s.email}</p>
                    <p className="text-xs text-fg-muted/80">{labels[status]}, signed up {day.format(s.signedUpAt)}</p>
                  </div>
                  <SubscriberActions id={s.id} unsubscribed={status === "unsubscribed"} />
                </li>
              );
            })}
          </ul>
        )}
        {total > rows.length && (
          <p className="mt-4 text-sm text-fg-muted/85">Showing the newest {rows.length} of {total}. The CSV has everyone.</p>
        )}
      </section>
    </>
  );
}
