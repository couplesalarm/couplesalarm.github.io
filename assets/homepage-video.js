import { dismissOnBackdrop } from "./dialog-backdrop.js?v=20261125";

(() => {
  const preview = document.querySelector("#product-preview");
  const trigger = document.querySelector(".video-open");
  const dialog = document.querySelector(".video-dialog");
  const player = document.querySelector("#story-player");
  const close = document.querySelector(".video-close");
  const soundTest = document.querySelector(".sound-test-dialog");
  const walkthrough = document.querySelector(".showcase-phone video");
  let inView = !("IntersectionObserver" in window);
  let autoplayBlocked = false;

  // Phones show the still poster with Play and never start the hero on their own.
  const phone = window.matchMedia("(max-width: 767px)");

  const canPreview = () =>
    !phone.matches && inView && !document.hidden && !dialog.open && !soundTest?.open && !autoplayBlocked;

  function syncPreview() {
    if (!canPreview()) {
      preview.pause();
    } else if (preview.paused) {
      if (!preview.hasAttribute("src")) preview.src = trigger.href;
      preview.muted = true;
      preview.play().catch(error => {
        if (error.name !== "AbortError") autoplayBlocked = true;
      });
    }
  }

  preview.addEventListener("playing", () => {
    if (!canPreview()) preview.pause();
  });
  document.addEventListener("visibilitychange", syncPreview);

  if (soundTest) {
    new MutationObserver(() => {
      syncPreview();
      if (soundTest.open) walkthrough.pause();
      else if (!document.hidden && !phone.matches) walkthrough.play().catch(() => {});
    }).observe(soundTest, { attributes: true, attributeFilter: ["open"] });
    walkthrough.addEventListener("play", () => {
      if (soundTest.open || phone.matches) walkthrough.pause();
    });
  }

  // Crossing the phone width (rotation, resize) swaps between poster and motion.
  function syncPhone() {
    if (phone.matches) {
      walkthrough.pause();
      if (preview.hasAttribute("src")) {
        preview.pause();
        preview.removeAttribute("src");
        preview.load(); // Back to the poster, not a stopped frame.
      }
    } else {
      // Its <source> is skipped on phones, so ask again once it applies.
      if (!walkthrough.currentSrc) walkthrough.load();
      if (!soundTest?.open) walkthrough.play().catch(() => {});
      syncPreview();
    }
  }
  if (phone.addEventListener) phone.addEventListener("change", syncPhone);
  else phone.addListener(syncPhone);
  if (phone.matches) syncPhone();

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncPreview();
    });
    observer.observe(trigger);
  }
  syncPreview();

  if (typeof dialog.showModal !== "function") return;
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (soundTest?.open) return;
    dialog.showModal();
    preview.pause();
    if (!player.hasAttribute("src")) {
      player.poster = preview.poster;
      player.src = trigger.href;
    }
    player.currentTime = 0;
    player.muted = false;
    player.play().catch(() => {
      // Native controls remain available if the browser declines playback.
    });
  });

  function closePlayer() {
    player.pause();
    dialog.close();
  }

  close.addEventListener("click", closePlayer);
  dismissOnBackdrop(dialog, closePlayer);
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    closePlayer();
  });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    player.pause();
    trigger.focus({ preventScroll: true });
    syncPreview();
  });
})();
