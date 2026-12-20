import { NextResponse } from "next/server";
import { indicators } from "@/lib/indicators";
import { runFetcher } from "@/lib/fetchers";
import { appendIfChanged, readHistory, writeHistory } from "@/lib/history";
import { isAuthorizedRefresh } from "@/lib/auth";

export const dynamic = "force-dynamic";

type RefreshSummary = {
  id: string;
  status: "changed" | "unchanged" | "no-fetcher" | "fetch-failed" | "write-error";
  value?: string;
  prev?: string;
};

async function refresh(): Promise<{ summary: RefreshSummary[]; changedCount: number }> {
  const store = await readHistory();
  const summary: RefreshSummary[] = [];
  let changed = 0;

  for (const i of indicators) {
    if (!i.fetcher) {
      summary.push({ id: i.id, status: "no-fetcher" });
      continue;
    }
    const prev = store[i.id]?.slice(-1)[0];
    const result = await runFetcher(i.fetcher);
    if (!result) {
      summary.push({ id: i.id, status: "fetch-failed", prev: prev?.value });
      continue;
    }
    const added = appendIfChanged(store, i.id, {
      value: result.value,
      asOf: result.asOf,
      note: result.note,
      fetchedAt: new Date().toISOString(),
      fetchedBy: "auto",
    });
    if (added) {
      changed++;
      summary.push({ id: i.id, status: "changed", value: result.value, prev: prev?.value });
    } else {
      summary.push({ id: i.id, status: "unchanged", value: result.value });
    }
  }

  try {
    await writeHistory(store);
  } catch (e) {
    console.error("writeHistory failed:", e);
    return {
      summary: summary.map((s) =>
        s.status === "changed" ? { ...s, status: "write-error" } : s
      ),
      changedCount: 0,
    };
  }
  return { summary, changedCount: changed };
}

async function handle(req: Request) {
  if (!isAuthorizedRefresh(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const { summary, changedCount } = await refresh();
  return NextResponse.json({ ok: true, changedCount, summary });
}

// GET is kept for Vercel Cron, which calls GET with `Authorization: Bearer $CRON_SECRET`.
export const GET = handle;
export const POST = handle;
