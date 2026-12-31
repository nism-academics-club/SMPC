import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("resolutions archive", () => {
  test("is linked from the site navigation", async ({ page, isMobile }) => {
    await page.goto("/");
    if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Resolutions" }).click();
    await expect(page).toHaveURL(/\/resolutions$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Resolutions archive");
  });

  test("lists each resolution with its record and minutes", async ({ page }) => {
    await page.goto("/resolutions");
    const row = page.getByRole("row").filter({ hasText: "Review No. 3" });
    await expect(row).toContainText("August 2026");
    await expect(row).toContainText("HOLD 5.25%");
    await expect(row).toContainText("4-1 (Majority)");
    await expect(row.getByRole("link", { name: "Review No. 3", exact: true })).toHaveAttribute("href", "/meetings/3");
    await expect(row.getByRole("link", { name: /Minutes \(PDF\)/ })).toHaveAttribute("href", "/documents/SMPC_MPC_Statement_August_2026.pdf");
  });

  test("filters, searches and clears", async ({ page }) => {
    await page.goto("/resolutions");
    const reviews = page.getByRole("rowheader").getByRole("link");
    const total = await reviews.count();
    await page.getByRole("combobox", { name: "Decision" }).selectOption("HOLD");
    await page.getByRole("combobox", { name: "Stance" }).selectOption("Neutral");
    await page.getByRole("combobox", { name: "Year" }).selectOption("2026");
    await expect(reviews).toHaveText(["Review No. 3", "Review No. 1"]);
    await page.getByLabel("Search resolutions").fill("kharif");
    await expect(reviews).toHaveText(["Review No. 3"]);
    await expect(page.getByRole("status")).toContainText("Showing 1 of");
    await page.getByLabel("Search resolutions").fill("nothing like this");
    await expect(page.getByText("No resolution matches these filters.")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(reviews).toHaveCount(total);
  });

  test("shows both rates on the chart from the keyboard", async ({ page }) => {
    await page.goto("/resolutions");
    const meetings = page.getByRole("group", { name: /Rates by meeting/ }).getByRole("button");
    await meetings.last().focus();
    await page.keyboard.press("Home");
    await expect(meetings.first()).toBeFocused();
    await expect(meetings.first()).toHaveAccessibleName("Apr 2026: SMPC 5.25%, RBI 5.25%. Same rate");
    await expect(page.getByTestId("rate-tooltip")).toContainText("Review No. 1");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("rate-tooltip")).toBeHidden();
  });

  test("has no horizontal overflow", async ({ page }) => {
    await page.goto("/resolutions");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`has no serious accessibility violations (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/resolutions");
      await page.getByText("Show the rates as a table").click();
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 5).join(", ")}`)).toEqual([]);
    });
  }
});
