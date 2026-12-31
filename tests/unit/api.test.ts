import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as adminPost } from "@/app/api/admin/indicators/[id]/route";
import { GET as historyGet } from "@/app/api/history/[id]/route";
import { GET as indicatorsGet } from "@/app/api/indicators/route";
import { POST as refreshPost } from "@/app/api/refresh/route";
import { indicators } from "@/lib/indicators";

// Route handlers receive their dynamic params as a promise.
const ctx = <T extends Record<string, string>>(params: T) => ({ params: Promise.resolve(params) });

afterEach(() => vi.unstubAllEnvs());

describe("GET /api/indicators", () => {
  it("returns every card with its latest value", async () => {
    const res = await indicatorsGet();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { indicators: Array<{ id: string; value: string; historyCount: number }> };
    expect(body.indicators.map((i) => i.id)).toEqual(indicators.map((i) => i.id));
    // Cards added after data/history.json was made have no value until the first refresh.
    for (const i of body.indicators) expect(i.value === "N/A", i.id).toBe(i.historyCount === 0);
    expect(body.indicators.filter((i) => i.historyCount > 0)).toHaveLength(23);
  });
});

describe("GET /api/history/[id]", () => {
  it("returns an indicator's history", async () => {
    const res = await historyGet(new Request("http://localhost/api/history/cpi"), ctx({ id: "cpi" }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { indicator: { id: string }; history: unknown[] };
    expect(body.indicator.id).toBe("cpi");
    expect(body.history.length).toBeGreaterThan(0);
  });

  it("404s for an unknown indicator", async () => {
    const res = await historyGet(new Request("http://localhost/api/history/nope"), ctx({ id: "nope" }));
    expect(res.status).toBe(404);
  });
});

describe("POST /api/admin/indicators/[id]", () => {
  const post = (id: string, body: unknown, token = "admin") =>
    adminPost(
      new Request(`http://localhost/api/admin/indicators/${id}`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
      ctx({ id }),
    );

  it("rejects a wrong token", async () => {
    vi.stubEnv("ADMIN_SECRET", "admin");
    expect((await post("cpi", {}, "wrong")).status).toBe(401);
  });

  it("404s for an unknown indicator", async () => {
    vi.stubEnv("ADMIN_SECRET", "admin");
    expect((await post("nope", { value: "1", asOf: "x", note: "x" })).status).toBe(404);
  });

  it("validates the body", async () => {
    vi.stubEnv("ADMIN_SECRET", "admin");
    const res = await post("cpi", { value: "", asOf: "x" });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { issues: Record<string, unknown> };
    expect(Object.keys(body.issues)).toEqual(expect.arrayContaining(["value", "note"]));
  });

  it("answers 503 when no database is configured", async () => {
    vi.stubEnv("ADMIN_SECRET", "admin");
    expect((await post("cpi", { value: "5.10", asOf: "Nov 2026", note: "test" })).status).toBe(503);
  });
});

describe("POST /api/refresh", () => {
  it("rejects calls without the cron or admin secret", async () => {
    vi.stubEnv("CRON_SECRET", "cron");
    const res = await refreshPost(new Request("http://localhost/api/refresh", { method: "POST" }));
    expect(res.status).toBe(401);
  });
  it("answers 503 when no database is configured", async () => {
    vi.stubEnv("CRON_SECRET", "cron");
    const res = await refreshPost(new Request("http://localhost/api/refresh", { method: "POST", headers: { authorization: "Bearer cron" } }));
    expect(res.status).toBe(503);
  });
});
