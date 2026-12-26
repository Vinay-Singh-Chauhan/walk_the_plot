#!/usr/bin/env node
/**
 * Deterministic procedural WAV SFX generator for Walk the Plot (Card F2).
 * Pure Node 22+ ESM with zero external dependencies.
 *
 * Output format: 16-bit signed PCM, mono, 22050 Hz, quiet normalized level
 * (~ -18 dBFS peak for chime/bell, -20 dBFS for footsteps) so SFX never
 * compete with Inspector Tara's voice.
 *
 * Usage:
 *   node story/tools/sfx.mjs --out story/packs/gayab-ghanti-hi/v1/sfx
 */

import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SAMPLE_RATE = 22050;
export const CHIME_PEAK_DBFS = -18.0;
export const BELL_PEAK_DBFS = -18.0;
export const FOOTSTEPS_PEAK_DBFS = -20.0;

function dbToLinear(db) {
  return Math.pow(10, db / 20);
}

/** Deterministic xorshift32 PRNG in [-1, 1] so SFX output is byte-identical every run. */
function createSeededNoise(seed) {
  let state = seed >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) / 0x100000000) * 2 - 1;
  };
}

function normalizeToPeakDbfs(samples, peakDbfs) {
  let maxAbs = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const abs = Math.abs(samples[i]);
    if (abs > maxAbs) maxAbs = abs;
  }
  if (maxAbs === 0) return samples;
  const gain = dbToLinear(peakDbfs) / maxAbs;
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] *= gain;
  }
  return samples;
}

/** Encodes normalized float samples [-1, 1] as 16-bit little-endian mono PCM WAV. */
export function encodeWavPcm16(samples, sampleRate = SAMPLE_RATE) {
  const numChannels = 1;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = samples.length * blockAlign;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0, "ascii");
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8, "ascii");
  buffer.write("fmt ", 12, "ascii");
  buffer.writeUInt32LE(16, 16); // PCM subchunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write("data", 36, "ascii");
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16 = Math.round(clamped * 32767);
    buffer.writeInt16LE(int16, 44 + i * 2);
  }
  return buffer;
}

function applyEdgeFade(samples, fadeInSamples, fadeOutSamples) {
  for (let i = 0; i < fadeInSamples && i < samples.length; i += 1) {
    samples[i] *= 0.5 * (1 - Math.cos((Math.PI * i) / fadeInSamples));
  }
  for (let i = 0; i < fadeOutSamples && i < samples.length; i += 1) {
    const idx = samples.length - 1 - i;
    samples[idx] *= 0.5 * (1 - Math.cos((Math.PI * i) / fadeOutSamples));
  }
  return samples;
}

/**
 * Soft rising bell-chime (~0.45s) marking when the player should speak.
 * Two gentle warm notes (D5 -> A5) with soft 2nd harmonic and smooth fade.
 */
export function generateChime(sampleRate = SAMPLE_RATE) {
  const durationSec = 0.45;
  const totalSamples = Math.round(durationSec * sampleRate);
  const samples = new Float64Array(totalSamples);

  const notes = [
    { startSec: 0.0, freq: 587.33, decay: 6.5, amp: 0.72 }, // D5
    { startSec: 0.11, freq: 880.0, decay: 5.2, amp: 1.0 }, // A5
  ];

  for (const note of notes) {
    const startIdx = Math.floor(note.startSec * sampleRate);
    for (let i = startIdx; i < totalSamples; i += 1) {
      const t = (i - startIdx) / sampleRate;
      const attack = 1 - Math.exp(-t / 0.008);
      const env = attack * Math.exp(-t * note.decay);
      const w = 2 * Math.PI * note.freq * t;
      const tone = Math.sin(w) + 0.18 * Math.sin(2 * w) * Math.exp(-t * 4);
      samples[i] += note.amp * env * tone;
    }
  }

  applyEdgeFade(samples, Math.round(0.004 * sampleRate), Math.round(0.04 * sampleRate));
  normalizeToPeakDbfs(samples, CHIME_PEAK_DBFS);
  return encodeWavPcm16(samples, sampleRate);
}

/**
 * Warm brass hall/temple bell (~1.2s) for Case Closed.
 * Gentle inharmonic brass partials with subtle shimmer and long soft tail.
 */
export function generateBell(sampleRate = SAMPLE_RATE) {
  const durationSec = 1.2;
  const totalSamples = Math.round(durationSec * sampleRate);
  const samples = new Float64Array(totalSamples);

  const baseFreq = 392.0; // G4
  const partials = [
    { ratio: 1.0, amp: 1.0, decay: 2.3 },
    { ratio: 1.004, amp: 0.35, decay: 2.5 }, // gentle brass warmth/beating
    { ratio: 2.0, amp: 0.42, decay: 3.4 },
    { ratio: 2.756, amp: 0.22, decay: 5.0 },
    { ratio: 3.0, amp: 0.14, decay: 5.8 },
    { ratio: 4.07, amp: 0.07, decay: 8.5 },
  ];

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sampleRate;
    const attack = 1 - Math.exp(-t / 0.006);
    let value = 0;
    for (const p of partials) {
      value += p.amp * Math.sin(2 * Math.PI * baseFreq * p.ratio * t) * Math.exp(-t * p.decay);
    }
    samples[i] = attack * value;
  }

  applyEdgeFade(samples, Math.round(0.004 * sampleRate), Math.round(0.08 * sampleRate));
  normalizeToPeakDbfs(samples, BELL_PEAK_DBFS);
  return encodeWavPcm16(samples, sampleRate);
}

