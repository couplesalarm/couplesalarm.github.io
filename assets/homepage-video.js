import { dismissOnBackdrop } from "./dialog-backdrop.js?v=20261125";

(() => {
  const preview = document.querySelector("#product-preview");
  const trigger = document.querySelector(".video-open");
  const dialog = document.querySelector(".video-dialog");
  const player = document.querySelector("#story-player");
  const close = document.querySelector(".video-close");
  const soundTest = document.querySelector(".sound-test-dialog");
  const walkthrough = document.querySelector(".walkthrough-open");
  const title = document.querySelector("#video-title");
  const toggle = document.querySelector(".preview-toggle");
  let opener = trigger;
  let userPaused = false;
  let inView = !("IntersectionObserver" in window);
  let autoplayBlocked = false;

  // Phones show the still poster with Play and never start the hero on their own.
  const phone = window.matchMedia("(max-width: 767px)");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canPreview = () =>
    !phone.matches && !reduce.matches && !userPaused && inView && !document.hidden &&
    !dialog.open && !soundTest?.open && !autoplayBlocked;

  function syncPreview() {
    if (!canPreview()) {
      preview.pause();
    } else if (preview.paused) {
      if (!preview.hasAttribute("src")) preview.src = trigger.href;
      preview.muted = true;
      preview.play().catch(error => {
        if (error.name !== "AbortError") {
          autoplayBlocked = true;
          toggle.hidden = true;
        }
      });
    }
  }

  preview.addEventListener("playing", () => {
    if (!canPreview()) preview.pause();
    else toggle.hidden = false;
  });
  document.addEventListener("visibilitychange", syncPreview);

  if (soundTest) {
    new MutationObserver(syncPreview).observe(soundTest, { attributes: true, attributeFilter: ["open"] });
  }

  toggle.addEventListener("click", () => {
    userPaused = !userPaused;
    toggle.setAttribute("aria-label", userPaused ? "Resume preview" : "Pause preview");
    syncPreview();
  });

  function syncMotion() {
    if (phone.matches || reduce.matches) {
      toggle.hidden = true;
      preview.pause();
      if (preview.hasAttribute("src")) {
        preview.removeAttribute("src");
        preview.load(); // Return to the poster.
      }
    } else {
      toggle.hidden = !userPaused;
      syncPreview();
    }
  }
  for (const query of [phone, reduce]) {
    if (query.addEventListener) query.addEventListener("change", syncMotion);
    else query.addListener(syncMotion);
  }
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncPreview();
    });
    observer.observe(trigger);
  }
  syncPreview();

  if (typeof dialog.showModal !== "function") return;
  for (const link of [trigger, walkthrough]) {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (dialog.open || soundTest?.open) return;
      opener = link;
      title.textContent = link === trigger ? "Couples Alarm video" : "Couples Alarm walkthrough";
      preview.pause();
      if (player.src !== link.href) {
        player.poster = link === trigger ? preview.poster : "";
        player.src = link.href;
      }
      player.currentTime = 0;
      player.muted = false;
      dialog.showModal();
      player.play().catch(() => {}); // Native controls remain available.
    });
  }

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
    opener.focus({ preventScroll: true });
    syncPreview();
  });
})();
