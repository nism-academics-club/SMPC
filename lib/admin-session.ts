import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { findSession, type Admin } from "./admin-auth";

const COOKIE = "smpc_admin";

export async function readSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE)?.value;
}

export async function writeSessionCookie(token: string, expires: Date): Promise<void> {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(COOKIE);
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
