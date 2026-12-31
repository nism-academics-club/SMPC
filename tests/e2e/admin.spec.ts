import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { E2E_ADMIN } from "./admin-login";

// These tests write, so they only run against a database on this machine,
// never one that .env.local or the shell points at elsewhere.
const dbHost = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL).hostname : "";
test.skip(!["localhost", "127.0.0.1"].includes(dbHost) || Boolean(process.env.E2E_BASE_URL), "needs DATABASE_URL set to a local throwaway database");
test.describe.configure({ mode: "serial" });

const run = Date.now();
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF");

async function signIn(page: Page) {
  await page.goto("/admin");
  await page.getByLabel("Admin ID").fill(E2E_ADMIN.id);
  await page.getByLabel("Password").fill(E2E_ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "What would you like to update?" })).toBeVisible();
}

// Every admin test also fails if the security policy blocks something the page needs.
let blocked: string[];
test.beforeEach(({ page }) => {
  blocked = [];
  page.on("console", (m) => m.text().includes("Content Security Policy") && blocked.push(m.text()));
});
test.afterEach(() => expect(blocked).toEqual([]));

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
}

test("keeps the admin area hidden and locked", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.locator('a[href*="admin"]')).toHaveCount(0);
  for (const path of ["/admin", "/admin/committee", "/admin/committee/new", "/admin/indicators/cpi", "/admin/refresh", "/admin/meetings/1", "/admin/account"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/admin\/login$/);
  }
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expectAccessible(page);
  const put = await request.put(`/api/admin/uploads/meetings/${crypto.randomUUID()}.pdf`, { data: PDF });
  expect(put.status()).toBe(401);
});

test("rejects a wrong password, then signs in with an httpOnly cookie", async ({ page, context }) => {
  await page.goto("/admin");
  await page.getByLabel("Admin ID").fill(E2E_ADMIN.id);
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Wrong admin ID or password.")).toBeVisible();
  await signIn(page);
  const cookie = (await context.cookies()).find((c) => c.name === "__Host-smpc_admin");
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("changes roles for a session without reordering members", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/committee");
  await expectAccessible(page);
  const roles = page.locator("section", { has: page.getByRole("heading", { name: "Change roles" }) });
  const before = await roles.getByLabel("Vaishali Singh").inputValue();
  const next = before === "governor" ? "chief-economist" : "governor";
  // The founding batch keeps its own six roles.
  await expect(roles.getByLabel("Vaishali Singh").locator("option")).toHaveCount(6);
  await expect(roles.getByLabel("Vaishali Singh").locator('option[value="external-employment"]')).toHaveCount(0);
  await roles.getByLabel("Vaishali Singh").selectOption(next);
  await roles.getByLabel("Session").selectOption({ label: "June session" });
  // A new year each run, so reruns on the same database always add a session.
  const year = String(2027 + (Math.floor(run / 1000) % 70));
  await roles.getByLabel("Year").fill(year);
  await roles.getByRole("button", { name: "Save roles" }).click();
  await expect(page.getByRole("columnheader", { name: `June ${year} session` })).toBeVisible();

  await page.goto("/committee");
  await expect(page.getByRole("columnheader", { name: `June ${year} session` })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "April 2026 session" })).toBeVisible();
  await expect(page.getByRole("region").getByRole("rowheader")).toContainText([
    "Vaishali Singh", "Ananya Koshti", "Rahul Yadav", "Vaibhav Avdhut", "Nitesh Patil", "Shivramana Dashman",
  ]);
  await expectAccessible(page);
});

