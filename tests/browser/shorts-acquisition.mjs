// Run with PLAYWRIGHT_MODULE pointing at the installed Playwright module.
// Every request is intercepted. This test sends no events to production.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");

const campaign = "two_store_shorts_20261129";
const query = `utm_source=youtube&utm_medium=paid_video&utm_campaign=${campaign}`;
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const events = [];
  const errors = [];
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/record-page-view")) {
      if (route.request().method() === "POST") events.push(route.request().postDataJSON());
      await route.fulfill({ status: 204, headers: {
        "Access-Control-Allow-Origin": "https://couplesalarm.com",
        "Access-Control-Allow-Headers": "apikey,content-type",
        "Access-Control-Allow-Methods": "POST,OPTIONS",
      } });
      return;
    }
    if (url.hostname !== "couplesalarm.com") {
      await route.fulfill({ body: "External listing request intercepted", contentType: "text/plain" });
      return;
    }
    const path = url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname;
    try {
      await route.fulfill({
        body: await readFile(new URL("../.." + path, import.meta.url)),
        contentType: mime[extname(path)] || "application/octet-stream",
      });
    } catch { await route.fulfill({ status: 404 }); }
  });

  // Run the real tone-check DOM/controller with deterministic audio start and
  // timing. No speakers are used and no actual hearing data enters the test.
  await context.addInitScript(() => {
    window.invitations = [];
    Object.defineProperty(navigator, "share", { value: async share => window.invitations.push(share) });
    window.audioOffset = 0;
    const parameter = () => ({
      setValueAtTime() {}, exponentialRampToValueAtTime() {},
      cancelScheduledValues() {}, linearRampToValueAtTime() {},
    });
    window.AudioContext = class extends EventTarget {
      state = "suspended";
      destination = {};
      get currentTime() { return performance.now() / 1000 + window.audioOffset; }
      async resume() { this.state = "running"; }
      async close() { this.state = "closed"; }
      createGain() { return { gain: parameter(), connect() {}, disconnect() {} }; }
      createOscillator() {
        return { frequency: parameter(), connect() {}, disconnect() {}, start() {}, stop() {} };
      }
    };
  });

  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(`https://couplesalarm.com/?${query}&gclid=never-forward-this`);
  const appStore = page.locator('a[href*="apps.apple.com"][href*="id6792771975"]').first();
  const playStore = page.locator('a[href*="play.google.com/store/apps/details"]').first();
  await page.waitForFunction(campaign =>
    document.querySelector('a[href*="apps.apple.com"][href*="id6792771975"]')?.href.includes("ct=" + campaign), campaign);
  const appleURL = new URL(await appStore.getAttribute("href"));
  const playURL = new URL(await playStore.getAttribute("href"));
  assert.equal(appleURL.searchParams.get("ct"), campaign);
  assert.equal(playURL.searchParams.get("referrer"), query);
  assert.equal(playURL.searchParams.has("gclid"), false);

  // The phone offer comes first, followed by the social links and previews.
  const socials = page.locator(".social-nav a");
  assert.equal(await socials.count(), 6);
  for (const [width, height] of [[320, 568], [375, 667], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const [apple, play, price, test, video, phone] = await Promise.all(
      [appStore, playStore, ...[".hero-price", ".tone-test-primary", ".video-open", ".showcase-phone"]
        .map(selector => page.locator(selector))].map(locator => locator.boundingBox()));
    for (const box of [apple, play, price, test]) {
      assert.ok(box.y >= 0 && box.y + box.height <= height && box.x >= 0 && box.x + box.width <= width);
    }
    for (const link of await socials.all()) {
      const box = await link.boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= width);
      assert.ok(box.y >= test.y + test.height && box.y + box.height <= Math.min(height, video.y, phone.y));
      assert.ok(box.width >= 44 && box.height >= 44);
    }
    assert.ok(apple.y < price.y && play.y < price.y && price.y < test.y);
    assert.ok(test.y < video.y && test.y < phone.y && video.x + video.width <= phone.x);
    assert.equal(await page.locator("#product-preview").getAttribute("src"), null);
  }
  await page.setViewportSize({ width: 667, height: 375 });
  await page.locator("header .social-nav").waitFor();
  assert.equal(await page.locator("header .social-nav a").count(), 6);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".hero-actions .social-nav").waitFor();

  // Route both clicks through the real anchors. Block only their default
  // external navigation so the same document can run the rest of the test.
  await page.evaluate(() => document.addEventListener("click", event => {
    const link = event.target.closest("a[href]");
    if (link && link.hostname !== location.hostname) event.preventDefault();
  }));
  await appStore.click();
  await playStore.click();

  const closing = page.locator(".home-download");
  const appleEnd = closing.locator(".app-store-link");
  const playEnd = closing.locator(".google-play-link");
  assert.equal(await appleEnd.getAttribute("href"), appleURL.href);
  assert.equal(await playEnd.getAttribute("href"), playURL.href);
  await appleEnd.click();
  await playEnd.click();

  const freshTest = "https://couplesalarm.com/compatibility/";
  const invite = page.locator(".hero [data-share-button]");
  await invite.click();
  assert.deepEqual(await page.evaluate(() => window.invitations.map(item => item.url)), [freshTest]);

  const modal = page.locator(".sound-test-dialog");
  const fitTest = page.locator(".fit-test");
  await fitTest.click();
  await modal.locator("[data-start-tone]").waitFor();
  await modal.locator("[data-share-button]").click();
  assert.deepEqual(await page.evaluate(() => window.invitations.map(item => item.url)), [freshTest, freshTest]);
  await page.keyboard.press("Escape");
  await modal.waitFor({state: "hidden"});
  assert.ok(await fitTest.evaluate(link => link === document.activeElement));

  await page.locator(".tone-test-primary").click();
  await modal.locator("[data-start-tone]").click();
  await modal.locator("[data-heard]").press("Enter");
  await modal.locator("[data-next-turn]").click();
  assert.equal(await modal.locator("[data-share-button]").isVisible(), false);
  await page.evaluate(() => { window.audioOffset += 6; });
  await modal.locator("[data-heard]").press("Enter");
  await modal.locator('[data-screen="result"]').waitFor({ state: "visible" });
  const check = modal.getByRole("link", { name: "Try the free bedside check" });
  assert.ok(await check.isVisible());
  assert.equal(new URL(await check.evaluate(a => a.href)).pathname, "/download/");
  assert.match(await modal.locator("[data-result-limit]").innerText(), /Does Partner One wake first/);
  await modal.getByRole("button", { name: "Redo turn for Partner One", exact: true }).click();
  await modal.locator("[data-cancel-redo]").click();
  await modal.locator('[data-screen="result"]').waitFor({ state: "visible" });

  await page.goto(`https://couplesalarm.com/compatibility/?ct=${campaign}`);
  await page.locator("[data-share-button]").click();
  assert.deepEqual(await page.evaluate(() => window.invitations.map(item => item.url)), [freshTest]);
  await page.locator("[data-start-tone]").click();
  assert.equal(await page.locator("[data-share-button]").isVisible(), false);
  await page.locator("[data-heard]").press("Enter");
  await page.locator("[data-next-turn]").click();
  const completion = page.waitForResponse(response => response.status() === 204 &&
    response.request().postData()?.includes('"tone_check_complete"'));
  await page.locator("[data-heard]").press("Enter");
  await completion;

  const stages = events.filter(event => ["page_view", "app_store_click", "play_store_click", "tone_check_complete"].includes(event.event_type));
  assert.deepEqual(stages.map(event => [event.path, event.event_type]), [
    ["/", "page_view"], ["/", "app_store_click"], ["/", "play_store_click"],
    ["/", "app_store_click"], ["/", "play_store_click"], ["/", "tone_check_complete"],
    ["/compatibility/", "page_view"], ["/compatibility/", "tone_check_complete"],
  ]);
  assert.ok(stages.every(event => event.campaign === campaign && event.delivery_version === 1));
  assert.equal(new Set(stages.map(event => event.event_token)).size, stages.length);
  assert.doesNotMatch(JSON.stringify(stages), /never-forward-this|gclid|frequency|listening|answer|result/);
  assert.deepEqual(errors, []);
  console.log("PASS: both store handoffs, homepage and standalone tone checks, and no duplicate when returning from a retake.");
} finally {
  await browser.close();
}
