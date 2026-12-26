import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import http from "node:http";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import {
  generateAllSfxBuffers,
  generateBell,
  generateChime,
  generateFootsteps,
} from "./sfx.mjs";
import {
  parseAudioDurationMs,
  parseMp3DurationMs,
  parseWavDurationMs,
  sha256Hex,
} from "./mp3-duration.mjs";
import {
  DEFAULT_TARA_SPEAKER,
  main,
  resolveLanguage,
  resolvePackIds,
} from "./build-pack.mjs";

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const VALIDATE_PACK_SCRIPT = path.join(REPO_ROOT, "contracts", "tools", "validate-pack.mjs");
const DEFAULT_SCRIPT = path.join(REPO_ROOT, "story", "script", "gayab-ghanti.lines.json");
const FAKE_KEY = "test-placeholder-key-pack-builder-88888";

/**
 * Builds deterministic valid MPEG-2 Layer III CBR frames (22050 Hz, 64 kbps, mono).
 * Each MPEG-2 L3 frame carries 576 samples -> ~26.122 ms/frame.
 * Frame size = floor(((576 / 8) * 64000) / 22050) + 0 = 208 bytes.
 */
function buildSyntheticMp3(frameCount = 4) {
  const frameSize = 208;
  const frame = Buffer.alloc(frameSize, 0x00);
  // 0xFF 0xF3: syncword(11)=1, version(2)=MPEG2(10), layer(2)=III(01), crc(1)=none(1)
  // 0x80: bitrateIdx(4)=8(64kbps), sampleRateIdx(2)=0(22050Hz), padding(1)=0, private(1)=0
  // 0xC0: channelMode(2)=mono(11)
  frame[0] = 0xff;
  frame[1] = 0xf3;
  frame[2] = 0x80;
  frame[3] = 0xc0;
  return Buffer.concat(Array.from({ length: frameCount }, () => frame));
}

function buildId3v2Header(payloadSize = 10) {
  const header = Buffer.alloc(10 + payloadSize, 0x00);
  header.write("ID3", 0, "ascii");
  header[3] = 3; // ID3v2.3
  header[4] = 0;
  header[5] = 0;
  header[6] = (payloadSize >> 21) & 0x7f;
  header[7] = (payloadSize >> 14) & 0x7f;
  header[8] = (payloadSize >> 7) & 0x7f;
  header[9] = payloadSize & 0x7f;
  return header;
}

function measureWavPeak(buffer) {
  let maxAbs = 0;
  for (let offset = 44; offset + 2 <= buffer.length; offset += 2) {
    const sample = Math.abs(buffer.readInt16LE(offset));
    if (sample > maxAbs) maxAbs = sample;
  }
  return maxAbs / 32767;
}

