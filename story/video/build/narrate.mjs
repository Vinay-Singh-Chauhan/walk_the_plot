// Generates the narrator's lines with Bulbul (the key is read from the repo's .env, never printed).
//   node story/video/build/narrate.mjs   → story/video/build/out/narration/<id>.mp3 (skips lines already made)
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnvVars, synthesizeLine } from '../../tools/tts.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const edit = JSON.parse(await readFile(path.join(here, 'edit.json'), 'utf8'));
const outDir = path.join(here, 'out/narration');
await mkdir(outDir, { recursive: true });
const { SARVAM_API_KEY, SARVAM_BASE_URL } = await loadEnvVars();
const { speaker, language, pace } = edit.narrator;

let chars = 0;
for (const line of edit.narration) {
  const file = `${line.id}.mp3`;
  if (existsSync(path.join(outDir, file))) continue;
  await synthesizeLine({
    beatId: line.id,
    text: line.text,
    speaker,
    languageCode: language,
    pace,
    apiKey: SARVAM_API_KEY,
    baseUrl: SARVAM_BASE_URL,
    outDir,
    outputFilename: file,
  });
  chars += line.text.length;
  console.log(`made ${file}`);
}
console.log(`${chars} characters, about ₹${((chars / 1000) * 2).toFixed(2)}`);
