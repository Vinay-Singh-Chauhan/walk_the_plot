#!/usr/bin/env node
/**
 * Single-command Walk the Plot content-pack builder (Card F2).
 * Pure Node 22+ ESM with zero external npm dependencies.
 *
 * Supports any of the 12+ languages via the script JSON (`language`) or `--lang`.
 * Generates:
 *   - <out>/<packId>-<lang>/v<version>/pack.json (full Case 1)
 *   - <out>/<packId>-demo-<lang>/v<version>/pack.json (90s desk demo cut)
 *   - audio/*.mp3, sfx/{chime,bell,footsteps}.wav
 *   - meta.json (separate sibling metadata — never inside pack.json)
 *   - approvals.md (clip-by-clip review checklist)
 *
 * Usage:
 *   node story/tools/build-pack.mjs --speaker ishita_enhi_companion --dry-run
 *   node story/tools/build-pack.mjs --lang hi --pack-id gayab-ghanti --version 1 --speaker ishita_enhi_companion --copy-to app/public/packs
 */

import { cp, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  COST_PER_1K_CHARS_INR,
  DEFAULT_AUDIO_CODEC,
  DEFAULT_BASE_URL,
  DEFAULT_MODEL,
  DEFAULT_SAMPLE_RATE,
  DEFAULT_SCRIPT_PATH,
  DEFAULT_TIMEOUT_MS,
  flattenScriptLines,
  loadEnvVars,
  redactSecret,
  sanitizeFilenameSegment,
  synthesizeLine,
  validateScript,
} from "./tts.mjs";
import {
  estimateSpeechDurationMs,
  parseAudioDurationMs,
  sha256Hex,
} from "./mp3-duration.mjs";
import { generateAllSfxBuffers, writeSfxFiles } from "./sfx.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORY_DIR = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(STORY_DIR, "..");

export const DEFAULT_OUT_DIR = path.join(STORY_DIR, "packs");
export const DEFAULT_TARA_SPEAKER = "ishita_enhi_companion";
const CLUE_KEYS = ["POTHOLE", "GARBAGE", "STREETLIGHT", "CLEAR"];

/** Maps short language codes to Sarvam / BCP 47 region tags. */
export const LANGUAGE_TAG_MAP = Object.freeze({
  as: "as-IN",
  bn: "bn-IN",
  en: "en-IN",
  gu: "gu-IN",
  hi: "hi-IN",
  kn: "kn-IN",
  ml: "ml-IN",
  mr: "mr-IN",
  od: "od-IN",
  or: "od-IN",
  pa: "pa-IN",
  ta: "ta-IN",
  te: "te-IN",
  ur: "ur-IN",
});

/** Resolves BCP 47 language code and short slug from `--lang` or script JSON. */
export function resolveLanguage(cliLang, scriptLang) {
  const raw = (cliLang || scriptLang || "").trim();
  if (!raw) {
    throw new Error("Missing language: provide --lang <code> or set \"language\" in the script JSON");
  }
  if (/^[a-z]{2,3}-[A-Z]{2}$/.test(raw)) {
    return { languageCode: raw, langSlug: raw.split("-")[0].toLowerCase() };
  }
  const lower = raw.toLowerCase();
  if (LANGUAGE_TAG_MAP[lower]) {
    return { languageCode: LANGUAGE_TAG_MAP[lower], langSlug: lower === "or" ? "od" : lower };
  }
  if (/^[a-z]{2,3}$/.test(lower)) {
    return { languageCode: lower, langSlug: lower };
  }
  throw new Error(`Invalid language tag: "${raw}"`);
}

/** Derives canonical full and demo pack IDs from `--pack-id` or `script.packId`. */
export function resolvePackIds(cliPackId, scriptPackId, langSlug) {
  let base = (cliPackId || scriptPackId || "story-pack").trim().toLowerCase();
  const suffix = `-${langSlug}`;
  if (cliPackId && base.endsWith(suffix)) {
    base = base.slice(0, -suffix.length);
  } else if (!cliPackId && base.endsWith(suffix)) {
    base = base.slice(0, -suffix.length);
  }
  const fullPackId = `${base}-${langSlug}`;
  const demoPackId = `${base}-demo-${langSlug}`;
  return { basePackId: base, fullPackId, demoPackId };
}

function clipFilename(id) {
  return `${sanitizeFilenameSegment(id)}.mp3`;
}

function clipRelPath(id) {
  return `audio/${clipFilename(id)}`;
}

