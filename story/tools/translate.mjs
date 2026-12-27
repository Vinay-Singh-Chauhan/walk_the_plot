#!/usr/bin/env node
/**
 * Drafts story text and screen text in the other languages with Sarvam 105B, then reviews each draft once.
 * Drafts are machine-made: a language stays marked Beta until a native speaker approves it.
 *
 *   node story/tools/translate.mjs --kind stories --langs bn,ta [--cases ulti-ghadi]
 *   node story/tools/translate.mjs --kind screens --langs bn,ta     (app/src/i18n/locales, from en.ts)
 *
 * Existing output files are kept; delete one to draft it again. Docs: docs.sarvam.ai chat completions v2.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { LANGUAGES, nativeShare } from "./languages.mjs";
import { openLedger } from "./spend.mjs";
import { DEFAULT_BASE_URL, loadEnvVars, splitSentences, countWords } from "./tts.mjs";

const SCRIPT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "script");
const SCREENS_DIR = path.resolve(SCRIPT_DIR, "..", "..", "app", "src", "i18n", "locales");
const MODEL = "sarvam-105b";
const MAX_TOKENS = 9_000;
const INR_PER_INPUT_TOKEN = 10 / 1e6;
const INR_PER_OUTPUT_TOKEN = 25 / 1e6;
const MAX_WORDS = 16;
/** Kept in Latin letters on screen: product and technical names. */
const LATIN_OK = /Walk the Plot|Android|iPhone|APK|GPS|Safari|OK|QR|Add to Home Screen|Beta|\{\w+\}/g;

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const flatten = (node, prefix = "") =>
  Object.fromEntries(
    Object.entries(node).flatMap(([key, value]) =>
      typeof value === "string" ? [[prefix + key, value]] : Object.entries(flatten(value, `${prefix}${key}.`)),
    ),
  );
const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join();

