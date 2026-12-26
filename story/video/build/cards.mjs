// Draws the video's still layers in Chromium with the app's fonts, colours and art:
// background, phone frame, title card, end card and one side panel per entry in edit.json.
//   node story/video/build/cards.mjs   → story/video/build/out/cards/*.png
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');
const { chromium } = createRequire(path.join(repo, 'app/package.json'))('@playwright/test');
const edit = JSON.parse(await readFile(path.join(here, 'edit.json'), 'utf8'));
const OUT = path.join(here, 'out/cards');
await mkdir(OUT, { recursive: true });

// Layout shared with edit.mjs.
export const LAYOUT = { width: 1920, height: 1080, screen: { x: 232, y: 66, w: 438, h: 948 }, bezel: 14, radius: 44 };
const { screen: S, bezel: B, radius: R } = LAYOUT;

const font = (pkg, file) => pathToFileURL(path.join(repo, 'app/node_modules/@fontsource', pkg, 'files', file)).href;
const art = (name) => pathToFileURL(path.join(repo, 'app/src/ui/art', name)).href;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>');

const css = `
@font-face { font-family: 'Baloo 2'; font-weight: 700; src: url(${font('baloo-2', 'baloo-2-latin-700-normal.woff2')}); }
@font-face { font-family: 'Baloo 2'; font-weight: 800; src: url(${font('baloo-2', 'baloo-2-latin-800-normal.woff2')}); }
@font-face { font-family: 'Mukta'; font-weight: 400; src: url(${font('mukta', 'mukta-latin-400-normal.woff2')}); }
@font-face { font-family: 'Mukta'; font-weight: 500; src: url(${font('mukta', 'mukta-latin-500-normal.woff2')}); }
@font-face { font-family: 'Mukta'; font-weight: 400; src: url(${font('mukta', 'mukta-devanagari-400-normal.woff2')}); unicode-range: U+0900-097F, U+200C-200D, U+25CC; }
@font-face { font-family: 'Mukta'; font-weight: 500; src: url(${font('mukta', 'mukta-devanagari-500-normal.woff2')}); unicode-range: U+0900-097F, U+200C-200D, U+25CC; }
* { box-sizing: border-box; margin: 0; }
html, body { width: 1920px; height: 1080px; background: transparent; overflow: hidden; }
body { font-family: 'Mukta', sans-serif; color: #3b2f4a; }
.bg { position: absolute; inset: 0; background: linear-gradient(180deg, #dce4f2 0%, #efe9e8 42%, #fbf5ee 68%, #f7cdb0 100%); }
.bg::after { content: ''; position: absolute; inset: 0; background:
  radial-gradient(900px 600px at 18% 45%, rgba(184,164,227,.28), transparent 70%),
  radial-gradient(700px 500px at 92% 100%, rgba(247,205,176,.55), transparent 70%); }
.panel { position: absolute; left: 790px; right: 120px; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: center; gap: 30px; }
.kicker { font-family: 'Baloo 2'; font-weight: 700; font-size: 28px; letter-spacing: .08em; text-transform: uppercase; color: #4e3e8c; display: flex; align-items: center; gap: 14px; }
.kicker::before { content: ''; width: 44px; height: 6px; border-radius: 3px; background: #e8873a; }
.title { font-family: 'Baloo 2'; font-weight: 800; font-size: 66px; line-height: 1.08; color: #2b2138; }
.body { font-size: 36px; line-height: 1.4; color: #594b6a; max-width: 960px; }
.tara { display: flex; gap: 26px; align-items: flex-start; background: #fffdf9; border: 3px solid #dec8ae; border-radius: 30px; padding: 26px 32px; box-shadow: 0 10px 0 #ead9c5; max-width: 980px; }
.tara img { width: 96px; height: 96px; flex: none; }
.tara .who { font-family: 'Baloo 2'; font-weight: 700; font-size: 26px; color: #4e3e8c; }
.tara .says { font-size: 34px; line-height: 1.38; color: #3b2f4a; }
.tara .note { font-size: 22px; color: #685b77; margin-top: 6px; }
.card { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; padding-left: 790px; padding-right: 120px; gap: 26px; }
.brand { display: flex; align-items: center; gap: 22px; }
.brand img { width: 92px; height: 92px; }
.brand span { font-family: 'Baloo 2'; font-weight: 800; font-size: 112px; line-height: 1; color: #2b2138; letter-spacing: -.01em; }
.tag { font-family: 'Baloo 2'; font-weight: 700; font-size: 54px; line-height: 1.15; color: #4e3e8c; }
.meta { font-size: 32px; color: #594b6a; line-height: 1.5; }
.url { font-family: 'Baloo 2'; font-weight: 800; font-size: 50px; color: #a64d0a; }
.chips { display: flex; flex-wrap: wrap; gap: 14px; }
.chip { font-family: 'Baloo 2'; font-weight: 700; font-size: 28px; padding: 8px 22px; border-radius: 999px; background: #ebe4f7; color: #4e3e8c; border: 2px solid #b8a4e3; }
`;

