import { getAdmin } from "@/lib/admin-session";
import { getSubscribers, subscribersCsv } from "@/lib/newsletter";

/** Downloads every newsletter subscriber as CSV, for signed-in admins only. */
export async function GET() {
  if (!(await getAdmin())) return new Response("Unauthorized", { status: 401 });
  return new Response(subscribersCsv(await getSubscribers()), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="smpc-subscribers-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
