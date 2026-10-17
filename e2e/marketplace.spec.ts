import { expect, test, type Page } from "@playwright/test";

// The main paths a person takes, end to end: browse and open a listing, sign
// up with a phone number, post an ad and see it live, and sign out. Each run
// signs up a fresh number, and takes its listing down again at the end.

const freshPhone = () => `+256 79${String(Date.now()).slice(-7)}`;

async function noSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test("browse: search, open a listing, and see who's selling", async ({ page }) => {
  await page.goto("/search?q=iphone");
  const result = page.locator("main a[href^='/listing/']").first();
  await expect(result).toBeVisible();
  await result.click();
  await expect(page).toHaveURL(/\/listing\//);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Seller" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Buying safely" })).toBeVisible();
});

test("phone: home and a listing fit a 375px screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.locator("main")).toBeVisible();
  await noSidewaysScroll(page);
  await page.goto("/listing/l1");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await noSidewaysScroll(page);
});

test("sign up, post an ad, see it live, and sign out", async ({ page }) => {
  const phone = freshPhone();
  const title = `Playwright test bicycle ${Date.now()}`;

  await page.goto("/signin?next=/post?mode=classified");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  // Development API: the code is shown on screen instead of texted.
  const devCode = page.getByText(/Development build: your code is/);
  await expect(devCode).toBeVisible();
  const code = (await devCode.textContent())!.match(/\d{6}/)![0];
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByLabel("Your name").fill("Playwright Tester");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/post/);
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Description").fill("A sturdy test bicycle, posted by the browser tests.");
  await page.getByLabel(/^Price/).fill("45000");
  await page.getByLabel("City").fill("Kampala");
  await page.getByRole("button", { name: "Publish listing" }).click();
  await expect(page.getByText("Your listing is live")).toBeVisible();

  await page.getByRole("link", { name: "View listing" }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  const id = page.url().split("/listing/")[1];

  // Tidy up: take the test listing down (it's the signed-in seller's own).
  const removed = await page.request.patch(`/api/listings/${id}`, { data: { status: "REMOVED" } });
  expect(removed.ok()).toBe(true);

  await page.getByRole("button", { name: "Account" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
});

test("a shop's product opens its own page, with ordering and the shop's trust", async ({ page }) => {
  await page.goto("/s/kwame-sneaks");
  const product = page.locator("main a[href^='/product/']").first();
  const title = (await product.textContent())!.trim();
  await product.click();
  await expect(page).toHaveURL(/\/product\//);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByRole("link", { name: /Order on WhatsApp|Ask about restock/ }).first()).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Seller" })).toBeVisible();
});