function toAudioEntry(line, meta) {
  return {
    file: clipRelPath(line.id),
    caption: line.caption,
    durationMs: meta.durationMs,
    sha256: meta.sha256,
  };
}

function toSfxEntry(sfxMeta) {
  return {
    file: sfxMeta.file,
    durationMs: sfxMeta.durationMs,
    sha256: sfxMeta.sha256,
  };
}

/** Builds schema-strict full Case 1 pack object. */
export function assembleFullPack({
  packId,
  version,
  languageCode,
  script,
  clipMeta,
  sfxMeta,
}) {
  const beats = script.beats.map((beat) => {
    const audio = toAudioEntry(beat, clipMeta.get(beat.id));
    if (beat.type === "ENDING") {
      return { id: beat.id, type: "ENDING", audio };
    }
    if (beat.type === "QUESTION") {
      const clues = {};
      const scriptClues = script.clues?.[beat.id] || {};
      for (const key of CLUE_KEYS) {
        clues[key] = (scriptClues[key] || []).map((v) => toAudioEntry(v, clipMeta.get(v.id)));
      }
      return {
        id: beat.id,
        type: "QUESTION",
        audio,
        next: beat.next,
        question: beat.caption,
        clues,
      };
    }
    return {
      id: beat.id,
      type: "NARRATION",
      audio,
      next: beat.next,
    };
  });

  const lines = buildLinesSection(script, clipMeta);
  const sfx = buildSfxSection(sfxMeta);

  return {
    packId,
    version,
    title: script.title || packId,
    language: languageCode,
    mode: "STREET_STORY",
    evaluator: script.evaluator || "STREET",
    firstBeat: beats[0].id,
    beats,
    lines,
    sfx,
  };
}

/** Builds schema-strict 90-second desk demo pack object. */
export function assembleDemoPack({
  packId,
  version,
  languageCode,
  script,
  clipMeta,
  sfxMeta,
}) {
  const demoLines = script.demoCut?.lines || [];
  const demoIntro = demoLines.find((l) => l.id === "demo_intro");
  const demoReveal = demoLines.find((l) => l.id === "demo_reveal");
  const demoHook = demoLines.find((l) => l.id === "demo_hook");
  const q1 = script.beats.find((b) => b.id === "Q1");

  if (!demoIntro || !demoReveal || !demoHook || !q1) {
    throw new Error("Script is missing required demoCut lines (demo_intro, demo_reveal, demo_hook) or beat Q1");
  }

  const q1Clues = {};
  for (const key of CLUE_KEYS) {
    const firstVariant = script.clues?.Q1?.[key]?.[0];
    if (!firstVariant) {
      throw new Error(`Script is missing Q1/${key} first clue variant required for demo cut`);
    }
    q1Clues[key] = [toAudioEntry(firstVariant, clipMeta.get(firstVariant.id))];
  }

  const beats = [
    {
      id: demoIntro.id,
      type: "NARRATION",
      audio: toAudioEntry(demoIntro, clipMeta.get(demoIntro.id)),
      next: "Q1",
    },
    {
      id: q1.id,
      type: "QUESTION",
      audio: toAudioEntry(q1, clipMeta.get(q1.id)),
      next: demoReveal.id,
      question: q1.caption,
      clues: q1Clues,
    },
    {
      id: demoReveal.id,
      type: "NARRATION",
      audio: toAudioEntry(demoReveal, clipMeta.get(demoReveal.id)),
      next: demoHook.id,
    },
    {
      id: demoHook.id,
      type: "ENDING",
      audio: toAudioEntry(demoHook, clipMeta.get(demoHook.id)),
    },
  ];

  const lines = buildLinesSection(script, clipMeta);
  const sfx = buildSfxSection(sfxMeta);

  return {
    packId,
    version,
    title: `${script.title || packId} (Demo)`,
    language: languageCode,
    mode: "STREET_STORY",
    evaluator: script.evaluator || "STREET",
    firstBeat: demoIntro.id,
    beats,
    lines,
    sfx,
  };
}

function buildLinesSection(script, clipMeta) {
  const mapList = (items) =>
    (items || []).map((item) => toAudioEntry(item, clipMeta.get(item.id)));
  return {
    stop: mapList(script.stopLines),
    thinking: mapList(script.thinkingFillers),
    safety: mapList(script.safety),
    retry: mapList(script.retries),
    tapPrompt: mapList(script.tapConfirmations),
  };
}