export function checkLines(source, draft, lang, kind) {
  const problems = [];
  for (const [id, english] of Object.entries(source)) {
    const text = draft?.[id];
    if (typeof text !== "string" || !text.trim()) {
      problems.push(`${id}: missing`);
      continue;
    }
    if (placeholders(text) !== placeholders(english)) problems.push(`${id}: placeholders must stay ${placeholders(english) || "absent"}`);
    if (/[<>`*_#]/.test(text)) problems.push(`${id}: no markup`);
    const share = nativeShare(text.replace(LATIN_OK, ""), LANGUAGES[lang].script);
    if (share < (lang === "hi" ? 0.5 : 0.97)) problems.push(`${id}: write every word in ${LANGUAGES[lang].script} script`);
    if (kind === "stories") {
      for (const sentence of splitSentences(text)) {
        if (countWords(sentence) > MAX_WORDS) problems.push(`${id}: sentence over ${MAX_WORDS} words: ${sentence}`);
      }
      if (text.length > english.length * 1.6 + 25) problems.push(`${id}: too long, be shorter`);
      if (text.length < english.length * 0.45) problems.push(`${id}: something was left out`);
    } else if (text.length > english.length * 1.9 + 18) problems.push(`${id}: too long for the screen, be shorter`);
  }
  return problems;
}

function brief(lang, kind) {
  const { name, script } = LANGUAGES[lang];
  const common = [
    `You are a native ${name} writer. Translate from English to ${name} as people speak it at home and on the street today, not bookish or literary ${name}.`,
    `Translate the meaning, not word by word. If an English idiom sounds odd in ${name}, use a natural one.`,
    lang === "hi"
      ? "Write Hindi in Devanagari. Common English words (walk, case, light, report) may stay in Latin letters."
      : `Write everything in ${script} script, never in Latin letters. Everyday English words such as case, report, light are welcome, but spelled in ${script} script.`,
    "Return JSON with exactly the same keys. Every value is plain text, with no notes and no markup.",
  ];
  const story = [
    "This is an audio story, read aloud by Inspector Tara, a woman: warm, dry, curious. When she speaks of herself, use feminine forms.",
    "She talks to one listener she calls 'assistant' (transliterate that word). Use the friendly, familiar 'you', and avoid forms that mark the listener as male or female where you can.",
    "Every sentence must have at most 14 words. Keep sentences short and separate, as in the source. Do not add or drop any fact.",
    "The key 'title' is a case title of two or three words: translate its meaning with simple native words, never transliterate the English.",
    "Spell the names of people the same way every time. Bhaiya, Kaka, Ji, Tai, Bhai, Aunty and Uncle are part of the names.",
    "Lines starting q1, q2 and q3 are Tara's replies to what the listener saw: a pothole, garbage, a dead street light, or a clear road.",
  ];
  const screens = [
    "These are labels, buttons and short messages of a walking audio-detective phone app. Buttons are short commands. Keep each value about as short as the English.",
    "Keep every {placeholder} exactly as it is. Keep 'Walk the Plot', 'Android', 'iPhone', 'APK', 'GPS', 'Safari', 'OK' and 'QR' in Latin letters. Tara is a woman's name.",
    `Every other word must be translated or spelled in ${script} script, also short ones: Tara, Case, Walk, Stop, Look, Close, Cancel, steps, minutes, of.`,
    "A 'draft' is a report not yet confirmed. A 'beat' is one part of the story. A 'pin' is a point on the map. The 'look' is the colour theme of the app.",
  ];
  return [...common, ...(kind === "stories" ? story : screens)].join("\n");
}

const HINGLISH = [
  "Rewrite each Hindi line in Latin letters, the way Indians type Hindi in chat (Hinglish). Do not translate, add or drop anything.",
  "Spell English words in English: assistant, case, detective, report, draft, traffic, light, scooter, inspector, pipe, notebook, school.",
  "Use only plain ASCII letters and punctuation, and end every sentence with '.', '?' or '!'. Keep the same sentences in the same order.",
  "Common spellings: hai, hain, nahi, mein, main, tum, tumhara, kya, kyun, kaisa, kaisi, sadak, gadda, kachra, saaf, ghadi, ghanti, chiraag, chhatri, fawwara. Names: Tara, Ramu Kaka, Meenu, Shanta Tai, D'Souza Uncle, Kamala Aunty, Farhan, Mr Rao, Neelam, Salim Bhai, Mr Kapoor.",
  "Return JSON with exactly the same keys.",
].join("\n");

const REVIEW =
  "You now check a colleague's translation as a strict native editor. Fix wrong meaning, wrong gender for Tara (a woman), unnatural or bookish wording, spelling and mixed-up names. Leave good lines exactly as they are. Return the full JSON with all keys.";

export function createChat({ apiKey, baseUrl, ledger, fetchImpl = fetch, log = console.log }) {
  return async function chat(system, user, keys, effort) {
    const worstCase = (system.length + user.length) * INR_PER_INPUT_TOKEN + MAX_TOKENS * INR_PER_OUTPUT_TOKEN;
    const schema = {
      type: "object",
      additionalProperties: false,
      required: keys,
      properties: Object.fromEntries(keys.map((key) => [key, { type: "string" }])),
    };
    ledger.spend("chat", worstCase);
    const response = await fetchImpl(`${baseUrl.replace(/\/+$/, "")}/v2/chat/completions`, {
      method: "POST",
      headers: { "api-subscription-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.3,
        max_tokens: MAX_TOKENS,
        reasoning_effort: effort,
        response_format: { type: "json_schema", json_schema: { name: "lines", schema, strict: true } },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(240_000),
    });
    if (!response.ok) {
      ledger.refund("chat", worstCase); // a refused call is not billed
      throw new Error(`chat HTTP ${response.status}`);
    }
    const reply = await response.json();
    const { prompt_tokens: input = 0, completion_tokens: output = 0 } = reply.usage ?? {};
    if (output) ledger.refund("chat", worstCase - input * INR_PER_INPUT_TOKEN - output * INR_PER_OUTPUT_TOKEN);
    const { finish_reason: finish, message } = reply.choices[0];
    if (finish !== "stop") throw new Error(`chat stopped early: ${finish}`);
    log(`  chat ok: ${input} in, ${output} out`);
    return JSON.parse(message.content);
  };
}

async function draft(chat, lang, kind, source, context) {
  const keys = Object.keys(source);
  const system = brief(lang, kind);
  const english = JSON.stringify(source, null, 1);
  let feedback = "";
  let best = null;
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      const first =
        best?.lines ?? (await chat(system, `${context}Translate:\n${english}`, keys, "low"));
      const reviewed = await chat(
        `${system}\n${REVIEW}`,
        `${context}English:\n${english}\n\nTranslation to check:\n${JSON.stringify(first, null, 1)}${feedback}`,
        keys,
        "low",
      );
      const problems = checkLines(source, reviewed, lang, kind);
      if (!best || problems.length <= best.problems.length) best = { lines: reviewed, problems };
      if (problems.length === 0) break;
      feedback = `\n\nThese lines broke a rule. Fix them:\n${best.problems.join("\n")}`;
    } catch (error) {
      if (error.name === "BudgetError" || /Refused|HTTP 40[123]/.test(error.message)) throw error;
      console.log(`  ${lang}: attempt ${attempt} failed: ${error.message}`);
      await new Promise((done) => setTimeout(done, 3000 * attempt));
    }
  }
  if (!best) throw new Error(`${lang}: no usable draft`);
  return best;
}

function chunks(lines, size) {
  const entries = Object.entries(lines);
  const out = [];
  let current = [];
  let chars = 0;
  for (const entry of entries) {
    if (chars + entry[1].length > size && current.length) {
      out.push(Object.fromEntries(current));
      current = [];
      chars = 0;
    }
    current.push(entry);
    chars += entry[1].length;
  }
  if (current.length) out.push(Object.fromEntries(current));
  return out;
}

async function main(argv) {
  const opt = (name, fallback) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : fallback);
  const kind = opt("--kind", "stories");
  const langs = opt("--langs", Object.keys(LANGUAGES).filter((l) => l !== "en" && !(kind === "screens" && l === "hi")).join()).split(",");
  const env = await loadEnvVars();
  if (!env.SARVAM_API_KEY) throw new Error("SARVAM_API_KEY is not set in .env");
  const ledger = openLedger();
  const chat = createChat({ apiKey: env.SARVAM_API_KEY, baseUrl: env.SARVAM_BASE_URL || DEFAULT_BASE_URL, ledger, log: () => {} });
  const { cases } = readJson(path.join(SCRIPT_DIR, "cases", "cases.json"));
  const names = kind === "screens" ? ["screens"] : opt("--cases", ["shared", ...cases].join()).split(",");

  const jobs = langs.flatMap((lang) => names.map((name) => ({ lang, name })));
  let failed = 0;
  const translate = async (lang, source, size = 2600) => {
    const done = {};
    const problems = [];
    for (const part of chunks(source, size)) {
      const context = Object.keys(done).length
        ? `Already translated, for names and tone:\n${JSON.stringify(Object.fromEntries(Object.entries(done).slice(0, 9)), null, 1)}\n\n`
        : "";
      const result = await draft(chat, lang, kind, part, context);
      Object.assign(done, Object.fromEntries(Object.entries(result.lines).map(([key, text]) => [key, text.trim()])));
      problems.push(...result.problems);
    }
    return { done, problems };
  };
  const pick = (from, keys) => Object.fromEntries(keys.map((key) => [key, from[key]]));
  const report = (what, problems) =>
    console.log(`${what}: ${problems.length ? `CHECK ${problems.join(" | ")}` : "ok"}  (spent ${ledger.totalInr.toFixed(2)})`);

  const runStory = async (lang, name) => {
    const outFile = path.join(SCRIPT_DIR, "cases", lang, `${name}.json`);
    if (existsSync(outFile)) return;
    const { lines, ...head } = readJson(path.join(SCRIPT_DIR, "cases", "en", `${name}.json`));
    const { done, problems } = await translate(lang, { ...head, ...lines });
    mkdirSync(path.dirname(outFile), { recursive: true });
    writeFileSync(outFile, `${JSON.stringify({ ...pick(done, Object.keys(head)), lines: pick(done, Object.keys(lines)) }, null, 2)}\n`);
    report(`${lang}/${name}`, problems);
  };

  /** Translates only the keys that are missing or still break a rule, so a second run repairs the first. Case titles come from the story files. */
  const runScreens = async (lang) => {
    const outFile = path.join(SCREENS_DIR, `${lang}.json`);
    const english = flatten((await import(pathToFileURL(path.join(SCREENS_DIR, "en.ts")).href)).enCatalog);
    const have = existsSync(outFile) ? readJson(outFile) : {};
    for (const id of cases) {
      const story = readJson(path.join(SCRIPT_DIR, "cases", lang, `${id}.json`));
      for (const part of ["title", "hook", "reveal", "closing"]) have[`cases.${id}.${part}`] = story[part];
    }
    have["common.appName"] = english["common.appName"];
    const missing = Object.fromEntries(Object.entries(english).filter(([key, text]) => checkLines({ [key]: text }, have, lang, kind).length));
    const repair = Object.keys(missing).length < Object.keys(english).length / 2;
    const { done, problems } = await translate(lang, missing, repair ? 700 : 2000);
    writeFileSync(outFile, `${JSON.stringify(pick({ ...have, ...done }, Object.keys(english)), null, 2)}\n`);
    report(`${lang} screens, ${Object.keys(missing).length} new`, problems);
  };
  /** Hindi captions are shown in Latin letters, like the rest of the Hinglish app. The voice reads Devanagari. */
  const runCaptions = async (name) => {
    const outFile = path.join(SCRIPT_DIR, "cases", "hi", `${name}.captions.json`);
    if (existsSync(outFile)) return;
    const { title, lines } = readJson(path.join(SCRIPT_DIR, "cases", "hi", `${name}.json`));
    const source = { ...(title ? { title } : {}), ...lines };
    const done = {};
    for (const part of chunks(source, 1800)) {
      let bad = Object.keys(part);
      for (let attempt = 1; bad.length && attempt <= 4; attempt += 1) {
        try {
          Object.assign(done, await chat(HINGLISH, JSON.stringify(pick(part, bad), null, 1), bad, "low"));
        } catch (error) {
          if (error.name === "BudgetError") throw error;
          await new Promise((wait) => setTimeout(wait, 5000 * attempt));
        }
        bad = bad.filter((key) => !done[key] || /[^\x20-\x7E]/.test(done[key]) || splitSentences(done[key]).length !== splitSentences(part[key]).length);
      }
      if (bad.length) console.log(`  captions ${name}: CHECK ${bad.join(", ")}`);
    }
    writeFileSync(outFile, `${JSON.stringify(pick(done, Object.keys(source)), null, 2)}\n`);
    report(`captions ${name}`, []);
  };
  if (kind === "captions") {
    for (const name of ["shared", ...cases.slice(1)]) await runCaptions(name);
    return 0;
  }
  const run = ({ lang, name }) => (kind === "screens" ? runScreens(lang) : runStory(lang, name));
  const workers = Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      await run(job).catch((error) => {
        failed += 1;
        console.error(`${job.lang}/${job.name}: FAILED ${error.message}`);
      });
    }
  });
  await Promise.all(workers);
  return failed ? 1 : 0;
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
