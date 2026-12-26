# Story (`story/`)

Home for Case 1 (**Gayab Ghanti**) scripts, Bulbul `bulbul:v4-flash` tooling, and (in F2) exported content packs.

## Files

| Path | Purpose |
| --- | --- |
| `script/gayab-ghanti.lines.json` | Canonical structured script (70 lines, caption + Bulbul TTS text, metadata). Parsed by `tools/tts.mjs` and ready for F2 content-pack export. |
| `script/gayab-ghanti.md` | Human-readable script for Hindi-speaker review and sign-off. |
| `tools/tts.mjs` | Zero-dependency Node 22+ ESM CLI calling `POST https://api.sarvam.ai/text-to-speech` (`bulbul:v4-flash`). |
| `tools/tts.test.mjs` | `node --test` suite using a local stub HTTP server (no API key or network needed). |
| `samples/` | Generated voice samples (`*.mp3`). **Gitignored** in repo root `.gitignore` (`story/samples/`). |

## 1. Review the script

1. Read [`script/gayab-ghanti.md`](script/gayab-ghanti.md) aloud and check tone, Hinglish phrasing, and pronunciation cues.
2. Run validation and cost estimate with zero API calls:
   ```bash
   node story/tools/tts.mjs --sample B1 --dry-run
   node --test story/tools/tts.test.mjs
   ```
3. Current script metrics (verified by `--dry-run`):
   - **70 lines**: `B1`–`B7`, `Q1`–`Q3`, 36 clues (`3 × 4 × 3`), 6 stop lines, 5 fillers, 2 safety lines, 3 retry/tap-fallback lines, 4 tap confirmations, 1 early-end line, 3 demo-cut lines.
   - **Sentence length**: every caption and TTS sentence is strictly under 15 words (max **13 words**).
   - **Max single request**: **437 characters** (`B2`), well under the 2,500-character Bulbul v4-flash limit.
   - **Sample `B1` (3 voices)**: 1,257 total characters (~**₹2.51** at ₹2.00 / 1k chars).
   - **Full pack (70 lines, 1 voice)**: 6,969 total characters (~**₹13.94** at ₹2.00 / 1k chars).

## 2. Generate the three Tara voice samples (Person 1)

Requires `SARVAM_API_KEY` in the repo root `.env` (copied from `.env.example`, never committed). The script reads `process.env.SARVAM_API_KEY` first, then falls back to `.env`. It never logs the key, script text, or audio bytes.

```bash
node story/tools/tts.mjs --sample B1
```

This writes three playable MP3 files into `story/samples/` (gitignored):

| File | Verified `bulbul:v4-flash` speaker ID |
| --- | --- |
| `story/samples/B1-ishita_enhi_companion.mp3` | `ishita_enhi_companion` |
| `story/samples/B1-simran_hi_conversation.mp3` | `simran_hi_conversation` |
| `story/samples/B1-aparna_hi_customer.mp3` | `aparna_hi_customer` |

Useful flags:

```bash
# Dry-run: validate script, show request plan & cost, zero network calls
node story/tools/tts.mjs --sample B1 --dry-run

# Override speaker list
node story/tools/tts.mjs --sample B1 --speakers ishita_enhi_companion,simran_hi_conversation,aparna_hi_customer

# Single beat synthesis (uses --speakers[0], TARA_SPEAKER, or default)
node story/tools/tts.mjs --beat B1 --speakers simran_hi_conversation
```

## 3. Record the approved Tara voice

After a Hindi speaker approves the script and picks Tara's voice, update the table below and set `TARA_SPEAKER` in `.env` (do **not** commit `.env`).

| Field | Value |
| --- | --- |
| Script approval | `PENDING` (reviewer name + date) |
| Chosen Tara speaker ID | `PENDING` (one of the verified IDs above) |
| Pace | `1.0` (adjust only if needed after listening) |
| Sample review notes | `PENDING` |

## Bulbul v4-flash request settings

Verified against `https://docs.sarvam.ai`:

- Endpoint: `POST https://api.sarvam.ai/text-to-speech`
- Header: `api-subscription-key: <SARVAM_API_KEY>`
- Model: `bulbul:v4-flash` (always specified explicitly; API default is `bulbul:v3`)
- Language: `hi-IN`
- Sample rate: `22050`, codec: `mp3`, pace: `1.0`, `enable_preprocessing: true`
- Timeout: 20 seconds per request (`AbortSignal.timeout`)
- Response: `{ request_id, audios: ["<base64>"] }`
