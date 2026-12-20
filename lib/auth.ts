import { timingSafeEqual } from "node:crypto";

function bearerMatches(req: Request, secret: string): boolean {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Checks `Authorization: Bearer <secret>` against any of the given secrets.
 * With none configured, requests are allowed only outside production so local
 * development keeps working; production fails closed.
 */
function isAuthorized(req: Request, secrets: Array<string | undefined>): boolean {
  const configured = secrets.filter((s): s is string => Boolean(s));
  if (configured.length === 0) return process.env.NODE_ENV !== "production";
  return configured.some((s) => bearerMatches(req, s));
}

/** /api/refresh: Vercel Cron sends CRON_SECRET; admins may also trigger it. */
export function isAuthorizedRefresh(req: Request): boolean {
  return isAuthorized(req, [process.env.CRON_SECRET, process.env.ADMIN_SECRET]);
}

/** /api/admin/*: logging and correcting manual indicator values. */
export function isAuthorizedAdmin(req: Request): boolean {
  return isAuthorized(req, [process.env.ADMIN_SECRET]);
}
