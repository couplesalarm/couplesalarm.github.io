import assert from "node:assert/strict";
import test from "node:test";
import { handleRequest, visitorHash } from "../supabase/functions/record-page-view/index.ts";

const environment = {
  SUPABASE_URL: "https://example.test",
  SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: "public-test-key" }),
  SUPABASE_SECRET_KEYS: JSON.stringify({ default: "server-test-key" }),
};
const env = name => environment[name];
const request = (body = {}, extra = {}) => new Request("https://example.test/record", {
  method: "POST",
  headers: { origin: "https://couplesalarm.com", apikey: "public-test-key", "content-type": "application/json", ...extra },
  body: JSON.stringify({ path: "/", ...body }),
});

test("origin and public-key checks deny invalid writes before database access", async () => {
  let calls = 0;
  const send = async () => { calls++; return { ok: true }; };
  assert.equal((await handleRequest(request({}, { origin: "https://evil.test" }), env, send)).status, 403);
  assert.equal((await handleRequest(request({}, { apikey: "invalid" }), env, send)).status, 401);
  assert.equal(calls, 0);
});

test("valid click stores only the approved event fields, without IP or full referrer", async () => {
  let stored;
  const response = await handleRequest(request({ path: "/download/?email=private@example.com", event_type: "app_store_click", campaign: "owned_website", referrer: "https://facebook.com/private?email=private@example.com", listening_answer: "private" }, { "x-forwarded-for": "192.0.2.1", "user-agent": "test" }), env, async (_, options) => {
    stored = JSON.parse(options.body);
    assert.equal(options.headers.apikey, "server-test-key");
    return { ok: true };
  });
  assert.equal(response.status, 204);
  assert.equal(stored.path, "/download/");
  assert.equal(stored.referrer_host, "facebook.com");
  assert.equal(stored.event_type, "app_store_click");
  assert.equal(stored.visitor_hash.length, 32);
  assert.doesNotMatch(JSON.stringify(stored), /192\.0\.2\.1|private@example|listening_answer|server-test-key/);
});

test("invalid events and private paths are rejected; arbitrary campaign data is dropped", async () => {
  assert.equal((await handleRequest(request({ event_type: "installed" }), env)).status, 400);
  assert.equal((await handleRequest(request({ path: "/feedback/" }), env)).status, 400);
  let stored;
  await handleRequest(request({ campaign: "private@example.com" }), env, async (_, options) => { stored = JSON.parse(options.body); return { ok: true }; });
  assert.equal(stored.campaign, null);
});

for (const path of ["/wake-up-without-waking-partner/", "/best-alarm-apps-for-couples/", "/alarm-tone-only-one-person-hears/"]) {
  test(`guide ${path} records views and store clicks without query data`, async () => {
    for (const event_type of ["page_view", "app_store_click"]) {
      let stored;
      const response = await handleRequest(request({ path: path + "index.html?email=private@example.com", event_type, campaign: "tracking_qa" }), env, async (_, options) => {
        stored = JSON.parse(options.body);
        return { ok: true };
      });
      assert.equal(response.status, 204);
      assert.equal(stored.path, path);
      assert.equal(stored.event_type, event_type);
      assert.equal(stored.campaign, "tracking_qa");
      assert.doesNotMatch(JSON.stringify(stored), /private@example/);
    }
  });
}

for (const campaign of ["paid_tiktok_iphone", "paid_instagram_snooze_v14", "paid_ig_snooze_asian_v15", "paid_ig_snooze_white_v15", "paid_ig_snooze_black_v15"]) test(`${campaign} is retained for both supported event types`, async () => {
  for (const event_type of ["page_view", "app_store_click"]) {
    let stored;
    const response = await handleRequest(request({ event_type, campaign, utm_campaign: "private@example.com" }), env, async (_, options) => {
      stored = JSON.parse(options.body);
      return { ok: true };
    });
    assert.equal(response.status, 204);
    assert.equal(stored.campaign, campaign);
    assert.equal(stored.event_type, event_type);
    assert.doesNotMatch(JSON.stringify(stored), /utm_|private@example/);
  }
});

test("database failure is observable instead of being reported as a successful event", async () => {
  assert.equal((await handleRequest(request(), env, async () => ({ ok: false }))).status, 503);
  assert.equal((await handleRequest(request(), env, async () => { throw new Error("unavailable"); })).status, 503);
});

test("visitor hash is stable within a UTC day and changes across UTC days", async () => {
  const first = await visitorHash("192.0.2.1", "browser", "test-secret", new Date("2026-10-10T00:00:00Z"));
  assert.equal(first, await visitorHash("192.0.2.1", "browser", "test-secret", new Date("2026-10-10T23:59:59Z")));
  assert.notEqual(first, await visitorHash("192.0.2.1", "browser", "test-secret", new Date("2026-10-11T00:00:00Z")));
});

test("public preflight is allowed without granting anonymous access to stored data", async () => {
  const response = await handleRequest(new Request("https://example.test", { method: "OPTIONS", headers: { origin: "https://couplesalarm.com" } }), env);
  assert.equal(response.status, 204);
  assert.match(response.headers.get("Access-Control-Allow-Headers"), /apikey/);
});

test("home and How It Works accept only the Google Play listing click; beta steps stay on the beta page", async () => {
  const send = async () => ({ ok: true });
  const status = async body => (await handleRequest(request(body), env, send)).status;
  for (const path of ["/", "/index.html", "/how-it-works/", "/how-it-works/index.html"]) {
    assert.equal(await status({ path, event_type: "beta_play_click" }), 204);
    assert.equal(await status({ path, event_type: "beta_group_click" }), 400);
    assert.equal(await status({ path, event_type: "beta_optin_click" }), 400);
  }
  assert.equal(await status({ path: "/support/", event_type: "beta_play_click" }), 400);
  assert.equal(await status({ path: "/beta/android/", event_type: "beta_optin_click" }), 204);
});

test("new web events require idempotency and can never manufacture native conversions", async () => {
  const base = {
    campaign: "two_store_shorts_20261129", delivery_version: 1,
    event_token: crypto.randomUUID(), event_day: "2026-12-03", hearing_answer: "sensitive",
  };
  for (const event_type of ["tone_check_complete", "play_store_click"]) {
    let calls = 0;
    let previousKey;
    const send = async (url, options) => {
      assert.match(url, /on_conflict=event_key$/);
      assert.match(options.headers.Prefer, /resolution=ignore-duplicates/);
      const payload = JSON.parse(options.body);
      assert.equal(payload.event_type, event_type);
      assert.equal(payload.campaign, base.campaign);
      assert.doesNotMatch(options.body, /hearing_answer|sensitive|event_token|event_day/);
      if (previousKey) assert.equal(payload.event_key, previousKey);
      previousKey = payload.event_key;
      calls++;
      return { ok: true };
    };
    const path = event_type === "tone_check_complete" ? "/compatibility/" : "/download/";
    for (let repeat = 0; repeat < 2; repeat++) {
      assert.equal((await handleRequest(request({ ...base, event_type, path }), env, send)).status, 204);
    }
    assert.equal((await handleRequest(request({ event_type, path }), env, send)).status, 400);
    assert.equal((await handleRequest(request({ ...base, event_type, path: "/beta/android/" }), env, send)).status, 400);
    assert.equal(calls, 2);
  }
  for (const event_type of ["app_install", "trial_started", "paid_purchase"]) {
    assert.equal((await handleRequest(request({ ...base, event_type }), env)).status, 400);
  }
});