function buildSfxSection(sfxMeta) {
  return {
    chime: toSfxEntry(sfxMeta.chime),
    bell: toSfxEntry(sfxMeta.bell),
    footsteps: toSfxEntry(sfxMeta.footsteps),
  };
}

function formatApprovalsMarkdown({ packId, version, languageCode, speaker, model, entries, reusedIds = new Set() }) {
  const lines = [
    `# Clip Approvals — ${packId} v${version}`,
    "",
    `- Language: \`${languageCode}\``,
    `- Speaker: \`${speaker}\``,
    `- Model: \`${model}\``,
    `- Total clips: ${entries.length}`,
    "- Reviewer: _PENDING_",
    "- Date: _PENDING_",
    "",
    "| Approved | File | Group | Duration (ms) | Notes | Caption |",
    "| --- | --- | --- | ---: | --- | --- |",
  ];

  for (const entry of entries) {
    const note = reusedIds.has(entry.id) ? "reused from full pack" : "";
    const safeCaption = String(entry.caption).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
    lines.push(
      `| [ ] | \`${entry.file}\` | ${entry.group} | ${entry.durationMs} | ${note} | ${safeCaption} |`,
    );
  }

  lines.push("");
  return lines.join("\n");
}

function collectDemoClipIds(script) {
  const ids = new Set(["demo_intro", "demo_reveal", "demo_hook", "Q1"]);
  for (const key of CLUE_KEYS) {
    const first = script.clues?.Q1?.[key]?.[0];
    if (first) ids.add(first.id);
  }
  for (const item of script.stopLines || []) ids.add(item.id);
  for (const item of script.thinkingFillers || []) ids.add(item.id);
  for (const item of script.safety || []) ids.add(item.id);
  for (const item of script.retries || []) ids.add(item.id);
  for (const item of script.tapConfirmations || []) ids.add(item.id);
  return ids;
}

async function loadContractValidator(repoRoot) {
  const validatorPath = path.join(repoRoot, "contracts", "tools", "validate-pack.mjs");
  if (!existsSync(validatorPath)) return null;
  try {
    const mod = await import(pathToFileURL(validatorPath).href);
    return typeof mod.validatePack === "function" ? mod.validatePack : null;
  } catch {
    return null;
  }
}

async function buildDryRunSfxMeta() {
  const buffers = generateAllSfxBuffers();
  const meta = {};
  for (const [key, entry] of Object.entries(buffers)) {
    meta[key] = {
      file: `sfx/${entry.filename}`,
      durationMs: parseAudioDurationMs(entry.buffer, entry.filename),
      sha256: sha256Hex(entry.buffer),
      bytes: entry.buffer.length,
    };
  }
  return meta;
}

async function readExistingClipMeta(filePath, filename) {
  if (!existsSync(filePath)) return null;
  const info = await stat(filePath);
  if (!info.isFile() || info.size === 0) return null;
  const buf = await readFile(filePath);
  return {
    durationMs: parseAudioDurationMs(buf, filename),
    sha256: sha256Hex(buf),
    bytes: buf.length,
    skipped: true,
  };
}

export async function copyPackDir(srcDir, dstDir) {
  await mkdir(dstDir, { recursive: true });
  await cp(srcDir, dstDir, { recursive: true, force: true });
}

