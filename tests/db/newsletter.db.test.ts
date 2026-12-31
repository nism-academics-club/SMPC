/**
 * Newsletter sign-ups against a real Postgres database. Skipped unless
 * TEST_DATABASE_URL is set. Its addresses start with "__vitest__" and are
 * removed again; the rate-limit table is emptied.
 */
import { eq, like } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;
const EMAIL = "__vitest__@example.com";
const ACTOR = "__vitest_newsletter__";

describe.skipIf(!url)("newsletter against Postgres", async () => {
  process.env.DATABASE_URL = url ?? "";
  const { getDb, schema } = await import("@/lib/db");
  const news = await import("@/lib/newsletter");
  const db = getDb()!;
  const table = schema.newsletterSubscribers;
  const find = async () => (await db.select().from(table).where(eq(table.email, EMAIL)))[0];
  const status = async () => news.subscriberStatus((await find())!);

  async function clean() {
    await db.delete(table).where(like(table.email, "\\_\\_vitest\\_\\_%"));
    await db.delete(schema.newsletterAttempts);
    await db.delete(schema.adminAuditLog).where(eq(schema.adminAuditLog.actor, ACTOR));
  }
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await db.$client.end();
    delete (globalThis as { __smpcDb?: unknown }).__smpcDb;
  });

  it("goes from pending to confirmed to unsubscribed, and has to confirm again after coming back", async () => {
    await news.subscribe(EMAIL, "ip");
    const { token } = (await find())!;
    expect(await status()).toBe("pending");
    await news.confirmByToken(token);
    expect(await status()).toBe("confirmed");

    // Signing up again changes nothing for someone who is already on the list.
    await news.subscribe(EMAIL, "ip");
    expect(await status()).toBe("confirmed");

    await news.unsubscribeByToken(token);
    expect(await status()).toBe("unsubscribed");
    await news.confirmByToken(token);
    expect(await status()).toBe("unsubscribed");

    await news.subscribe(EMAIL, "ip");
    expect(await status()).toBe("pending");
    expect((await find())!.token).toBe(token);
  });

  it("ignores unknown and malformed links", async () => {
    await news.subscribe(EMAIL, "ip");
    for (const bad of ["x", "' or 1=1 --", crypto.randomUUID()]) {
      expect(await news.findSubscriber(bad)).toBeNull();
      await news.unsubscribeByToken(bad);
    }
    expect(await status()).toBe("pending");
  });

  it("lets an admin unsubscribe and erase, and counts each status", async () => {
    const before = await news.getSubscriberCounts();
    await news.subscribe(EMAIL, "ip");
    const { id } = (await find())!;
    expect((await news.getSubscriberCounts()).pending).toBe(before.pending + 1);
    await news.unsubscribeById(id, ACTOR);
    expect((await news.getSubscriberCounts()).unsubscribed).toBe(before.unsubscribed + 1);
    await news.deleteSubscriber(id, ACTOR);
    expect(await find()).toBeUndefined();
    await expect(news.deleteSubscriber(id, ACTOR)).rejects.toThrow("no longer exists");
    const log = await db.select().from(schema.adminAuditLog).where(eq(schema.adminAuditLog.actor, ACTOR));
    expect(log.map((r) => r.action).sort()).toEqual(["subscriber.delete", "subscriber.unsubscribe"]);
    expect(JSON.stringify(log)).not.toContain(EMAIL);
  });

  it("limits sign-ups from one network without blocking others or storing its address", async () => {
    for (let i = 0; i < 30; i++) await news.subscribe(EMAIL, "203.0.113.7");
    await expect(news.subscribe(EMAIL, "203.0.113.7")).rejects.toThrow("Too many sign-ups");
    await news.subscribe(EMAIL, "203.0.113.8");
    const rows = await db.select().from(schema.newsletterAttempts);
    expect(rows).toHaveLength(32);
    expect(JSON.stringify(rows)).not.toContain("203.0.113");
  });
});
