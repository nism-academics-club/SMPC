import { NextResponse } from "next/server";
import { indicators } from "@/lib/indicators";
import { getLatestAll } from "@/lib/history";

export const dynamic = "force-dynamic";

// Serves every card from the database. The three automatic cards are kept
// current by the /api/refresh cron job; the rest are logged by members through
// /api/admin/indicators/[id].
export async function GET() {
  const latest = await getLatestAll();

  const out = indicators.map((i) => {
    const summary = latest.get(i.id);
    const last = summary?.latest;
    return {
      ...i,
      value: last?.value ?? "N/A",
      change: last?.change,
      trend: last?.trend,
      asOf: last?.asOf ?? "No data yet",
      note: last?.note ?? i.description,
      lastFetchedAt: last?.fetchedAt,
      historyCount: summary?.count ?? 0,
    };
  });

  return NextResponse.json(
    { indicators: out },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
