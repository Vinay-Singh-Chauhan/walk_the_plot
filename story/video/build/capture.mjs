// Records the live desk demo for the video: JPEG frames from Chrome's screencast, plus a log of every
// sound the page plays, so Tara's real clips can be laid back in sync.
//   node story/video/build/capture.mjs [BASE]   → story/video/build/out/capture/
import { createRequire } from 'node:module';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');
const { chromium } = createRequire(path.join(repo, 'app/package.json'))('@playwright/test');

const BASE = process.argv[2] ?? 'https://walktheplot.stubdevs.in';
const OUT = path.join(here, 'out/capture');
const VIEWPORT = { width: 430, height: 932 };
const SCALE = 2.5; // frames at 1075 x 2330

await rm(OUT, { recursive: true, force: true });
await mkdir(path.join(OUT, 'frames'), { recursive: true });
await mkdir(path.join(OUT, 'sounds'), { recursive: true });

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: SCALE });
await context.addInitScript(() => {
  const blobs = new Map();
  const log = [];
  const ids = new WeakMap();
  let nextId = 1;
  const id = (el) => (ids.has(el) ? ids.get(el) : (ids.set(el, nextId++), ids.get(el)));
  window.__sounds = { log, blobs };
  const make = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (obj) => {
    const url = make(obj);
    if (obj instanceof Blob) blobs.set(url, obj);
    return url;
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    const src = this.src || this.currentSrc; // currentSrc still names the previous clip until loading starts
    if (src && !src.startsWith('data:')) log.push({ t: Date.now(), type: 'play', el: id(this), src, at: this.currentTime });
    return play.apply(this, args);
  };
  const pause = HTMLMediaElement.prototype.pause;
  HTMLMediaElement.prototype.pause = function (...args) {
    log.push({ t: Date.now(), type: 'pause', el: id(this) });
    return pause.apply(this, args);
  };
  document.addEventListener('ended', (e) => log.push({ t: Date.now(), type: 'ended', el: id(e.target) }), true);
  const start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (...args) {
    log.push({ t: Date.now(), type: 'chime' });
    return start.apply(this, args);
  };
});

const page = await context.newPage();
const marks = [];
const mark = (name) => {
  marks.push({ t: Date.now(), name });
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s ${name}`);
};
const cdp = await context.newCDPSession(page);
const frames = [];
let n = 0;
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const file = `f${String(n++).padStart(5, '0')}.jpg`;
  frames.push({ file, t: Math.round(metadata.timestamp * 1000) });
  await writeFile(path.join(OUT, 'frames', file), Buffer.from(data, 'base64'));
  await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
});

const t0 = Date.now();
await page.goto(`${BASE}/`);
await page.getByRole('button', { name: 'Try at your desk' }).waitFor();
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
mark('welcome');
await page.waitForTimeout(3500);

mark('try-desk');
await page.getByRole('button', { name: 'Try at your desk' }).click();
const cont = page.getByRole('button', { name: /Continue · Hinglish/ });
if (await cont.waitFor({ timeout: 4000 }).then(() => true, () => false)) {
  await page.waitForTimeout(2500);
  mark('continue-hinglish');
  await cont.click();
}
await page.getByRole('button', { name: 'Start walking' }).waitFor();
await page.waitForTimeout(2000);
mark('start');
await page.getByRole('button', { name: 'Start walking' }).click();
await page.waitForTimeout(1500);
mark('walk');
await page.getByRole('button', { name: 'Walk', exact: true }).click();
const STOP_AT = Number(process.env.STOP_AT ?? 0); // seconds after Walk; 0 = never stop
const STOP_FOR = Number(process.env.STOP_FOR ?? 0);
if (STOP_AT > 0) {
  await page.waitForTimeout(STOP_AT * 1000);
  mark('stop');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.waitForTimeout(STOP_FOR * 1000);
  mark('walk-again');
  await page.getByRole('button', { name: 'Walk', exact: true }).click();
}

const comparison = page.getByRole('region', { name: 'One sentence, two results' });
await comparison.waitFor({ timeout: 90_000 });
mark('comparison');
await page.getByRole('heading', { name: 'The bell mystery is solved' }).waitFor({ timeout: 120_000 });
mark('solved');
await page.waitForTimeout(6000);
await page.getByRole('button', { name: 'Review report drafts' }).click();
await page.getByRole('heading', { name: 'Review your drafts' }).waitFor();
mark('review');
await page.waitForTimeout(4000);
await page.mouse.wheel(0, 500);
await page.waitForTimeout(3000);
mark('end');
await page.waitForTimeout(500);
await cdp.send('Page.stopScreencast');

const { log, blobUrls } = await page.evaluate(() => ({ log: window.__sounds.log, blobUrls: [...window.__sounds.blobs.keys()] }));
const sources = {};
for (const url of new Set(log.filter((e) => e.type === 'play').map((e) => e.src))) {
  let bytes;
  if (blobUrls.includes(url)) {
    const b64 = await page.evaluate(async (u) => {
      const buf = new Uint8Array(await window.__sounds.blobs.get(u).arrayBuffer());
      let s = '';
      for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return btoa(s);
    }, url);
    bytes = Buffer.from(b64, 'base64');
  } else {
    bytes = Buffer.from(await (await context.request.get(url)).body());
  }
  const file = `s${Object.keys(sources).length + 1}.${bytes.subarray(0, 4).toString() === 'RIFF' ? 'wav' : 'mp3'}`;
  await writeFile(path.join(OUT, 'sounds', file), bytes);
  sources[url] = file;
}
await writeFile(path.join(OUT, 'timeline.json'), JSON.stringify({ t0, marks, frames, log, sources }, null, 1));
console.log(`frames ${frames.length}, sounds ${Object.keys(sources).length}, plays ${log.filter((e) => e.type === 'play').length}`);
await browser.close();
