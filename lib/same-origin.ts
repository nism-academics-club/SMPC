/**
 * Whether a request was sent by a page of this site, as protection against
 * other sites submitting forms with an admin's cookie (CSRF). Browsers set
 * these headers themselves, and pages can't change them. Browsers leave out
 * Sec-Fetch-Site on plain http, so Origin is the fallback. Neither means no.
 */
export function isSameOrigin(headers: Pick<Headers, "get">): boolean {
  const site = headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = headers.get("origin");
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  if (!origin || !host || !URL.canParse(origin)) return false;
  return new URL(origin).host === host;
}
