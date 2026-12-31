import { NextResponse } from "next/server";
import { isAuthorizedRefresh } from "@/lib/auth";
import { DatabaseNotConfiguredError } from "@/lib/history";
import { refreshPublicSite } from "@/lib/public-cache";
import { runRefresh } from "@/lib/refresh";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

/**
 * Runs every automatic fetcher and stores changed values in the database.
 * Called by Vercel Cron (see vercel.json) with `Authorization: Bearer $CRON_SECRET`.
 */
async function handle(req: Request) {
  if (!isAuthorizedRefresh(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    // Only the schedules in vercel.json send a slot.
    const summary = await runRefresh(new URL(req.url).searchParams.has("slot") ? "cron" : "api");
    // Unchanged values count too: their "as of" date moved.
    if (summary.some((s) => s.status === "changed" || s.status === "unchanged")) refreshPublicSite();
    const changedCount = summary.filter((s) => s.status === "changed").length;
    const ok = summary.every((s) => s.status !== "write-error");
    return NextResponse.json({ ok, changedCount, summary }, { status: ok ? 200 : 500 });
  } catch (e) {
    if (e instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ ok: false, error: e.message }, { status: 503 });
    }
    throw e;
  }
}

export const GET = handle;
export const POST = handle;
