#!/usr/bin/env node
/**
 * Sarvam Bulbul v4-flash CLI helper for Walk the Plot (Card F1).
 * Pure Node 22+ ESM with zero external dependencies.
 *
 * Usage:
 *   node story/tools/tts.mjs --sample B1
 *   node story/tools/tts.mjs --sample B1 --dry-run
 *   node story/tools/tts.mjs --beat B1 --speakers ishita_enhi_companion
 *   node story/tools/tts.mjs --sample B1 --speakers id1,id2,id3
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORY_DIR = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(STORY_DIR, "..");

export const DEFAULT_SCRIPT_PATH = path.join(STORY_DIR, "script", "gayab-ghanti.lines.json");
export const DEFAULT_SAMPLES_DIR = path.join(STORY_DIR, "samples");
export const DEFAULT_BASE_URL = "https://api.sarvam.ai";
export const DEFAULT_MODEL = "bulbul:v4-flash";
export const DEFAULT_LANGUAGE_CODE = "hi-IN";
export const DEFAULT_SAMPLE_RATE = 22050;
export const DEFAULT_AUDIO_CODEC = "mp3";
export const DEFAULT_PACE = 1.0;
export const DEFAULT_TIMEOUT_MS = 20_000;
export const MAX_TEXT_CHARS = 2500;
export const MAX_WORDS_PER_SENTENCE = 14; // strictly under 15 words
export const COST_PER_1K_CHARS_INR = 2.0;

// Verified female Bulbul v4-flash persona IDs from docs.sarvam.ai
export const DEFAULT_SPEAKERS = Object.freeze([
  "ishita_enhi_companion",
  "simran_hi_conversation",
  "aparna_hi_customer",
]);

export function parseEnvText(envText) {
  const result = {};
  for (const rawLine of envText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

export async function loadEnvVars(repoRoot = REPO_ROOT, env = process.env) {
  const fileEnv = {};
  const envPath = path.join(repoRoot, ".env");
  if (existsSync(envPath)) {
    const content = await readFile(envPath, "utf8");
    Object.assign(fileEnv, parseEnvText(content));
  }
  return {
    SARVAM_API_KEY: env.SARVAM_API_KEY || fileEnv.SARVAM_API_KEY || "",
    SARVAM_BASE_URL: env.SARVAM_BASE_URL || fileEnv.SARVAM_BASE_URL || DEFAULT_BASE_URL,
    TARA_SPEAKER: env.TARA_SPEAKER || fileEnv.TARA_SPEAKER || "",
  };
}

export function redactSecret(message, secret) {
  const text = String(message ?? "");
  if (!secret || secret.length < 4) return text;
  return text.split(secret).join("[REDACTED]");
}

export function splitSentences(text) {
  return String(text ?? "")
    .split(/[.!?।॥]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function countWords(sentence) {
  return String(sentence ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function flattenScriptLines(script) {
  const lines = [];
  const pushLine = (entry, group) => {
    lines.push({
      id: entry.id,
      group,
      type: entry.type || group.toUpperCase(),
      caption: entry.caption,
      ttsText: entry.ttsText,
    });
  };

  for (const beat of script.beats || []) {
    pushLine(beat, beat.type === "QUESTION" ? "question" : "beat");
  }

  for (const [questionId, clueMap] of Object.entries(script.clues || {})) {
    for (const [clueKey, variants] of Object.entries(clueMap || {})) {
      for (const variant of variants || []) {
        pushLine(variant, `clue:${questionId}:${clueKey}`);
      }
    }
  }

  for (const item of script.stopLines || []) pushLine(item, "stop");
  for (const item of script.thinkingFillers || []) pushLine(item, "filler");
  for (const item of script.safety || []) pushLine(item, "safety");
  for (const item of script.retries || []) pushLine(item, "retry");
  for (const item of script.tapConfirmations || []) pushLine(item, "tap");
  for (const item of script.utility || []) pushLine(item, "utility");
  for (const item of script.demoCut?.lines || []) pushLine(item, "demo");

  return lines;
}

export function validateScript(script) {
  const errors = [];
  const lines = flattenScriptLines(script);
  const seenIds = new Set();

  for (const line of lines) {
    if (!line.id || typeof line.id !== "string") {
      errors.push(`Line missing valid id in group ${line.group}`);
      continue;
    }
    if (seenIds.has(line.id)) {
      errors.push(`Duplicate line id: ${line.id}`);
    }
    seenIds.add(line.id);

    for (const field of ["caption", "ttsText"]) {
      const value = line[field];
      if (!value || typeof value !== "string" || !value.trim()) {
        errors.push(`${line.id}: missing ${field}`);
        continue;
      }
      if (value.length > MAX_TEXT_CHARS) {
        errors.push(
          `${line.id}: ${field} exceeds ${MAX_TEXT_CHARS} chars (${value.length})`,
        );
      }
      for (const sentence of splitSentences(value)) {
        const wc = countWords(sentence);
        if (wc > MAX_WORDS_PER_SENTENCE) {
          errors.push(
            `${line.id}: ${field} sentence has ${wc} words (max ${MAX_WORDS_PER_SENTENCE}): "${sentence}"`,
          );
        }
      }
    }
  }

  const requiredBeats = ["B1", "B2", "Q1", "B3", "Q2", "B4", "Q3", "B5", "B6", "B7"];
  for (const id of requiredBeats) {
    if (!seenIds.has(id)) {
      errors.push(`Missing required beat/question: ${id}`);
    }
  }

  const requiredClueKeys = ["POTHOLE", "GARBAGE", "STREETLIGHT", "CLEAR"];
  let clueCount = 0;
  for (const qId of ["Q1", "Q2", "Q3"]) {
    const clueMap = script.clues?.[qId];
    if (!clueMap) {
      errors.push(`Missing clues map for ${qId}`);
      continue;
    }
    for (const key of requiredClueKeys) {
      const variants = clueMap[key] || [];
      if (variants.length < 3) {
        errors.push(`Clue ${qId}/${key} has ${variants.length} variants (need >= 3)`);
      }
      clueCount += variants.length;
    }
  }

  const stopCount = (script.stopLines || []).length;
  if (stopCount < 5) {
    errors.push(`stopLines has ${stopCount} entries (need >= 5)`);
  }
  const fillerCount = (script.thinkingFillers || []).length;
  if (fillerCount < 4) {
    errors.push(`thinkingFillers has ${fillerCount} entries (need >= 4)`);
  }
  if ((script.safety || []).length < 2) {
    errors.push("safety needs at least 2 entries (traffic warning + confirmation)");
  }
  if ((script.retries || []).length < 2) {
    errors.push("retries needs at least 2 entries (unclear retry + tap fallback)");
  }

  const totalChars = lines.reduce((sum, l) => sum + (l.ttsText?.length || 0), 0);
  const totalCaptionChars = lines.reduce((sum, l) => sum + (l.caption?.length || 0), 0);
  const costPer1k = Number(script.costPer1kCharsInr ?? COST_PER_1K_CHARS_INR);

  return {
    ok: errors.length === 0,
    errors,
    lineCount: lines.length,
    clueCount,
    stopCount,
    fillerCount,
    totalChars,
    totalCaptionChars,
    estimatedFullCostInr: (totalChars / 1000) * costPer1k,
    lines,
  };
}

export function buildTtsPayload({
  text,
  speaker,
  languageCode = DEFAULT_LANGUAGE_CODE,
  model = DEFAULT_MODEL,
  pace = DEFAULT_PACE,
  speechSampleRate = DEFAULT_SAMPLE_RATE,
  outputAudioCodec = DEFAULT_AUDIO_CODEC,
  enablePreprocessing = true,
}) {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("TTS text must be a non-empty string");
  }
  if (text.length > MAX_TEXT_CHARS) {
    throw new Error(
      `TTS text length ${text.length} exceeds Bulbul limit of ${MAX_TEXT_CHARS} characters`,
    );
  }
  if (!speaker || typeof speaker !== "string") {
    throw new Error("TTS speaker must be a non-empty string");
  }
  return {
    text,
    language_code: languageCode,
    model,
    speaker,
    pace,
    speech_sample_rate: speechSampleRate,
    output_audio_codec: outputAudioCodec,
    enable_preprocessing: enablePreprocessing,
  };
}

export function sanitizeFilenameSegment(value) {
  return String(value).replace(/[^a-zA-Z0-9_-]/g, "_");
}

export async function synthesizeLine({
  beatId,
  text,
  speaker,
  apiKey,
  languageCode = DEFAULT_LANGUAGE_CODE,
  model = DEFAULT_MODEL,
  baseUrl = DEFAULT_BASE_URL,
  pace = DEFAULT_PACE,
  speechSampleRate = DEFAULT_SAMPLE_RATE,
  outputAudioCodec = DEFAULT_AUDIO_CODEC,
  outDir = DEFAULT_SAMPLES_DIR,
  outputFilename = null,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  fetchImpl = globalThis.fetch,
}) {
  if (!apiKey) {
    throw new Error("Missing SARVAM_API_KEY (set it in process.env or repo .env)");
  }

  const payload = buildTtsPayload({
    text,
    speaker,
    languageCode,
    model,
    pace,
    speechSampleRate,
    outputAudioCodec,
  });
  const endpoint = `${baseUrl.replace(/\/+$/, "")}/text-to-speech`;
  const startedAt = Date.now();
  let response;

  try {
    response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
    const errMsg = redactSecret(
      isTimeout
        ? `TTS request timed out after ${timeoutMs}ms`
        : `TTS network failure: ${err?.message || "unknown"}`,
      apiKey,
    );
    const wrapped = new Error(`${errMsg} (beatId=${beatId}, speaker=${speaker}, durationMs=${durationMs})`);
    wrapped.code = isTimeout ? "TTS_TIMEOUT" : "TTS_NETWORK_ERROR";
    wrapped.status = 0;
    throw wrapped;
  }

  const durationMs = Date.now() - startedAt;
  const headerRequestId = response.headers?.get?.("x-request-id") || "";

  if (!response.ok) {
    // Do NOT include response body text or request text (may echo sensitive data or key).
    const status = response.status;
    const err = new Error(
      `TTS HTTP error ${status} (request_id=${headerRequestId || "none"}, beatId=${beatId}, speaker=${speaker}, durationMs=${durationMs})`,
    );
    err.code = "TTS_HTTP_ERROR";
    err.status = status;
    err.requestId = headerRequestId || null;
    throw err;
  }

  let data;
  try {
    data = await response.json();
  } catch {
    const err = new Error(
      `TTS invalid JSON response (status=${response.status}, beatId=${beatId}, speaker=${speaker}, durationMs=${durationMs})`,
    );
    err.code = "TTS_BAD_RESPONSE";
    err.status = response.status;
    throw err;
  }

  const requestId = data?.request_id || headerRequestId || "unknown";
  const audioBase64 = Array.isArray(data?.audios) ? data.audios[0] : null;
  if (typeof audioBase64 !== "string" || !audioBase64.length) {
    const err = new Error(
      `TTS response missing audios[0] (status=${response.status}, request_id=${requestId}, beatId=${beatId}, speaker=${speaker}, durationMs=${durationMs})`,
    );
    err.code = "TTS_MISSING_AUDIO";
    err.status = response.status;
    err.requestId = requestId;
    throw err;
  }

  const audioBytes = Buffer.from(audioBase64, "base64");
  if (audioBytes.length === 0) {
    const err = new Error(
      `TTS decoded empty audio buffer (request_id=${requestId}, beatId=${beatId}, speaker=${speaker})`,
    );
    err.code = "TTS_EMPTY_AUDIO";
    err.requestId = requestId;
    throw err;
  }

  await mkdir(outDir, { recursive: true });
  const fileName =
    outputFilename ||
    `${sanitizeFilenameSegment(beatId)}-${sanitizeFilenameSegment(speaker)}.mp3`;
  const outputPath = path.join(outDir, fileName);
  await writeFile(outputPath, audioBytes);

  return {
    status: response.status,
    requestId,
    beatId,
    speaker,
    bytes: audioBytes.length,
    durationMs,
    outputPath,
  };
}

export function parseArgs(argv) {
  const opts = {
    mode: null, // "sample" | "beat"
    beatId: null,
    speakers: null,
    dryRun: false,
    outDir: DEFAULT_SAMPLES_DIR,
    scriptPath: DEFAULT_SCRIPT_PATH,
    baseUrl: null,
    pace: DEFAULT_PACE,
    timeoutMs: DEFAULT_TIMEOUT_MS,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--sample") {
      opts.mode = "sample";
      opts.beatId = argv[++i];
      if (!opts.beatId) throw new Error("--sample requires a beat ID (e.g. --sample B1)");
    } else if (arg === "--beat") {
      opts.mode = "beat";
      opts.beatId = argv[++i];
      if (!opts.beatId) throw new Error("--beat requires a beat ID (e.g. --beat B1)");
    } else if (arg === "--speakers") {
      const raw = argv[++i];
      if (!raw) throw new Error("--speakers requires a comma-separated list of speaker IDs");
      opts.speakers = raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (opts.speakers.length === 0) {
        throw new Error("--speakers must contain at least one speaker ID");
      }
    } else if (arg === "--out") {
      opts.outDir = argv[++i];
      if (!opts.outDir) throw new Error("--out requires a directory path");
    } else if (arg === "--script") {
      opts.scriptPath = argv[++i];
      if (!opts.scriptPath) throw new Error("--script requires a JSON file path");
    } else if (arg === "--base-url") {
      opts.baseUrl = argv[++i];
      if (!opts.baseUrl) throw new Error("--base-url requires a URL");
    } else if (arg === "--pace") {
      const raw = Number(argv[++i]);
      if (!Number.isFinite(raw) || raw < 0.5 || raw > 2.0) {
        throw new Error("--pace must be a number between 0.5 and 2.0");
      }
      opts.pace = raw;
    } else if (arg === "--help" || arg === "-h") {
      opts.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return opts;
}

function formatUsage() {
  return [
    "Usage:",
    "  node story/tools/tts.mjs --sample <beatId> [--speakers id1,id2,id3] [--dry-run]",
    "  node story/tools/tts.mjs --beat <beatId> [--speakers id1] [--dry-run]",
    "",
    "Options:",
    "  --dry-run            Validate script, check limits, estimate cost, make zero API calls",
    "  --speakers ids       Comma-separated Bulbul v4-flash persona IDs",
    "  --pace num           Speech pace (default 1.0)",
    "  --out dir            Output folder (default story/samples/)",
    "  --script path        Script JSON path (default story/script/gayab-ghanti.lines.json)",
  ].join("\n");
}

export async function main(argv = process.argv.slice(2), deps = {}) {
  const logger = deps.logger || console.log;
  const errorLogger = deps.errorLogger || console.error;
  const fetchImpl = deps.fetchImpl || globalThis.fetch;

  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    errorLogger(err.message);
    errorLogger(formatUsage());
    return 1;
  }

  if (opts.help || (!opts.mode && !opts.dryRun)) {
    logger(formatUsage());
    return opts.help ? 0 : 1;
  }

  const scriptRaw = await readFile(opts.scriptPath, "utf8");
  const script = JSON.parse(scriptRaw);
  const validation = validateScript(script);

  if (!validation.ok) {
    errorLogger(`Script validation failed (${validation.errors.length} issue(s)):`);
    for (const err of validation.errors) {
      errorLogger(`  - ${err}`);
    }
    return 1;
  }

  const targetBeatId = opts.beatId || "B1";
  const targetLine = validation.lines.find((line) => line.id === targetBeatId);
  if (!targetLine) {
    errorLogger(`Beat ID not found in script: ${targetBeatId}`);
    return 1;
  }

  const envVars = await loadEnvVars(deps.repoRoot || REPO_ROOT, deps.env || process.env);
  const speakers =
    opts.speakers ||
    (opts.mode === "beat"
      ? [envVars.TARA_SPEAKER || DEFAULT_SPEAKERS[0]]
      : [...DEFAULT_SPEAKERS]);

  const baseUrl = opts.baseUrl || envVars.SARVAM_BASE_URL || DEFAULT_BASE_URL;
  const costPer1k = Number(script.costPer1kCharsInr ?? COST_PER_1K_CHARS_INR);

  if (opts.dryRun) {
    const requestChars = targetLine.ttsText.length * speakers.length;
    const sampleCostInr = (requestChars / 1000) * costPer1k;
    logger(`Script OK: ${validation.lineCount} lines (${validation.clueCount} clues, ${validation.stopCount} stop lines, ${validation.fillerCount} fillers)`);
    logger(`Max sentence rule: <= ${MAX_WORDS_PER_SENTENCE} words (< 15) — PASSED for all captions and ttsText`);
    logger(`Char limit rule: <= ${MAX_TEXT_CHARS} chars per request — PASSED`);
    logger(`Full pack TTS chars: ${validation.totalChars} (estimated cost: ₹${validation.estimatedFullCostInr.toFixed(2)} at ₹${costPer1k.toFixed(2)}/1k chars)`);
    logger(`Dry-run plan (${opts.mode || "sample"} ${targetBeatId}): ${speakers.length} request(s), ${requestChars} total chars (estimated cost: ₹${sampleCostInr.toFixed(2)})`);
    for (const speaker of speakers) {
      const outName = `${sanitizeFilenameSegment(targetBeatId)}-${sanitizeFilenameSegment(speaker)}.mp3`;
      logger(`  POST ${baseUrl.replace(/\/+$/, "")}/text-to-speech | model=${DEFAULT_MODEL} | lang=${DEFAULT_LANGUAGE_CODE} | speaker=${speaker} | beat=${targetBeatId} | chars=${targetLine.ttsText.length} | codec=${DEFAULT_AUDIO_CODEC} | rate=${DEFAULT_SAMPLE_RATE} | pace=${opts.pace} -> ${path.relative(REPO_ROOT, path.join(opts.outDir, outName))}`);
    }
    return 0;
  }

  if (!envVars.SARVAM_API_KEY) {
    errorLogger("SARVAM_API_KEY is not set. Add it to .env (or environment) and try again.");
    return 1;
  }

  for (const speaker of speakers) {
    try {
      const res = await synthesizeLine({
        beatId: targetBeatId,
        text: targetLine.ttsText,
        speaker,
        apiKey: envVars.SARVAM_API_KEY,
        baseUrl,
        pace: opts.pace,
        outDir: opts.outDir,
        timeoutMs: opts.timeoutMs,
        fetchImpl,
      });
      logger(
        `OK status=${res.status} request_id=${res.requestId} beatId=${res.beatId} speaker=${res.speaker} bytes=${res.bytes} durationMs=${res.durationMs} file=${res.outputPath}`,
      );
    } catch (err) {
      errorLogger(redactSecret(err.message, envVars.SARVAM_API_KEY));
      return 1;
    }
  }

  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().then(
    (code) => process.exit(code),
    (err) => {
      console.error(err?.message || "Unexpected error");
      process.exit(1);
    },
  );
}
