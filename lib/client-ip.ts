/** The visitor's IP address from the headers the host sets, for rate limiting. */
export function clientIp(headers: Pick<Headers, "get">): string {
  return headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
