import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Automated accessibility checks (axe, WCAG 2.1 A and AA rules) on the pages
// people use most, signed out. Serious and critical problems fail the test;
// the rest are printed so they can be worked through.
const PAGES = ["/", "/search?q=iphone", "/listings/FOR_SALE", "/listing/l1", "/s/kwame-sneaks", "/product/p7", "/profile/u4", "/signin"];

for (const path of PAGES) {
  test(`no serious accessibility problems on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.locator("main").waitFor();
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    for (const v of results.violations) {
      console.log(`[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
    }
    expect(blocking.map((v) => `${v.id} (${v.nodes.length})`)).toEqual([]);
  });
}
