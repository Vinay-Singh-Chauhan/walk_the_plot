# Story (`story/`)

Home for Case 1 (**Gayab Ghanti**) scripts, Bulbul `bulbul:v4-flash` tooling, and (in F2) exported content packs.

## The five cases in eleven languages (S1)

| What | Where |
| --- | --- |
| Order of the cases | `script/cases/cases.json` |
| English masters, and every translation | `script/cases/<language>/<case>.json`, plus `shared.json` for lines all cases use |
| Hinglish captions for the Hindi voice text | `script/cases/hi/*.captions.json` |
| Screen texts | `app/src/i18n/locales/<language>.json` |
| Voice for each language | `tools/languages.mjs` |
| What was spent, with the ₹600 cap | `spend.json` |

```bash
node story/tools/translate.mjs                   # draft missing stories with Sarvam 105B
node story/tools/translate.mjs --kind screens    # draft missing screen texts, redo those that break a rule
node story/tools/build-cases.mjs --dry-run       # clips still to record, and their cost
node story/tools/build-cases.mjs --langs ta      # record them, write the packs for app and server
node --test story/tools/*.test.mjs               # no key or network needed
```

**To correct a line** as a native speaker, edit it in `script/cases/<language>/`, then run `build-cases.mjs` for
that language. Only the changed clip is recorded again. After every line of a language is approved, remove its
Beta tag in `app/src/i18n/registry.ts`. A published pack version should not change once people use it: raise
`VERSION` in `build-cases.mjs` first.

Hindi Case 1 (`gayab-ghanti-hi`) keeps the script and tools described below.

## Files

| Path | Purpose |
| --- | --- |
| `script/gayab-ghanti.lines.json` | Canonical structured script (70 lines, caption + Bulbul TTS text, metadata). Parsed by `tools/tts.mjs` and ready for F2 content-pack export. |
| `script/gayab-ghanti.md` | Human-readable script for Hindi-speaker review and sign-off. |
| `tools/tts.mjs` | Zero-dependency Node 22+ ESM CLI calling `POST https://api.sarvam.ai/text-to-speech` (`bulbul:v4-flash`). |
| `tools/tts.test.mjs` | `node --test` suite using a local stub HTTP server (no API key or network needed). |
| `tools/sfx.mjs` | Deterministic pure-Node WAV SFX generator (`chime.wav`, `bell.wav`, `footsteps.wav`, 16-bit PCM, 22050 Hz, quiet normalized volume). |
| `tools/mp3-duration.mjs` | Pure-Node MPEG Layer III & WAV duration parser plus SHA-256 helper (no `ffmpeg`/`ffprobe` needed). |
| `tools/build-pack.mjs` | Single-command F2 pack generator supporting 12+ languages, full + 90s demo packs, `meta.json`, `approvals.md`, `--skip-existing`, `--copy-to`, and automatic schema validation. |
| `tools/build-pack.test.mjs` | End-to-end `node --test` suite verifying SFX, duration parsing, mock Sarvam build, contract validation, non-Hindi scripts, and secret redaction. |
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

## 3. Approved Tara voice

Person 1 listened to all three B1 Bulbul v4-flash samples and picked **`ishita_enhi_companion`**. Set `TARA_SPEAKER=ishita_enhi_companion` in `.env` (do **not** commit `.env`).

| Field | Value |
| --- | --- |
| Script approval | `PENDING` (Hindi speaker sign-off on `script/gayab-ghanti.md` and generated clips in `approvals.md`) |
| Chosen Tara speaker ID | `ishita_enhi_companion` |
| Pace | `1.0` (adjust only if needed after listening) |
| Sample review notes | Picked by Person 1 after listening to all 3 B1 `bulbul:v4-flash` samples |

## 4. Build the full pack and 90-second demo pack (Card F2)

1. Preview plan, character count, credit estimate, and in-memory schema validation (zero API calls, zero files written):
   ```bash
   node story/tools/build-pack.mjs --speaker ishita_enhi_companion --dry-run
   ```
2. Generate all MP3 clips, subtle procedural WAV SFX (`chime.wav`, `bell.wav`, `footsteps.wav`), both schema-valid packs (`gayab-ghanti-hi/v1` and `gayab-ghanti-demo-hi/v1`), `meta.json`, and `approvals.md`, and copy both packs into `app/public/packs`:
   ```bash
   node story/tools/build-pack.mjs --lang hi --pack-id gayab-ghanti --version 1 --speaker ishita_enhi_companion --copy-to app/public/packs
   ```
   If interrupted, re-run with `--skip-existing` to resume without re-calling Sarvam for already generated clips.
   To build another language (e.g. Tamil), pass a translated script JSON with `--script` and `--lang ta`:
   ```bash
   node story/tools/build-pack.mjs --lang ta --pack-id gayab-ghanti --version 1 --speaker ishita_enhi_companion --script story/script/gayab-ghanti-ta.lines.json --copy-to app/public/packs
   ```
3. Validate generated packs directly:
   ```bash
   cd app && pnpm validate:pack ../story/packs/gayab-ghanti-hi/v1/pack.json ../story/packs/gayab-ghanti-demo-hi/v1/pack.json
   ```
4. Complete Hindi-speaker review of every clip in `story/packs/gayab-ghanti-hi/v1/approvals.md` and `story/packs/gayab-ghanti-demo-hi/v1/approvals.md`.

### Hindi-speaker sign-off checklist

- [ ] Read `script/gayab-ghanti.md` aloud (tone, Hinglish phrasing, natural pauses)
- [ ] Verify all 67 full-pack clips in `story/packs/gayab-ghanti-hi/v1/approvals.md`
- [ ] Verify 90-second demo cut clips in `story/packs/gayab-ghanti-demo-hi/v1/approvals.md`
- [ ] Confirm SFX (`chime.wav`, `bell.wav`, `footsteps.wav`) stay quieter than Tara on phone speakers

## Bulbul v4-flash request settings

Verified against `https://docs.sarvam.ai`:

- Endpoint: `POST https://api.sarvam.ai/text-to-speech`
- Header: `api-subscription-key: <SARVAM_API_KEY>`
- Model: `bulbul:v4-flash` (always specified explicitly; API default is `bulbul:v3`)
- Language: `hi-IN`
- Sample rate: `22050`, codec: `mp3`, pace: `1.0`, `enable_preprocessing: true`
- Timeout: 20 seconds per request (`AbortSignal.timeout`)
- Response: `{ request_id, audios: ["<base64>"] }`
