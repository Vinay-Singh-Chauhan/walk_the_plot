import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { clipKey, composeScript } from "./build-cases.mjs";
import { LANGUAGES, nativeShare } from "./languages.mjs";

const CASES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "script", "cases");
const read = (lang, name) => JSON.parse(readFileSync(path.join(CASES, lang, `${name}.json`), "utf8"));
const { cases, demo } = JSON.parse(readFileSync(path.join(CASES, "cases.json"), "utf8"));

test("every language has every line of every case, and of the shared lines", () => {
  for (const lang of Object.keys(LANGUAGES)) {
    for (const name of ["shared", ...cases]) {
      assert.deepEqual(Object.keys(read(lang, name).lines), Object.keys(read("en", name).lines), `${lang}/${name}`);
    }
  }
});

test("languages with their own script have no English words left in the voice lines", () => {
  for (const [lang, { script }] of Object.entries(LANGUAGES)) {
    if (lang === "en" || lang === "hi") continue;
    for (const name of ["shared", ...cases]) {
      for (const [id, text] of Object.entries(read(lang, name).lines)) {
        assert.equal(nativeShare(text, script), 1, `${lang}/${name}/${id}: ${text}`);
      }
    }
  }
});

test("a composed case has the full flow, and a clue for each answer of each question", () => {
  for (const lang of Object.keys(LANGUAGES)) {
    for (const id of cases) {
      const script = composeScript(id, read(lang, id), read(lang, "shared"));
      assert.deepEqual(script.beats.map((beat) => beat.id), ["B1", "B2", "Q1", "B3", "Q2", "B4", "Q3", "B5", "B6", "B7"]);
      for (const q of ["Q1", "Q2", "Q3"]) {
        for (const clue of ["POTHOLE", "GARBAGE", "STREETLIGHT", "CLEAR"]) assert.ok(script.clues[q][clue].length >= 1);
      }
      assert.equal(Boolean(script.demoCut), id === demo);
      assert.equal(script.stopLines.length, 6);
    }
  }
});

test("a missing line stops the build", () => {
  const { lines, ...rest } = read("en", cases[1]);
  const { B4, ...without } = lines;
  assert.ok(B4);
  assert.throws(() => composeScript(cases[1], { ...rest, lines: without }, read("en", "shared")), /missing line B4/);
});

test("a caption may differ from the voice text, and only the voice text decides the clip", () => {
  const script = composeScript(cases[1], read("hi", cases[1]), read("hi", "shared"), { B1: "Phir se swagat hai." });
  assert.equal(script.beats[0].caption, "Phir se swagat hai.");
  assert.match(script.beats[0].ttsText, /[ऀ-ॿ]/);
  assert.notEqual(clipKey("a", "x"), clipKey("b", "x"));
});

test("published packs match the current script", { skip: !existsSync(path.join(CASES, "../../../app/public/packs/ulti-ghadi-en")) }, () => {
  const packs = path.resolve(CASES, "../../../app/public/packs");
  assert.equal(readdirSync(packs).filter((name) => /-(en|hi|bn|gu|kn|ml|mr|od|pa|ta|te)$/.test(name)).length, 66);
  for (const lang of Object.keys(LANGUAGES)) {
    for (const id of cases.slice(1)) {
      const pack = JSON.parse(readFileSync(path.join(packs, `${id}-${lang}`, "v1", "pack.json"), "utf8"));
      if (lang !== "hi") assert.equal(pack.beats[0].audio.caption, read(lang, id).lines.B1);
      assert.equal(pack.language, LANGUAGES[lang].tag);
    }
  }
});
