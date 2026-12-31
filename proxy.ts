import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { adminCsp } from "@/lib/security-headers";
import { themeScript } from "@/lib/theme-script";

const themeHash = createHash("sha256").update(themeScript).digest("base64");

/**
 * Gives every admin page its own Content-Security-Policy. Next.js reads the
 * nonce from the request header and adds it to its scripts. This is not where
 * sign-in is checked: every admin page and action does that itself.
 */
export function proxy(request: NextRequest) {
  const csp = adminCsp(randomBytes(16).toString("base64"), themeHash);
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Frame-Options", "DENY");
  // Shared computers: don't keep admin pages after signing out.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: "/admin/:path*" };
