// The sound: a small marimba tune written here, Tara's and the narrator's clips, and the finished file.
//   node story/video/build/sound.mjs   → out/walk-the-plot-demo.mp4, -no-music.mp4 and .srt
import { execFileSync, spawnSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { OUT, repo } from './record.mjs';
import { BEAT, captions, DURATION, sounds, STOP } from './timeline.mjs';

const RATE = 48000;
const N = Math.round(DURATION * RATE);
const ff = (args, options) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 28, ...options });

// ---------- The tune ----------
const music = new Float32Array(N);
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
let seed = 7;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
/** Wooden bar: a sine, its 4th partial and a soft click, fading fast. */
function marimba(at, midi, gain, length = 0.7) {
  const f = hz(midi);
  const from = Math.round(at * RATE);
  for (let i = 0; i < length * RATE && from + i < N; i++) {
    const t = i / RATE;
    const attack = Math.min(1, t / 0.003);
    music[from + i] += gain * attack * (Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 6.5) + 0.22 * Math.sin(2 * Math.PI * f * 3.93 * t) * Math.exp(-t * 22));
  }
}
function bass(at, midi, gain) {
  const from = Math.round(at * RATE);
  for (let i = 0; i < 0.42 * RATE && from + i < N; i++) {
    const t = i / RATE;
    music[from + i] += gain * Math.min(1, t / 0.006) * Math.exp(-t * 6) * (Math.sin(2 * Math.PI * hz(midi) * t) + 0.3 * Math.sin(4 * Math.PI * hz(midi) * t));
  }
}
function shaker(at, gain) {
  const from = Math.round(at * RATE);
  let last = 0;
  for (let i = 0; i < 0.06 * RATE && from + i < N; i++) {
    const x = noise();
    music[from + i] += gain * Math.exp((-i / RATE) * 70) * (x - last);
    last = x;
  }
}
/** Two shoes on the road, one a little lower than the other. */
function step(at, left, gain) {
  const from = Math.round(at * RATE);
  let low = 0;
  for (let i = 0; i < 0.09 * RATE && from + i < N; i++) {
    const t = i / RATE;
    low += 0.12 * (noise() - low);
    music[from + i] += gain * Math.exp(-t * 45) * (Math.sin(2 * Math.PI * (left ? 95 : 118) * t) * 0.8 + low * 2);
  }
}
const CHORDS = [[60, 64, 67, 72], [57, 60, 64, 69], [65, 69, 72, 77], [67, 71, 74, 79]]; // C, Am, F, G
const RIFFS = [[0, null, 2, 3, null, 2, 1, null], [3, null, 2, 1, null, 2, 3, 2]]; // eighth notes, as chord notes
/** Plays from one second to another; `bar0` keeps the tune going where it left off. */
function play(from, to, { bar0 = 0, soft = false } = {}) {
  const half = BEAT / 2;
  for (let e = 0; from + e * half < to - 0.05; e++) {
    const at = from + e * half;
    const bar = bar0 + Math.floor(e / 8);
    const chord = CHORDS[bar % 4];
    const note = RIFFS[bar % 2][e % 8];
    if (note !== null) marimba(at, chord[note] + (bar % 8 > 5 ? 12 : 0), 0.2);
    if (e % 4 === 0) bass(at, chord[0] - 24, 0.32);
    if (e % 8 === 6) bass(at, chord[2] - 24, 0.2);
    if (!soft) shaker(at, e % 2 ? 0.07 : 0.035);
    if (!soft && e % 2 === 0) step(at, (e / 2) % 2 === 0, 0.22);
  }
}
play(5.4, STOP[0]);
marimba(STOP[0], 48, 0.35, 1); // the stop: one low wooden knock, then silence
marimba(STOP[0] + 0.09, 47, 0.3, 1);
play(STOP[1], 72.4, { bar0: 4 });
for (let i = 0; i < 6; i++) marimba(73.4 + i * 0.45, i % 2 ? 59 : 60, 0.12);
for (const [i, at] of [76.2, 77.2, 78.2].entries()) { marimba(at, 72 + i * 2, 0.24); marimba(at + 0.5, 60, 0.1); }
marimba(79.2, 84, 0.3, 1.2);
play(81.0, 90.0, { soft: true });
play(90.0, 118.4, { bar0: 0 });
[[118.4, 72], [118.4, 64], [118.4, 48], [118.55, 76], [118.7, 79], [118.85, 84]].forEach(([at, m]) => marimba(at, m, 0.2, 1.4));
for (const at of [32.0, 33.6, 34.6, 35.6, 36.6]) { marimba(at, 84, 0.14); marimba(at + 0.08, 91, 0.12); } // each lock opening

