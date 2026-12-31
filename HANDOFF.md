# Couples Alarm homepage · December 31, 2026

## Header, previews and reviews

Brian owns review and publication. GitHub Issues is disabled for [the website](https://github.com/couplesalarm/couplesalarm.github.io). The primary checkout is on `codex/homepage-social-header`, based on `4d4bf13c1fad`. This change is local. The December 22 approval covered the earlier homepage only.

The follow-up to `b0bb301` softens all six social icons beside the desktop navigation. On phones they sit between the tone-test button and previews. The same links stay in the header if there is too little height or scripts are disabled. Both previews still play without captions. Both reviews remain, and the centered footer keeps its site links without the creator credit.

The Node suite passed 263 tests and skipped two opt-in PostgreSQL checks. All three intercepted browser suites passed. Chromium and WebKit passed 44 layout checks across 18 screen sizes, including four sizes per browser with scripts disabled. The row stayed visible and retained keyboard focus through rotation and text resizing up to 175%. Chrome and WebKit played both videos on phone and desktop layouts. Firefox timed out during startup on the initial pass. No physical device or production verification was performed.

## Earlier homepage work · December 22, 2026

[PR #198](https://github.com/couplesalarm/couplesalarm.github.io/pull/198) shipped the opening section at `1937730`. GitHub Pages deployment 8766513269 succeeded. Production files matched, both videos played, the tone test opened, and QA visits reached both stores.

Brian approved publication of the lower homepage in [PR #199](https://github.com/couplesalarm/couplesalarm.github.io/pull/199), merged as `6c22d1c`. The earlier local candidate `8cc385d4ef26` passed 259 Node checks, three Chromium suites and 12 layout sizes in Chromium and WebKit. Its handoff left live verification of the reviews, FAQs, tone-test buttons and store links open.
