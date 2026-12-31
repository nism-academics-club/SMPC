import { BatchForm } from "@/components/admin/BatchForm";
import { requireAdmin } from "@/lib/admin-session";
import { upcomingSession } from "@/lib/sessions";

export default async function NewBatchPage() {
  await requireAdmin();
  return (
    <>
      <h1 className="font-display text-3xl text-fg">Add a new batch</h1>
      <p className="text-sm text-fg-muted/85">
        The new batch becomes the current committee as soon as you save. The one before it stays on the site under past
        batches. Members appear in the order you enter them here.
      </p>
      <BatchForm defaultSession={upcomingSession()} />
    </>
  );
}
