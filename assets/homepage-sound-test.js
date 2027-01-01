import { setupShare } from "./share.js?v=20270101-partners";
import { mountSoundTest } from "../compatibility/compatibility.js?v=20270101-partners";
import { dismissOnBackdrop } from "./dialog-backdrop.js?v=20261125";

const triggers = document.querySelectorAll(".tone-test-primary, .fit-test");
let opener;
const dialog = document.querySelector(".sound-test-dialog");
const story = document.querySelector(".video-dialog");
const scrollContainer = dialog.querySelector(".sound-test-scroll");
const content = dialog.querySelector(".sound-test-content");
const loading = dialog.querySelector(".sound-test-loading");
const fallback = dialog.querySelector(".sound-test-fallback");
let test;
let load;

const STYLESHEETS = [
  "compatibility/compatibility.css?v=20270101-partners",
  "assets/homepage-sound-test.css?v=20270101-partners",
];
let stylesLoaded;

function ensureStyles() {
  if (stylesLoaded) return stylesLoaded;
  stylesLoaded = Promise.all(
    STYLESHEETS.map(href => new Promise(resolve => {
      if (document.querySelector(`link[rel="stylesheet"][href="${href}"]`)) {
        resolve();
        return;
      }
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      link.addEventListener("load", () => resolve(), { once: true });
      link.addEventListener("error", () => resolve(), { once: true });
      document.head.append(link);
    })),
  );
  return stylesLoaded;
}

async function loadTest(trigger) {
  loading.hidden = false;
  fallback.hidden = true;
  try {
    const url = new URL(trigger.href);
    url.searchParams.set("v", "20270101-partners");
    const [response] = await Promise.all([
      fetch(url, { mode: "same-origin" }),
      ensureStyles(),
    ]);
    if (!response.ok) throw new Error("Could not load sound test");
    const page = new DOMParser().parseFromString(await response.text(), "text/html");
    const testBody = page.querySelector("[data-test-body]");
    if (!testBody) throw new Error("Sound test markup unavailable");

    // The standalone route owns the markup. Its page scripts and styles stay there.
    content.replaceChildren(...testBody.children);
    setupShare(content);
    test = mountSoundTest(dialog, { scrollContainer });
    if (dialog.open && document.activeElement === dialog.querySelector(".sound-test-close")) {
      test.focusStep();
    }
  } catch {
    content.replaceChildren();
    fallback.querySelector("a").href = trigger.href;
    fallback.hidden = false;
  } finally {
    loading.hidden = true;
    load = undefined;
  }
}

function closeTest() {
  test?.pause();
  dialog.close();
}

if (typeof dialog.showModal === "function") {
  for (const trigger of triggers) {
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-controls", dialog.id);
    trigger.addEventListener("click", event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (dialog.open || story.open) return;
      opener = trigger;
      dialog.showModal();
      if (test) {
        test.restart();
      } else {
        load ??= loadTest(trigger);
      }
    });
  }

  dialog.querySelector(".sound-test-close").addEventListener("click", closeTest);
  dismissOnBackdrop(dialog, closeTest);
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    closeTest();
  });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    test?.pause();
    opener?.focus({ preventScroll: true });
  });
}
