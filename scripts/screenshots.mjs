/**
 * Takes the pictures for docs/images from the production build. Nothing is staged:
 * the script plays case 001 like a visitor would.
 *
 *   npm run build && npm run preview -- --port 4173
 *   node scripts/screenshots.mjs
 *
 * The published pictures were converted to WebP and GIF afterwards.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const base = process.env.BASE_URL ?? 'http://localhost:4173';
const out = process.env.OUT ?? 'docs/images';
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

// With GIF=1 it also saves the frames of a short recording: the original timeline, then the alternative.
if (process.env.GIF) {
  mkdirSync(`${out}/frames`, { recursive: true });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await go('case/invisible-trace/universe');
  const stage = await page.locator('.workbench').boundingBox();
  const range = page.locator('.lanes input');
  const lanes = page.locator('.stage-bar .segmented').nth(1).locator('button');
  await lanes.nth(0).click();
  await range.fill('1');
  const start = Date.now();
  let frame = 0;
  for (; Date.now() - start < 13_000; frame++) {
    const second = (Date.now() - start) / 1000;
    if (second > 8) await lanes.nth(1).click();
    await range.fill(String(Math.min(10, 1 + Math.floor((second % 8) * 1.5) + (second > 8 ? 3 : 0))));
    await page.screenshot({ path: `${out}/frames/${String(frame).padStart(3, '0')}.png`, clip: { ...stage, height: Math.min(stage.height, height - stage.y) } });
  }
  process.stdout.write(`${frame} frames, ${(frame / 13).toFixed(1)} per second\n`);
}
await browser.close();
