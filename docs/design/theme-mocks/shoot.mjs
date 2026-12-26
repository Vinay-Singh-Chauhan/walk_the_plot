// node shoot.mjs <app folder with @playwright/test> : renders every mock to png/ at 360 x 780, 2x.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const { chromium } = createRequire(resolve(process.argv[2], 'package.json'))('@playwright/test');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.error(String(e)));
const here = fileURLToPath(new URL('.', import.meta.url));
for (const theme of ['dusk', 'predawn', 'anime', 'comic', 'truck'])
  for (const screen of ['walk', 'clue', 'welcome']) {
    await page.goto(`file://${here}mock.html?theme=${theme}&screen=${screen}`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const cut = await page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && !e.closest('svg')).map((e) => e.className || e.tagName));
    if (cut.length) console.log(theme, screen, 'cut:', cut.join(', '));
    await page.screenshot({ path: `${here}png/${theme}-${screen}.png` });
  }
await browser.close();
