import { NextResponse } from "next/server";
import { indicators } from "@/lib/indicators";
import { readHistory } from "@/lib/history";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const indicator = indicators.find((i) => i.id === params.id);
  if (!indicator) {
    return NextResponse.json({ error: "Unknown indicator" }, { status: 404 });
  }
  const store = await readHistory();
  const history = store[params.id] ?? [];
  return NextResponse.json({ indicator, history });
}