async function startStubServer(handler) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function makeSyntheticNonHindiScript(language = "ta-IN") {
  const makeClueSet = (prefix) => ({
    POTHOLE: [1, 2, 3].map((i) => ({
      id: `${prefix}_pothole_${i}`,
      caption: `Tamil pothole clue ${i}.`,
      ttsText: `குழி குறிப்பு ${i}.`,
    })),
    GARBAGE: [1, 2, 3].map((i) => ({
      id: `${prefix}_garbage_${i}`,
      caption: `Tamil garbage clue ${i}.`,
      ttsText: `குப்பை குறிப்பு ${i}.`,
    })),
    STREETLIGHT: [1, 2, 3].map((i) => ({
      id: `${prefix}_streetlight_${i}`,
      caption: `Tamil streetlight clue ${i}.`,
      ttsText: `விளக்கு குறிப்பு ${i}.`,
    })),
    CLEAR: [1, 2, 3].map((i) => ({
      id: `${prefix}_clear_${i}`,
      caption: `Tamil clear clue ${i}.`,
      ttsText: `தெளிவு குறிப்பு ${i}.`,
    })),
  });

  return {
    packId: "test-story-ta",
    version: 2,
    title: "Test Story (Tamil)",
    language,
    evaluator: "STREET",
    model: "bulbul:v4-flash",
    defaultPace: 1.0,
    costPer1kCharsInr: 2.0,
    beats: [
      { id: "B1", type: "NARRATION", next: "B2", caption: "Intro line.", ttsText: "வணக்கம்." },
      { id: "B2", type: "NARRATION", next: "Q1", caption: "Second line.", ttsText: "இரண்டாவது." },
      { id: "Q1", type: "QUESTION", next: "B3", caption: "Question one?", ttsText: "கேள்வி ஒன்று?" },
      { id: "B3", type: "NARRATION", next: "Q2", caption: "Third line.", ttsText: "மூன்றாவது." },
      { id: "Q2", type: "QUESTION", next: "B4", caption: "Question two?", ttsText: "கேள்வி இரண்டு?" },
      { id: "B4", type: "NARRATION", next: "Q3", caption: "Fourth line.", ttsText: "நான்காவது." },
      { id: "Q3", type: "QUESTION", next: "B5", caption: "Question three?", ttsText: "கேள்வி மூன்று?" },
      { id: "B5", type: "NARRATION", next: "B6", caption: "Fifth line.", ttsText: "ஐந்தாவது." },
      { id: "B6", type: "NARRATION", next: "B7", caption: "Sixth line.", ttsText: "ஆறாவது." },
      { id: "B7", type: "ENDING", next: null, caption: "Ending line.", ttsText: "முடிவு." },
    ],
    clues: {
      Q1: makeClueSet("q1"),
      Q2: makeClueSet("q2"),
      Q3: makeClueSet("q3"),
    },
    stopLines: [1, 2, 3, 4, 5].map((i) => ({
      id: `stop_${i}`,
      caption: `Stop ${i}.`,
      ttsText: `நில் ${i}.`,
    })),
    thinkingFillers: [1, 2, 3, 4].map((i) => ({
      id: `filler_${i}`,
      caption: `Thinking ${i}.`,
      ttsText: `யோசனை ${i}.`,
    })),
    safety: [
      { id: "safety_1", caption: "Watch traffic.", ttsText: "கவனம்." },
      { id: "safety_confirm", caption: "Ready to walk.", ttsText: "தயார்." },
    ],
    retries: [
      { id: "retry_1", caption: "Say again.", ttsText: "மீண்டும் சொல்." },
      { id: "needs_tap_1", caption: "Tap below.", ttsText: "கீழே தட்டு." },
    ],
    tapConfirmations: [
      { id: "tap_pothole", caption: "Pothole noted.", ttsText: "குழி குறிக்கப்பட்டது." },
      { id: "tap_garbage", caption: "Garbage noted.", ttsText: "குப்பை குறிக்கப்பட்டது." },
      { id: "tap_streetlight", caption: "Light noted.", ttsText: "விளக்கு குறிக்கப்பட்டது." },
      { id: "tap_clear", caption: "Clear noted.", ttsText: "தெளிவு குறிக்கப்பட்டது." },
    ],
    utility: [{ id: "end_early", caption: "Saved progress.", ttsText: "சேமிக்கப்பட்டது." }],
    demoCut: {
      lines: [
        { id: "demo_intro", caption: "Demo intro.", ttsText: "அறிமுகம்." },
        { id: "demo_reveal", caption: "Demo reveal.", ttsText: "வெளிப்பாடு." },
        { id: "demo_hook", caption: "Demo hook.", ttsText: "தொடக்கம்." },
      ],
    },
  };
}

test("sfx generator produces deterministic, valid, quiet PCM WAV files", () => {
  const chime1 = generateChime();
  const chime2 = generateChime();
  assert.deepEqual(chime1, chime2, "SFX output must be deterministic");

  const bell = generateBell();
  const footsteps = generateFootsteps();

  for (const [name, buf, minMs, maxMs] of [
    ["chime", chime1, 400, 500],
    ["bell", bell, 1150, 1250],
    ["footsteps", footsteps, 1950, 2050],
  ]) {
    assert.equal(buf.toString("ascii", 0, 4), "RIFF", `${name} must start with RIFF`);
    assert.equal(buf.toString("ascii", 8, 12), "WAVE", `${name} must contain WAVE`);
    assert.equal(buf.readUInt16LE(20), 1, `${name} must be PCM`);
    assert.equal(buf.readUInt16LE(22), 1, `${name} must be mono`);
    assert.equal(buf.readUInt32LE(24), 22050, `${name} must be 22050 Hz`);
    assert.equal(buf.readUInt16LE(34), 16, `${name} must be 16-bit`);

    const dur = parseWavDurationMs(buf);
    assert.ok(dur >= minMs && dur <= maxMs, `${name} duration ${dur}ms outside [${minMs}, ${maxMs}]`);

    const peak = measureWavPeak(buf);
    assert.ok(peak > 0.05 && peak <= 0.14, `${name} peak ${peak.toFixed(3)} should be quiet (~-18 dBFS)`);
  }

  const all = generateAllSfxBuffers();
  assert.deepEqual(Object.keys(all).sort(), ["bell", "chime", "footsteps"]);
});

