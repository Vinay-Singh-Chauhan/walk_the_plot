// Shared recorder: JPEG frames from Chrome's screencast, a log of every sound the page plays (so Tara's real
// clips can be laid back in sync), named marks, and a ring wherever the script taps.
import { createRequire } from 'node:module';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const here = path.dirname(fileURLToPath(import.meta.url));
export const repo = path.resolve(here, '../../..');
export const OUT = path.join(here, 'out');
export const { chromium } = createRequire(path.join(repo, 'app/package.json'))('@playwright/test');

const VIEWPORT = { width: 412, height: 892 };
const SCALE = 2.5;

function instrument() {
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
  document.addEventListener('pointerdown', (e) => {
    const ring = document.createElement('div');
    ring.style.cssText = `position:fixed;left:${e.clientX - 28}px;top:${e.clientY - 28}px;width:56px;height:56px;border-radius:50%;background:rgba(255,255,255,.45);border:3px solid #fff;box-shadow:0 0 0 2px rgba(11,22,38,.35);z-index:2147483647;pointer-events:none`;
    document.documentElement.append(ring);
    ring.animate([{ transform: 'scale(.5)', opacity: 1 }, { transform: 'scale(1.15)', opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => ring.remove();
  }, true);
}

/** Records one take into out/<name>/. `run` gets the page and `mark`, and calls `begin` when the picture should start. */
export async function recordTake(browser, name, { base, storage = {}, context: extra = {}, setup }, run) {
  const dir = path.join(OUT, name);
  await rm(dir, { recursive: true, force: true });
  await mkdir(path.join(dir, 'frames'), { recursive: true });
  await mkdir(path.join(dir, 'sounds'), { recursive: true });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: SCALE,
    locale: 'en-IN',
    ...extra,
    storageState: { cookies: [], origins: [{ origin: base, localStorage: Object.entries(storage).map(([n, value]) => ({ name: n, value })) }] },
  });
  await context.addInitScript(instrument);
  await setup?.(context);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const frames = [];
  const marks = [];
  let n = 0;
  let t0 = 0;
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const file = `f${String(n++).padStart(5, '0')}.jpg`;
    frames.push({ file, t: Math.round(metadata.timestamp * 1000) });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
    await writeFile(path.join(dir, 'frames', file), Buffer.from(data, 'base64'));
  });
  const mark = (label) => {
    marks.push({ t: Date.now(), name: label });
    console.log(`${name} ${((Date.now() - t0) / 1000).toFixed(2)}s ${label}`);
  };
  const begin = async () => {
    t0 = Date.now();
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
    mark('begin');
  };
  try {
    await run({ page, context, mark, begin });
  } catch (error) {
    await page.screenshot({ path: path.join(dir, 'failed.png') }).catch(() => undefined);
    throw error;
  }
  mark('end');
  await page.waitForTimeout(400);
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
    await writeFile(path.join(dir, 'sounds', file), bytes);
    sources[url] = file;
  }
  await writeFile(path.join(dir, 'timeline.json'), JSON.stringify({ t0, marks, frames, log, sources }, null, 1));
  console.log(`${name}: ${frames.length} frames, ${Object.keys(sources).length} sounds`);
  await context.close();
}
