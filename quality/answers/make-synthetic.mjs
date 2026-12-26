#!/usr/bin/env node
/**
 * Makes SYNTHETIC answer clips for quality/answers/labels.csv with Sarvam Bulbul (bulbul:v4-flash),
 * then a street-noise copy of the rows under audio/noisy/. Zero dependencies, Node 22+.
 *
 *   node --env-file=../../.env make-synthetic.mjs --dry-run   # plan + character count, no calls
 *   node --env-file=../../.env make-synthetic.mjs             # synthesize missing clean clips, then mix noise
 *   node make-synthetic.mjs --noise-only                       # only (re)mix the noisy copies
 *   ... --force                                                # re-synthesize even if the file exists
 *
 * The key is read from SARVAM_API_KEY in the environment only; it is never printed or written.
 * Output goes to quality/answers/audio/ (gitignored: the repo is public).
 *
 * Noise: ffmpeg is used if it is on PATH (anoisesrc pink noise + low rumble); otherwise the same
 * kind of noise is generated here in plain JS. Nothing is downloaded.
 *
 * These clips are text-to-speech, not people. The BRD target needs real recordings from
 * consenting teammates on a street as well; see README.md.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LABELS = path.join(HERE, "labels.csv");

export const MODEL = "bulbul:v4-flash";
export const SAMPLE_RATE = 16000; // Saaras-friendly; 12 s of 16-bit mono is ~384 KB, under the 1 MB limit
// Four different voices (two women, two men), picked by row number so a rerun gives the same voice.
export const SPEAKERS = Object.freeze([
  "simran_hi_conversation",
  "rahul_hi_conversational",
  "shalini_enhi_companion",
  "amit_hi_conversational",
]);
const MAX_TOTAL_CHARS = 3000; // budget guard: about ₹6 at ₹2 per 1,000 characters
const SNR_DB = 8;

// ---------- CSV ----------

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows;
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

export async function loadLabels(file = LABELS) {
  return parseCsv(await readFile(file, "utf8"));
}

// ---------- WAV ----------

export function readWav(buf) {
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("not a WAV file");
  }
  let pos = 12;
  let fmt = null;
  while (pos + 8 <= buf.length) {
    const id = buf.toString("ascii", pos, pos + 4);
    let size = buf.readUInt32LE(pos + 4);
    const start = pos + 8;
    if (id === "fmt ") {
      fmt = {
        format: buf.readUInt16LE(start),
        channels: buf.readUInt16LE(start + 2),
        sampleRate: buf.readUInt32LE(start + 4),
        bits: buf.readUInt16LE(start + 14),
      };
    } else if (id === "data") {
      if (!fmt) throw new Error("WAV data before fmt");
      if (size === 0xffffffff || start + size > buf.length) size = buf.length - start; // streamed WAV
      if (fmt.format !== 1 || fmt.bits !== 16) throw new Error(`need 16-bit PCM WAV, got format ${fmt.format}/${fmt.bits}`);
      const frames = Math.floor(size / (2 * fmt.channels));
      const samples = new Float32Array(frames);
      for (let f = 0; f < frames; f++) {
        let sum = 0;
        for (let ch = 0; ch < fmt.channels; ch++) sum += buf.readInt16LE(start + (f * fmt.channels + ch) * 2);
        samples[f] = sum / fmt.channels / 32768;
      }
      return { sampleRate: fmt.sampleRate, samples };
    }
    pos = start + size + (size % 2);
  }
  throw new Error("WAV has no data chunk");
}

export function writeWav(samples, sampleRate) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    data.writeInt16LE(Math.round(s * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

// ---------- Synthetic street noise (deterministic) ----------

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pink noise (traffic hiss) + brown rumble (engines) + a slow hum + two short horn blips. */
export function streetNoise(length, sampleRate, seed) {
  const rand = mulberry32(seed);
  const out = new Float32Array(length);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, brown = 0;
  const horns = [0.25 + rand() * 0.4, 0.65 + rand() * 0.25].map((f) => Math.floor(f * length));
  const hornLen = Math.floor(0.28 * sampleRate);
  for (let i = 0; i < length; i++) {
    const w = rand() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
    brown = (brown + 0.02 * w) / 1.02;
    const t = i / sampleRate;
    const hum = 0.15 * Math.sin(2 * Math.PI * 85 * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 0.3 * t));
    let horn = 0;
    for (const h of horns) {
      if (i >= h && i < h + hornLen) {
        const env = Math.sin((Math.PI * (i - h)) / hornLen);
        horn += 0.35 * env * Math.sign(Math.sin(2 * Math.PI * 420 * t) + 0.6 * Math.sin(2 * Math.PI * 525 * t));
      }
    }
    out[i] = pink + 3.5 * brown + hum + horn;
  }
  return out;
}

function rms(samples) {
  let s = 0;
  for (const v of samples) s += v * v;
  return Math.sqrt(s / Math.max(1, samples.length));
}

/** Speech padded with 0.6 s of noise each side, noise scaled to SNR_DB against the speech. */
export function mixWithNoise(speech, sampleRate, seed, snrDb = SNR_DB) {
  const pad = Math.floor(0.6 * sampleRate);
  const total = speech.length + 2 * pad;
  const noise = streetNoise(total, sampleRate, seed);
  // Speech level from the louder half of 20 ms frames, so silences do not drag it down.
  const frame = Math.floor(0.02 * sampleRate);
  const levels = [];
  for (let i = 0; i + frame <= speech.length; i += frame) levels.push(rms(speech.subarray(i, i + frame)));
  levels.sort((a, b) => b - a);
  const loud = levels.slice(0, Math.max(1, Math.floor(levels.length / 2)));
  const speechRms = Math.sqrt(loud.reduce((s, v) => s + v * v, 0) / loud.length);
  const gain = speechRms / (rms(noise) * Math.pow(10, snrDb / 20));
  const out = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const s = i >= pad && i < pad + speech.length ? speech[i - pad] : 0;
    out[i] = s + noise[i] * gain;
  }
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (peak > 0.98) for (let i = 0; i < total; i++) out[i] *= 0.98 / peak;
  return out;
}

