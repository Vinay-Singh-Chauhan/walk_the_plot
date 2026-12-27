// Voices the opening line in every language (the key is read from the repo's .env, never printed).
//   node story/opening/make-voice.mjs   → app/public/opening/<language>.mp3
// Files already made are skipped, so a rerun costs nothing. Shares story/spend.json and its cap.
import { existsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LANGUAGES } from "../tools/languages.mjs";
import { openLedger } from "../tools/spend.mjs";
import { loadEnvVars, synthesizeLine } from "../tools/tts.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, "../../app/public/opening");
const lines = JSON.parse(await readFile(path.join(here, "lines.json"), "utf8"));
const { SARVAM_API_KEY, SARVAM_BASE_URL } = await loadEnvVars();
const ledger = openLedger();
await mkdir(outDir, { recursive: true });

for (const [code, language] of Object.entries(LANGUAGES)) {
  if (existsSync(path.join(outDir, `${code}.mp3`))) continue;
  const text = lines[code];
  ledger.spend("text-to-speech", (text.length / 1000) * 2);
  await synthesizeLine({
    beatId: `opening-${code}`,
    text,
    speaker: language.speaker,
    languageCode: language.tag,
    pace: 0.95,
    apiKey: SARVAM_API_KEY,
    baseUrl: SARVAM_BASE_URL,
    outDir,
    outputFilename: `${code}.mp3`,
  });
  console.log(`made ${code}`);
}
