import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const words = {
  en: { examine: 'Examine', connect: 'Connect', here: 'Connect here', conclude: 'This is my conclusion', holds: 'Your evidence holds up', decisions: 'Decisions', off: 'Off', gone: 'Did not happen: “Near Mavikent?” appears', works: 'Still works: Seeing a forecast', solved: 'The case is solved', json: 'Download JSON', setting: 'Suggest region from connection' },
  tr: { examine: 'İncele', connect: 'Bağla', here: 'Buraya bağla', conclude: 'Sonucum bu', holds: 'Kanıtların bu sonucu taşıyor', decisions: 'Kararlar', off: 'Kapalı', gone: 'Oluşmadı: “Mavikent yakınında mısın?” belirir', works: 'Devam ediyor: Hava tahminini görme', solved: 'Vaka çözüldü', json: 'JSON indir', setting: 'Bağlantıdan bölge öner' },
};
type Words = (typeof words)['en'];

/** Collects anything the page should never do. */
const watch = (page: Page) => {
  const problems: string[] = [];
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('request', (r) => {
    if (!/^(http:\/\/localhost:4173\/|data:|blob:)/.test(r.url())) problems.push(`external request: ${r.url()}`);
  });
  return problems;
};
const noSidewaysScroll = async (page: Page, where: string) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), where).toBeLessThanOrEqual(0);
const link = async (page: Page, w: Words, from: string, to: string) => {
  await page.locator(`[data-card="${from}"]`).getByRole('button', { name: w.connect, exact: true }).click();
  await page.locator(`[data-card="${to}"]`).getByRole('button', { name: w.here, exact: true }).click();
};

async function solve(page: Page, w: Words) {
  await page.goto('/#/case/invisible-trace/board');
  for (let i = 0; i < 6; i++) await page.locator('.cards').getByRole('button', { name: w.examine, exact: true }).first().click();
  await link(page, w, 'E2', 'H3');
  await link(page, w, 'E6', 'H3');
  await page.locator('[data-card="H3"]').getByRole('button', { name: w.conclude }).click();
  await expect(page.getByRole('heading', { name: w.holds })).toBeFocused();
}
async function decide(page: Page, w: Words) {
  await page.goto('/#/case/invisible-trace/universe');
  await page.getByRole('button', { name: w.decisions, exact: true }).click();
  await page.getByRole('group', { name: w.setting }).getByRole('button', { name: w.off, exact: true }).click();
}

for (const [name, lang, viewport] of [
  ['English on a desktop', 'en', { width: 1440, height: 900 }],
  ['Turkish on a phone', 'tr', { width: 390, height: 844 }],
] as const)
  test(`case 001 from first card to report: ${name}`, async ({ page }) => {
    const problems = watch(page);
    const w = words[lang];
    await page.setViewportSize(viewport);
    await page.goto('/');
    if (lang === 'tr') await page.getByRole('button', { name: 'Türkçe' }).click();
    await solve(page, w);
    await decide(page, w);
    await page.goto('/#/case/invisible-trace/compare');
    await expect(page.getByText(w.works)).toBeVisible();
    const gone = page.getByRole('button', { name: w.gone });
    await gone.click();
    await expect(page.locator('.chain .decision')).toContainText(w.setting);
    await noSidewaysScroll(page, 'compare');
    await page.goto('/#/case/invisible-trace/report');
    await expect(page.getByText(w.solved)).toBeVisible();
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: w.json }).click()]);
    expect(file.suggestedFilename()).toBe(`shadow-dossier-invisible-trace-${lang}.json`);
    const chunks: Buffer[] = [];
    for await (const chunk of await file.createReadStream()) chunks.push(chunk as Buffer);
    expect(JSON.parse(Buffer.concat(chunks).toString('utf8'))).toMatchObject({ reportVersion: 1, language: lang, complete: true, conclusion: { supporting: ['E2', 'E6'] } });
    // Progress survives a reload.
    await page.reload();
    await expect(page.getByText(w.solved)).toBeVisible();
    expect(problems).toEqual([]);
  });

test('the main journey works with the keyboard alone', async ({ page, browserName }) => {
  const press = async (locator: ReturnType<Page['locator']>) => {
    // Reach it with Tab, as a keyboard user would, rather than focusing it by script.
    for (let i = 0; i < 90; i++) {
      if (await locator.evaluate((el) => el === document.activeElement)) return page.keyboard.press('Enter');
      await page.keyboard.press('Tab');
    }
    throw new Error('not reachable with Tab');
  };
  // Safari leaves links out of the Tab order unless its user turns them on, so only there they get focus directly.
  const follow = async (locator: ReturnType<Page['locator']>) => {
    if (browserName !== 'webkit') return press(locator);
    await locator.focus();
    await page.keyboard.press('Enter');
  };
  await page.goto('/');
  await follow(page.getByRole('link', { name: 'Start investigation' }));
  await expect(page).toHaveURL(/universe/);
  await follow(page.getByRole('link', { name: 'Evidence board' }));
  for (let i = 0; i < 6; i++) await press(page.locator('.cards').getByRole('button', { name: 'Examine', exact: true }).first());
  for (const id of ['E2', 'E6']) {
    await press(page.locator(`[data-card="${id}"]`).getByRole('button', { name: 'Connect', exact: true }));
    await press(page.locator('[data-card="H3"]').getByRole('button', { name: 'Connect here' }));
  }
  await press(page.locator('[data-card="H3"]').getByRole('button', { name: 'This is my conclusion' }));
  await expect(page.getByRole('heading', { name: 'Your evidence holds up' })).toBeFocused();
});

test('reduced motion stops every animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/case/cookie-forest/universe');
  await expect(page.locator('.particle').first()).toBeAttached();
  await expect(page.locator('animateMotion')).toHaveCount(0);
});

test('an imported file is checked, copied and never executed', async ({ page }) => {
  const problems = watch(page);
  await page.goto('/#/studio');
  const upload = (text: string) => page.locator('input[type=file]').setInputFiles({ name: 'case.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await upload('{ broken');
  await expect(page.getByRole('alert')).toContainText('not valid JSON');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export JSON' }).click()]);
  const chunks: Buffer[] = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk as Buffer);
  const own = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  await upload(JSON.stringify({ ...own, title: '<img src=x onerror=alert(1)>' }));
  await expect(page.locator('.studio .fields input').first()).toHaveValue('<img src=x onerror=alert(1)>');
  expect(await page.locator('img').count()).toBe(0);
  expect(problems).toEqual([]);
});

for (const [width, height] of [[360, 800], [390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]])
  test(`every screen fits and passes automated accessibility checks at ${width}×${height}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await solve(page, words.en);
    await decide(page, words.en);
    for (const lang of ['English', 'Türkçe']) {
      await page.getByRole('button', { name: lang }).click();
      for (const route of ['', 'case/invisible-trace/universe', 'case/invisible-trace/board', 'case/invisible-trace/compare', 'case/invisible-trace/report', 'case/shadow-of-the-message/universe', 'network/metadata', 'studio']) {
        await page.goto(`/#/${route}`);
        await noSidewaysScroll(page, `${lang} ${route}`);
        if (lang === 'Türkçe' && width !== 390) continue;
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        expect.soft(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.failureSummary?.split('\n')[1] ?? ''}`).join(' | ')}`), `${lang} ${route}`).toEqual([]);
      }
    }
  });
