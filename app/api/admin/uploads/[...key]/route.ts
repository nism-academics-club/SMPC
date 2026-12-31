import { getAdmin } from "@/lib/admin-session";
import { isSameOrigin } from "@/lib/same-origin";
import { saveLocalUpload } from "@/lib/storage";
import { MAX_UPLOAD_BYTES } from "@/lib/uploads";

/** Receives files when uploads go to the local disk. With Supabase, browsers upload there directly. */
export async function PUT(req: Request, ctx: RouteContext<"/api/admin/uploads/[...key]">) {
  if (!(await getAdmin())) return new Response("Unauthorized", { status: 401 });
  if (!isSameOrigin(req.headers)) return new Response("Forbidden", { status: 403 });
  if (Number(req.headers.get("content-length") ?? Infinity) > MAX_UPLOAD_BYTES) {
    return new Response("File too large", { status: 413 });
  }
  const { key } = await ctx.params;
  const saved = await saveLocalUpload(key.join("/"), new Uint8Array(await req.arrayBuffer()));
  return new Response(null, { status: saved ? 201 : 404 });
}
