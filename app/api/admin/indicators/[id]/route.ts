import { NextResponse } from "next/server";
import { z } from "zod";
import { indicators } from "@/lib/indicators";
import { isAuthorizedAdmin } from "@/lib/auth";
import { appendManual, DatabaseNotConfiguredError, deleteEntry } from "@/lib/history";
import { refreshPublicSite } from "@/lib/public-cache";

export const dynamic = "force-dynamic";

const NewEntry = z.object({
  value: z.string().trim().min(1).max(64),
  asOf: z.string().trim().min(1).max(200),
  note: z.string().trim().min(1).max(5000),
  change: z.string().trim().max(64).optional(),
  trend: z.enum(["up", "down", "flat"]).optional(),
  fetchedAt: z.iso.datetime({ offset: true }).optional(),
});

/** Scripts share ADMIN_SECRET, so the audit log can only say it was the API. */
const ACTOR = "API";

type Ctx = RouteContext<"/api/admin/indicators/[id]">;

async function guard(req: Request, ctx: Ctx): Promise<NextResponse | string> {
  if (!isAuthorizedAdmin(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;
  if (!indicators.some((i) => i.id === id)) {
    return NextResponse.json({ ok: false, error: "Unknown indicator" }, { status: 404 });
  }
  return id;
}

function dbError(e: unknown): NextResponse {
  if (e instanceof DatabaseNotConfiguredError) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 503 });
  }
  throw e;
}

/** Log a new value for an indicator. Body: { value, asOf, note, change?, trend?, fetchedAt? } */
export async function POST(req: Request, ctx: Ctx) {
  const id = await guard(req, ctx);
  if (typeof id !== "string") return id;

  const parsed = NewEntry.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid body", issues: z.flattenError(parsed.error).fieldErrors },
      { status: 400 },
    );
  }
  const { fetchedAt, ...rest } = parsed.data;
  try {
    const entry = await appendManual(id, {
      ...rest,
      fetchedAt: fetchedAt ? new Date(fetchedAt) : undefined,
    }, ACTOR);
    refreshPublicSite();
    return NextResponse.json({ ok: true, entry }, { status: 201 });
  } catch (e) {
    return dbError(e);
  }
}

/** Remove a mistaken entry: DELETE /api/admin/indicators/<id>?entryId=<n> */
export async function DELETE(req: Request, ctx: Ctx) {
  const id = await guard(req, ctx);
  if (typeof id !== "string") return id;

  const entryId = Number(new URL(req.url).searchParams.get("entryId"));
  if (!Number.isSafeInteger(entryId) || entryId <= 0) {
    return NextResponse.json({ ok: false, error: "entryId query parameter is required" }, { status: 400 });
  }
  try {
    const deleted = await deleteEntry(id, entryId, ACTOR);
    if (deleted) refreshPublicSite();
    return deleted
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ ok: false, error: "Entry not found" }, { status: 404 });
  } catch (e) {
    return dbError(e);
  }
}
