#!/usr/bin/env node
// Submits all URLs in sitemap.xml to IndexNow (Bing, Yandex, Naver, Seznam).
// Run after deploying to GitHub Pages: node scripts/ping-indexnow.mjs
import { readFile } from "node:fs/promises";

const HOST = "couplesalarm.com";
const KEY = "c04b9e7a2f1d8c6e4a3b5d9f1e2c7a8b";
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

const sitemap = await readFile(new URL("../sitemap.xml", import.meta.url), "utf8");
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url.trim());

if (urlList.length === 0) {
  console.error("No URLs found in sitemap.xml");
  process.exit(1);
}

const response = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList }),
});

console.log(`IndexNow submitted ${urlList.length} URLs → HTTP ${response.status}`);
if (!response.ok) {
  console.error(await response.text());
  process.exit(1);
}
