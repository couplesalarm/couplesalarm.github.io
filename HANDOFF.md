# Couples Alarm homepage · December 31, 2026

## Header, previews and reviews

Brian approved publishing the homepage on December 31, 2026. GitHub Issues is disabled for [the website](https://github.com/couplesalarm/couplesalarm.github.io). The approved changes are in `b0bb301` and `257c619` on `codex/homepage-social-header`, based on `4d4bf13c1fad`. GitHub Pages publishes the root of `main` to [couplesalarm.com](https://couplesalarm.com/).

The follow-up to `b0bb301` softens all six social icons beside the desktop navigation. On phones they sit between the tone-test button and previews. The same links stay in the header if there is too little height or scripts are disabled. Both previews still play without captions. Both reviews remain, and the centered footer keeps its site links without the creator credit.

Before publication, the Node suite passed 263 tests and skipped two opt-in PostgreSQL checks. All three intercepted browser suites passed. Chromium and WebKit passed 44 layout checks across 18 screen sizes, including four sizes per browser with scripts disabled. The row stayed visible and retained keyboard focus through rotation and text resizing up to 175%. Chrome and WebKit played both videos on phone and desktop layouts. Firefox timed out during startup on the initial pass. No physical device was tested.

For release verification, match the Pages deployment to the merge, compare the live HTML, stylesheet and mobile script with the approved revision, and check the links, reviews, menu and media on phone and desktop layouts.

## Earlier homepage work · December 22, 2026

[PR #198](https://github.com/couplesalarm/couplesalarm.github.io/pull/198) shipped the opening section at `1937730`. GitHub Pages deployment 8766513269 succeeded. Production files matched, both videos played, the tone test opened, and QA visits reached both stores.

Brian approved publication of the lower homepage in [PR #199](https://github.com/couplesalarm/couplesalarm.github.io/pull/199), merged as `6c22d1c`. The earlier local candidate `8cc385d4ef26` passed 259 Node checks, three Chromium suites and 12 layout sizes in Chromium and WebKit. Its handoff left live verification of the reviews, FAQs, tone-test buttons and store links open.
