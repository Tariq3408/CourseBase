// Run against the isolated Miniflare instance used by the integration suite.
import { chromium } from "playwright";
import assert from "node:assert/strict";
export async function browserTests(mf) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("https://example.org/**", async (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname;
      if (path.startsWith("/api/")) {
        const response = await mf.dispatchFetch(req.url(), {
          method: req.method(),
          headers: await req.allHeaders(),
          body: req.postData() || undefined,
        });
        return route.fulfill({
          status: response.status,
          headers: Object.fromEntries(response.headers),
          body: await response.text(),
        });
      }
      return route.fulfill({
        path: path.startsWith("/assets/")
          ? "dist/client" + path
          : "dist/client/index.html",
      });
    });
    page.setDefaultTimeout(6000);
    for (const width of [375, 768, 1366]) {
      await page.setViewportSize({ width, height: 850 });
      await page.goto("https://example.org/");
      const picker = page.getByRole("combobox");
      await picker.waitFor();
      assert.equal(await picker.getAttribute("aria-expanded"), "false");
      assert.equal(await page.getByRole("listbox").count(), 0);
      await picker.click();
      await page.getByRole("listbox").waitFor();
      await picker.press("Escape");
      assert.equal(await picker.getAttribute("aria-expanded"), "false");
      await picker.fill("College");
      await page.getByRole("option").first().waitFor();
      assert.equal(await page.locator(".course").count(), 0);
      if (width === 375) await page.getByRole("option").first().click();
      else {
        await picker.press("ArrowDown");
        await picker.press("Enter");
      }
      await page.waitForSelector(".course");
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      await page.locator(".course").first().click();
      await page.waitForSelector(".summary");
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
    }
    await page.setViewportSize({ width: 375, height: 812 });
    await page.locator(".head .primary").click();
    await page.locator("form a").click();
    for (const [k, v] of Object.entries({
      username: "browser",
      password: "browserpassword",
      name: "Browser",
    }))
      await page.fill("[name=" + k + "]", v);
    await page.locator("form button.primary").click();
    await page.selectOption("[name=term]", "Fall");
    for (const k of "wdel")
      await page
        .locator("label:has([name=" + k + "])")
        .first()
        .click();
    await page.locator("form button.primary").click();
    await page.waitForSelector("article");
    await page.locator("article a").first().click();
    await page.waitForSelector("article");
    assert.deepEqual(errors, []);
    console.log("Browser checks passed");
  } finally {
    await browser.close();
  }
}
