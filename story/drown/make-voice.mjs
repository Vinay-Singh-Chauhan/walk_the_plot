// Voices the accusation lines with Bulbul v4-flash (the key is read from the repo's .env, never printed).
//   node story/drown/make-voice.mjs [voice ...]   → story/drown/<voice>/accuse-<line>.mp3, copied to app/public/drown/
// Lines already made are skipped, so a rerun costs nothing.
import { existsSync } from 'node:fs';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openLedger } from '../tools/spend.mjs';
import { loadEnvVars, synthesizeLine } from '../tools/tts.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(here, '../../app/public/drown');
const { voices } = JSON.parse(await readFile(path.join(here, 'accusation.lines.json'), 'utf8'));
const wanted = process.argv.slice(2);
const { SARVAM_API_KEY, SARVAM_BASE_URL } = await loadEnvVars();
// Bulbul v4-flash: ₹2 per 1,000 characters (docs.sarvam.ai pricing). Shared cap with translate.mjs.
const ledger = openLedger(path.join(here, 'spend.json'), 40);

let chars = 0;
for (const [voice, spec] of Object.entries(voices)) {
  if (wanted.length > 0 && !wanted.includes(voice)) continue;
  const outDir = path.join(here, voice);
  await mkdir(outDir, { recursive: true });
  await mkdir(path.join(publicDir, voice), { recursive: true });
  for (const [line, text] of Object.entries(spec.lines)) {
    const file = `accuse-${line}.mp3`;
    if (!existsSync(path.join(outDir, file))) {
      ledger.spend('text-to-speech', (text.length / 1000) * 2);
      await synthesizeLine({
        beatId: `accuse-${line}`,
        text,
        speaker: spec.speaker,
        languageCode: spec.languageCode,
        pace: spec.pace,
        apiKey: SARVAM_API_KEY,
        baseUrl: SARVAM_BASE_URL,
        outDir,
        outputFilename: file,
      });
      chars += text.length;
      console.log(`made ${voice}/${file}`);
    }
    await copyFile(path.join(outDir, file), path.join(publicDir, voice, file));
  }
}
console.log(`${chars} characters voiced, about ₹${((chars / 1000) * 2).toFixed(2)}; ledger total ₹${ledger.totalInr.toFixed(2)} of ₹40`);
