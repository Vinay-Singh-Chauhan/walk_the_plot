#!/usr/bin/env node
/**
 * Builds the packs of every case in every language (S1) from story/script/cases/<language>/.
 *
 *   node story/tools/build-cases.mjs --dry-run              characters, cost and missing texts; no calls
 *   node story/tools/build-cases.mjs --langs ta,te          make the missing clips and write the packs
 *   node story/tools/build-cases.mjs --offline              rebuild packs from cached clips only
 *
 * Clips are cached by voice and text in story/samples/clips (not in git), so nothing is paid for twice.
 * Spending is limited by story/spend.json. Packs go to app/public/packs, and pack.json to the server.
 * Hindi Case 1 (gayab-ghanti-hi v1) was published by build-pack.mjs and is never rewritten here.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { assembleDemoPack, assembleFullPack } from "./build-pack.mjs";
import { LANGUAGES } from "./languages.mjs";
import { estimateSpeechDurationMs, parseAudioDurationMs, sha256Hex } from "./mp3-duration.mjs";
import { generateAllSfxBuffers, writeSfxFiles } from "./sfx.mjs";
import { openLedger } from "./spend.mjs";
import { COST_PER_1K_CHARS_INR, DEFAULT_BASE_URL, DEFAULT_MODEL, loadEnvVars, synthesizeLine } from "./tts.mjs";

const STORY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO = path.resolve(STORY, "..");
const CASES_DIR = path.join(STORY, "script", "cases");
const CLIPS = path.join(STORY, "samples", "clips");
const APP_PACKS = path.join(REPO, "app", "public", "packs");
const SERVER_PACKS = path.join(REPO, "server", "src", "main", "resources", "packs");
const VERSION = 1;
const PUBLISHED = new Set(["gayab-ghanti-hi"]);
/** Speech stays clear at 48 kbit/s mono, and a pack is under half the size. */
const BITRATE = "48k";
const PARALLEL = 6;
const CLUES = ["POTHOLE", "GARBAGE", "STREETLIGHT", "CLEAR"];
const FLOW = ["B1", "B2", "Q1", "B3", "Q2", "B4", "Q3", "B5", "B6", "B7"];

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

/** Joins a case and the shared lines into the script shape that build-pack.mjs assembles. */
export function composeScript(caseId, { title, lines }, shared, captions = {}) {
  const all = { ...shared.lines, ...lines };
  const line = (id) => {
    if (!all[id]) throw new Error(`${caseId}: missing line ${id}`);
    return { id, ttsText: all[id], caption: captions[id] ?? all[id] };
  };
  const group = (prefix) => Object.keys(shared.lines).filter((id) => id.startsWith(prefix)).map(line);
  return {
    title,
    evaluator: "STREET",
    beats: FLOW.map((id, index) => ({
      ...line(id),
      type: id === "B7" ? "ENDING" : id.startsWith("Q") ? "QUESTION" : "NARRATION",
      next: FLOW[index + 1],
    })),
    clues: Object.fromEntries(
      ["Q1", "Q2", "Q3"].map((q) => [
        q,
        Object.fromEntries(
          CLUES.map((clue) => {
            const prefix = `${q.toLowerCase()}_${clue.toLowerCase()}_`;
            return [clue, Object.keys(lines).filter((id) => id.startsWith(prefix)).map(line)];
          }),
        ),
      ]),
    ),
    stopLines: group("stop_"),
    thinkingFillers: group("filler_"),
    safety: group("safety_"),
    retries: ["retry_1", "retry_2", "needs_tap_1"].map(line),
    tapConfirmations: ["tap_pothole", "tap_garbage", "tap_streetlight", "tap_clear"].map(line),
    utility: [line("end_early")],
    ...(lines.demo_intro ? { demoCut: { lines: ["demo_intro", "demo_reveal", "demo_hook"].map(line) } } : {}),
  };
}

export function clipKey(speaker, text) {
  return createHash("sha256").update(`${DEFAULT_MODEL}|${speaker}|${text}`).digest("hex").slice(0, 32);
}

function clipsOf(pack) {
  const clips = pack.beats.flatMap((beat) => [beat.audio, ...Object.values(beat.clues ?? {}).flat()]);
  return [...clips, ...Object.values(pack.lines).flat()];
}

