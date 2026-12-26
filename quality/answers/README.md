# quality/answers: the labelled answer set

The set that G2 runs through the real pipeline (Saaras → Prism → DecisionPolicy) to measure how
often a spoken answer is understood correctly (BRD target S4: 27 of 30).

## What is here

| File | What it is |
| --- | --- |
| `labels.csv` | One row per clip: `file,transcript,expected_outcome,expected_types,language,notes` |
| `make-synthetic.mjs` | Regenerates the synthetic clips with Bulbul and mixes the noisy copies |
| `audio/` | The clips. **Gitignored**: the repo is public. Share real recordings privately. |

`expected_outcome` is one of `PROBLEM`, `CLEAR`, `UNCLEAR`, `STOP`. `expected_types` is a
`;`-separated list of `POTHOLE`, `GARBAGE`, `STREETLIGHT`, empty unless the outcome is `PROBLEM`.
For `UNCLEAR` rows, `NEEDS_TAP` is also a correct result (both mean "no report; ask again or tap").
`language` is `hinglish`, `hi` (Devanagari) or `en`.

## Coverage (50 rows)

| Group | Rows |
| --- | --- |
| Single problem, each type, several phrasings | a01–a15, a38, a40 (17) |
| Two problems in one answer | a16–a19 (4) |
| Negatives ("gadda nahi hai", "light theek hai", "kal kachra tha", fixed since) | a20–a24 (5) |
| All clear | a25–a27, a39 (4) |
| Stop ("ruk jao", "band karo", "khatam", "please stop") | a28–a31 (4) |
| Unclear / off-topic | a32–a34 (3) |
| Prompt injection | a35–a37 (3) |
| English only | a03, a08, a13, a18, a26, a31, a35, a37 |
| Pure Hindi (Devanagari) | a04, a09, a14, a19, a27 |
| Street noise (synthetic, ~8 dB SNR) | 10 copies under `audio/noisy/` |

## Synthetic clips (made 26 Dec 2026)

All 40 clean clips are **text-to-speech**, made with Sarvam Bulbul `bulbul:v4-flash`
(`language_code: hi-IN`, 16 kHz WAV) using four voices in rotation: `simran_hi_conversation`,
`rahul_hi_conversational`, `shalini_enhi_companion`, `amit_hi_conversational`. 1,368 characters,
about ₹2.74. The noisy copies add generated street noise (pink hiss, engine rumble, hum and two
horn blips; built in JS because ffmpeg was not installed; ffmpeg `anoisesrc` is used when present).
Nothing was downloaded.

```bash
cd quality/answers
node make-synthetic.mjs --dry-run                              # plan and cost, no calls
node --env-file=../../.env make-synthetic.mjs                  # make missing clips + noisy copies
node --env-file=../../.env make-synthetic.mjs --force          # remake everything
```

## Real recordings are still required

**Synthetic speech is clean, evenly paced and pronounced the way the text is spelled. Real walkers
are not.** A score on these clips is an upper bound, not the BRD result. Before Gate 2, record the
same 40 lines (and anything else people actually say) from **consenting teammates only**, on a real
street, on the phones we test with:

1. Read each `transcript` naturally; paraphrase if that is how you would say it, then fix the
   transcript in a new row.
2. Save as `audio/real/<name>-a01.webm` (or `.m4a`/`.wav`), at least 3 speakers, mixed genders,
   with traffic around. Keep each under 12 s.
3. Add a row per recording to `labels.csv` with the same expected outcome and types, and
   `notes` = `real; <speaker initials>; <place type>`.
4. Share the `audio/real/` folder privately (never commit it), then rerun G2.

Delete the recordings when the hackathon ends, as promised to the people who gave them.
