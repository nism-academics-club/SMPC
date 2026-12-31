import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { findSession, type Admin } from "./admin-auth";

const secure = process.env.NODE_ENV === "production";
// Browsers accept a __Host- cookie only over HTTPS and only from this exact
// host, so another site on the same domain can't plant one.
const COOKIE = secure ? "__Host-smpc_admin" : "smpc_admin";

export async function readSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE)?.value;
}

export async function writeSessionCookie(token: string, expires: Date): Promise<void> {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function clearSessionCookie(): Promise<void> {
  // Set, not delete(): browsers ignore changes to a __Host- cookie without Secure.
  (await cookies()).set(COOKIE, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
}

/** The signed-in admin, looked up once per request. */
export const getAdmin = cache(async (): Promise<Admin | null> => findSession(await readSessionToken()));

/**
 * Call at the top of every admin page and server action. A layout check alone
 * isn't enough: layouts don't re-run on navigation, and actions skip them.
 */
export async function requireAdmin(): Promise<Admin> {
  return (await getAdmin()) ?? redirect("/admin/login");
}
