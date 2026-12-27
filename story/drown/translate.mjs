#!/usr/bin/env node
/**
 * Drafts the accusation and share-poster text in the other languages with Sarvam 105B (one draft, one
 * review), using each language's own Gayab Ghanti pack for names and tone. Writes:
 *   app/src/accusation/text/<lang>.json, app/src/share/text/<lang>.json, and the spoken lines in
 *   story/drown/accusation.lines.json (voiced by make-voice.mjs).
 *
 *   node story/drown/translate.mjs [lang ...]
 *
 * Spend goes to story/drown/spend.json, capped at ₹40. Existing text files are kept; delete one to redo it.
 * Machine drafts: every language but English and Hindi stays Beta until a native speaker approves it.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LANGUAGES, nativeShare } from "../tools/languages.mjs";
import { openLedger } from "../tools/spend.mjs";
import { createChat } from "../tools/translate.mjs";
import { DEFAULT_BASE_URL, loadEnvVars } from "../tools/tts.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.resolve(here, "../../app");
const LINES_FILE = path.join(here, "accusation.lines.json");
const accFile = (lang) => path.join(app, "src/accusation/text", `${lang}.json`);
const shareFile = (lang) => path.join(app, "src/share/text", `${lang}.json`);
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const writeJson = (file, value) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);

const SUSPECTS = ["RAJU", "BHATIA", "RAMU"];

function flatAccusation(text) {
  const flat = { eyebrow: text.eyebrow, title: text.title, subtitle: text.subtitle, groupLabel: text.groupLabel, stamp: text.stamp, ask: text.ask };
  for (const id of SUSPECTS) {
    flat[`${id}.name`] = text.suspects[id].name;
    flat[`${id}.why`] = text.suspects[id].why;
    flat[`${id}.reply`] = text.replies[id];
  }
  return flat;
}

function nestAccusation(flat) {
  const pick = (suffix) => Object.fromEntries(SUSPECTS.map((id) => [id, flat[`${id}.${suffix}`]]));
  const names = pick("name");
  const whys = pick("why");
  return {
    eyebrow: flat.eyebrow,
    title: flat.title,
    subtitle: flat.subtitle,
    groupLabel: flat.groupLabel,
    stamp: flat.stamp,
    suspects: Object.fromEntries(SUSPECTS.map((id) => [id, { name: names[id], why: whys[id] }])),
    replies: pick("reply"),
    ask: flat.ask,
  };
}

function storyContext(lang) {
  const pack = readJson(path.join(app, "public/packs", `gayab-ghanti-${lang}`, "v1/pack.json"));
  const caption = (id) => pack.beats.find((beat) => beat.id === id)?.audio.caption ?? "";
  return [
    `The case in this language is called: ${pack.title ?? ""}`,
    `Where Tara names the three suspects (use these exact spellings of their names):\n${caption("B2")}`,
    `The twist, later:\n${caption("B6")}`,
  ].join("\n\n");
}

export function brief(lang) {
  const { name, script } = LANGUAGES[lang];
  return [
    `You translate short text for Walk the Plot, an audio detective story played on a walk, from English into ${name}${script ? ` in ${script} script` : ""}.`,
    "Inspector Tara is a warm, dry woman detective. She speaks to the walker as her assistant, in everyday spoken language, never bookish.",
    "Keys ending in .reply and the key ask are spoken aloud by Tara: natural, short sentences.",
    "Other keys are screen text: short and plain.",
    "Write the three suspects' names exactly as the story context spells them.",
    "Keep {name} exactly as it is. Keep 'Walk the Plot' and 'Inspector Tara' meaning, written in the target script.",
    "Return JSON with exactly the same keys.",
  ].join("\n");
}

async function translateOne(chat, lang, source) {
  const keys = Object.keys(source);
  const context = `${storyContext(lang)}\n\n`;
  const english = JSON.stringify(source, null, 1);
  const first = await chat(brief(lang), `${context}Translate:\n${english}`, keys, "low");
  const reviewed = await chat(
    `${brief(lang)}\nYou now check a colleague's translation as a strict native editor. Fix wrong meaning, wrong gender for Tara (a woman), unnatural wording, spelling and names that differ from the story. Leave good lines as they are.`,
    `${context}English:\n${english}\n\nTranslation to check:\n${JSON.stringify(first, null, 1)}`,
    keys,
    "low",
  );
  return reviewed;
}

/** Unicode blocks of each language's script; a letter from another Indian block is a model slip (e.g. Devanagari inside Gujarati). */
const BLOCKS = { bn: 0x0980, gu: 0x0a80, kn: 0x0c80, ml: 0x0d00, mr: 0x0900, od: 0x0b00, pa: 0x0a00, ta: 0x0b80, te: 0x0c00 };