/**
 * Subtle rhythmic dusk-lane footsteps loop (~2.0s, 4 soft steps at 120 spm).
 * Uses deterministic filtered noise + gentle low heel thud.
 */
export function generateFootsteps(sampleRate = SAMPLE_RATE) {
  const durationSec = 2.0;
  const totalSamples = Math.round(durationSec * sampleRate);
  const samples = new Float64Array(totalSamples);
  const rand = createSeededNoise(0x2026_1226);

  const stepOffsets = [
    { t: 0.04, gain: 1.0, toneHz: 88 },
    { t: 0.54, gain: 0.86, toneHz: 94 },
    { t: 1.04, gain: 0.96, toneHz: 86 },
    { t: 1.54, gain: 0.82, toneHz: 96 },
  ];

  for (const step of stepOffsets) {
    const startIdx = Math.floor(step.t * sampleRate);
    const stepLen = Math.floor(0.16 * sampleRate);
    let lp1 = 0;
    let lp2 = 0;
    let prevRaw = 0;

    for (let j = 0; j < stepLen && startIdx + j < totalSamples; j += 1) {
      const t = j / sampleRate;
      const raw = rand();
      // Gentle band-limited gravel/pavement brush
      const hp = raw - 0.85 * prevRaw;
      prevRaw = raw;
      lp1 += 0.11 * (hp - lp1);
      lp2 += 0.14 * (lp1 - lp2);

      // Soft heel strike + lighter toe roll
      const heelEnv = Math.exp(-t * 42) * (1 - Math.exp(-t / 0.004));
      const toeT = Math.max(0, t - 0.045);
      const toeEnv = t > 0.045 ? Math.exp(-toeT * 32) * (1 - Math.exp(-toeT / 0.008)) : 0;

      const thud = Math.sin(2 * Math.PI * step.toneHz * t) * Math.exp(-t * 36) * 0.48;
      const scuff = lp2 * (heelEnv * 1.1 + toeEnv * 0.65) * 1.8;

      samples[startIdx + j] += step.gain * (thud + scuff);
    }
  }

  // Smooth loop boundary so footsteps.wav loops without clicks.
  applyEdgeFade(samples, Math.round(0.015 * sampleRate), Math.round(0.025 * sampleRate));
  normalizeToPeakDbfs(samples, FOOTSTEPS_PEAK_DBFS);
  return encodeWavPcm16(samples, sampleRate);
}

export function generateAllSfxBuffers(sampleRate = SAMPLE_RATE) {
  return {
    chime: {
      filename: "chime.wav",
      buffer: generateChime(sampleRate),
      durationMs: Math.round(0.45 * 1000),
    },
    bell: {
      filename: "bell.wav",
      buffer: generateBell(sampleRate),
      durationMs: Math.round(1.2 * 1000),
    },
    footsteps: {
      filename: "footsteps.wav",
      buffer: generateFootsteps(sampleRate),
      durationMs: Math.round(2.0 * 1000),
    },
  };
}

export async function writeSfxFiles(outDir, { sampleRate = SAMPLE_RATE, relativePrefix = "sfx" } = {}) {
  await mkdir(outDir, { recursive: true });
  const generated = generateAllSfxBuffers(sampleRate);
  const result = {};

  for (const [key, entry] of Object.entries(generated)) {
    const absolutePath = path.join(outDir, entry.filename);
    await writeFile(absolutePath, entry.buffer);
    const sha256 = createHash("sha256").update(entry.buffer).digest("hex");
    result[key] = {
      file: `${relativePrefix}/${entry.filename}`,
      absolutePath,
      durationMs: entry.durationMs,
      sha256,
      bytes: entry.buffer.length,
    };
  }

  return result;
}

const __filename = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const outIdx = process.argv.indexOf("--out");
  const outDir = outIdx !== -1 && process.argv[outIdx + 1]
    ? process.argv[outIdx + 1]
    : path.resolve(path.dirname(__filename), "..", "sfx");
  writeSfxFiles(outDir).then(
    (res) => {
      for (const [name, info] of Object.entries(res)) {
        console.log(`Generated ${name}: ${info.absolutePath} (${info.durationMs} ms, ${info.bytes} bytes)`);
      }
    },
    (err) => {
      console.error(err?.message || "Failed to generate SFX");
      process.exit(1);
    },
  );
}
