import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const privacy = await readFile(new URL("../privacy/index.html", import.meta.url), "utf8");
const support = await readFile(new URL("../support/index.html", import.meta.url), "utf8");

test("distinguishes local setup from Google Play purchase processing", () => {
  assert.match(privacy, /on iPhone and Android/);
  assert.match(privacy, /Google Play Billing/);
  assert.match(privacy, /purchase token and purchase status/);
  assert.match(privacy, /https:\/\/policies\.google\.com\/privacy/);
  assert.match(privacy, /does not receive your payment-card details/);
  assert.match(privacy, /If you choose to share a match from Android/);
  assert.match(privacy, /both partner names and roles, the match frequency code, and sound style/);
  assert.doesNotMatch(privacy, /does not automatically collect or send personal data|Information leaves your iPhone only/);
});

test("discloses Android delivery storage and platform-specific deletion", () => {
  assert.match(privacy, /before that first unlock/);
  assert.match(privacy, /not partner names, listening answers, or custom labels/);
  assert.match(privacy, /Android cloud backup is disabled/);
  assert.match(privacy, /does not reset eligibility or cancel an existing free-month reminder/);
  for (const html of [privacy, support]) {
    assert.match(html, /Erase All Data/);
    assert.match(html, /Erase Setup &amp; Alarms/);
    assert.match(html, /free-month eligibility/i);
    assert.match(html, /Google Play purchase/);
  }
});

test("presents Android as publicly available and routes installs through the download page", () => {
  assert.match(support, /Couples Alarm is available for iPhone and Android/);
  assert.match(support, /The earlier closed beta has ended/);
  assert.match(support, /href="\.\.\/download\/"/);
  assert.match(privacy, /now available to everyone on Google Play, and the closed beta has ended/);
  assert.doesNotMatch(`${privacy}\n${support}`, /currently in a Google Play closed beta|still in testing|test builds?|Join the Android beta/);
  assert.doesNotMatch(`${privacy}\n${support}`, /href="[^"]*beta\/android/);
  // Store links stay on the home, download and former-beta pages, where clicks are recorded.
  assert.doesNotMatch(`${privacy}\n${support}`, /href="https:\/\/play\.google\.com\/store\/apps/);
});

test("keeps the earlier beta's tester-group and application disclosures", () => {
  assert.match(privacy, /id="android-beta-group"/);
  assert.match(privacy, /Couples Alarm Android Beta Google Group/);
  assert.match(privacy, /member email addresses and the member directory are not visible to other members/);
  assert.match(privacy, /does not send your partner names, listening answers, alarms, or app setup/);
  assert.match(privacy, /did not ask for an email address or other signup information/);
  assert.match(privacy, /website did not join the group or opt anyone in on Google Play/);
  assert.match(privacy, /you can leave the group at any time in Google Groups/);
  assert.match(privacy, /Earlier website applications remain stored privately in Supabase/);
  assert.match(privacy, /Earlier applications submitted through the previous Google Form remain stored in Google Forms/);
  assert.match(privacy, /to request deletion of an earlier application/);
  assert.match(support, /you no longer need to join a tester group/);
  assert.match(support, /same Google account and choose Update when it appears/);
  assert.doesNotMatch(support, /Sign up with your email|Become a tester|14 days/);
});

test("discloses Android review handling", () => {
  assert.match(privacy, /id="android-reviews"/);
  assert.match(privacy, /Google Play decides whether to show the card/);
  assert.match(privacy, /does not store your rating or review text/);
});

test("gives separate Android permissions and real alarm-test instructions", () => {
  for (const label of ["Exact alarms", "Notifications", "Full-screen alarms", "Alarm notification channel"]) {
    assert.ok(support.includes(`<strong>${label}</strong>`), label);
  }
  assert.match(support, /force stop/);
  assert.match(support, /Settings → Alarm volume → Ring in 10 Seconds/);
  assert.match(support, /Stop test alarm/);
  assert.match(support, /media volume is separate/);
  assert.match(support, /phone locked, including Snooze and Stop/);
  assert.match(support, /<strong>iPhone:<\/strong> Free-month reminders are optional/);
  assert.match(support, /Android:<\/strong> Alarm notifications are required/);
  assert.match(support, /Settings → Free-month reminder/);
  assert.match(support, /Restore Google Play Purchase/);
});

test("describes support email and the current Android form-context limitation", () => {
  for (const html of [privacy, support]) {
    assert.match(html, /Settings → Email Support/);
    assert.match(html, /iOS or Android versions?/);
  }
  assert.match(privacy, /current form does not automatically attach that Android context/);
  assert.match(privacy, /opening the composer does not send it/);
});

test("keeps privacy section links valid", () => {
  for (const [, target] of privacy.matchAll(/href="#([^"]+)"/g)) {
    assert.ok(privacy.includes(`id="${target}"`), target);
  }
  assert.match(privacy, /id="on-your-iphone"/); // Preserve existing external anchors.
  assert.match(privacy, /href="mailto:couplesalarm.support@gmail.com">couplesalarm.support@<wbr>gmail.com/);
});

test("explains both iPhone history windows, voluntary sharing and local clearing", () => {
  for (const html of [privacy, support]) {
    assert.match(html, /seven days/);
    assert.match(html, /up to 30 days/);
    assert.match(html, /How did your alarm sound\?/);
  }
  assert.match(privacy, /80 detailed events/);
  assert.match(privacy, /240 alarm events, 60 app audio events and 120 optional feedback entries/);
  assert.match(privacy, /Clear diagnostic history<\/strong> to remove both histories, your feedback and any damaged copy/);
  assert.match(privacy, /Nothing is sent automatically/);
  assert.match(support, /Test this alarm sound/);
  assert.match(support, /without answering/);
});

test("explains optional local holiday reminders and how to keep an alarm", () => {
  const permissions = privacy.split('<section id="permissions">')[1].split('</section>')[0];
  assert.match(permissions, /optional free-month and holiday reminders/);
  assert.match(permissions, /names the holiday without showing partner names, alarm times, or listening results/);
  assert.match(permissions, /calculated on your phone from its region setting/);
  assert.match(permissions, /doesn’t use location or calendar access or send holiday information to a server/);
  for (const page of [permissions, support]) {
    assert.match(page, /Ask before holidays/);
    assert.match(page, /around 7 PM/);
    assert.match(page, /supported U\.S\. or Mexican holiday/);
  }
  assert.match(support, /Turn Off for Tomorrow/);
  assert.match(support, /Turn Off for Today/);
  assert.match(support, /skips the listed alarms for that day only/);
  assert.match(support, /Keep On<\/strong> leaves them scheduled/);
  assert.match(support, /reminder alone never skips an alarm/);
  assert.match(support, /On Android, keep alarm notifications enabled/);
});
