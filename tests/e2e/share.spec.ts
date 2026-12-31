import { expect, test } from "@playwright/test";

const pages = [
  { path: "/", title: "Student Monetary Policy Committee (SMPC) at NISM", type: "website", ld: ["Organization", "WebSite"] },
  { path: "/committee", title: "Committee history", type: "website", ld: ["BreadcrumbList"] },
  { path: "/resolutions", title: "Resolutions archive", type: "website", ld: ["BreadcrumbList"] },
  { path: "/meetings/4", title: "Review No. 4, 5 October 2026: HIKE to 5.50%", type: "article", ld: ["Article", "BreadcrumbList"] },
];

for (const p of pages) {
  test(`${p.path} has a complete share preview`, async ({ page, request }) => {
    await page.goto(p.path);
    const meta = (key: string) => page.locator(`meta[property="${key}"], meta[name="${key}"]`).getAttribute("content");
    expect(await meta("og:title")).toBe(p.title);
    expect(await meta("twitter:title")).toBe(p.title);
    expect(await meta("og:type")).toBe(p.type);
    expect(await meta("og:site_name")).toContain("SMPC");
    expect(await meta("twitter:card")).toBe("summary_large_image");
    const description = await meta("description");
    expect(description!.length).toBeLessThanOrEqual(160);
    expect(await meta("og:description")).toBe(description);
    expect(await meta("twitter:description")).toBe(description);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(new URL(canonical!).pathname).toBe(p.path);

    const image = await meta("og:image");
    expect(await meta("twitter:image")).toBe(image);
    expect(new URL(image!).pathname).toBe(`${p.path === "/" ? "" : p.path}/opengraph-image`);
    const res = await request.get(new URL(image!).pathname);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");

    const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
    expect(ld["@graph"].map((n: { "@type": string }) => n["@type"])).toEqual(p.ld);
  });
}

test("a missing page doesn't claim to be the home page", async ({ page }) => {
  await page.goto("/meetings/99");
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
});
