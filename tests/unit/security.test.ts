import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "@/next.config";
import { diff } from "@/lib/audit";
import { ID_LOCKS, IP_LOCKS, remainingLock } from "@/lib/login-lock";
import { isSameOrigin } from "@/lib/same-origin";
import { proxy } from "@/proxy";

afterEach(() => vi.unstubAllEnvs());

describe("login locks", () => {
  it("starts after the limit, grows, and runs out", () => {
    expect(remainingLock(4, 0, IP_LOCKS)).toBe(0);
    // Overlapping sign-ins can see each other's attempts a moment "early".
    expect(remainingLock(1, -0.001, IP_LOCKS)).toBe(0);
    expect(remainingLock(5, 0, IP_LOCKS)).toBe(15);
    expect(remainingLock(5, 14.5, IP_LOCKS)).toBe(1);
    expect(remainingLock(5, 15, IP_LOCKS)).toBe(0);
    expect(remainingLock(6, 0, IP_LOCKS)).toBe(15);
    expect(remainingLock(10, 0, IP_LOCKS)).toBe(60);
    expect(remainingLock(9, 0, ID_LOCKS)).toBe(0);
    expect(remainingLock(10, 0, ID_LOCKS)).toBe(15);
    expect(remainingLock(50, 0, ID_LOCKS)).toBe(60);
  });
});

describe("same-origin check", () => {
  const check = (h: Record<string, string>) => isSameOrigin(new Headers(h));

  it("trusts the browser's Sec-Fetch-Site first", () => {
    expect(check({ "sec-fetch-site": "same-origin" })).toBe(true);
    for (const site of ["cross-site", "same-site", "none"]) {
      expect(check({ "sec-fetch-site": site, origin: "https://a.example", host: "a.example" }), site).toBe(false);
    }
  });

  it("falls back to Origin, and refuses requests with neither", () => {
    expect(check({ origin: "http://a.example:3000", host: "a.example:3000" })).toBe(true);
    expect(check({ origin: "https://a.example", host: "10.0.0.1", "x-forwarded-host": "a.example" })).toBe(true);
    expect(check({ origin: "https://evil.example", host: "a.example" })).toBe(false);
    expect(check({ origin: "null", host: "a.example" })).toBe(false);
    expect(check({ host: "a.example" })).toBe(false);
  });
});

describe("audit diff", () => {
  it("lists only what changed, ignoring ids, empty values and key order", () => {
    const before = { id: 1, name: "A", message: null, confetti: true, votes: [{ name: "x", vote: "Hold" }], files: [] };
    expect(diff(before, { name: "A", message: "", confetti: true, votes: [{ vote: "Hold", name: "x" }], files: [] })).toEqual([]);
    expect(diff(before, { name: "B", message: "hi", confetti: false, votes: [], files: [] })).toEqual([
      { field: "name", from: "A", to: "B" },
      { field: "message", to: "hi" },
      { field: "confetti", from: true, to: false },
      { field: "votes", from: before.votes },
    ]);
  });

  it("records everything that is added or deleted", () => {
    expect(diff({}, { value: "1", note: "" })).toEqual([{ field: "value", to: "1" }]);
    expect(diff({ value: "1" }, {})).toEqual([{ field: "value", from: "1" }]);
  });
});

describe("security headers", () => {
  it("gives admin pages a fresh nonce, no inline scripts and only the project's storage", () => {
    vi.stubEnv("SUPABASE_URL", "https://project.supabase.co/some/path");
    const csp = () => proxy(new NextRequest("https://smpc.example/admin")).headers.get("content-security-policy")!;
    const first = csp();
    const scripts = first.split("; ").find((d) => d.startsWith("script-src"))!;
    expect(scripts).toMatch(/'nonce-[\w+/=]{24}'/);
    expect(scripts).not.toContain("unsafe-inline");
    expect(first).toContain("connect-src 'self' https://project.supabase.co;");
    expect(first).toContain("frame-ancestors 'none'");
    expect(csp()).not.toBe(first);
  });

  it("leaves the admin policy to the proxy, and lets the site frame its own files", async () => {
    const rules = await nextConfig.headers!();
    const policies = rules.filter((r) => r.headers.some((h) => h.key === "Content-Security-Policy"));
    expect(policies.map((r) => r.source)).toEqual(["/((?!admin(?:/|$)).*)", "/(documents|uploads)/:path*"]);
    const common = rules.find((r) => r.source === "/:path*")!.headers.map((h) => h.key);
    expect(common).toEqual(expect.arrayContaining(["Strict-Transport-Security", "X-Content-Type-Options", "Referrer-Policy"]));
  });
});

describe("backup scripts", () => {
  it("back up and restore the same tables, never the sign-in ones", () => {
    const saved = /tables=\((.*)\)/.exec(readFileSync("scripts/backup.sh", "utf8"))![1]!.split(" ");
    const restored = /tables="(.*)"/.exec(readFileSync("scripts/restore.sh", "utf8"))![1]!.split(", ").map((t) => t.replace("public.", ""));
    expect(restored).toEqual(saved);
    expect(saved.filter((t) => /user|session$|sessions$|login/.test(t))).toEqual(["policy_sessions"]);
  });

  it("cover every table except the sign-in ones", () => {
    const schema = readFileSync("lib/db/schema.ts", "utf8");
    const all = [...schema.matchAll(/pgTable\(\s*"(\w+)"/g)].map((m) => m[1]!);
    const saved = /tables=\((.*)\)/.exec(readFileSync("scripts/backup.sh", "utf8"))![1]!.split(" ");
    // A new table must be added to both scripts, or listed here as not worth keeping.
    const skipped = ["admin_users", "admin_sessions", "admin_login_attempts", "refresh_runs", "newsletter_attempts"];
    expect([...saved, ...skipped].sort()).toEqual(all.sort());
  });
});
