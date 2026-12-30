/**
 * Takes the pictures for docs/media from the production build. Nothing is staged:
 * the script plays case 001 like a visitor would.
 *
 *   npm run build && npm run preview -- --port 4173
 *   node scripts/screenshots.mjs
 *
 * The published pictures were converted to WebP and GIF afterwards.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const base = process.env.BASE_URL ?? 'http://localhost:4173';
const out = process.env.OUT ?? 'docs/media';
const [width, height] = (process.env.SIZE ?? '1440x900').split('x').map(Number);
const turkish = process.env.LANG_UI === 'tr';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
const go = async (route) => {
  await page.goto(`${base}/#/${route}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
};
const shot = (name, fullPage = false) => page.screenshot({ path: `${out}/${name}.png`, fullPage });
const card = (id) => page.locator(`[data-card="${id}"]`);
const link = async (from, to) => {
  await card(from).locator('.evidence > button').click();
  await card(to).locator(to.startsWith('H') ? '> button' : '.evidence > button').click();
};

await go('');
if (turkish) await page.locator('button[lang="tr"]').click();
await shot('home');

await go('case/invisible-trace/board');
for (let i = 0; i < 6; i++) await page.locator('.evidence:not(.seen, .locked) button').first().click();
for (const [from, to] of [['E1', 'H1'], ['E4', 'H1'], ['E2', 'H3'], ['E6', 'H3']]) await link(from, to);
await page.evaluate(() => scrollTo(0, 0));
await shot('evidence-board', true);
await card('H3').locator('> button').click();

await go('case/invisible-trace/universe');
await page.locator('.node').nth(3).click();
await shot('data-map');

await page.locator('.side-tabs button').nth(1).click();
await page.locator('.setting-list > li').nth(2).locator('button').nth(1).click();
await go('case/invisible-trace/compare');
await page.locator('.effects button').nth(1).click();
await shot('two-futures', true);

await go('studio');
await page.locator('.studio .actions select').selectOption('invisible-trace');
await page.locator('.studio-section').nth(4).locator('> summary').click();
await page.locator('.studio-section').nth(4).locator('.studio-item').nth(3).locator('> summary').click();
await page.evaluate(() => scrollTo(0, 260));
await shot('studio');

// The same case on a phone, with the details of a node open.
const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
await phone.goto(`${base}/#/case/invisible-trace/universe`);
await phone.evaluate(() => document.fonts.ready);
await phone.locator('.node').nth(2).click();
await phone.waitForTimeout(400);
await phone.screenshot({ path: `${out}/phone.png` });

// With GIF=1 it also saves the frames of a short recording: open a case, examine evidence,
// change a decision, watch the alternative branch and compare the two timelines.
if (process.env.GIF) {
  mkdirSync(`${out}/frames`, { recursive: true });
  const film = await browser.newPage({ viewport: { width: 1200, height: 800 }, reducedMotion: 'no-preference' });
  await film.goto(base);
  await film.evaluate(() => document.fonts.ready);
  const wait = (ms) => film.waitForTimeout(ms);
  const story = async () => {
    await wait(1800);
    await film.locator('.sheet .primary').click();
    await film.locator('.lanes input').fill('1');
    for (let i = 0; i < 4; i++) {
      await wait(i === 3 ? 1900 : 900);
      if (i < 3) await film.locator('.transport button').nth(2).click();
    }
    await film.locator('.guide .button').click();
    await wait(1100);
    await film.locator('.side .evidence button').first().click();
    await wait(1800);
    await film.locator('.side-tabs button').nth(1).click();
    await wait(700);
    await film.locator('.setting-list > li').nth(2).scrollIntoViewIfNeeded();
    await film.locator('.setting-list > li').nth(2).locator('button').nth(1).click();
    await wait(1900);
    await film.locator('.side-tabs button').nth(2).click();
    await wait(600);
    await film.locator('.effects button').nth(1).click();
    await wait(2300);
    await film.locator('.tabs a').nth(2).click();
    await wait(2600);
  };
  // Chrome sends a frame whenever something changes; the list keeps their real timing for ffmpeg.
  const camera = await film.context().newCDPSession(film);
  const frames = [];
  camera.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    frames.push(metadata.timestamp);
    writeFileSync(`${out}/frames/${frames.length - 1}.jpg`, Buffer.from(data, 'base64'));
    camera.send('Page.screencastFrameAck', { sessionId }).catch(() => {}); // the last one can meet a closed page
  });
  await camera.send('Page.startScreencast', { format: 'jpeg', quality: 92 });
  await story();
  await camera.send('Page.stopScreencast');
  writeFileSync(`${out}/frames/list.txt`, frames.map((t, i) => `file ${i}.jpg\nduration ${((frames[i + 1] ?? t + 1) - t).toFixed(4)}`).join('\n'));
  process.stdout.write(`${frames.length} frames in ${(frames.at(-1) - frames[0]).toFixed(1)} s\n`);
}
await browser.close();
