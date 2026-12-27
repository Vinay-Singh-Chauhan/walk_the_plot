// Draws the 1200 x 630 link-preview image (og:image) in Chromium with the app's fonts, colours and art.
//   node app/scripts/og-image.mjs   → app/public/og/walk-the-plot.png
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repo = path.resolve(app, '..');
const out = path.join(app, 'public/og/walk-the-plot.png'); // then: ffmpeg -i walk-the-plot.png -q:v 3 walk-the-plot.jpg (served file)
const url = (p) => pathToFileURL(p).href;
const font = (pkg, file) => url(path.join(app, 'node_modules/@fontsource', pkg, 'files', file));
const shot = url(path.join(repo, 'quality/screenshots/U6/dusk-walk-playing-412.png'));

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: 'Anek'; font-weight: 700; src: url(${font('anek-latin', 'anek-latin-latin-700-normal.woff2')}); }
@font-face { font-family: 'Anek'; font-weight: 400; src: url(${font('anek-latin', 'anek-latin-latin-400-normal.woff2')}); }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; overflow: hidden; font-family: 'Anek'; color: #f6efe4; background: #0b1626; position: relative; }
.phone { position: absolute; left: 80px; top: 0; width: 330px; height: 630px; background: url(${shot}) top center / cover no-repeat; }
.text { position: absolute; z-index: 1; left: 480px; right: 70px; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: center; gap: 18px; }
.brand { display: flex; align-items: center; gap: 16px; }
.brand span { font-weight: 700; font-size: 84px; line-height: 1; letter-spacing: -.02em; }
.tag { font-weight: 700; font-size: 42px; line-height: 1.15; color: #ffc371; }
.meta { font-size: 27px; line-height: 1.4; color: #b9c2cb; }
</style></head><body>
<div class="phone"></div>
<div class="text">
  <div class="brand"><span>Walk the Plot</span></div>
  <div class="tag">Walk to move the story.<br>Talk to fix your street.</div>
  <div class="meta">An audio detective story for your daily walk. Answer Inspector Tara aloud: one sentence moves the case and drafts a street report.</div>
</div></body></html>`;

await mkdir(path.dirname(out), { recursive: true });
const page_ = path.join(path.dirname(out), '_og.html');
await writeFile(page_, html);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(url(page_));
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(200);
await page.screenshot({ path: out });
await browser.close();
await (await import('node:fs/promises')).rm(page_);
console.log(`wrote ${path.relative(repo, out)} (${(await readFile(out)).length} bytes)`);
