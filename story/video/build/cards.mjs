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

const FACES = { latin: 'latin', devanagari: 'devanagari', bangla: 'bengali', gujarati: 'gujarati', gurmukhi: 'gurmukhi', kannada: 'kannada', malayalam: 'malayalam', odia: 'oriya', tamil: 'tamil', telugu: 'telugu' };
const fontFiles = Object.entries(FACES).flatMap(([name, subset]) =>
  [400, 700].map((weight) => `@font-face { font-family: 'Anek ${name}'; font-weight: ${weight}; src: url(${font(`anek-${name}`, `anek-${name}-${subset}-${weight}-normal.woff2`)}); }`));
const family = Object.keys(FACES).map((name) => `'Anek ${name}'`).join(', ');

// The backdrop is a frame of the app's own lane, blurred and darkened.
const live = JSON.parse(await readFile(path.join(here, 'out/live/timeline.json'), 'utf8'));
const lane = live.frames.findLast((f) => f.t - live.t0 <= 19_000).file;
const laneUrl = pathToFileURL(path.join(here, 'out/live/frames', lane)).href;

const css = `
${fontFiles.join('\n')}
* { box-sizing: border-box; margin: 0; }
html, body { width: 1920px; height: 1080px; background: transparent; overflow: hidden; }
body { font-family: ${family}, sans-serif; color: #f6efe4; }
.bg { position: absolute; inset: 0; background: #0b1626; overflow: hidden; }
.bg::before { content: ''; position: absolute; inset: -80px; background: url(${laneUrl}) 50% 24% / cover; filter: blur(26px) brightness(.62) saturate(1.05); }
.bg::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(11,22,38,.35) 0%, rgba(11,22,38,.8) 42%, rgba(11,22,38,.9) 100%); }
.panel, .card { position: absolute; left: 800px; right: 120px; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: center; gap: 32px; }
.kicker { font-weight: 700; font-size: 32px; color: #ffc371; }
.title { font-weight: 700; font-size: 76px; line-height: 1.1; letter-spacing: -.015em; text-wrap: balance; }
.body { font-size: 38px; line-height: 1.42; color: #c9d0d7; max-width: 960px; text-wrap: pretty; }
.tara { border-left: 6px solid #ffc371; padding: 4px 0 4px 30px; max-width: 980px; }
.tara .who { font-weight: 700; font-size: 28px; color: #ffc371; }
.tara .says { font-size: 40px; line-height: 1.38; margin-top: 6px; }
.tag { font-size: 30px; color: #b9c2cb; }
.steps { display: flex; gap: 28px; }
.step { display: flex; align-items: center; gap: 18px; font-weight: 700; font-size: 36px; }
.step img { width: 76px; height: 76px; }
.languages { display: flex; flex-wrap: wrap; gap: 14px 40px; font-size: 44px; line-height: 1.3; max-width: 1000px; }
.brand { font-weight: 700; font-size: 124px; line-height: 1; letter-spacing: -.025em; }
.line { font-size: 54px; line-height: 1.22; color: #ffc371; font-weight: 700; }
.meta { font-size: 34px; color: #c9d0d7; line-height: 1.5; }
.url { font-weight: 700; font-size: 56px; }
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
     <defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#030810" flood-opacity=".6"/></filter></defs>
     <path filter="url(#s)" fill-rule="evenodd" fill="#060d18" stroke="#4b6078" stroke-width="2" d="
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
     <div class="brand">Walk the Plot</div>
     <div class="line">Walk to move the story.<br>Talk to fix your street.</div>
     <div class="meta">An audio detective story for your daily walk</div>
   </div>`,
);

await page(
  browser,
  'end',
  `<div class="card">
     <div class="brand">Walk the Plot</div>
     <div class="line">Walk to move the story.<br>Talk to fix your street.</div>
     <div class="url">walktheplot.stubdevs.in</div>
     <div class="meta">Built on Sarvam: Saaras v4, Prism, Sarvam 105B and Bulbul v4<br>Team stubdevs · Sarvam Year-End Hackathon 2026</div>
   </div>`,
);

const LANGUAGES = ['English', 'हिन्दी', 'தமிழ்', 'বাংলা', 'తెలుగు', 'मराठी', 'ગુજરાતી', 'ಕನ್ನಡ', 'മലയാളം', 'ਪੰਜਾਬੀ', 'ଓଡ଼ିଆ'];
const CLUES = { Pothole: 'clue-pothole.svg', 'Broken streetlight': 'clue-streetlight.svg' };
for (const [i, panel] of edit.panels.entries()) {
  const parts = [
    `<div class="kicker">${esc(panel.kicker)}</div>`,
    `<div class="title">${esc(panel.title)}</div>`,
    panel.languages ? `<div class="languages">${LANGUAGES.map((l) => `<span>${l}</span>`).join('')}</div>` : '',
    panel.steps ? `<div class="steps">${panel.steps.map((s) => `<div class="step"><img src="${art(CLUES[s])}" alt="">${esc(s)}</div>`).join('')}</div>` : '',
    panel.tara ? `<div class="tara"><div class="who">Inspector Tara</div><div class="says">${esc(panel.tara)}</div></div>` : '',
    panel.body ? `<div class="body">${esc(panel.body)}</div>` : '',
    panel.tag ? `<div class="tag">${esc(panel.tag)}</div>` : '',
  ];
  await page(browser, `panel-${i}`, `<div class="panel">${parts.join('')}</div>`);
}
await browser.close();
await writeFile(path.join(OUT, 'layout.json'), JSON.stringify(LAYOUT));
console.log(`cards: bg, bezel, title, end, ${edit.panels.length} panels`);
