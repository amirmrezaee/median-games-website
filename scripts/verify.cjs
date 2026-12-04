const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
(async () => {
  const root = path.resolve(__dirname, '..');
  const evidence = process.env.EVIDENCE_PATH || path.join(root, 'Documents', 'Screenshots', '2026-10-13-v1');
  fs.mkdirSync(evidence, { recursive: true });
  const browser = await chromium.launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1050 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  const baseUrl = process.env.SITE_URL || 'http://127.0.0.1:4173/';
  await page.goto(`${baseUrl}?lang=fa`);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('.game-art').last().scrollIntoViewIfNeeded();
  await page.waitForFunction(() => [...document.images].every(image => image.complete && image.naturalWidth > 0));
  await page.evaluate(() => window.scrollTo(0, 0));
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  assert.equal(await page.locator('.game-card').count(), 4);
  assert.equal(await page.locator('#studio-logo').evaluate(image => image.complete && image.naturalWidth > 0), true);
  assert.equal(await page.locator('#studio-social-links').isVisible(), true);
  assert.equal(await page.locator('#studio-social-links a').getAttribute('href'), 'https://www.instagram.com/mediangame/');
  await page.screenshot({ path: path.join(evidence, 'desktop-fa.png'), fullPage: true });
  await page.locator('button.game-link').first().click();
  await page.waitForFunction(() => document.querySelector('dialog').open);
  assert.equal(await page.locator('#dialog-title').textContent(), 'فنجون');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('dialog').evaluate(element => element.open), false);
  await page.locator('[data-language=en]').click();
  await page.waitForFunction(() => document.documentElement.dir === 'ltr');
  assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
  assert.equal(await page.locator('#games-title').textContent(), 'Our games');
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  await page.screenshot({ path: path.join(evidence, 'desktop-en.png'), fullPage: true });
  const layouts = [];
  for (const lang of ['fa', 'en']) {
    await page.locator(`[data-language=${lang}]`).click();
    await page.waitForFunction(lang => document.documentElement.lang === lang, lang);
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(100);
      const size = await page.evaluate(() => ({ viewport: innerWidth, content: document.documentElement.scrollWidth }));
      assert.ok(size.content <= size.viewport, `${lang} overflow at ${width}: ${size.content}`);
      layouts.push({ lang, ...size });
      if (width === 390) { await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: path.join(evidence, `mobile-${lang}.png`), fullPage: true }); }
    }
  }
  await page.goto(baseUrl + '?lang=fa&game=ye-ghol-do-ghol');
  await page.waitForFunction(() => document.querySelector('dialog').open);
  assert.equal(await page.locator('#dialog-title').textContent(), 'یه‌قل‌دوقل');
  assert.equal(await page.locator('#dialog-links a').count(), 0);
  assert.equal(await page.locator('#dialog-gallery img').count(), 2);
  await page.locator('#dialog-gallery img').last().scrollIntoViewIfNeeded();
  await page.waitForFunction(() => [...document.querySelectorAll('#dialog-gallery img')].every(image => image.complete && image.naturalWidth > 0));
  await page.goto(baseUrl + '?lang=en&game=ye-ghol-do-ghol');
  await page.waitForFunction(() => document.querySelector('dialog').open);
  assert.equal(await page.locator('#dialog-title').textContent(), 'Ye Ghol Do Ghol');
  assert.equal(await page.locator('.dialog-note').textContent(), 'Download links will be added after release.');
  assert.deepEqual(errors, []);
  const source = Object.fromEntries(['index.html', 'styles.css', 'app.js', 'games.js', 'assets/hero.webp', 'assets/puzzle.webp', 'assets/racing.webp'].map(name => [name, createHash('sha256').update(fs.readFileSync(path.join(root, name))).digest('hex')]));
  const result = { testedAt: new Date().toISOString(), siteUrl: baseUrl, source, checks: ['Local assets loaded', 'No browser errors', 'Persian RTL', 'English LTR', 'Language persists after reload', 'Game dialog opens and closes with Escape', 'No horizontal overflow at five widths in both languages'], layouts };
  fs.writeFileSync(path.join(evidence, 'verification.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
