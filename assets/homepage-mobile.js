// Homepage, phones only. The markup stays in desktop order and works without
// this file; here the same nodes are regrouped, never copied. Runs during
// parsing, directly after the hero, so phones do not see a late reshuffle.
(() => {
  // Keep in step with the phone block in landing.css and homepage-video.js.
  const phone = window.matchMedia("(max-width: 767px)");
  const header = document.querySelector(".site-header");
  const brand = header.querySelector(".brand");
  const nav = header.querySelector("nav");
  const links = [...nav.querySelectorAll("a")];
  const first = links[0];
  const actions = document.querySelector(".hero-actions");
  const test = actions.querySelector(".tone-test-primary");
  const social = document.querySelector(".social-nav");
  const masthead = social.parentNode;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "nav-toggle";
  button.setAttribute("aria-controls", "primary-nav-panel");
  const panel = document.createElement("div");
  panel.id = "primary-nav-panel";
  panel.className = "nav-panel";
  panel.append(...links.slice(1));
  nav.append(button, panel);

  // Moving a focused element blurs it, so put focus back if it is still shown.
  function keepFocus(move) {
    const active = document.activeElement;
    move();
    if (active && active !== document.activeElement &&
        (nav.contains(active) || test.contains(active) || social.contains(active))) {
      active.focus({ preventScroll: true });
      if (document.activeElement !== active && phone.matches) button.focus({ preventScroll: true });
    }
  }

  function setOpen(open) {
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
  }

  const isOpen = () => button.getAttribute("aria-expanded") === "true";

  function useMode(mode) {
    if (header.dataset.nav === mode) return;
    header.dataset.nav = mode;
    button.textContent = mode === "menu" ? "Menu" : "More";
    if (mode === "menu") panel.prepend(first);
    else nav.prepend(first);
  }

  // Measured rather than a second breakpoint, so enlarged text also falls back.
  function fitNav() {
    if (!phone.matches) return;
    const before = header.dataset.nav;
    const focused = document.activeElement;
    useMode("more");
    const gap = parseFloat(getComputedStyle(header).columnGap) || 0;
    const needed = brand.getBoundingClientRect().width + gap + nav.getBoundingClientRect().width;
    if (needed > header.getBoundingClientRect().width + 0.5) useMode("menu");
    if (header.dataset.nav !== before) setOpen(false);
    if (focused && focused !== document.activeElement && nav.contains(focused)) {
      focused.focus({ preventScroll: true });
      if (document.activeElement !== focused) button.focus({ preventScroll: true });
    }
  }

  let toggleHadFocus = false;
  document.addEventListener("focusin", event => { toggleHadFocus = event.target === button; });

  function fitSocials() {
    let destination = masthead;
    if (phone.matches) {
      // In the header the row already pushes the test down by its own height.
      // Measure from the document top so scrolling never changes the placement.
      const testBottom = test.getBoundingClientRect().bottom + window.scrollY;
      const extraHeight = social.parentNode === actions ? social.offsetHeight : 0;
      const gap = parseFloat(getComputedStyle(actions).rowGap);
      if (testBottom + gap + extraHeight <= window.innerHeight) destination = actions;
    }
    if (social.parentNode !== destination) keepFocus(() => destination.append(social));
  }

  function fitHeader() {
    fitNav();
    fitSocials();
  }

  function layout() {
    const returnToFirstLink = !phone.matches && (document.activeElement === button
      || (toggleHadFocus && document.activeElement === document.body));
    keepFocus(() => {
      if (phone.matches) {
        actions.append(test, social);
        setOpen(false);
      } else {
        if (actions.firstElementChild !== test) actions.prepend(test);
        useMode("wide");
        setOpen(true); // Wide screens list every link; the button is not rendered.
      }
    });
    if (returnToFirstLink) first.focus({ preventScroll: true });
    fitHeader();
  }

  button.addEventListener("click", () => setOpen(!isOpen()));
  // On the document because Safari does not focus a button when it is tapped.
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !phone.matches || !isOpen()) return;
    setOpen(false);
    button.focus();
  });
  // Tabbing on past the last link, or pressing elsewhere, closes the list.
  nav.addEventListener("focusout", event => {
    if (phone.matches && event.relatedTarget && !nav.contains(event.relatedTarget)) setOpen(false);
  });
  document.addEventListener("pointerdown", event => {
    if (phone.matches && isOpen() && !nav.contains(event.target)) setOpen(false);
  });
  // Do not come back from the next page with the list still open.
  window.addEventListener("pageshow", event => {
    if (event.persisted && phone.matches) setOpen(false);
  });

  if (phone.addEventListener) phone.addEventListener("change", layout);
  else phone.addListener(layout);
  layout();

  if ("ResizeObserver" in window) {
    // Recheck text resizing independently of changes to the viewport height.
    const observer = new ResizeObserver(fitHeader);
    observer.observe(header);
    observer.observe(brand);
    observer.observe(test);
    window.addEventListener("resize", fitSocials);
  } else {
    window.addEventListener("resize", fitHeader);
  }
})();
