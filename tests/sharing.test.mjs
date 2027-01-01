import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const script = (await readFile(new URL("../assets/share.js", import.meta.url), "utf8")).replace("export function", "function");
function setup(navigator = {}, invite = false) {
  let click;
  const button = { hidden: true, hasAttribute: key => key === "data-invite" && invite, addEventListener(_, fn) { click = fn; } };
  const input = { focused: false, selected: false, focus() { this.focused = true; }, select() { this.selected = true; } };
  const status = { textContent: "" };
  const elements = { "[data-share-button]": button, "[data-share-link]": input, "[data-share-status]": status };
  vm.runInNewContext(script, { document: { querySelector: selector => elements[selector] }, navigator, window: { getSelection: () => ({selectAllChildren(node) { node.selected = true; }}) } });
  return { button, input, status, click: () => click() };
}

test("sharing waits for a visitor click and sends only the canonical public link", async () => {
  const sent = [];
  const page = setup({ share: async data => sent.push(data) });
  assert.equal(page.button.hidden, false);
  assert.equal(sent.length, 0);
  await page.click();
  assert.equal(sent[0].url, "https://couplesalarm.com/");
  assert.doesNotMatch(JSON.stringify(sent), /ct=|email=|referrer|response/);
});

test("cancelling native sharing does not copy or claim a message was sent", async () => {
  let copied = false;
  const page = setup({ share: async () => { throw { name: "AbortError" }; }, clipboard: { writeText: async () => { copied = true; } } });
  await page.click();
  assert.equal(copied, false);
  assert.equal(page.status.textContent, "");
});

test("unsupported sharing copies the public link and blocked clipboard offers manual copy", async () => {
  let copied;
  const page = setup({ clipboard: { writeText: async text => { copied = text; } } });
  await page.click();
  assert.equal(copied, "https://couplesalarm.com/");
  assert.match(page.status.textContent, /Link copied/);
  const blocked = setup({ clipboard: { writeText: async () => { throw Error("blocked"); } } });
  await blocked.click();
  assert.equal(blocked.input.selected, true);
  assert.match(blocked.status.textContent, /Select and copy/);
});

test("the partner invitation starts a new test without the sender’s progress or campaign", async () => {
  const sent = [];
  const page = setup({ share: async data => sent.push(data) }, true);
  assert.equal(sent.length, 0);
  await page.click();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, "https://couplesalarm.com/compatibility/");
  assert.match(sent[0].text, /together tonight/);
  assert.doesNotMatch(JSON.stringify(sent), /ct=|referrer|answer|kHz|Partner (One|Two)/);
  assert.equal(page.input.hidden, true);
  const blocked = setup({}, true);
  await blocked.click();
  assert.equal(blocked.input.hidden, false);
  for (const path of ["index.html", "compatibility/index.html"]) {
    const markup = await readFile(new URL("../" + path, import.meta.url), "utf8");
    assert.ok(markup.includes(`data-share-link tabindex="-1" hidden>${sent[0].url}</span>`));
  }
  assert.ok(blocked.input.focused && blocked.input.selected);
});
