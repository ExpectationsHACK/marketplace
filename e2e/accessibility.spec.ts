import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Automated accessibility checks (axe, WCAG 2.1 A and AA rules) on the pages
// people use most, signed out and signed in. Serious and critical problems
// fail the test; the rest are printed so they can be worked through.

async function scan(page: Page, path: string) {
  await page.goto(path);
  await page.locator("main").waitFor();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  for (const v of results.violations) {
    console.log(`[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
  }
  expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} (${v.nodes.length})`)).toEqual([]);
}

const SIGNED_OUT = ["/", "/search?q=iphone", "/listings/FOR_SALE", "/listing/l1", "/s/kwame-sneaks", "/product/p7", "/profile/u4", "/signin"];
for (const path of SIGNED_OUT) {
  test(`no serious accessibility problems on ${path}`, async ({ page }) => {
    await scan(page, path);
  });
}

// Signed in: one fresh account, signed in once through the real session route
// (sign-in codes are rate-limited), with its cookies reused by every test in the group.
const SIGNED_IN_STATE = "test-results/.auth/access-checker.json";
const SIGNED_IN = ["/dashboard", "/messages", "/post?mode=classified", "/notifications", "/saved", "/account/profile", "/account/settings", "/account/devices", "/onboarding"];

test.describe("signed in", () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    // An explicit empty state: otherwise this context inherits the file below, which doesn't exist yet.
    const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
    const phone = `+256 78${String(Date.now()).slice(-7)}`;
    const sent = await (await context.request.post("/api/auth/otp/request", { data: { phone } })).json();
    const res = await context.request.post("/auth/session", { data: { phone, code: sent.devCode, name: "Access Checker" } });
    expect(res.ok()).toBe(true);
    await context.storageState({ path: SIGNED_IN_STATE });
    await context.close();
  });
  test.use({ storageState: SIGNED_IN_STATE });

  for (const path of SIGNED_IN) {
    test(`no serious accessibility problems on ${path} (signed in)`, async ({ page }) => {
      await scan(page, path);
    });
  }
});
