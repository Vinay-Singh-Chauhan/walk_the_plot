#!/usr/bin/env node
/**
 * Drafts Tara's notebook words (DR8) in the other languages with Sarvam 105B, one draft and one review,
 * using each case's B3 to B5 in that language so the object names match what Tara says.
 * Writes app/src/notebook/text/<lang>.json; keeps files that exist. Spend goes to story/drown/spend.json.
 *
 *   node story/drown/translate-notebook.mjs [lang ...]
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LANGUAGES, nativeShare } from "../tools/languages.mjs";
import { openLedger } from "../tools/spend.mjs";
import { createChat } from "../tools/translate.mjs";
import { DEFAULT_BASE_URL, loadEnvVars } from "../tools/tts.mjs";
import { brief, mixedScript } from "./translate.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.resolve(here, "../../app");
const CASES = ["gayab-ghanti", "ulti-ghadi", "laal-chhatri", "sookha-fawwara", "aakhri-chiraag"];
const textFile = (lang) => path.join(app, "src/notebook/text", `${lang}.json`);
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

function context(lang) {
  return CASES.map((id) => {
    const pack = readJson(path.join(app, "public/packs", `${id}-${lang}`, "v1/pack.json"));
    const lines = ["B3", "B4", "B5"].map((beat) => pack.beats.find((b) => b.id === beat)?.audio.caption ?? "");
    return `Case "${pack.title}":\n${lines.join("\n")}`;
  }).join("\n\n");
}

const flat = (text) => ({
  title: text.title,
  stillHidden: text.stillHidden,
  newLabel: text.newLabel,
  ...Object.fromEntries(Object.entries(text.objects).map(([k, v]) => [`object.${k}`, v])),
});

async function main(langs) {
  const { SARVAM_API_KEY, SARVAM_BASE_URL } = await loadEnvVars();
  const ledger = openLedger(path.join(here, "spend.json"), 40);
  const chat = createChat({ apiKey: SARVAM_API_KEY, baseUrl: SARVAM_BASE_URL || DEFAULT_BASE_URL, ledger });
  const source = flat(readJson(textFile("en")));
  const keys = Object.keys(source);
  const note = [
    "These are labels in Inspector Tara's notebook: 1 to 4 words each, the name of an object found in the story.",
    "Use the same word Tara uses for that object in the story text below, in this language.",
    "title is the notebook's heading, stillHidden labels an empty slot, newLabel marks the object just found.",
  ].join("\n");
  for (const lang of langs) {
    if (lang === "en" || lang === "hi" || existsSync(textFile(lang))) continue;
    const ctx = `Story text in this language:\n${context(lang)}\n\n`;
    let result = null;
    let problems = [];
    for (let attempt = 1; attempt <= 3 && (result === null || problems.length > 0); attempt += 1) {
      const first = await chat(`${brief(lang)}\n${note}`, `${ctx}Translate:\n${JSON.stringify(source, null, 1)}`, keys, "low");
      result = await chat(
        `${brief(lang)}\n${note}\nYou now check a colleague's translation as a strict native editor. Fix wrong meaning, unnatural wording and spelling. Leave good labels as they are.`,
        `${ctx}English:\n${JSON.stringify(source, null, 1)}\n\nTranslation to check:\n${JSON.stringify(first, null, 1)}`,
        keys,
        "low",
      );
      const { script } = LANGUAGES[lang];
      problems = keys.filter((key) => {
        const text = result[key];
        return typeof text !== "string" || !text.trim() || (script && (nativeShare(text, script) < 0.7 || mixedScript(text, lang)));
      });
      if (problems.length > 0) console.log(`${lang}: try ${attempt} problems: ${problems.join(", ")}`);
    }
    if (problems.length > 0) throw new Error(`${lang}: still ${problems.length} problems`);
    const objects = Object.fromEntries(keys.filter((k) => k.startsWith("object.")).map((k) => [k.slice(7), result[k]]));
    const text = { title: result.title, stillHidden: result.stillHidden, newLabel: result.newLabel, objects };
    writeFileSync(textFile(lang), `${JSON.stringify(text, null, 2)}\n`);
    console.log(`${lang}: written`);
  }
  console.log(`spent so far ₹${ledger.totalInr.toFixed(2)} of ₹40`);
}

const wanted = process.argv.slice(2);
await main(wanted.length > 0 ? wanted : Object.keys(LANGUAGES));
