import { afterEach, describe, expect, it, vi } from "vitest";
import { isAuthorizedAdmin, isAuthorizedRefresh } from "@/lib/auth";

const req = (token?: string) =>
  new Request("http://localhost/api/refresh", token ? { headers: { authorization: `Bearer ${token}` } } : {});

afterEach(() => vi.unstubAllEnvs());

describe("isAuthorizedRefresh", () => {
  it("accepts the cron secret or the admin secret", () => {
    vi.stubEnv("CRON_SECRET", "cron");
    vi.stubEnv("ADMIN_SECRET", "admin");
    expect(isAuthorizedRefresh(req("cron"))).toBe(true);
    expect(isAuthorizedRefresh(req("admin"))).toBe(true);
    expect(isAuthorizedRefresh(req("wrong"))).toBe(false);
    expect(isAuthorizedRefresh(req())).toBe(false);
  });
});

describe("isAuthorizedAdmin", () => {
  it("accepts only the admin secret", () => {
    vi.stubEnv("CRON_SECRET", "cron");
    vi.stubEnv("ADMIN_SECRET", "admin");
    expect(isAuthorizedAdmin(req("admin"))).toBe(true);
    expect(isAuthorizedAdmin(req("cron"))).toBe(false);
  });

  it("rejects a prefix of the secret", () => {
    vi.stubEnv("ADMIN_SECRET", "admin-secret");
    expect(isAuthorizedAdmin(req("admin"))).toBe(false);
  });

  it("allows unauthenticated calls in development when no secret is set", () => {
    vi.stubEnv("ADMIN_SECRET", "");
    vi.stubEnv("NODE_ENV", "development");
    expect(isAuthorizedAdmin(req())).toBe(true);
  });

  it("fails closed in production when no secret is set", () => {
    vi.stubEnv("ADMIN_SECRET", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(isAuthorizedAdmin(req("anything"))).toBe(false);
  });
});
