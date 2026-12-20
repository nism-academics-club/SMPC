import { timingSafeEqual } from "node:crypto";

/**
 * Checks `Authorization: Bearer <secret>` against REFRESH_SECRET (or
 * CRON_SECRET, which Vercel Cron sends automatically).
 *
 * With no secret configured, requests are allowed only outside production so
 * local development keeps working; production fails closed.
 */
export function isAuthorizedRefresh(req: Request): boolean {
  const secret = process.env.REFRESH_SECRET || process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";

  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
