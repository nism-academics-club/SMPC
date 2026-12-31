import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("home page", () => {
  test("renders every section without console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.goto("/");
    await expect(page).toHaveTitle(/Student Monetary Policy Committee/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Student Monetary Policy");
    for (const id of ["about", "committee", "advisor", "flashcards", "meetings", "framework"]) {
      await expect(page.locator(`#${id}`)).toBeAttached();
    }
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });

  test("has no horizontal overflow", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("gives the employment member a step in the nine-step framework", async ({ page }) => {
    await page.goto("/#framework");
    const framework = page.locator("#framework");
    await expect(framework.getByRole("heading", { level: 2 })).toHaveText("Nine steps, one resolution");
    const steps = framework.getByRole("listitem");
    await expect(steps).toHaveCount(9);
    await expect(steps.nth(5)).toContainText("External: Employment");
    await expect(steps.nth(6)).toContainText("Open Deliberation");
  });

  test("serves optimized images", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator("#top img").first();
    await expect(hero).toHaveAttribute("src", /\/_next\/image\?url=/);
  });

  test("server-renders the indicator board and filters it", async ({ page }) => {
    await page.goto("/#flashcards");
    const cards = page.locator("#flashcards article");
    await expect(cards).toHaveCount(23);
    await page.getByRole("button", { name: "Inflation", exact: true }).click();
    await expect(page.getByRole("button", { name: "Inflation", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(cards).toHaveCount(2);
  });

  test("opens an indicator's history in an accessible dialog", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "Policy Repo Rate" });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Policy Repo Rate" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Change Log")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("opens a member profile", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Vaishali Singh" }).click();
    const dialog = page.getByRole("dialog", { name: "Vaishali Singh" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
  });

  test("links each meeting card to its own page", async ({ page }) => {
    await page.goto("/");
    await page.locator("#meetings").getByRole("link", { name: "June 2026" }).click();
    await expect(page).toHaveURL(/\/meetings\/2$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("June 2026");
  });

  test("remembers the dark theme", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.getByRole("button", { name: "Switch to dark theme" }).first().click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
  });

  test("has share metadata", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /opengraph-image/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Monetary Policy Committee/);
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`has no serious accessibility violations (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 5).join(", ")}`)).toEqual([]);
    });
  }
});

test.describe("mobile navigation", () => {
  test("opens the menu and jumps to a section", async ({ page, isMobile }) => {
    test.skip(!isMobile, "menu button only shows on small screens");
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.locator("#mobile-nav").getByRole("link", { name: "Meeting Records" }).click();
    await expect(page).toHaveURL(/#meetings$/);
    await expect(page.locator("#mobile-nav")).toBeHidden();
  });
});
