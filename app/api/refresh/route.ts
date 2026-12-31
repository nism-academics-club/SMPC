import { NextResponse } from "next/server";
import { indicators } from "@/lib/indicators";
import { runFetcher } from "@/lib/fetchers";
import { DatabaseNotConfiguredError, recordFetched } from "@/lib/history";
import { isAuthorizedRefresh } from "@/lib/auth";
import { refreshPublicSite } from "@/lib/public-cache";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FETCH_TIMEOUT_MS = 15_000;

type RefreshSummary = {
  id: string;
  status: "changed" | "unchanged" | "fetch-failed" | "write-error";
  value?: string;
  prev?: string;
};

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

async function refreshOne(id: string, fetcher: NonNullable<(typeof indicators)[number]["fetcher"]>): Promise<RefreshSummary> {
  const result = await withTimeout(runFetcher(fetcher), FETCH_TIMEOUT_MS);
  if (!result) return { id, status: "fetch-failed" };
  try {
    const { changed, prev } = await recordFetched(id, result);
    return { id, status: changed ? "changed" : "unchanged", value: result.value, prev };
  } catch (e) {
    if (e instanceof DatabaseNotConfiguredError) throw e;
    console.error("[refresh] write failed for", id, e);
    return { id, status: "write-error", value: result.value };
  }
}

/**
 * Runs every automatic fetcher and stores changed values in the database.
 * Called by Vercel Cron (see vercel.json) with `Authorization: Bearer $CRON_SECRET`.
 */
async function handle(req: Request) {
  if (!isAuthorizedRefresh(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    const summary = await Promise.all(
      indicators.flatMap((i) => (i.fetcher ? [refreshOne(i.id, i.fetcher)] : [])),
    );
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
