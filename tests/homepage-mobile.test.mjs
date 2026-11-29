// Runs the shipped homepage scripts against a small DOM stand-in. Widths are
// supplied by each test: this checks behavior and order, not rendered pixels.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const [html, css, mobileScript, videoSource] = await Promise.all(
  ["index.html", "landing.css", "assets/homepage-mobile.js", "assets/homepage-video.js"].map(read));
const videoScript = videoSource.replace(/^import .*$/m, "const dismissOnBackdrop = () => {};");
const phoneCss = css.slice(css.indexOf("/* Phones."));

class El {
  constructor(name, width = 0) {
    Object.assign(this, { name, width, childNodes: [], parentNode: null, attrs: {}, dataset: {}, listeners: {}, hidden: false });
  }
  place(nodes, atStart) {
    for (const node of nodes) {
      if (node.parentNode) node.parentNode.childNodes = node.parentNode.childNodes.filter(n => n !== node);
      if (doc.activeElement && node.contains(doc.activeElement)) doc.activeElement = null;
      node.parentNode = this;
    }
    this.childNodes = atStart ? [...nodes, ...this.childNodes] : [...this.childNodes, ...nodes];
  }
  append(...nodes) { this.place(nodes, false); }
  prepend(...nodes) { this.place(nodes, true); }
  contains(node) { for (; node; node = node.parentNode) if (node === this) return true; return false; }
  get order() { return this.childNodes.flatMap(n => n.name === "panel" || n.childNodes.length ? [n.name, ...n.order] : [n.name]); }
  setAttribute(k, v) { this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  fire(type, event = {}) { for (const fn of this.listeners[type] ?? []) fn({ target: this, ...event }); }
  getBoundingClientRect() { return { width: typeof this.width === "function" ? this.width() : this.width }; }
  focus() {
    for (let n = this; n; n = n.parentNode) if (n.hidden) return;
    doc.activeElement = this;
  }
}
let doc;

const LINKS = ["How it works", "Guides", "Pricing", "Support", "Privacy", "Partner"];
function homepage({ matches = true, room = 331, first = 80 } = {}) {
  doc = new El("document");
  const header = new El("header", () => page.room), brand = new El("brand", 134), hero = new El("hero");
  const nav = new El("nav", () => (header.dataset.nav === "more" ? first + 8 : 0) + 60);
  const copy = new El("copy"), actions = new El("actions"), media = new El("media"), badges = new El("badges");
  const links = LINKS.map(name => new El(name));
  nav.append(...links);
  actions.append(new El("sound test"), badges);
  copy.append(new El("h1"), new El("lede"), actions);
  hero.append(copy, media);
  nav.querySelectorAll = () => links;
  header.querySelector = s => ({ ".brand": brand, nav })[s];
  hero.querySelector = s => ({ ".hero-actions": actions, ".app-badges": badges })[s];
  doc.querySelector = s => ({ ".site-header": header, ".hero": hero })[s];
  let made = 0;
  doc.createElement = () => new El(["button", "panel"][made++]);
  const phone = new El("media"); phone.matches = matches;
  const win = new El("window"); win.matchMedia = query => { page.query = query; return phone; };
  const page = { room, header, nav, hero, links, badges, win };
  let resized;
  win.ResizeObserver = class { constructor(fn) { resized = fn; } observe() {} };
  vm.runInNewContext(mobileScript, { window: win, document: doc, ResizeObserver: win.ResizeObserver, getComputedStyle: () => ({ columnGap: "8px" }) });
  page.button = nav.childNodes.find(n => n.name === "button");
  page.panel = nav.childNodes.find(n => n.name === "panel");
  page.resize = value => { page.room = value; resized(); };
  page.cross = value => { phone.matches = value; phone.fire("change"); };
  page.expanded = () => page.button.getAttribute("aria-expanded");
  return page;
}
const MORE = [LINKS[0], "button", "panel", ...LINKS.slice(1)];
const MENU = ["button", "panel", ...LINKS];
const DESKTOP_HERO = ["copy", "h1", "lede", "actions", "sound test", "badges", "media"];
const PHONE_HERO = ["copy", "h1", "lede", "actions", "sound test", "media", "badges"];

test("phone nav shows How it works plus More when the row fits, otherwise Menu with every link", () => {
  const page = homepage();
  assert.equal(page.query, "(max-width: 767px)");
  assert.deepEqual(page.nav.order, MORE);
  assert.equal(page.button.textContent, "More");
  page.resize(269);
  assert.deepEqual(page.nav.order, MENU);
  assert.equal(page.button.textContent, "Menu");
  page.resize(331);
  assert.deepEqual(page.nav.order, MORE);
  // Enlarged text makes the same row wider.
  assert.deepEqual(homepage({ first: 200 }).nav.order, MENU);
});

test("disclosure is a labelled button that starts closed and toggles", () => {
  const { button, panel, expanded } = homepage();
  assert.equal(button.type, "button");
  assert.equal(button.getAttribute("aria-controls"), panel.id);
  assert.deepEqual([expanded(), panel.hidden], ["false", true]);
  button.fire("click");
  assert.deepEqual([expanded(), panel.hidden], ["true", false]);
  button.fire("click");
  assert.deepEqual([expanded(), panel.hidden], ["false", true]);
});

test("Escape returns focus to the button; leaving the nav closes it without trapping focus", () => {
  const page = homepage();
  page.button.fire("click");
  page.links[3].focus();
  doc.fire("keydown", { key: "Escape" });
  assert.equal(page.expanded(), "false");
  assert.equal(doc.activeElement, page.button);
  doc.activeElement = null;
  doc.fire("keydown", { key: "Escape" });
  assert.equal(doc.activeElement, null, "Escape is inert while closed");
  page.button.fire("click");
  page.nav.fire("focusout", { relatedTarget: page.links[4] });
  assert.equal(page.expanded(), "true");
  page.nav.fire("focusout", { relatedTarget: page.hero });
  assert.equal(page.expanded(), "false");
  page.button.fire("click");
  doc.fire("pointerdown", { target: page.hero });
  assert.equal(page.expanded(), "false");
  assert.doesNotMatch(mobileScript, /preventDefault|\binert\b/);
});

test("phone order is headline, explanation, sound test, poster, badges and reverses on wide screens", () => {
  const page = homepage();
  assert.deepEqual(page.hero.order, PHONE_HERO);
  page.badges.focus();
  page.cross(false);
  assert.deepEqual(page.hero.order, DESKTOP_HERO);
  assert.equal(doc.activeElement, page.badges);
  assert.deepEqual(page.nav.order, MORE);
  assert.equal(page.panel.hidden, false);
  page.cross(true);
  assert.deepEqual(page.hero.order, PHONE_HERO);
  assert.equal(page.expanded(), "false");
});

test("moving from phones to desktop returns the disclosure focus to How it works", () => {
  const page = homepage();
  page.button.focus();
  page.cross(false);
  assert.equal(doc.activeElement, page.links[0]);
});

test("wide screens keep the source order and ignore the phone disclosure handlers", () => {
  const page = homepage({ matches: false, room: 1200 });
  assert.deepEqual(page.hero.order, DESKTOP_HERO);
  assert.deepEqual(page.nav.order, MORE);
  doc.fire("keydown", { key: "Escape" });
  page.nav.fire("focusout", { relatedTarget: page.hero });
  assert.equal(page.panel.hidden, false);
});

function videos(matches) {
  const media = name => Object.assign(new El(name), {
    paused: true, plays: 0, loads: 0, currentSrc: "", poster: "poster",
    hasAttribute(k) { return k === "src" && this.src !== undefined; },
    removeAttribute() { delete this.src; },
    play() { this.plays++; this.paused = false; return Promise.resolve(); },
    pause() { this.paused = true; }, load() { this.loads++; },
  });
  const el = { "#product-preview": media("preview"), "#story-player": media("player"), ".showcase-phone video": media("walkthrough"),
    ".video-open": Object.assign(new El("trigger"), { href: "story.mp4" }), ".video-close": new El("close"),
    ".video-dialog": Object.assign(new El("dialog"), { open: false, showModal() { this.open = true; }, close() { this.open = false; this.fire("close"); } }),
    ".sound-test-dialog": Object.assign(new El("sound"), { open: false }) };
  doc = new El("document"); doc.hidden = false; doc.querySelector = s => el[s];
  const phone = new El("media"); phone.matches = matches;
  let soundChanged;
  vm.runInNewContext(videoScript, { window: { matchMedia: () => phone }, document: doc,
    MutationObserver: class { constructor(fn) { soundChanged = fn; } observe() {} } });
  return { preview: el["#product-preview"], player: el["#story-player"], walkthrough: el[".showcase-phone video"],
    trigger: el[".video-open"], dialog: el[".video-dialog"], close: el[".video-close"], soundChanged: () => soundChanged(),
    cross: value => { phone.matches = value; phone.fire("change"); } };
}

test("phones never autoplay or fetch hero video, including after a dialog closes", () => {
  const v = videos(true);
  doc.fire("visibilitychange");
  v.soundChanged();
  assert.deepEqual([v.preview.plays, v.walkthrough.plays, v.preview.src], [0, 0, undefined]);
  let prevented = false;
  v.trigger.fire("click", { button: 0, preventDefault() { prevented = true; } });
  assert.ok(prevented && v.dialog.open);
  assert.deepEqual([v.player.src, v.player.muted, v.player.plays], ["story.mp4", false, 1]);
  v.close.fire("click");
  assert.equal(doc.activeElement, v.trigger);
  assert.ok(v.player.paused);
  assert.equal(v.preview.plays, 0);
});

test("wide screens still autoplay both previews, and resizing swaps motion and poster", () => {
  const v = videos(false);
  assert.deepEqual([v.preview.plays, v.preview.src], [1, "story.mp4"]);
  v.soundChanged();
  assert.equal(v.walkthrough.plays, 1);
  v.cross(true);
  assert.ok(v.preview.paused && v.walkthrough.paused);
  assert.equal(v.preview.src, undefined);
  v.cross(false);
  assert.deepEqual([v.preview.src, v.preview.paused, v.walkthrough.paused], ["story.mp4", false, false]);
});

test("source keeps the no-JS links, single players and consistent phone breakpoint", () => {
  const nav = html.match(/<nav aria-label="Primary navigation">[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(m => m[1]),
    ["how-it-works/", "guides/", "download/#pricing", "support/", "privacy/", "work-with-us/"]);
  for (const id of ["product-preview", "story-player", "sound-test-dialog"]) assert.equal(html.split(`id="${id}"`).length, 2);
  assert.match(html, /<\/section>\s*<script src="assets\/homepage-mobile\.js\?v=[\w-]+"><\/script>\s*<div class="hero-social-bar">/);
  assert.match(html, /couples-alarm-walkthrough\.mp4" type="video\/mp4" media="not all and \(max-width: 767px\)"/);
  for (const source of [phoneCss, mobileScript, videoScript]) assert.ok(source.includes("(max-width: 767px)"));
});

test("phone styles keep 44px targets, an uncropped capped poster and no decorative phone", () => {
  assert.match(phoneCss, /\.nav-toggle \{[^}]*min-width: 44px;\s*min-height: 44px/);
  assert.match(phoneCss, /\.hero-media \{[^}]*width: min\(100%, 11\.5rem, 26svh\)/);
  assert.match(phoneCss, /\.app-showcase \{ display: none; \}/);
  assert.match(phoneCss, /\.nav-panel\[hidden\] \{ display: none; \}/);
  assert.match(phoneCss, /\.nav-panel \{[^}]*min-width: min\(11rem, 100%\)/);
  assert.match(phoneCss, /\.home-faq-list summary \{ overflow-wrap: anywhere; \}/);
  assert.doesNotMatch(phoneCss, /object-fit: cover|aspect-ratio|max-height|\border:/);
  // Outside the phone block the disclosure leaves the original row untouched.
  assert.match(css.slice(0, css.indexOf("/* Phones.")), /\.nav-toggle \{ display: none; \}\s*\.nav-panel \{ display: contents; \}/);
});
