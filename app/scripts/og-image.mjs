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
const shot = url(path.join(repo, 'quality/screenshots/E1/walk-playing-412.jpg'));

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: 'Baloo 2'; font-weight: 800; src: url(${font('baloo-2', 'baloo-2-latin-800-normal.woff2')}); }
@font-face { font-family: 'Baloo 2'; font-weight: 700; src: url(${font('baloo-2', 'baloo-2-latin-700-normal.woff2')}); }
@font-face { font-family: 'Mukta'; font-weight: 500; src: url(${font('mukta', 'mukta-latin-500-normal.woff2')}); }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; overflow: hidden; font-family: 'Mukta'; color: #2b2138;
  background: linear-gradient(180deg, #dce4f2 0%, #efe9e8 42%, #fbf5ee 68%, #f7cdb0 100%); position: relative; }
body::after { content: ''; position: absolute; inset: 0; background: radial-gradient(600px 420px at 20% 50%, rgba(184,164,227,.3), transparent 70%); }
.phone { position: absolute; z-index: 1; left: 96px; top: 46px; width: 254px; height: 538px; border-radius: 34px; border: 10px solid #2b2138;
  overflow: hidden; box-shadow: 0 18px 40px rgba(43,33,56,.28); background: #fbf5ee url(${shot}) top center / cover no-repeat; }
.text { position: absolute; z-index: 1; left: 430px; right: 70px; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: center; gap: 18px; }
.brand { display: flex; align-items: center; gap: 16px; }
.brand img { width: 74px; height: 74px; }
.brand span { font-family: 'Baloo 2'; font-weight: 800; font-size: 86px; line-height: 1; }
.tag { font-family: 'Baloo 2'; font-weight: 700; font-size: 44px; line-height: 1.12; color: #4e3e8c; }
.meta { font-size: 27px; line-height: 1.4; color: #594b6a; }
</style></head><body>
<div class="phone"></div>
<div class="text">
  <div class="brand"><img src="${url(path.join(app, 'src/ui/art/brass-bell.svg'))}" alt=""><span>Walk the Plot</span></div>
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
