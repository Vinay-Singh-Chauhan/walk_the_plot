// Generates the narrator's lines with Bulbul (the key is read from the repo's .env, never printed).
//   node story/video/build/narrate.mjs   → story/video/build/out/narration/<id>.wav (skips lines already made)
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadEnvVars, redactSecret } from '../../tools/tts.mjs';
import { here, OUT } from './record.mjs';

const { speaker, language, temperature, pace, lines } = JSON.parse(await readFile(path.join(here, 'narration.json'), 'utf8'));
const dir = path.join(OUT, 'narration');
await mkdir(dir, { recursive: true });
const { SARVAM_API_KEY: key, SARVAM_BASE_URL: base } = await loadEnvVars();

let chars = 0;
for (const [id, text] of Object.entries(lines)) {
  const file = path.join(dir, `${id}.wav`);
  if (existsSync(file)) continue;
  const res = await fetch(`${base}/text-to-speech`, {
    method: 'POST',
    headers: { 'api-subscription-key': key, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({ text, speaker, language_code: language, model: 'bulbul:v4-flash', temperature, pace, speech_sample_rate: 24000, output_audio_codec: 'wav' }),
  });
  if (!res.ok) throw new Error(`${id}: HTTP ${res.status} ${redactSecret(await res.text(), key).slice(0, 300)}`);
  await writeFile(file, Buffer.from((await res.json()).audios[0], 'base64'));
  chars += text.length;
}
console.log(`${chars} characters, about ₹${((chars / 1000) * 2).toFixed(2)}`);