export function parseArgs(argv) {
  const opts = {
    lang: null,
    packId: null,
    version: null,
    speaker: null,
    scriptPath: DEFAULT_SCRIPT_PATH,
    outDir: DEFAULT_OUT_DIR,
    copyTo: null,
    dryRun: false,
    skipExisting: false,
    baseUrl: null,
    pace: null,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--lang") {
      opts.lang = argv[++i];
      if (!opts.lang) throw new Error("--lang requires a language code (e.g. hi, ta, hi-IN)");
    } else if (arg === "--pack-id") {
      opts.packId = argv[++i];
      if (!opts.packId) throw new Error("--pack-id requires a pack slug");
    } else if (arg === "--version") {
      const v = Number(argv[++i]);
      if (!Number.isInteger(v) || v < 1) throw new Error("--version must be a positive integer");
      opts.version = v;
    } else if (arg === "--speaker") {
      opts.speaker = argv[++i];
      if (!opts.speaker) throw new Error("--speaker requires a Bulbul speaker ID");
    } else if (arg === "--script") {
      opts.scriptPath = argv[++i];
      if (!opts.scriptPath) throw new Error("--script requires a JSON path");
    } else if (arg === "--out") {
      opts.outDir = argv[++i];
      if (!opts.outDir) throw new Error("--out requires a directory path");
    } else if (arg === "--copy-to") {
      opts.copyTo = argv[++i];
      if (!opts.copyTo) throw new Error("--copy-to requires a directory path");
    } else if (arg === "--base-url") {
      opts.baseUrl = argv[++i];
      if (!opts.baseUrl) throw new Error("--base-url requires a URL");
    } else if (arg === "--pace") {
      const p = Number(argv[++i]);
      if (!Number.isFinite(p) || p < 0.5 || p > 2.0) throw new Error("--pace must be between 0.5 and 2.0");
      opts.pace = p;
    } else if (arg === "--timeout-ms") {
      const t = Number(argv[++i]);
      if (!Number.isInteger(t) || t < 50) throw new Error("--timeout-ms must be an integer >= 50");
      opts.timeoutMs = t;
    } else if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--skip-existing") {
      opts.skipExisting = true;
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
    "  node story/tools/build-pack.mjs [options]",
    "",
    "Options:",
    "  --lang <code>        Language code or BCP 47 tag (defaults to script JSON language)",
    "  --pack-id <slug>     Base pack ID (e.g. gayab-ghanti -> gayab-ghanti-hi & gayab-ghanti-demo-hi)",
    "  --version <int>      Pack version >= 1 (default: script.version or 1)",
    "  --speaker <id>       Bulbul v4-flash speaker ID (default: TARA_SPEAKER or ishita_enhi_companion)",
    "  --script <path>      Script JSON path (default: story/script/gayab-ghanti.lines.json)",
    "  --out <dir>          Output root directory (default: story/packs)",
    "  --copy-to <dir>      Copy built full + demo packs to another dir (e.g. app/public/packs)",
    "  --pace <num>         Speech pace 0.5..2.0 (default: script.defaultPace or 1.0)",
    "  --skip-existing      Reuse existing non-empty MP3 files instead of calling Sarvam",
    "  --dry-run            Validate script, estimate cost, check schema; zero API calls",
    "  --base-url <url>     Override Sarvam API base URL (for tests)",
  ].join("\n");
}

