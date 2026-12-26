#!/usr/bin/env node
// Validates a content pack: the JSON Schema, then the story graph rules from
// the PRD "Content-pack rules" that a schema cannot express.
//
// Usage: node tools/validate-pack.mjs <pack.json> [more packs...]
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACK_SCHEMA_PATH, formatAjvErrors, newAjv, readJson } from './lib.mjs';

export const CLUE_KEYS = ['POTHOLE', 'GARBAGE', 'STREETLIGHT', 'CLEAR'];

let compiledSchema;
function packSchemaValidator() {
  if (!compiledSchema) compiledSchema = newAjv().compile(readJson(PACK_SCHEMA_PATH));
  return compiledSchema;
}

/** Graph and evaluator rules. Works on any object shaped like a pack. */
export function checkPackRules(pack) {
  const errors = [];
  const beats = Array.isArray(pack?.beats) ? pack.beats : [];
  const byId = new Map();

  for (const beat of beats) {
    if (byId.has(beat.id)) errors.push(`duplicate beat id "${beat.id}"`);
    else byId.set(beat.id, beat);
  }

  if (!byId.has(pack?.firstBeat)) errors.push(`firstBeat "${pack?.firstBeat}" does not resolve to a beat`);

  for (const beat of beats) {
    if (beat.type === 'ENDING') {
      if (beat.next !== undefined) errors.push(`ENDING beat "${beat.id}" must not have next`);
      continue;
    }
    if (beat.next === undefined) errors.push(`${beat.type} beat "${beat.id}" has no next, so its path never reaches ENDING`);
    else if (!byId.has(beat.next)) errors.push(`beat "${beat.id}" next "${beat.next}" does not resolve to a beat`);

    if (pack.evaluator === 'STREET' && beat.type === 'QUESTION') {
      const clues = beat.clues ?? {};
      for (const key of CLUE_KEYS) {
        if (!Array.isArray(clues[key]) || clues[key].length === 0) {
          errors.push(`STREET question "${beat.id}" is missing clue key ${key}`);
        }
      }
    }
  }

  // Each beat has at most one next, so every path is a chain: walk it from every
  // beat and from firstBeat, and require it to end at an ENDING without revisiting a beat.
  const reportedCycles = new Set();
  const starts = byId.has(pack?.firstBeat) ? [pack.firstBeat, ...byId.keys()] : [...byId.keys()];
  const checked = new Set();
  for (const start of starts) {
    if (checked.has(start)) continue;
    const seen = [];
    let id = start;
    while (id !== undefined && byId.has(id)) {
      if (seen.includes(id)) {
        const cycle = seen.slice(seen.indexOf(id));
        const key = [...cycle].sort().join(',');
        if (!reportedCycles.has(key)) {
          reportedCycles.add(key);
          errors.push(`cycle: ${[...cycle, id].join(' -> ')}`);
        }
        break;
      }
      seen.push(id);
      const beat = byId.get(id);
      if (beat.type === 'ENDING') break;
      id = beat.next;
    }
    seen.forEach((s) => checked.add(s));
  }

  const reachable = new Set();
  for (let id = pack?.firstBeat; id !== undefined && byId.has(id) && !reachable.has(id); id = byId.get(id).next) {
    reachable.add(id);
  }
  for (const id of byId.keys()) {
    if (!reachable.has(id)) errors.push(`beat "${id}" is not reachable from firstBeat`);
  }

  return errors;
}

/** Full validation: schema first, then the rules. Returns a list of error strings. */
export function validatePack(pack) {
  const validate = packSchemaValidator();
  const errors = [];
  if (!validate(pack)) {
    errors.push(`schema:\n${formatAjvErrors(validate.errors ?? [])}`);
  }
  errors.push(...checkPackRules(pack));
  return errors;
}

function main(argv) {
  const files = argv.slice(2);
  if (files.length === 0) {
    console.error('Usage: validate-pack <pack.json> [more packs...]');
    return 2;
  }
  let failed = false;
  for (const file of files) {
    const path = resolve(process.env.INIT_CWD ?? process.cwd(), file);
    let pack;
    try {
      pack = readJson(path);
    } catch (err) {
      console.error(`FAIL ${file}: cannot read JSON (${err.message})`);
      failed = true;
      continue;
    }
    const errors = validatePack(pack);
    if (errors.length) {
      failed = true;
      console.error(`FAIL ${file}`);
      for (const e of errors) console.error(`  - ${e}`);
    } else {
      console.log(`ok   ${file} (${pack.packId} v${pack.version}, ${pack.beats.length} beats)`);
    }
  }
  return failed ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv);
}
