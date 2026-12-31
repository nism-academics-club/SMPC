import { NextResponse } from "next/server";
import { indicators } from "@/lib/indicators";
import { getHistory } from "@/lib/history";

// Cached per indicator until a value changes (see lib/public-cache.ts) or five
// minutes pass. None is built ahead of time: the first visitor to open a card builds it.
export const dynamic = "force-static";
export const revalidate = 300;

export function generateStaticParams(): Array<{ id: string }> {
  return [];
}

export async function GET(_req: Request, ctx: RouteContext<"/api/history/[id]">) {
  const { id } = await ctx.params;
  const indicator = indicators.find((i) => i.id === id);
  if (!indicator) {
    return NextResponse.json({ error: "Unknown indicator" }, { status: 404 });
  }
  const history = await getHistory(id);
  return NextResponse.json({ indicator, history });
}
