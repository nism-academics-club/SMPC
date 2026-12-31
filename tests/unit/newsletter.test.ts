import { afterEach, describe, expect, it, vi } from "vitest";
import { subscribeAction } from "@/app/newsletter/actions";
import { GET } from "@/app/api/admin/subscribers/route";
import { clientIp } from "@/lib/client-ip";
import { emailInput, hashIp, subscribersCsv, subscriberStatus, type Subscriber } from "@/lib/newsletter";

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => undefined }),
}));
afterEach(() => vi.unstubAllEnvs());

const date = new Date("2026-12-31T00:00:00Z");
const row = (over: Partial<Subscriber> = {}): Subscriber => ({
  id: 1, email: "a@example.com", token: "5b0c1f3e-6f0a-4c53-9d0e-0d7f1c2b3a4d", signedUpAt: date, confirmedAt: null, unsubscribedAt: null, ...over,
});
const form = (values: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
};

describe("newsletter sign-up", () => {
  it("normalises addresses and rejects bad ones", () => {
    expect(emailInput.parse("  Asha@Example.COM ")).toBe("asha@example.com");
    for (const bad of ["", "asha", "a@b", "a b@example.com", "a@example.com,b@example.com", `${"a".repeat(250)}@example.com`]) {
      expect(emailInput.safeParse(bad).success, bad).toBe(false);
    }
  });

  it("pretends to accept bots, and tells people when sign-ups are closed", async () => {
    expect(await subscribeAction({}, form({ email: "bot@example.com", website: "x" }))).toEqual({ done: true });
    expect(await subscribeAction({}, form({ email: "nope" }))).toMatchObject({ error: expect.stringMatching(/Check your email/), email: "nope" });
    // Unit tests run without a database.
    expect(await subscribeAction({}, form({ email: "a@example.com" }))).toMatchObject({ error: expect.stringMatching(/aren't open/) });
  });

  it("never keeps the network address itself, and changes its code daily", () => {
    vi.stubEnv("DATABASE_URL", "postgres://secret");
    const code = hashIp("203.0.113.7", date);
    expect(code).toMatch(/^[0-9a-f]{64}$/);
    expect(hashIp("203.0.113.7", date)).toBe(code);
    expect(hashIp("203.0.113.8", date)).not.toBe(code);
    expect(hashIp("203.0.113.7", new Date("2027-01-01T00:00:00Z"))).not.toBe(code);
  });

  it("reads the visitor's address from the host's headers", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});

describe("subscriber export", () => {
  it("is for signed-in admins only", async () => {
    expect((await GET()).status).toBe(401);
  });

  it("reports each status", () => {
    expect(subscriberStatus(row())).toBe("pending");
    expect(subscriberStatus(row({ confirmedAt: date }))).toBe("confirmed");
    expect(subscriberStatus(row({ confirmedAt: date, unsubscribedAt: date }))).toBe("unsubscribed");
  });

  it("writes a CSV that spreadsheets can't run as formulas", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://smpc.example.org");
    const [header, first, second] = subscribersCsv([row(), row({ email: "+cmd@example.com" })]).split("\r\n");
    expect(header).toBe('"email","status","signed_up_at","confirmed_at","unsubscribed_at","manage_link"');
    expect(first).toBe(`"a@example.com","pending","2026-12-31T00:00:00.000Z","","","https://smpc.example.org/newsletter/${row().token}"`);
    expect(second).toMatch(/^"'\+cmd@example\.com"/);
  });
});