function hasFfmpeg() {
  return spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0;
}

function mixWithFfmpeg(src, dest, seed) {
  // Pink noise + brown rumble from anoisesrc, mixed under the speech at roughly the same SNR.
  const args = [
    "-y", "-loglevel", "error", "-i", src,
    "-f", "lavfi", "-i", `anoisesrc=color=pink:amplitude=0.08:seed=${seed}:sample_rate=${SAMPLE_RATE}`,
    "-f", "lavfi", "-i", `anoisesrc=color=brown:amplitude=0.12:seed=${seed + 1}:sample_rate=${SAMPLE_RATE}`,
    "-filter_complex", "[0:a]adelay=600|600,apad=pad_dur=0.6[s];[s][1:a][2:a]amix=inputs=3:duration=first:normalize=0[m]",
    "-map", "[m]", "-ac", "1", "-ar", String(SAMPLE_RATE), "-c:a", "pcm_s16le", dest,
  ];
  const r = spawnSync("ffmpeg", args, { stdio: "inherit" });
  if (r.status !== 0) throw new Error(`ffmpeg failed for ${path.basename(dest)}`);
}

// ---------- Bulbul ----------

export function ttsPayload(text, speaker) {
  return {
    text,
    language_code: "hi-IN",
    model: MODEL,
    speaker,
    pace: 1.0,
    speech_sample_rate: SAMPLE_RATE,
    output_audio_codec: "wav",
    enable_preprocessing: true,
  };
}

async function synthesize(text, speaker, apiKey, baseUrl) {
  const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/text-to-speech`, {
    method: "POST",
    headers: { "api-subscription-key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify(ttsPayload(text, speaker)),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 300).split(apiKey).join("[REDACTED]");
    throw new Error(`Bulbul HTTP ${res.status}: ${body}`);
  }
  const json = await res.json();
  if (!Array.isArray(json.audios) || !json.audios[0]) throw new Error("Bulbul reply has no audio");
  return Buffer.from(json.audios.join(""), "base64");
}

function seedOf(name) {
  let h = 2166136261;
  for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

// ---------- Main ----------

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has("--dry-run");
  const force = args.has("--force");
  const noiseOnly = args.has("--noise-only");

  const rows = await loadLabels();
  const clean = rows.filter((r) => !r.file.startsWith("audio/noisy/"));
  const noisy = rows.filter((r) => r.file.startsWith("audio/noisy/"));
  const totalChars = clean.reduce((n, r) => n + r.transcript.length, 0);
  console.log(`labels: ${rows.length} rows (${clean.length} clean, ${noisy.length} noisy copies)`);
  console.log(`characters to synthesize: ${totalChars} (≈ ₹${((totalChars / 1000) * 2).toFixed(2)} at ₹2/1,000)`);
  if (totalChars > MAX_TOTAL_CHARS) throw new Error(`over the ${MAX_TOTAL_CHARS}-character budget`);

  if (!noiseOnly) {
    const apiKey = process.env.SARVAM_API_KEY || "";
    const baseUrl = process.env.SARVAM_BASE_URL || "https://api.sarvam.ai";
    if (!dryRun && !apiKey) throw new Error("SARVAM_API_KEY is not set (run with node --env-file=<path to .env>)");
    let made = 0, skipped = 0;
    for (const [i, row] of clean.entries()) {
      const dest = path.join(HERE, row.file);
      const speaker = SPEAKERS[i % SPEAKERS.length];
      if (dryRun) { console.log(`plan ${row.file} <- ${speaker}`); continue; }
      if (existsSync(dest) && !force) { skipped++; continue; }
      await mkdir(path.dirname(dest), { recursive: true });
      const started = Date.now();
      const wav = await synthesize(row.transcript, speaker, apiKey, baseUrl);
      readWav(wav); // check it parses before saving
      await writeFile(dest, wav);
      made++;
      console.log(`made ${row.file} (${speaker}, ${wav.length} bytes, ${Date.now() - started} ms)`);
    }
    if (!dryRun) console.log(`synthesized ${made}, kept ${skipped} existing`);
  }
  if (dryRun) return;

  const useFfmpeg = hasFfmpeg();
  console.log(`noise mixer: ${useFfmpeg ? "ffmpeg anoisesrc" : "built-in JS (ffmpeg not found)"}`);
  for (const row of noisy) {
    const base = path.basename(row.file).replace(/-noisy\.wav$/, ".wav");
    const src = path.join(HERE, "audio", base);
    const dest = path.join(HERE, row.file);
    if (!existsSync(src)) { console.warn(`skip ${row.file}: clean source ${base} missing`); continue; }
    await mkdir(path.dirname(dest), { recursive: true });
    if (useFfmpeg) mixWithFfmpeg(src, dest, seedOf(base) % 100000);
    else {
      const { sampleRate, samples } = readWav(await readFile(src));
      await writeFile(dest, writeWav(mixWithNoise(samples, sampleRate, seedOf(base)), sampleRate));
    }
    console.log(`noisy ${row.file}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`make-synthetic: ${err.message}`);
    process.exit(1);
  });
}