test("adds a batch with photos and keeps the old one as history", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/committee/new");
  await expectAccessible(page);
  const label = `Test batch ${run}`;
  await page.getByLabel("Batch name").fill(label);
  for (let i = 1; i <= 6; i++) {
    const member = page.getByRole("group", { name: `Member ${i}` });
    await expect(member.getByLabel("Role").locator('option[value="research-coordinator"]')).toHaveCount(0);
    await member.getByLabel("Name").fill(`New Member ${i}`);
    await member.getByLabel("Photo").setInputFiles("public/members/rahul-yadav.jpeg");
    await expect(member.locator("img")).toHaveAttribute("src", /uploads/);
  }
  await page.getByRole("button", { name: "Add batch and make it current" }).click();
  await expect(page.getByRole("heading", { name: `Current batch: ${label}` })).toBeVisible();

  await page.goto("/");
  const cards = page.locator("#committee article");
  await expect(cards).toHaveCount(6);
  await expect(cards.first()).toContainText("New Member 1");
  await expect(cards.last()).toContainText("External Member – Employment & Household Consumption");
  const src = await cards.first().locator("img").getAttribute("src");
  expect((await page.request.get(src!)).status()).toBe(200);

  await page.goto("/committee");
  await expect(page.getByRole("heading", { name: /Founding batch.*Past batch/ })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Vaishali Singh" })).toBeVisible();
  // Only the founding batch has role changes, so only it gets a table.
  const added = page.getByRole("region", { name: new RegExp(`^${label}`) });
  await expect(added.getByText("Designations have not changed so far")).toBeVisible();
  await expect(added.getByRole("table")).toHaveCount(0);
  await expect(page.getByRole("table")).toHaveCount(1);

  // Put the founding batch back for the other tests.
  await page.goto("/admin/committee");
  const founding = page.locator("section", { has: page.getByRole("heading", { name: /Past batch: Founding/ }) });
  await founding.getByRole("button", { name: "Make this the current batch" }).click();
  await founding.getByRole("button", { name: "Yes" }).click();
  await expect(page.getByRole("heading", { name: /Current batch: Founding/ })).toBeVisible();

  await page.goto("/committee");
  await expect(added.getByText("Designations did not change over the tenure")).toBeVisible();
  await expect(added.getByRole("table")).toHaveCount(0);
  await expectAccessible(page);
});

test("edits a member", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/committee");
  await page.getByRole("link", { name: "Edit Rahul Yadav" }).click();
  await page.getByLabel(/Message to the community/).fill(`Message ${run}`);
  await page.getByRole("button", { name: "Save member" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.goto("/");
  await page.getByRole("button", { name: "Rahul Yadav" }).click();
  await expect(page.getByRole("dialog").getByText(`Message ${run}`)).toBeVisible();
});

test("logs, corrects and deletes an indicator value", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/indicators");
  await page.getByRole("link", { name: "Headline CPI Inflation" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Headline CPI");
  await expectAccessible(page);
  // Fill the public caches first, so the checks below prove that saving clears them.
  for (const api of ["/api/indicators", "/api/history/cpi"]) expect(await (await page.request.get(api)).text()).not.toContain("9.87");
  await page.getByLabel("Value (%)").fill("9.87");
  await page.getByLabel("As of").fill("Test print");
  await page.getByLabel("Commentary").fill("Test note");
  await page.getByRole("button", { name: "Save new value" }).click();
  const top = page.getByRole("main").getByRole("listitem").first();
  await expect(top).toContainText("9.87");
  await page.goto("/");
  await expect(page.locator("#flashcards")).toContainText("9.87");
  for (const api of ["/api/indicators", "/api/history/cpi"]) expect(await (await page.request.get(api)).text()).toContain("9.87");

  await page.goto("/admin/indicators/cpi");
  await top.getByRole("button", { name: "Correct" }).click();
  await top.getByLabel("Value (%)").fill("9.86");
  await top.getByRole("button", { name: "Save correction" }).click();
  await expect(top).toContainText("9.86");
  await top.getByRole("button", { name: "Delete" }).click();
  await top.getByRole("button", { name: "Yes" }).click();
  await expect(top).not.toContainText("9.86");
});

test("runs a refresh and lists it", async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page);
  await page.getByRole("link", { name: "Refresh status" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Refresh status");
  await page.getByRole("button", { name: "Run refresh now" }).click();
  // The sources are real, so accept success or failure. A run usually takes under a minute, and two at most.
  await expect(page.getByText(/^Finished/)).toBeVisible({ timeout: 150_000 });
  const runs = page.locator("section", { has: page.getByRole("heading", { name: "Recent runs" }) });
  await expect(runs.getByRole("listitem").first()).toContainText(`Admin button (${E2E_ADMIN.id})`);
  await expect(runs.getByRole("listitem").first()).toContainText(/\d of \d+ sources worked/);
  await expectAccessible(page);
});

test("adds a meeting with a PDF record", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/meetings/new");
  await expectAccessible(page);
  const number = await page.getByLabel("Review number").inputValue();
  await page.getByLabel("Date").fill("December 2026");
  await page.getByLabel("Official minutes").setInputFiles({ name: "fake.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") });
  await expect(page.getByRole("link", { name: "Open the current file" })).toBeVisible();
  await page.getByLabel("Decision", { exact: true }).selectOption("HIKE");
  await page.getByLabel("Repo rate").fill("6.00%");
  await page.getByLabel("Stance").selectOption("Neutral");
  for (const s of await page.getByLabel("Statement").all()) await s.fill("My reasons.");
  await page.getByRole("group", { name: "Vote 1:" }).getByLabel("Vote").selectOption("Hike");
  await expect(page.getByLabel("Vote", { exact: true }).first()).toHaveValue("4-1");
  await page.getByRole("button", { name: "Save meeting" }).click();
  await expect(page.getByText("That file isn't a valid PDF.")).toBeVisible();

  await page.getByLabel("Official minutes").setInputFiles({ name: "minutes.pdf", mimeType: "application/pdf", buffer: PDF });
  await page.getByLabel(/Add another file/).setInputFiles({ name: "data_pack.pdf", mimeType: "application/pdf", buffer: PDF });
  await expect(page.getByLabel("File 1 title")).toHaveValue("data pack");
  await expect(page.getByText("Uploading…")).toHaveCount(0);
  await page.getByRole("button", { name: "Save meeting" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/meetings/${number}$`));

  await page.goto(`/meetings/${number}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("December 2026");
  await expect(page.getByRole("link", { name: /data pack \(PDF\)/ })).toBeVisible();
  const href = await page.getByRole("link", { name: /Open PDF/ }).getAttribute("href");
  const pdf = await page.request.get(href!);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await page.request.get("/uploads/meetings/nope.pdf")).status()).toBe(404);
  await page.goto("/");
  await expect(page.locator("#top")).toContainText("Latest decision: HIKE at 6.00%");
});

