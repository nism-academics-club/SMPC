import { NextResponse } from "next/server";
import { getIndicatorViews } from "@/lib/board";

// Every visitor's browser polls this, so it is built once and served from the
// cache until a value changes (see lib/public-cache.ts) or five minutes pass.
export const dynamic = "force-static";
export const revalidate = 300;

// Serves every card from the database. The three automatic cards are kept
// current by the /api/refresh cron job; the rest are logged by members through
// /api/admin/indicators/[id].
export async function GET() {
  return NextResponse.json({ indicators: await getIndicatorViews() });
}
