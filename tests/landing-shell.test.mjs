import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { dismissOnBackdrop } from "../assets/dialog-backdrop.js";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../landing.css", import.meta.url), "utf8");
const videoScript = await readFile(new URL("../assets/homepage-video.js", import.meta.url), "utf8");
const ruleBody = (selector) => {
  const at = css.indexOf(`\n${selector} {`);
  assert.notEqual(at, -1, `expected a ${selector} rule`);
  return css.slice(at, css.indexOf("}", at));
};

test("retains the story and shows a real app result before playback in the dawn landing", () => {
  assert.match(html, /class="hero-copy"/);
  assert.match(html, /class="product-preview"/);
  assert.match(html, /class="app-showcase">\s*<a class="walkthrough-open"[^>]*>\s*<img class="showcase-phone" src="assets\/example-result\.png"[^>]+alt="Example result/);
  assert.doesNotMatch(html, /<video autoplay/);
  assert.match(html, /assets\/couples-alarm-preview-poster-576\.webp\?v=20261016/);
  assert.match(html, /assets\/couples-alarm-preview\.mp4\?v=20261116-720p/);
  assert.match(html, /class="video-open"[^>]+aria-label="Play the Couples Alarm explainer"/);
  assert.match(html, /class="walkthrough-open"[^>]+aria-label="Play the Couples Alarm walkthrough"/);
  assert.doesNotMatch(html, /media-caption|Watch the video|See the app/i);
  assert.match(html, /class="dawn-scene" aria-hidden="true"/);
});

test("all six social profiles start in the header outside the primary menu without scripts", () => {
  const header = html.match(/<header\b[^>]*>[\s\S]*?<\/header>/)[0];
  const social = header.match(/<nav class="social-nav" aria-label="Social media">([\s\S]*?)<\/nav>/)[1];
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const profiles = schema["@graph"].find(item => item["@type"] === "Organization").sameAs
    .filter(url => !/apps\.apple\.com|play\.google\.com/.test(url));
  assert.equal(profiles.length, 6);
  assert.deepEqual([...social.matchAll(/href="([^"]+)"/g)].map(match => match[1]).sort(), profiles.sort());
  assert.equal((social.match(/aria-label="Couples Alarm on [^"]+"/g) || []).length, 6);
  assert.equal((html.match(/class="social-icon"/g) || []).length, 6);
});

test("keeps descriptive product copy with direct app download actions", () => {
  assert.match(html, /<title>Couples Alarm — Alarm App for Different Wake-Up Times<\/title>/);
  assert.match(html, /People hear high pitches differently\. Take turns on one phone/);
  assert.match(html, /<meta name="description" content="An iPhone and Android alarm app for couples with different wake-up times\./);
  assert.doesNotMatch(html, /class="eyebrow"/);
  assert.match(html, /Your alarm doesn’t<br><span>have to be theirs\.<\/span>/);
  assert.doesNotMatch(html, /Wake up\.|Let them sleep|designed to wake one partner/);
  assert.doesNotMatch(html, /Get Couples Alarm|class="test-link"|class="cta-note"/);
  assert.doesNotMatch(html, /class="download-details"/);
  const footer = html.match(/<footer class="page-bottom">[\s\S]*?<\/footer>/)[0];
  assert.match(footer, /Our story[\s\S]*Partner with us/);
  assert.doesNotMatch(footer, /Created by|Brian Markowitz|social-nav/);
  assert.match(html, /<a href="how-it-works\/">How it works<\/a>\s*<a href="download\/#pricing">Pricing<\/a>/);
  assert.match(html, /<a class="app-store-link" href="https:\/\/apps\.apple\.com\/us\/app\/couples-alarm\/id6792771975">[\s\S]*alt="Download on the App Store"/);
  assert.doesNotMatch(html, /morning-steps|aria-label="How Couples Alarm works"/);
});

test("permits responsive reflow and keeps controls in the video player", () => {
  assert.match(ruleBody("body"), /overflow-y:\s*auto/);
  assert.doesNotMatch(ruleBody("html"), /overflow:\s*hidden/);
  assert.match(ruleBody(".site-shell"), /min-height:\s*100svh/);
  assert.match(css, /button:focus-visible/);
  assert.match(css, /\.site-header nav a \{[\s\S]*min-height: 44px/);
  assert.match(html, /<a class="video-open" href="assets\/couples-alarm-preview\.mp4[^"]*"[^>]*>\s*<video id="product-preview" preload="none" muted playsinline loop/);
  assert.match(html, /<dialog class="video-dialog" aria-labelledby="video-title">[\s\S]*<button class="video-close" type="button" aria-label="Close video" autofocus><span aria-hidden="true">×<\/span><\/button>/);
  assert.match(html, /<video id="story-player" controls playsinline preload="none" aria-labelledby="video-title"><\/video>/);
  assert.doesNotMatch(html, /<video id="(?:product-preview|story-player)"[^>]*\bautoplay\b/);
  assert.match(ruleBody(".product-preview video"), /height:\s*auto/);
  assert.match(ruleBody(".product-preview video"), /object-fit:\s*contain/);
  assert.doesNotMatch(ruleBody(".product-preview video"), /max-height/);
  assert.match(css, /prefers-reduced-motion: no-preference[\s\S]*?\.hero-media a:hover \{ transform: translateY\(-3px\)/);
});

test("keeps the free test, both stores and the offer together before media and reviews", () => {
  assert.match(html, /class="hero-actions">\s*<div class="test-options">\s*<a class="tone-test-primary" href="compatibility\/">[\s\S]*?Try together · Free 2-min test\s*<\/a>[\s\S]*?Send to my partner for tonight[\s\S]*?<div class="app-badges">/);
  assert.match(html, /class="google-play-link"[\s\S]*?class="hero-price">First month free after setup\.[\s\S]*?\$9\.99 once[\s\S]*?No subscription\.[\s\S]*?class="hero-media"[\s\S]*?class="review-quote"/);
});

test("keeps both reviews inline without a redundant heading or store link", () => {
  const reviews = html.match(/<section [^>]*aria-label="App Store reviews">([\s\S]*?)<\/section>/)[1];
  assert.equal((reviews.match(/<blockquote class="review-quote">/g) || []).length, 2);
  assert.match(reviews, /Vaneslora[\s\S]*Njordall/);
  assert.doesNotMatch(reviews, /<h2|<a\b|From the App Store|Read reviews/i);
});

test("provides a native sound-test dialog with a visible close and the standalone fallback", () => {
  assert.match(html, /<dialog class="sound-test-dialog compatibility-page" id="sound-test-dialog" aria-label="Sound test">/);
  assert.match(html, /<button class="sound-test-close" type="button" aria-label="Close sound test" autofocus>/);
  assert.match(html, /sound-test-fallback" hidden><a href="compatibility\/">Open the standalone sound test<\/a>/);
  assert.match(html, /<script type="module" src="assets\/homepage-sound-test\.js\?v=/);
  assert.doesNotMatch(html.match(/<dialog class="sound-test-dialog[\s\S]*?<\/dialog>/)[0], /App Store|Google Play|test-downloads/);
});

test("backdrop dismissal needs an uninterrupted primary click that starts and ends outside", () => {
  const dialog = new EventTarget();
  dialog.open = true;
  dialog.getBoundingClientRect = () => ({ left: 10, right: 90, top: 10, bottom: 90 });
  let dismissals = 0;
  dismissOnBackdrop(dialog, () => { dismissals++; });
  const send = (type, clientX) => {
    dialog.dispatchEvent(Object.assign(new Event(type), { clientX, clientY: 50, button: 0, isPrimary: true }));
  };
  send("pointerdown", 50);
  send("click", 5);
  send("pointerdown", 5);
  send("click", 50);
  send("pointerdown", 5);
  send("pointercancel", 5);
  send("click", 5);
  assert.equal(dismissals, 0);
  send("pointerdown", 5);
  send("click", 5);
  assert.equal(dismissals, 1);
});

test("the waveform is decorative and the preview has a pause control", () => {
  assert.match(ruleBody(".tone-test-primary"), /min-height: 54px/);
  assert.match(ruleBody(".tone-test-primary"), /border: 1px solid/);
  assert.match(html, /class="tone-test-wave"[^>]*alt="" aria-hidden="true"/);
  assert.match(html, /class="preview-toggle" type="button" hidden aria-label="Pause preview"/);
  assert.match(videoScript, /prefers-reduced-motion: reduce/);
});

test("published FAQ data matches the questions and answers visitors can expand", () => {
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const faq = schema["@graph"].find(item => item["@type"] === "FAQPage");
  const details = [...html.matchAll(/<details>\s*<summary>(.*?)<\/summary>\s*<p>(.*?)<\/p>\s*<\/details>/g)];
  assert.equal(details.length, 5);
  assert.deepEqual(details.map(([, question, answer]) => [question, answer]),
    faq.mainEntity.map(q => [q.name, q.acceptedAnswer.text]));
});

test("the lower homepage offers the same test and store destinations without scripts", () => {
  const lower = html.slice(html.indexOf('<div class="home-details">'), html.indexOf("</main>"));
  assert.match(lower, /class="fit-test" href="compatibility\/"/);
  assert.match(lower, /href="how-it-works\/"/);
  const badges = [...html.matchAll(/<div class="app-badges">([\s\S]*?)<\/div>/g)];
  assert.equal(badges.length, 2);
  const links = match => [...match[1].matchAll(/href="([^"]+)"/g)].map(link => link[1]);
  assert.deepEqual(links(badges[1]), links(badges[0]));
  assert.match(lower, /class="home-faq-list"[\s\S]*class="home-download"[\s\S]*class="app-badges"/);
});
