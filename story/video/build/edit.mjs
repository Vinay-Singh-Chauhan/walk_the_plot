// Cuts the video from the capture, the cards and the narration, following edit.json.
//   node story/video/build/edit.mjs   → story/video/build/out/walk-the-plot-demo.mp4 (+ .srt)
// ffmpeg runs from the mwader/static-ffmpeg image, so nothing needs installing.
import { execFileSync } from 'node:child_process';
import { link, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');
const OUT = path.join(here, 'out');
const FPS = 30;
const IMAGE = 'mwader/static-ffmpeg:7.1';
const rel = (p) => path.relative(repo, p);

const edit = JSON.parse(await readFile(path.join(here, 'edit.json'), 'utf8'));
const L = JSON.parse(await readFile(path.join(OUT, 'cards/layout.json'), 'utf8'));
const WORK = path.join(OUT, 'work');
await rm(WORK, { recursive: true, force: true });
await mkdir(WORK, { recursive: true });

function docker(tool, args) {
  const uid = `${process.getuid()}:${process.getgid()}`;
  execFileSync('docker', ['run', '--rm', '--user', uid, '-v', `${repo}:/w`, '-w', '/w', '--entrypoint', `/${tool}`, IMAGE, ...args], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
}
const probe = (file) => {
  const uid = `${process.getuid()}:${process.getgid()}`;
  const out = execFileSync('docker', ['run', '--rm', '--user', uid, '-v', `${repo}:/w`, '-w', '/w', '--entrypoint', '/ffprobe', IMAGE,
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', rel(file)]);
  return Number(String(out).trim());
};

// 1. Each take as a constant-rate video whose time 0 is the take's t0. Chrome sends frames only
// when the screen changes, so each output frame links the latest capture frame at or before its time.
// (The concat reader rounds image durations to 1/25 s, which made a 60 fps capture drift.)
const takes = {};
for (const name of new Set(edit.segments.map((s) => s.take))) {
  const dir = path.join(OUT, name);
  const tl = JSON.parse(await readFile(path.join(dir, 'timeline.json'), 'utf8'));
  const sec = (ms) => (ms - tl.t0) / 1000;
  const cfr = path.join(WORK, `cfr-${name}`);
  await mkdir(cfr);
  const endAt = sec(tl.marks.at(-1).t) + 1;
  let j = 0;
  for (let k = 0; k * (1 / FPS) < endAt; k++) {
    while (j + 1 < tl.frames.length && sec(tl.frames[j + 1].t) <= k / FPS) j++;
    await link(path.join(dir, 'frames', tl.frames[j].file), path.join(cfr, `${String(k).padStart(5, '0')}.jpg`));
  }
  const screen = path.join(WORK, `screen-${name}.mp4`);
  docker('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', rel(path.join(cfr, '%05d.jpg')),
    '-vf', `scale=${L.screen.w}:${L.screen.h}:flags=lanczos,setsar=1,format=yuv420p`, '-color_range', 'tv', '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', rel(screen)]);
  takes[name] = { dir, tl, sec, screen };
}

// 2. Output timeline.
let t = 0;
const seg = {};
for (const s of edit.segments) {
  const length = s.card ? s.seconds : s.capture[1] - s.capture[0] + (s.holdAfter ?? 0);
  seg[s.id] = { ...s, start: t, length };
  t += length;
}
const total = t;
const at = (ref) => {
  const [id, plus] = ref.split('+');
  if (!seg[id]) throw new Error(`unknown segment in "${ref}"`);
  return seg[id].start + Number(plus ?? 0);
};

// 3. Sounds: Tara's clips from the takes, the narrator, and extra clips. A take's clip is cut where its
// segment ends, unless the next segment carries straight on from the same moment.
const sounds = [];
const segments = Object.values(seg);
for (const [i, s] of segments.entries()) {
  if (!s.capture) continue;
  const { tl, sec, dir } = takes[s.take];
  let last = i;
  while (segments[last + 1]?.capture && segments[last + 1].take === s.take && !segments[last].holdAfter && segments[last + 1].capture[0] === segments[last].capture[1]) last++;
  const stop = segments[last].capture[1];
  for (const p of tl.log.filter((e) => e.type === 'play' && sec(e.t) >= s.capture[0] && sec(e.t) < s.capture[1])) {
    const file = path.join(dir, 'sounds', tl.sources[p.src]);
    const next = tl.log.find((e) => e.t > p.t && e.el === p.el && (e.type === 'pause' || e.type === 'play' || e.type === 'ended'));
    const length = Math.min(probe(file), next ? (next.t - p.t) / 1000 : Infinity, stop - sec(p.t));
    sounds.push({ file, start: s.start + sec(p.t) - s.capture[0], length, volume: 1, label: `${s.take}:${tl.sources[p.src]}` });
  }
}
for (const n of edit.narration) {
  const file = path.join(OUT, 'narration', `${n.id}.mp3`);
  sounds.push({ file, start: at(n.at), length: probe(file), volume: 1.05, label: n.id, text: n.text });
}
for (const s of edit.clips ?? []) {
  const file = path.join(repo, s.file);
  sounds.push({ file, start: at(s.at), length: s.seconds ?? probe(file), volume: s.volume ?? 1, label: rel(file).split('/').slice(-4).join('/'), text: s.caption });
}
sounds.sort((a, b) => a.start - b.start);
for (let i = 1; i < sounds.length; i++) {
  const prev = sounds[i - 1];
  if (prev.start + prev.length > sounds[i].start + 0.05) console.warn(`overlap: ${prev.label} runs into ${sounds[i].label}`);
}
for (const s of sounds) if (s.start + s.length > total) console.warn(`${s.label} runs past the end`);

// 4. The phone's screen track: each segment cut on its own (a split in one graph would buffer the
// whole capture per branch), then joined.
const parts = [];
// Every part gets the same pixel format and square pixels: a change mid-stream makes ffmpeg rebuild
// the graph and drop single-image overlays.
const encode = ['-vf', 'setsar=1,format=yuv420p,setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-r', String(FPS), '-c:v', 'libx264', '-crf', '12', '-preset', 'fast'];
const stillPart = (name, screen, captureAt, seconds) => {
  const png = path.join(WORK, `${name}.png`);
  const part = path.join(WORK, `${name}.mp4`);
  docker('ffmpeg', ['-v', 'error', '-y', '-ss', captureAt.toFixed(3), '-i', rel(screen), '-frames:v', '1', rel(png)]);
  docker('ffmpeg', ['-v', 'error', '-y', '-loop', '1', '-framerate', String(FPS), '-i', rel(png), '-t', seconds.toFixed(3), ...encode, rel(part)]);
  parts.push(`file ${name}.mp4`);
};
for (const [i, s] of edit.segments.entries()) {
  const g = seg[s.id];
  const { screen } = takes[s.take];
  if (s.card) {
    stillPart(`part-${i}`, screen, s.still, g.length);
    continue;
  }
  const part = path.join(WORK, `part-${i}.mp4`);
  const clip = s.capture[1] - s.capture[0];
  docker('ffmpeg', ['-v', 'error', '-y', '-ss', s.capture[0].toFixed(3), '-i', rel(screen), '-t', clip.toFixed(3), ...encode, rel(part)]);
  parts.push(`file part-${i}.mp4`);
  if (s.holdAfter) stillPart(`part-${i}-hold`, screen, s.capture[1] - 1 / FPS, s.holdAfter);
}
await writeFile(path.join(WORK, 'parts.ffconcat'), `ffconcat version 1.0\n${parts.join('\n')}\n`);
const track = path.join(WORK, 'screen-edit.mp4');
docker('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', rel(path.join(WORK, 'parts.ffconcat')), '-c', 'copy', rel(track)]);

// 5. The sound mix, in its own pass.
const mix = path.join(OUT, 'mix.wav');
const af = sounds.map((s, i) => {
  const ms = Math.round(s.start * 1000);
  return `[${i}:a]atrim=duration=${s.length.toFixed(3)},afade=t=out:st=${Math.max(0, s.length - 0.06).toFixed(3)}:d=0.06,aformat=sample_rates=48000:channel_layouts=stereo,volume=${s.volume},adelay=${ms}|${ms}[a${i}]`;
});
af.push(`${sounds.map((_, i) => `[a${i}]`).join('')}amix=inputs=${sounds.length}:normalize=0:duration=longest,apad,atrim=duration=${total.toFixed(3)},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[aout]`);
await writeFile(path.join(OUT, 'audio-graph.txt'), af.join(';\n'));
docker('ffmpeg', ['-v', 'error', '-y', ...sounds.flatMap((s) => ['-i', rel(s.file)]), '-filter_complex_script', rel(path.join(OUT, 'audio-graph.txt')), '-map', '[aout]', '-c:a', 'pcm_s16le', rel(mix)]);

// 6. The picture, one chunk per card or panel (so memory never grows with the video's length):
// background, the screen for that stretch, the phone frame, and the panel fading in and out.
const cards = path.join(OUT, 'cards');
const overlays = [];
for (const s of edit.segments.filter((x) => x.card)) overlays.push({ file: path.join(cards, `${s.card}.png`), from: seg[s.id].start, to: seg[s.id].start + seg[s.id].length });
edit.panels.forEach((p, i) => overlays.push({ file: path.join(cards, `panel-${i}.png`), from: at(p.at), to: at(p.until) }));
overlays.sort((a, b) => a.from - b.from);
const chunks = [];
let cursor = 0;
for (const o of overlays) {
  if (o.from < cursor - 0.001) throw new Error(`panels overlap at ${o.from.toFixed(2)} s`);
  if (o.from > cursor + 0.001) chunks.push({ from: cursor, to: o.from, file: null });
  chunks.push(o);
  cursor = o.to;
}
if (cursor < total - 0.001) chunks.push({ from: cursor, to: total, file: null });

const FADE = 0.3;
const chunkList = [];
for (const [i, c] of chunks.entries()) {
  const d = c.to - c.from;
  const out = path.join(WORK, `chunk-${i}.mp4`);
  // Single images repeated by the loop filter: looped image inputs deadlock overlay in ffmpeg 7.1.
  const ins = ['-reinit_filter', '0', '-ss', c.from.toFixed(3), '-t', d.toFixed(3), '-i', rel(track), '-i', rel(path.join(cards, 'matte.png'))];
  const g = [`[0:v]fps=${FPS},setpts=PTS-STARTPTS,pad=${L.width}:${L.height}:${L.screen.x}:${L.screen.y}[screen]`, `[1:v]loop=loop=-1:size=1,setpts=N/${FPS}/TB,trim=duration=${d.toFixed(3)}[matte]`, `[screen][matte]overlay=0:0:eof_action=repeat[v1]`];
  let last = 'v1';
  if (c.file) {
    ins.push('-i', rel(c.file));
    g.push(`[2:v]loop=loop=-1:size=1,setpts=N/${FPS}/TB,trim=duration=${d.toFixed(3)},format=rgba,fade=t=in:st=0:d=${FADE}:alpha=1,fade=t=out:st=${(d - FADE).toFixed(3)}:d=${FADE}:alpha=1[o]`, `[v1][o]overlay=0:0:eof_action=repeat[v2]`);
    last = 'v2';
  }
  const edges = [];
  if (i === 0) edges.push('fade=t=in:st=0:d=0.6');
  if (i === chunks.length - 1) edges.push(`fade=t=out:st=${(d - 0.9).toFixed(3)}:d=0.9`);
  g.push(`[${last}]${[...edges, 'format=yuv420p'].join(',')}[vout]`);
  docker('ffmpeg', ['-v', 'error', '-y', ...ins, '-filter_complex', g.join(';'), '-map', '[vout]', '-t', d.toFixed(3),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-r', String(FPS), '-pix_fmt', 'yuv420p', rel(out)]);
  chunkList.push(`file chunk-${i}.mp4`);
}
await writeFile(path.join(WORK, 'chunks.ffconcat'), `ffconcat version 1.0\n${chunkList.join('\n')}\n`);

const video = path.join(OUT, 'walk-the-plot-demo.mp4');
docker('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', rel(path.join(WORK, 'chunks.ffconcat')), '-i', rel(mix),
  '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', total.toFixed(3), rel(video)]);

// 7. Captions file for upload: the narrator, and Tara's lines in English.
const stamp = (x) => {
  const ms = Math.round(x * 1000);
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
const cues = [
  ...sounds.filter((s) => s.text).map((s) => ({ from: s.start, to: s.start + s.length, text: s.text })),
  ...edit.panels.filter((p) => p.tara || p.caption).map((p) => ({ from: at(p.at), to: at(p.until), text: p.caption ?? `TARA: ${p.tara}` })),
].sort((a, b) => a.from - b.from);
await writeFile(video.replace(/\.mp4$/, '.srt'), cues.map((c, i) => `${i + 1}\n${stamp(c.from)} --> ${stamp(c.to)}\n${c.text}\n`).join('\n'));

console.log(`video ${rel(video)}: ${total.toFixed(1)} s, ${sounds.length} sounds`);
for (const s of sounds) console.log(`  ${s.start.toFixed(2).padStart(6)}–${(s.start + s.length).toFixed(2).padStart(6)}  ${s.label}`);
