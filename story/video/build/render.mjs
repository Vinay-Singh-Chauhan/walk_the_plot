// Draws the picture, one frame at a time, from stage.mjs and the takes.
//   node story/video/build/render.mjs                 → out/picture.mp4
//   node story/video/build/render.mjs 3 12.5 40       → out/stills/<second>.jpg, to check single moments
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium, OUT, repo } from './record.mjs';
import { DURATION, FPS, shots } from './timeline.mjs';

const WORKERS = 6;
const stills = process.argv.slice(2).map(Number);
const QRCode = createRequire(path.join(repo, 'app/package.json'))('qrcode');
await writeFile(path.join(OUT, 'qr.svg'), await QRCode.toString('https://walktheplot.stubdevs.in', { type: 'svg', margin: 1, color: { dark: '#0b1626', light: '#fffaf0' } }));

const takes = {};
for (const name of new Set(shots.map((s) => s[1]))) takes[name] = JSON.parse(await readFile(path.join(OUT, name, 'timeline.json'), 'utf8'));
/** The captured frame on the phone at second t: the latest one the browser had drawn by then. */
function frameAt(t) {
  const [from, name, start, speed, offset = 0.25] = shots.findLast((s) => s[0] <= t + 1e-6);
  const take = takes[name];
  const mark = typeof start === 'string' ? take.marks.find((m) => m.name === start) : null;
  if (typeof start === 'string' && !mark) throw new Error(`${name} has no mark ${start}`);
  const at = take.t0 + 1000 * ((mark ? (mark.t - take.t0) / 1000 + offset : start) + (t - from) * speed);
  return `out/${name}/frames/${(take.frames.findLast((f) => f.t <= at) ?? take.frames[0]).file}`;
}

const SCRIPTS = { latin: 'latin', devanagari: 'devanagari', bangla: 'bengali', gujarati: 'gujarati', gurmukhi: 'gurmukhi', kannada: 'kannada', malayalam: 'malayalam', odia: 'oriya', tamil: 'tamil', telugu: 'telugu' };
const fonts = Object.entries(SCRIPTS).flatMap(([name, subset]) => [400, 700].map((w) => `@font-face{font-family:'Anek ${name[0].toUpperCase()}${name.slice(1)}';font-weight:${w};src:url(/app/node_modules/@fontsource/anek-${name}/files/anek-${name}-${subset}-${w}-normal.woff2)}`)).join('');
const html = `<!doctype html><meta charset="utf-8"><style>${fonts}</style><link rel="stylesheet" href="stage.css">
<div id="stage"><canvas id="glow" width="24" height="14"></canvas><div id="shade"></div><div id="phone"><img id="screen" alt=""></div></div><div id="curtain"></div><script type="module" src="stage.mjs"></script>`;
const TYPES = { '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (url === '/story/video/build/') return res.setHeader('Content-Type', 'text/html').end(html);
  const file = path.join(repo, path.normalize(url));
  const body = TYPES[path.extname(file)] && (await readFile(file).catch(() => null));
  if (!body) return res.writeHead(404).end();
  res.setHeader('Content-Type', TYPES[path.extname(file)]).end(body);
});
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));

const browser = await chromium.launch();
async function openStage() {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', (error) => console.error(error));
  await page.goto(`http://127.0.0.1:${server.address().port}/story/video/build/`);
  await page.waitForFunction(() => typeof window.seek === 'function');
  await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())));
  return async (t) => {
    await page.evaluate(async ([time, src]) => {
      const img = document.getElementById('screen');
      if (img.getAttribute('src') !== src) {
        img.src = src;
        await img.decode();
        window.paintGlow();
      }
      window.seek(time);
    }, [t, frameAt(t)]);
    return page.screenshot({ type: 'jpeg', quality: 94 });
  };
}

if (stills.length) {
  await mkdir(path.join(OUT, 'stills'), { recursive: true });
  const shoot = await openStage();
  for (const t of stills) await writeFile(path.join(OUT, 'stills', `${t.toFixed(2).padStart(6, '0')}.jpg`), await shoot(t));
} else {
  const total = DURATION * FPS;
  const dir = path.join(OUT, 'picture');
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  let next = 0;
  const started = Date.now();
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    const shoot = await openStage();
    while (next < total) {
      const i = next++;
      await writeFile(path.join(dir, `${String(i).padStart(5, '0')}.jpg`), await shoot(i / FPS));
      if (i % 600 === 0) console.log(`frame ${i} of ${total}, ${Math.round((Date.now() - started) / 1000)} s`);
    }
  }));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(dir, '%05d.jpg'),
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', path.join(OUT, 'picture.mp4')]);
}
await browser.close();
server.close();