test("mp3/wav duration parser and sha256 compute exact values and reject corrupt files", () => {
  const fourFrames = buildSyntheticMp3(4);
  // 4 * 576 / 22050 * 1000 = 104.4897 -> 104 ms
  assert.equal(parseMp3DurationMs(fourFrames), 104);
  assert.equal(parseAudioDurationMs(fourFrames, "b1.mp3"), 104);

  const withId3 = Buffer.concat([buildId3v2Header(16), buildSyntheticMp3(8)]);
  // 8 * 576 / 22050 * 1000 = 208.979 -> 209 ms
  assert.equal(parseMp3DurationMs(withId3), 209);

  assert.match(sha256Hex(fourFrames), /^[0-9a-f]{64}$/);
  assert.equal(sha256Hex(fourFrames), sha256Hex(fourFrames));

  assert.throws(() => parseMp3DurationMs(Buffer.from("not-an-mp3")), /no valid MPEG/i);
  assert.throws(() => parseWavDurationMs(Buffer.from("bad-wav")), /too small|RIFF/i);
  assert.throws(() => parseMp3DurationMs(Buffer.alloc(0)), /too small/i);
});

test("resolveLanguage and resolvePackIds support 12+ languages with no hardcoded hi-IN", () => {
  assert.deepEqual(resolveLanguage("hi", undefined), { languageCode: "hi-IN", langSlug: "hi" });
  assert.deepEqual(resolveLanguage("ta", undefined), { languageCode: "ta-IN", langSlug: "ta" });
  assert.deepEqual(resolveLanguage("or", undefined), { languageCode: "od-IN", langSlug: "od" });
  assert.deepEqual(resolveLanguage(null, "ml-IN"), { languageCode: "ml-IN", langSlug: "ml" });
  assert.throws(() => resolveLanguage(null, null), /Missing language/);

  assert.deepEqual(resolvePackIds("gayab-ghanti", "gayab-ghanti-hi", "hi"), {
    basePackId: "gayab-ghanti",
    fullPackId: "gayab-ghanti-hi",
    demoPackId: "gayab-ghanti-demo-hi",
  });
  assert.deepEqual(resolvePackIds(null, "test-story-ta", "ta"), {
    basePackId: "test-story",
    fullPackId: "test-story-ta",
    demoPackId: "test-story-demo-ta",
  });
});

test("build-pack --dry-run makes zero API calls, prints ₹13.94 estimate, and validates both packs", async () => {
  const tmpRepo = await mkdtemp(path.join(os.tmpdir(), "wtp-f2-dry-"));
  const logs = [];
  const errs = [];
  let fetchCalls = 0;

  try {
    const code = await main(
      ["--speaker", DEFAULT_TARA_SPEAKER, "--dry-run", "--out", path.join(tmpRepo, "packs")],
      {
        repoRoot: REPO_ROOT,
        env: {},
        logger: (m) => logs.push(m),
        errorLogger: (m) => errs.push(m),
        fetchImpl: async () => {
          fetchCalls += 1;
          throw new Error("dry-run must never call fetch");
        },
      },
    );
    assert.equal(code, 0, errs.join("\n"));
    assert.equal(fetchCalls, 0);
    const out = logs.join("\n");
    assert.ok(out.includes("6969"), "Should report 6969 total chars");
    assert.ok(out.includes("₹13.94"), "Should report ₹13.94 estimated cost");
    assert.ok(out.includes("ishita_enhi_companion"), "Should report chosen speaker");
    assert.ok(out.includes("Dry-run schema OK"), "Both dry-run packs should pass schema validator");
  } finally {
    await rm(tmpRepo, { recursive: true, force: true });
  }
});

