import { expect, test } from "@playwright/test";

test("sends security headers, with a stricter policy for admin", async ({ request }) => {
  const home = (await request.get("/")).headers();
  expect(home["strict-transport-security"]).toContain("max-age=63072000");
  expect(home["x-content-type-options"]).toBe("nosniff");
  expect(home["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(home["content-security-policy"]).toContain("frame-ancestors 'self'");

  const admin = (await request.get("/admin/login")).headers();
  expect(admin["content-security-policy"]).toMatch(/script-src 'self' 'nonce-/);
  expect(admin["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(admin["x-frame-options"]).toBe("DENY");
  expect(admin["cache-control"]).toContain("no-store");
});

test("shows a meeting's minutes in a frame, with nothing blocked", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones get a link instead of the frame");
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const pdf = page.waitForResponse((r) => r.url().endsWith(".pdf"));
  await page.goto("/meetings/2");
  await page.locator("iframe").scrollIntoViewIfNeeded();
  expect((await pdf).status()).toBe(200);
  expect(errors).toEqual([]);
});
