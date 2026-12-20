import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("meeting pages", () => {
  test("shows the full record of a meeting", async ({ page }) => {
    await page.goto("/meetings/3");
    await expect(page).toHaveTitle(/Review No\. 3, August 2026: HOLD at 5\.25%/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("August 2026");
    await expect(page.getByRole("heading", { name: "Member statements and votes" })).toBeVisible();
    await expect(page.getByText("Voted Hike")).toBeVisible();
    await expect(page.getByRole("link", { name: /Open PDF/ })).toHaveAttribute(
      "href",
      "/documents/SMPC_MPC_Statement_August_2026.pdf",
    );
  });

  test("links to the previous and next meetings", async ({ page }) => {
    await page.goto("/meetings/2");
    await page.getByRole("link", { name: /Next.*Review No\. 3/ }).click();
    await expect(page).toHaveURL(/\/meetings\/3$/);
    await page.getByRole("link", { name: /Previous.*Review No\. 2/ }).click();
    await expect(page).toHaveURL(/\/meetings\/2$/);
  });

  test("has a per-meeting share image", async ({ page, request }) => {
    await page.goto("/meetings/4");
    const og = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(og).toMatch(/\/meetings\/4\/opengraph-image/);
    const res = await request.get(new URL(og!).pathname);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`has no serious accessibility violations (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/meetings/2");
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).exclude("iframe").analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 5).join(", ")}`)).toEqual([]);
    });
  }

  test("404s for a meeting that doesn't exist", async ({ page }) => {
    const res = await page.goto("/meetings/99");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });

  test("redirects the old October document link", async ({ request }) => {
    const res = await request.get("/documents/combined_October_Resolution.pdf", { maxRedirects: 0 });
    expect(res.status()).toBe(308);
    expect(res.headers()["location"]).toBe("/documents/SMPC_Combined_October_2026_Decision.pdf");
  });
});

test.describe("SEO routes", () => {
  test("serves robots.txt and sitemap.xml", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(await robots.text()).toContain("Disallow: /api/");
    const sitemap = await request.get("/sitemap.xml");
    expect(await sitemap.text()).toContain("/meetings/1</loc>");
  });
});