export async function main(argv = process.argv.slice(2), deps = {}) {
  const logger = deps.logger || console.log;
  const errorLogger = deps.errorLogger || console.error;
  const fetchImpl = deps.fetchImpl || globalThis.fetch;
  const repoRoot = deps.repoRoot || REPO_ROOT;

  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    errorLogger(err.message);
    errorLogger(formatUsage());
    return 1;
  }

  if (opts.help) {
    logger(formatUsage());
    return 0;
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

  const { languageCode, langSlug } = resolveLanguage(opts.lang, script.language);
  const { fullPackId, demoPackId } = resolvePackIds(opts.packId, script.packId, langSlug);
  const version = opts.version ?? (Number.isInteger(script.version) ? script.version : 1);
  const pace = opts.pace ?? Number(script.defaultPace ?? 1.0);
  const model = script.model || DEFAULT_MODEL;
  const costPer1k = Number(script.costPer1kCharsInr ?? COST_PER_1K_CHARS_INR);

  const envVars = await loadEnvVars(repoRoot, deps.env || process.env);
  const speaker = opts.speaker || envVars.TARA_SPEAKER || DEFAULT_TARA_SPEAKER;
  const baseUrl = opts.baseUrl || envVars.SARVAM_BASE_URL || DEFAULT_BASE_URL;

  const allLines = flattenScriptLines(script);
  const demoOnlyIds = new Set((script.demoCut?.lines || []).map((l) => l.id));
  const fullLines = allLines.filter((l) => !demoOnlyIds.has(l.id));
  const totalChars = allLines.reduce((sum, l) => sum + l.ttsText.length, 0);
  const estimatedCostInr = Number(((totalChars / 1000) * costPer1k).toFixed(2));

  const fullPackDir = path.join(opts.outDir, fullPackId, `v${version}`);
  const demoPackDir = path.join(opts.outDir, demoPackId, `v${version}`);

  logger(
    `Pack plan: full=${fullPackId}/v${version} (${fullLines.length} clips) + demo=${demoPackId}/v${version} (${demoOnlyIds.size} unique + reused Q1/clues/lines)`,
  );
  logger(
    `Language: ${languageCode} | Speaker: ${speaker} | Model: ${model} | Pace: ${pace} | Total chars: ${totalChars} | Estimated cost: ₹${estimatedCostInr.toFixed(2)} (₹${costPer1k.toFixed(2)}/1k chars)`,
  );

  const clipMeta = new Map();
  let sfxMeta;

  if (opts.dryRun) {
    for (const line of allLines) {
      const dummyHash = sha256Hex(Buffer.from(`dry-run:${languageCode}:${speaker}:${line.id}:${line.ttsText}`));
      clipMeta.set(line.id, {
        durationMs: estimateSpeechDurationMs(line.ttsText, pace),
        sha256: dummyHash,
        bytes: 0,
      });
    }
    sfxMeta = await buildDryRunSfxMeta();

    const fullPack = assembleFullPack({
      packId: fullPackId,
      version,
      languageCode,
      script,
      clipMeta,
      sfxMeta,
    });
    const demoPack = assembleDemoPack({
      packId: demoPackId,
      version,
      languageCode,
      script,
      clipMeta,
      sfxMeta,
    });

    const validatePack = deps.validatePack || (await loadContractValidator(repoRoot));
    if (validatePack) {
      const fullErrors = validatePack(fullPack);
      const demoErrors = validatePack(demoPack);
      if (fullErrors.length || demoErrors.length) {
        for (const e of fullErrors) errorLogger(`FAIL ${fullPackId}: ${e}`);
        for (const e of demoErrors) errorLogger(`FAIL ${demoPackId}: ${e}`);
        return 1;
      }
      logger(`Dry-run schema OK: ${fullPackId} (${fullPack.beats.length} beats), ${demoPackId} (${demoPack.beats.length} beats)`);
    } else {
      logger("Dry-run warning: contracts/tools/validate-pack.mjs unavailable (ajv not installed); skipped schema validation");
    }
    logger(`Dry-run complete: zero API calls made, zero files written.`);
    return 0;
  }

  if (!envVars.SARVAM_API_KEY && !opts.skipExisting) {
    errorLogger("SARVAM_API_KEY is not set. Add it to .env (or environment) and try again.");
    return 1;
  }

  const fullAudioDir = path.join(fullPackDir, "audio");
  const demoAudioDir = path.join(demoPackDir, "audio");
  await mkdir(fullAudioDir, { recursive: true });
  await mkdir(demoAudioDir, { recursive: true });

  // Synthesize or reuse every script line exactly once.
  let apiCalls = 0;
  let skippedCalls = 0;

  for (const line of allLines) {
    const isDemoOnly = demoOnlyIds.has(line.id);
    const targetDir = isDemoOnly ? demoAudioDir : fullAudioDir;
    const filename = clipFilename(line.id);
    const targetPath = path.join(targetDir, filename);

    if (opts.skipExisting) {
      const existing = await readExistingClipMeta(targetPath, filename);
      if (existing) {
        clipMeta.set(line.id, existing);
        skippedCalls += 1;
        logger(`SKIP id=${line.id} durationMs=${existing.durationMs} bytes=${existing.bytes}`);
        continue;
      }
    }

    if (!envVars.SARVAM_API_KEY) {
      errorLogger(`SARVAM_API_KEY is not set and missing clip ${line.id}.`);
      return 1;
    }

    try {
      const res = await synthesizeLine({
        beatId: line.id,
        text: line.ttsText,
        speaker,
        apiKey: envVars.SARVAM_API_KEY,
        languageCode,
        model,
        baseUrl,
        pace,
        speechSampleRate: DEFAULT_SAMPLE_RATE,
        outputAudioCodec: DEFAULT_AUDIO_CODEC,
        outDir: targetDir,
        outputFilename: filename,
        timeoutMs: opts.timeoutMs,
        fetchImpl,
      });
      const buf = await readFile(res.outputPath);
      const durationMs = parseAudioDurationMs(buf, filename);
      const sha256 = sha256Hex(buf);
      clipMeta.set(line.id, { durationMs, sha256, bytes: buf.length, skipped: false });
      apiCalls += 1;
      logger(
        `OK id=${line.id} request_id=${res.requestId} bytes=${buf.length} durationMs=${durationMs}`,
      );
    } catch (err) {
      errorLogger(redactSecret(err.message, envVars.SARVAM_API_KEY));
      return 1;
    }
  }

  // Copy shared clips (Q1, q1_*_1, lines) into demo pack so it is self-contained.
  const demoIds = collectDemoClipIds(script);
  const reusedInDemoIds = new Set();
  for (const id of demoIds) {
    if (demoOnlyIds.has(id)) continue;
    const filename = clipFilename(id);
    await cp(path.join(fullAudioDir, filename), path.join(demoAudioDir, filename), { force: true });
    reusedInDemoIds.add(id);
  }

  // Generate deterministic subtle WAV SFX for both packs.
  sfxMeta = await writeSfxFiles(path.join(fullPackDir, "sfx"));
  await writeSfxFiles(path.join(demoPackDir, "sfx"));

  // Assemble schema-strict pack.json objects.
  const fullPack = assembleFullPack({
    packId: fullPackId,
    version,
    languageCode,
    script,
    clipMeta,
    sfxMeta,
  });
  const demoPack = assembleDemoPack({
    packId: demoPackId,
    version,
    languageCode,
    script,
    clipMeta,
    sfxMeta,
  });

  // Validate before declaring success.
  const validatePack = deps.validatePack || (await loadContractValidator(repoRoot));
  if (validatePack) {
    const fullErrors = validatePack(fullPack);
    const demoErrors = validatePack(demoPack);
    if (fullErrors.length || demoErrors.length) {
      for (const e of fullErrors) errorLogger(`FAIL ${fullPackId}: ${e}`);
      for (const e of demoErrors) errorLogger(`FAIL ${demoPackId}: ${e}`);
      return 1;
    }
  }

  const generatedAt = new Date().toISOString();

  await writeFile(path.join(fullPackDir, "pack.json"), `${JSON.stringify(fullPack, null, 2)}\n`, "utf8");
  await writeFile(path.join(demoPackDir, "pack.json"), `${JSON.stringify(demoPack, null, 2)}\n`, "utf8");

  const fullMeta = {
    packId: fullPackId,
    version,
    language: languageCode,
    speaker,
    model,
    pace,
    sampleRate: DEFAULT_SAMPLE_RATE,
    codec: DEFAULT_AUDIO_CODEC,
    totalChars,
    totalClips: fullLines.length,
    estimatedCostInr,
    generatedAt,
  };
  const demoMeta = {
    packId: demoPackId,
    version,
    language: languageCode,
    speaker,
    model,
    pace,
    sampleRate: DEFAULT_SAMPLE_RATE,
    codec: DEFAULT_AUDIO_CODEC,
    totalChars: allLines.filter((l) => demoIds.has(l.id)).reduce((s, l) => s + l.ttsText.length, 0),
    totalClips: demoIds.size,
    estimatedCostInr,
    sourceFullPack: `${fullPackId}/v${version}`,
    generatedAt,
  };

  await writeFile(path.join(fullPackDir, "meta.json"), `${JSON.stringify(fullMeta, null, 2)}\n`, "utf8");
  await writeFile(path.join(demoPackDir, "meta.json"), `${JSON.stringify(demoMeta, null, 2)}\n`, "utf8");

  const fullApprovals = formatApprovalsMarkdown({
    packId: fullPackId,
    version,
    languageCode,
    speaker,
    model,
    entries: fullLines.map((l) => ({
      id: l.id,
      file: clipRelPath(l.id),
      group: l.group,
      durationMs: clipMeta.get(l.id).durationMs,
      caption: l.caption,
    })),
  });
  const demoApprovals = formatApprovalsMarkdown({
    packId: demoPackId,
    version,
    languageCode,
    speaker,
    model,
    entries: allLines
      .filter((l) => demoIds.has(l.id))
      .map((l) => ({
        id: l.id,
        file: clipRelPath(l.id),
        group: l.group,
        durationMs: clipMeta.get(l.id).durationMs,
        caption: l.caption,
      })),
    reusedIds: reusedInDemoIds,
  });

  await writeFile(path.join(fullPackDir, "approvals.md"), fullApprovals, "utf8");
  await writeFile(path.join(demoPackDir, "approvals.md"), demoApprovals, "utf8");

  if (opts.copyTo) {
    await copyPackDir(fullPackDir, path.join(opts.copyTo, fullPackId, `v${version}`));
    await copyPackDir(demoPackDir, path.join(opts.copyTo, demoPackId, `v${version}`));
    logger(`Copied both packs to ${opts.copyTo}`);
  }

  logger(
    `DONE full=${path.join(fullPackDir, "pack.json")} demo=${path.join(demoPackDir, "pack.json")} apiCalls=${apiCalls} skipped=${skippedCalls}`,
  );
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