test("build-pack end-to-end builds valid full + demo packs against mock server and supports --skip-existing and --copy-to", async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "wtp-f2-e2e-"));
  const outDir = path.join(tmpDir, "packs");
  const copyDir = path.join(tmpDir, "public-packs");
  const fakeMp3 = buildSyntheticMp3(10); // 10 * 576 / 22050 * 1000 = 261 ms
  const expectedSha = sha256Hex(fakeMp3);

  const requests = [];
  const stub = await startStubServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    requests.push({ headers: req.headers, body });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        request_id: `req_${requests.length}`,
        audios: [fakeMp3.toString("base64")],
      }),
    );
  });

  const logs = [];
  const errs = [];

  try {
    const code = await main(
      [
        "--lang",
        "hi",
        "--pack-id",
        "gayab-ghanti",
        "--version",
        "1",
        "--speaker",
        "ishita_enhi_companion",
        "--out",
        outDir,
        "--copy-to",
        copyDir,
        "--base-url",
        stub.baseUrl,
      ],
      {
        repoRoot: REPO_ROOT,
        env: { SARVAM_API_KEY: FAKE_KEY },
        logger: (m) => logs.push(m),
        errorLogger: (m) => errs.push(m),
      },
    );

    assert.equal(code, 0, errs.join("\n"));
    assert.equal(requests.length, 70, "All 70 unique script lines should be synthesized once");
    assert.equal(requests[0].body.model, "bulbul:v4-flash");
    assert.equal(requests[0].body.speaker, "ishita_enhi_companion");
    assert.equal(requests[0].body.language_code, "hi-IN");
    assert.equal(requests[0].headers["api-subscription-key"], FAKE_KEY);
    assert.ok(!logs.join("\n").includes(FAKE_KEY), "Logs must never leak API key");

    const fullPackPath = path.join(outDir, "gayab-ghanti-hi", "v1", "pack.json");
    const demoPackPath = path.join(outDir, "gayab-ghanti-demo-hi", "v1", "pack.json");
    const fullMetaPath = path.join(outDir, "gayab-ghanti-hi", "v1", "meta.json");
    const fullApprovalsPath = path.join(outDir, "gayab-ghanti-hi", "v1", "approvals.md");
    const copiedFullPackPath = path.join(copyDir, "gayab-ghanti-hi", "v1", "pack.json");
    const copiedDemoPackPath = path.join(copyDir, "gayab-ghanti-demo-hi", "v1", "pack.json");

    // Validate BOTH packs with the real contracts validator CLI subprocess.
    const { stdout } = await execFileAsync("node", [
      VALIDATE_PACK_SCRIPT,
      fullPackPath,
      demoPackPath,
      copiedFullPackPath,
      copiedDemoPackPath,
    ]);
    assert.ok(stdout.includes("ok   "), `Expected ok from validate-pack.mjs, got: ${stdout}`);

    const fullPack = JSON.parse(await readFile(fullPackPath, "utf8"));
    const demoPack = JSON.parse(await readFile(demoPackPath, "utf8"));
    const meta = JSON.parse(await readFile(fullMetaPath, "utf8"));
    const approvals = await readFile(fullApprovalsPath, "utf8");

    assert.equal(fullPack.packId, "gayab-ghanti-hi");
    assert.equal(fullPack.beats.length, 10);
    assert.equal(fullPack.lines.stop.length, 6);
    assert.equal(fullPack.lines.thinking.length, 5);
    assert.equal(fullPack.lines.safety.length, 2);
    assert.equal(fullPack.lines.retry.length, 3);
    assert.equal(fullPack.lines.tapPrompt.length, 4);
    assert.equal(fullPack.beats[0].audio.durationMs, 261);
    assert.equal(fullPack.beats[0].audio.sha256, expectedSha);
    assert.ok(fullPack.sfx.chime.file === "sfx/chime.wav");
    assert.ok(fullPack.sfx.bell.file === "sfx/bell.wav");
    assert.ok(fullPack.sfx.footsteps.file === "sfx/footsteps.wav");

    assert.equal(demoPack.packId, "gayab-ghanti-demo-hi");
    assert.deepEqual(
      demoPack.beats.map((b) => b.id),
      ["demo_intro", "Q1", "demo_reveal", "demo_hook"],
    );
    // Verify reused Q1 audio actually exists inside demo pack directory.
    const demoQ1 = await readFile(path.join(outDir, "gayab-ghanti-demo-hi", "v1", "audio", "Q1.mp3"));
    assert.deepEqual(demoQ1, fakeMp3);

    // meta.json is separate sibling file with build metadata.
    assert.equal(meta.speaker, "ishita_enhi_companion");
    assert.equal(meta.model, "bulbul:v4-flash");
    assert.equal(meta.totalChars, 6969);
    assert.equal(meta.estimatedCostInr, 13.94);
    assert.equal("speaker" in fullPack, false, "pack.json must not include speaker metadata");
    assert.ok(approvals.includes("[ ] | `audio/B1.mp3`"));

    // Second run with --skip-existing should make ZERO additional Sarvam API calls.
    const callsBeforeSkip = requests.length;
    const skipLogs = [];
    const skipErrs = [];
    const skipCode = await main(
      [
        "--lang",
        "hi",
        "--pack-id",
        "gayab-ghanti",
        "--version",
        "1",
        "--speaker",
        "ishita_enhi_companion",
        "--out",
        outDir,
        "--skip-existing",
        "--base-url",
        stub.baseUrl,
      ],
      {
        repoRoot: REPO_ROOT,
        env: {}, // Prove it can rebuild strictly from existing files without needing key.
        logger: (m) => skipLogs.push(m),
        errorLogger: (m) => skipErrs.push(m),
      },
    );
    assert.equal(skipCode, 0, skipErrs.join("\n"));
    assert.equal(requests.length, callsBeforeSkip, "--skip-existing must not call Sarvam for existing clips");
    assert.ok(skipLogs.join("\n").includes("apiCalls=0 skipped=70"));
  } finally {
    await stub.close();
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test("build-pack does not leak API key on HTTP error", async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "wtp-f2-err-"));
  const stub = await startStubServer((_req, res) => {
    res.writeHead(401, { "Content-Type": "application/json", "x-request-id": "req_bad_401" });
    res.end(JSON.stringify({ message: `invalid key ${FAKE_KEY}` }));
  });
  const errs = [];

  try {
    const code = await main(
      [
        "--script",
        DEFAULT_SCRIPT,
        "--out",
        tmpDir,
        "--base-url",
        stub.baseUrl,
      ],
      {
        repoRoot: REPO_ROOT,
        env: { SARVAM_API_KEY: FAKE_KEY },
        logger: () => {},
        errorLogger: (m) => errs.push(m),
      },
    );
    assert.equal(code, 1);
    assert.ok(errs.join("\n").includes("401"));
    assert.ok(!errs.join("\n").includes(FAKE_KEY), "Error log must never leak SARVAM_API_KEY");
  } finally {
    await stub.close();
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test("build-pack works with a synthetic non-Hindi script fixture (ta-IN)", async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "wtp-f2-ta-"));
  const scriptPath = path.join(tmpDir, "test-ta.lines.json");
  const outDir = path.join(tmpDir, "packs");
  await writeFile(scriptPath, JSON.stringify(makeSyntheticNonHindiScript("ta-IN"), null, 2));

  const fakeMp3 = buildSyntheticMp3(6);
  const seenLangs = new Set();
  const stub = await startStubServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    seenLangs.add(body.language_code);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ request_id: "req_ta", audios: [fakeMp3.toString("base64")] }));
  });

  const errs = [];
  try {
    const code = await main(
      ["--script", scriptPath, "--out", outDir, "--speaker", "ishita_enhi_companion", "--base-url", stub.baseUrl],
      {
        repoRoot: REPO_ROOT,
        env: { SARVAM_API_KEY: FAKE_KEY },
        logger: () => {},
        errorLogger: (m) => errs.push(m),
      },
    );
    assert.equal(code, 0, errs.join("\n"));
    assert.deepEqual([...seenLangs], ["ta-IN"], "Must send script's language_code without defaulting to hi-IN");

    const fullPackPath = path.join(outDir, "test-story-ta", "v2", "pack.json");
    const demoPackPath = path.join(outDir, "test-story-demo-ta", "v2", "pack.json");
    await execFileAsync("node", [VALIDATE_PACK_SCRIPT, fullPackPath, demoPackPath]);

    const fullPack = JSON.parse(await readFile(fullPackPath, "utf8"));
    assert.equal(fullPack.language, "ta-IN");
    assert.equal(fullPack.version, 2);
  } finally {
    await stub.close();
    await rm(tmpDir, { recursive: true, force: true });
  }
});
