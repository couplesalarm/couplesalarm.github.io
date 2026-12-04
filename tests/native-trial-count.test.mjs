import assert from "node:assert/strict";
import test from "node:test";
import { handleRequest } from "../supabase/functions/record-native-trial/index.ts";

const config = {
  SUPABASE_URL: "https://db.example",
  SUPABASE_PUBLISHABLE_KEYS: '{"default":"public-example"}',
  SUPABASE_SECRET_KEYS: '{"default":"secret-example"}',
  NATIVE_TRIAL_COUNTS_ENABLED: "true",
};
const receipt = "098a87f5-58e7-4567-9aa0-a78075655630";
const create = (body, headers = {}) => new Request("https://api.example/record-native-trial", {
  method: "POST",
  headers: { "Content-Type": "application/json", apikey: "public-example", ...headers },
  body: JSON.stringify(body),
});

test("accepts only native opt-in event shape and sends the same protected digest for every replay", async () => {
  const inserted = new Map();
  let attempts = 0;
  const fetch = async (url, request) => {
    assert.equal(url, "https://db.example/rest/v1/couples_alarm_native_trial_activations?on_conflict=receipt_hash");
    assert.equal(request.method, "POST");
    assert.equal(request.headers.Prefer, "return=minimal,resolution=ignore-duplicates");
    const row = JSON.parse(request.body);
    assert.deepEqual(Object.keys(row).sort(), ["platform", "receipt_hash"]);
    assert.match(row.receipt_hash, /^[0-9a-f]{64}$/);
    assert.doesNotMatch(request.body, new RegExp(receipt));
    inserted.set(row.receipt_hash, row.platform);
    attempts++;
    return new Response(null, { status: 201 });
  };
  for (const platform of ["ios", "android"]) {
    const id = platform === "ios" ? receipt : crypto.randomUUID();
    const responses = await Promise.all([1, 2].map(() =>
      handleRequest(create({ platform, receipt: id }, { "x-forwarded-for": "192.0.2.2" }), k => config[k], fetch)));
    assert.ok(responses.every(response => response.status === 204));
  }
  assert.equal(attempts, 4);
  assert.deepEqual([...inserted.values()].sort(), ["android", "ios"]);
});

test("rejects unexpected fields, ad traffic, missing authorization and disabled starts before touching storage", async () => {
  const fetch = () => { assert.fail("unexpected database request"); };
  const valid = { platform: "android", receipt };
  for (const invalid of [{ ...valid, answers: "should not be read" }, { ...valid, platform: "web" }, { ...valid, receipt: "device-id" }]) {
    assert.equal((await handleRequest(create(invalid), k => config[k], fetch)).status, 400);
  }
  assert.equal((await handleRequest(create(valid, { origin: "https://couplesalarm.com" }), k => config[k], fetch)).status, 403);
  assert.equal((await handleRequest(create(valid, { apikey: "invalid" }), k => config[k], fetch)).status, 401);
  assert.equal((await handleRequest(create(valid), k => config[k] === "true" ? undefined : config[k], fetch)).status, 503);
});