// ---------- Voices and effects ----------
const speech = new Float32Array(N);
const loud = new Float32Array(N); // where someone speaks, so the tune can step back
for (const s of sounds) {
  const raw = ff(['-ss', String(s.from ?? 0), ...(s.to === undefined ? [] : ['-to', String(s.to)]), '-i', path.join(repo, s.file), '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-']);
  const x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length >> 2) * 4));
  if (!x.length) throw new Error(`${s.file} is empty`);
  // Every voice at the same strength, whoever made the clip.
  let level = 1;
  if (s.voice) {
    const active = x.filter((v) => Math.abs(v) > 0.02);
    level = 0.13 / Math.sqrt(active.reduce((sum, v) => sum + v * v, 0) / Math.max(1, active.length));
    level = Math.min(level, 4);
  }
  const from = Math.round(s.at * RATE);
  const fade = 0.012 * RATE;
  for (let i = 0; i < x.length && from + i < N; i++) {
    speech[from + i] += x[i] * level * (s.gain ?? 1) * Math.min(1, i / fade, (x.length - i) / fade);
    if (s.voice) loud[from + i] = 1;
  }
  console.log(`${s.at.toFixed(2).padStart(6)}–${(s.at + x.length / RATE).toFixed(2).padStart(6)}  ${s.file.split('/').slice(-3).join('/')}`);
}
const mixed = new Float32Array(N);
let duck = 1;
for (let i = 0; i < N; i++) {
  const target = loud[Math.min(N - 1, i + 0.12 * RATE)] || loud[i] ? 0.3 : 0.85;
  duck += (target - duck) * (target < duck ? 0.0004 : 0.00006);
  mixed[i] = speech[i] + music[i] * duck;
}

const picture = path.join(OUT, 'picture.mp4');
for (const [name, data] of [['walk-the-plot-demo', mixed], ['walk-the-plot-demo-no-music', speech]]) {
  await writeFile(path.join(OUT, 'mix.f32'), Buffer.from(data.buffer));
  // One fixed gain to -16 LUFS: automatic levelling would swell the silence after "Stop".
  const report = spawnSync('ffmpeg', ['-hide_banner', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', path.join(OUT, 'mix.f32'), '-af', 'aformat=channel_layouts=stereo,ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const lufs = Number(report.slice(report.lastIndexOf('Integrated loudness')).match(/I:\s+(-?[\d.]+)/)[1]);
  ff(['-i', picture, '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', path.join(OUT, 'mix.f32'), '-map', '0:v', '-map', '1:a',
    '-af', `aformat=channel_layouts=stereo,volume=${(-16 - lufs).toFixed(2)}dB,alimiter=limit=0.8:level=false`, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', String(DURATION), path.join(OUT, `${name}.mp4`)]);
}
const stamp = (x) => new Date(Math.round(x * 1000)).toISOString().slice(11, 23).replace('.', ',');
await writeFile(path.join(OUT, 'walk-the-plot-demo.srt'), captions.map(([from, to, text], i) => `${i + 1}\n${stamp(from)} --> ${stamp(to)}\n${text}\n`).join('\n'));
