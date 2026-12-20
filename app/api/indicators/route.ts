import { NextResponse } from "next/server";
import { getIndicatorViews } from "@/lib/board";

export const dynamic = "force-dynamic";

// Serves every card from the database. The three automatic cards are kept
// current by the /api/refresh cron job; the rest are logged by members through
// /api/admin/indicators/[id].
export async function GET() {
  const out = await getIndicatorViews();
  return NextResponse.json(
    { indicators: out },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
