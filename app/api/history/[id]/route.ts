import { NextResponse } from "next/server";
import { indicators } from "@/lib/indicators";
import { readHistory } from "@/lib/history";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: RouteContext<"/api/history/[id]">) {
  const { id } = await ctx.params;
  const indicator = indicators.find((i) => i.id === id);
  if (!indicator) {
    return NextResponse.json({ error: "Unknown indicator" }, { status: 404 });
  }
  const store = await readHistory();
  const history = store[id] ?? [];
  return NextResponse.json({ indicator, history });
}