test("shows who changed what", async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: "Activity" }).click();
  const log = page.getByRole("region", { name: "Log" }).getByRole("listitem");
  await expect(log.first()).toContainText("Signed in");
  await page.getByRole("link", { name: "Changes", exact: true }).click();
  await expect(page.getByRole("link", { name: "Changes", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(log.first()).toContainText(/Added Review No\. \d+/);
  await expect(log.first()).toContainText(E2E_ADMIN.id);
  await log.first().getByText(/\d+ fields/).click();
  await expect(log.first().getByText("HIKE", { exact: true })).toBeVisible();
  await expect(log.filter({ hasText: "Edited Rahul Yadav" }).first()).toBeVisible();
  await expect(log.filter({ hasText: "Signed in" })).toHaveCount(0);
  await expectAccessible(page);
});

test("refuses admin requests sent by another site", async ({ page }) => {
  await signIn(page);
  const put = (site: string) =>
    page.request.put(`/api/admin/uploads/meetings/${crypto.randomUUID()}.pdf`, { data: PDF, headers: { "sec-fetch-site": site } });
  expect((await put("cross-site")).status()).toBe(403);
  expect((await put("same-origin")).status()).toBe(201);
});

test("takes a newsletter sign-up from the form to confirmed, unsubscribed and erased", async ({ page }) => {
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  await page.goto("/#newsletter");
  await page.getByLabel("Email address").fill(email.toUpperCase());
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page.getByText("Thanks, you’re on the list.")).toBeVisible();

  expect((await page.request.get("/api/admin/subscribers")).status()).toBe(401);
  await signIn(page);
  await page.goto("/admin/subscribers");
  await expectAccessible(page);
  const row = page.getByRole("listitem").filter({ hasText: email });
  await expect(row).toContainText("Pending");
  const csv = await page.request.get("/api/admin/subscribers");
  expect(csv.headers()["cache-control"]).toBe("no-store");
  const line = (await csv.text()).split("\r\n").find((l) => l.includes(email))!;
  const link = new URL(/https?:[^"]+\/newsletter\/[0-9a-f-]+/.exec(line)![0]).pathname;

  await page.goto(link);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expectAccessible(page);
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByRole("heading", { name: "You're subscribed" })).toBeVisible();
  await page.getByRole("button", { name: "Unsubscribe" }).click();
  await expect(page.getByRole("heading", { name: "You're unsubscribed" })).toBeVisible();

  await page.goto("/admin/subscribers");
  await expect(row).toContainText("Unsubscribed");
  await row.getByRole("button", { name: "Delete" }).click();
  await row.getByRole("button", { name: "Yes" }).click();
  await expect(row).toHaveCount(0);
  expect((await page.goto(link))?.status()).toBe(404);
});

test("changes the password", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/account");
  await page.getByLabel("Current password").fill("wrong");
  await page.getByLabel("New password").fill(E2E_ADMIN.password);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your current password is wrong.")).toBeVisible();
  await page.getByLabel("Current password").fill(E2E_ADMIN.password);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText(/Password changed/)).toBeVisible();
});