const page = async (browser, name, html, { opaque = false } = {}) => {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  // Loaded from a file so Chromium lets the page read the local fonts and art.
  const file = path.join(OUT, `_${name}.html`);
  await writeFile(file, `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${html}</body></html>`);
  await p.goto(pathToFileURL(file).href);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(150);
  await p.screenshot({ path: path.join(OUT, `${name}.png`), omitBackground: !opaque });
  await p.close();
};

const browser = await chromium.launch();

await page(browser, 'bg', `<div class="bg"></div>`, { opaque: true });

// Phone frame: an opaque bezel ring whose inner corners hide the square corners of the screen capture.
await page(
  browser,
  'bezel',
  `<svg width="1920" height="1080" xmlns="http://www.w3.org/2000/svg">
     <defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#2b2138" flood-opacity=".28"/></filter></defs>
     <path filter="url(#s)" fill-rule="evenodd" fill="#2b2138" d="
       M ${S.x - B + R} ${S.y - B} H ${S.x + S.w + B - R} A ${R} ${R} 0 0 1 ${S.x + S.w + B} ${S.y - B + R}
       V ${S.y + S.h + B - R} A ${R} ${R} 0 0 1 ${S.x + S.w + B - R} ${S.y + S.h + B}
       H ${S.x - B + R} A ${R} ${R} 0 0 1 ${S.x - B} ${S.y + S.h + B - R} V ${S.y - B + R} A ${R} ${R} 0 0 1 ${S.x - B + R} ${S.y - B} Z
       M ${S.x + R - B} ${S.y} H ${S.x + S.w - R + B} A ${R - B} ${R - B} 0 0 1 ${S.x + S.w} ${S.y + R - B}
       V ${S.y + S.h - R + B} A ${R - B} ${R - B} 0 0 1 ${S.x + S.w - R + B} ${S.y + S.h}
       H ${S.x + R - B} A ${R - B} ${R - B} 0 0 1 ${S.x} ${S.y + S.h - R + B} V ${S.y + R - B} A ${R - B} ${R - B} 0 0 1 ${S.x + R - B} ${S.y} Z"/>
   </svg>`,
);

// Matte: background and phone frame in one image, with a transparent hole where the screen shows.
const hole = `M0 0 H1920 V1080 H0 Z M ${S.x + R - B} ${S.y} H ${S.x + S.w - R + B} A ${R - B} ${R - B} 0 0 1 ${S.x + S.w} ${S.y + R - B} V ${S.y + S.h - R + B} A ${R - B} ${R - B} 0 0 1 ${S.x + S.w - R + B} ${S.y + S.h} H ${S.x + R - B} A ${R - B} ${R - B} 0 0 1 ${S.x} ${S.y + S.h - R + B} V ${S.y + R - B} A ${R - B} ${R - B} 0 0 1 ${S.x + R - B} ${S.y} Z`;
const bezelSvg = await readFile(path.join(OUT, '_bezel.html'), 'utf8');
await page(
  browser,
  'matte',
  `<div class="bg" style="clip-path: path(evenodd, '${hole}')"></div>${bezelSvg.slice(bezelSvg.indexOf('<svg'), bezelSvg.indexOf('</svg>') + 6).replace('<svg', '<svg style="position:absolute;inset:0"')}`,
);

await page(
  browser,
  'title',
  `<div class="card">
     <div class="brand"><img src="${art('brass-bell.svg')}" alt=""><span>Walk the Plot</span></div>
     <div class="tag">Walk to move the story.<br>Talk to fix your street.</div>
     <div class="meta">An audio detective story for your daily walk, in Hindi and Hinglish.<br>Case 1: The Missing Bell</div>
   </div>`,
);

await page(
  browser,
  'end',
  `<div class="card">
     <div class="brand"><img src="${art('brass-bell.svg')}" alt=""><span>Walk the Plot</span></div>
     <div class="tag">Walk to move the story.<br>Talk to fix your street.</div>
     <div class="url">walktheplot.stubdevs.in</div>
     <div class="chips"><span class="chip">Saaras v4</span><span class="chip">Prism</span><span class="chip">Sarvam 105B</span><span class="chip">Bulbul v4</span></div>
     <div class="meta">Web and Android · Team stubdevs · Sarvam Year-End Hackathon 2026</div>
   </div>`,
);

for (const [i, panel] of edit.panels.entries()) {
  const tara = panel.tara
    ? `<div class="tara"><img src="${art('tara-curious.svg')}" alt=""><div><div class="who">Inspector Tara</div><div class="says">${esc(panel.tara)}</div><div class="note">English translation · she speaks Hinglish</div></div></div>`
    : '';
  const body = panel.body ? `<div class="body">${esc(panel.body)}</div>` : '';
  await page(
    browser,
    `panel-${i}`,
    `<div class="panel"><div class="kicker">${esc(panel.kicker)}</div><div class="title">${esc(panel.title)}</div>${body}${tara}</div>`,
  );
}
await browser.close();
await writeFile(path.join(OUT, 'layout.json'), JSON.stringify(LAYOUT));
console.log(`cards: bg, bezel, title, end, ${edit.panels.length} panels`);