export function mixedScript(text, lang) {
  const start = BLOCKS[lang];
  if (start === undefined) return false;
  for (const ch of text) {
    const code = ch.codePointAt(0);
    const indic = code >= 0x0900 && code < 0x0d80;
    const danda = code === 0x0964 || code === 0x0965;
    if (indic && !danda && (code < start || code >= start + 0x80)) return true;
  }
  return false;
}

function check(lang, source, result) {
  const problems = [];
  const { script } = LANGUAGES[lang];
  for (const [key, english] of Object.entries(source)) {
    const text = result[key];
    if (typeof text !== "string" || !text.trim()) problems.push(`${key}: empty`);
    else if (english.includes("{name}") !== text.includes("{name}")) problems.push(`${key}: {name} placeholder`);
    else if (script && nativeShare(text.replace(/\{name\}|Walk the Plot/g, ""), script) < 0.7) problems.push(`${key}: not in ${script}`);
    else if (script && mixedScript(text, lang)) problems.push(`${key}: letters from another Indian script`);
  }
  return problems;
}

async function main(langs) {
  const { SARVAM_API_KEY, SARVAM_BASE_URL } = await loadEnvVars();
  const ledger = openLedger(path.join(here, "spend.json"), 40);
  const chat = createChat({ apiKey: SARVAM_API_KEY, baseUrl: SARVAM_BASE_URL || DEFAULT_BASE_URL, ledger });
  const lines = readJson(LINES_FILE);
  const accEn = flatAccusation(readJson(accFile("en")));
  const shareEn = readJson(shareFile("en"));
  const source = {
    ...Object.fromEntries(Object.entries(accEn).map(([k, v]) => [`acc.${k}`, v])),
    ...Object.fromEntries(Object.entries(shareEn).map(([k, v]) => [`share.${k}`, v])),
  };

  for (const lang of langs) {
    if (lang === "en" || lang === "hi") continue;
    if (existsSync(accFile(lang)) && existsSync(shareFile(lang))) {
      console.log(`${lang}: kept`);
    } else {
      let result = null;
      let problems = [];
      for (let attempt = 1; attempt <= 3 && (result === null || problems.length > 0); attempt += 1) {
        result = await translateOne(chat, lang, source);
        problems = check(lang, source, result);
        if (problems.length > 0) console.log(`${lang}: try ${attempt} problems: ${problems.join("; ")}`);
      }
      if (problems.length > 0) throw new Error(`${lang}: still ${problems.length} problems`);
      const pick = (prefix) =>
        Object.fromEntries(
          Object.entries(result)
            .filter(([k]) => k.startsWith(prefix))
            .map(([k, v]) => [k.slice(prefix.length), v]),
        );
      writeJson(accFile(lang), nestAccusation(pick("acc.")));
      writeJson(shareFile(lang), pick("share."));
      console.log(`${lang}: written`);
    }
    const acc = readJson(accFile(lang));
    const { tag, speaker } = LANGUAGES[lang];
    lines.voices[lang] = {
      languageCode: tag,
      speaker,
      pace: 1.0,
      lines: { ask: acc.ask, raju: acc.replies.RAJU, bhatia: acc.replies.BHATIA, ramu: acc.replies.RAMU },
    };
  }
  writeJson(LINES_FILE, lines);
  console.log(`spent so far ₹${ledger.totalInr.toFixed(2)} of ₹40`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const wanted = process.argv.slice(2);
  await main(wanted.length > 0 ? wanted : Object.keys(LANGUAGES));
}