async function main(argv) {
  const opt = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const dryRun = argv.includes("--dry-run");
  const offline = argv.includes("--offline");
  const langs = opt("--langs")?.split(",") ?? Object.keys(LANGUAGES);
  const { cases, demo } = readJson(path.join(CASES_DIR, "cases.json"));

  const jobs = [];
  for (const lang of langs) {
    const shared = readJson(path.join(CASES_DIR, lang, "shared.json"));
    for (const caseId of cases) {
      const packId = `${caseId}-${lang}`;
      if (PUBLISHED.has(packId)) continue;
      const file = (name) => path.join(CASES_DIR, lang, name);
      const captions = existsSync(file(`${caseId}.captions.json`))
        ? { ...readJson(file("shared.captions.json")), ...readJson(file(`${caseId}.captions.json`)) }
        : {};
      const script = composeScript(caseId, readJson(file(`${caseId}.json`)), shared, captions);
      if (captions.title) script.title = captions.title;
      jobs.push({ lang, caseId, packId, script, hasDemo: caseId === demo });
    }
  }

  const wanted = new Map();
  for (const { lang, script } of jobs) {
    const { speaker, tag } = LANGUAGES[lang];
    const add = ({ ttsText }) => wanted.set(clipKey(speaker, ttsText), { speaker, tag, text: ttsText });
    JSON.stringify(script, (_, value) => (value?.ttsText ? (add(value), undefined) : value));
  }
  const clipFile = (key) => path.join(CLIPS, `${key}.mp3`);
  const missing = [...wanted].filter(([key]) => !existsSync(clipFile(key)));
  const cost = (text) => (text.length / 1000) * COST_PER_1K_CHARS_INR;
  const ledger = openLedger();
  const total = missing.reduce((sum, [, { text }]) => sum + cost(text), 0);
  console.log(`${jobs.length} packs, ${wanted.size} clips, ${missing.length} to make, about ₹${total.toFixed(2)}; ₹${ledger.leftInr.toFixed(2)} left`);
  for (const lang of langs) {
    const own = missing.filter(([, clip]) => clip.tag === LANGUAGES[lang].tag);
    if (own.length) console.log(`  ${lang}: ${own.length} clips, ₹${own.reduce((sum, [, c]) => sum + cost(c.text), 0).toFixed(2)}`);
  }
  if (dryRun) return 0;
  if (missing.length && offline) throw new Error("some clips are missing; run without --offline");
  if (total > ledger.leftInr) throw new Error("this would pass the spending cap; nothing was sent");

  mkdirSync(CLIPS, { recursive: true });
  const env = await loadEnvVars();
  let failed = 0;
  const queue = [...missing];
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [key, { speaker, tag, text }] = next;
      for (let attempt = 1; ; attempt += 1) {
        ledger.spend("text-to-speech", cost(text));
        try {
          const raw = `${key}.raw.mp3`;
          await synthesizeLine({
            beatId: key.slice(0, 8),
            text,
            speaker,
            languageCode: tag,
            apiKey: env.SARVAM_API_KEY,
            baseUrl: env.SARVAM_BASE_URL || DEFAULT_BASE_URL,
            outDir: CLIPS,
            outputFilename: raw,
            timeoutMs: 60_000,
          });
          execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(CLIPS, raw), "-map_metadata", "-1", "-ac", "1", "-b:a", BITRATE, clipFile(key)]);
          rmSync(path.join(CLIPS, raw));
          break;
        } catch (error) {
          if (error.status === 429 || error.status >= 500) ledger.refund("text-to-speech", cost(text));
          if (attempt >= 4 || [400, 401, 402, 403].includes(error.status)) {
            failed += 1;
            console.error(`FAILED ${tag} ${error.message}: ${text.slice(0, 40)}`);
            break;
          }
          await new Promise((done) => setTimeout(done, 8000 * attempt));
        }
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  if (failed) throw new Error(`${failed} clips failed; run again to make only those`);

  const { validatePack } = await import(pathToFileURL(path.join(REPO, "contracts", "tools", "validate-pack.mjs")).href);
  const sfxMeta = Object.fromEntries(
    Object.entries(generateAllSfxBuffers()).map(([key, { filename, buffer }]) => [
      key,
      { file: `sfx/${filename}`, durationMs: parseAudioDurationMs(buffer, filename), sha256: sha256Hex(buffer) },
    ]),
  );
  for (const { lang, caseId, packId, script, hasDemo } of jobs) {
    const { speaker, tag } = LANGUAGES[lang];
    const clipMeta = new Map();
    const source = new Map();
    JSON.stringify(script, (_, value) => {
      if (!value?.ttsText) return value;
      const file = clipFile(clipKey(speaker, value.ttsText));
      const buffer = readFileSync(file);
      const durationMs = parseAudioDurationMs(buffer, file);
      const expected = estimateSpeechDurationMs(value.ttsText, 1);
      if (durationMs < expected * 0.35 || durationMs > expected * 3) {
        console.log(`  LISTEN ${packId} ${value.id}: ${durationMs} ms, expected about ${expected}`);
      }
      clipMeta.set(value.id, { durationMs, sha256: sha256Hex(buffer) });
      source.set(`audio/${value.id}.mp3`, file);
      return undefined;
    });
    const common = { version: VERSION, languageCode: tag, script, clipMeta, sfxMeta };
    const packs = [assembleFullPack({ ...common, packId })];
    if (hasDemo) packs.push(assembleDemoPack({ ...common, packId: `${caseId}-demo-${lang}` }));
    for (const pack of packs) {
      const errors = validatePack(pack);
      if (errors.length) throw new Error(`${pack.packId}: ${errors.join("; ")}`);
      const out = path.join(APP_PACKS, pack.packId, `v${VERSION}`);
      rmSync(out, { recursive: true, force: true });
      mkdirSync(path.join(out, "audio"), { recursive: true });
      for (const { file } of clipsOf(pack)) copyFileSync(source.get(file), path.join(out, file));
      await writeSfxFiles(path.join(out, "sfx"));
      const json = `${JSON.stringify(pack, null, 2)}\n`;
      writeFileSync(path.join(out, "pack.json"), json);
      const server = path.join(SERVER_PACKS, pack.packId, `v${VERSION}`);
      mkdirSync(server, { recursive: true });
      writeFileSync(path.join(server, "pack.json"), json);
    }
  }
  console.log(`Wrote ${jobs.length} cases. Spent ₹${ledger.totalInr.toFixed(2)} in all.`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error) => {
      console.error(error.message);
      process.exit(1);
    },
  );
}
