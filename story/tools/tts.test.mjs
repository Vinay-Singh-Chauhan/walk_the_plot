import assert from "node:assert/strict";
import http from "node:http";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  DEFAULT_SCRIPT_PATH,
  DEFAULT_SPEAKERS,
  MAX_TEXT_CHARS,
  MAX_WORDS_PER_SENTENCE,
  buildTtsPayload,
  main,
  parseEnvText,
  redactSecret,
  synthesizeLine,
  validateScript,
} from "./tts.mjs";

const FAKE_KEY = "test-placeholder-key-not-real-99999";

async function startStubServer(handler) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test("gayab-ghanti script passes every BRD writing and inventory rule", async () => {
  const raw = await readFile(DEFAULT_SCRIPT_PATH, "utf8");
  const script = JSON.parse(raw);
  const res = validateScript(script);

  assert.equal(res.ok, true, `Validation errors:\n${res.errors.join("\n")}`);
  assert.equal(res.clueCount, 36, "Expected 3 questions × 4 clue keys × 3 variants = 36 clues");
  assert.ok(res.stopCount >= 5, `Expected >= 5 stop lines, got ${res.stopCount}`);
  assert.ok(res.fillerCount >= 4, `Expected >= 4 thinking fillers, got ${res.fillerCount}`);
  assert.ok(script.closingLine.includes("Cheezein ek din mein nahi toot-ti."));
  const b7 = script.beats.find((b) => b.id === "B7");
  assert.ok(b7.caption.includes(script.closingLine), "B7 caption must carry exact closing line");
  assert.equal(MAX_WORDS_PER_SENTENCE, 14);
});

test("validateScript catches sentences with 15+ words and text > 2500 chars", () => {
  const bad = {
    beats: [
      {
        id: "B1",
        type: "NARRATION",
        caption: "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen.",
        ttsText: "a".repeat(MAX_TEXT_CHARS + 1),
      },
    ],
    clues: {},
    stopLines: [],
    thinkingFillers: [],
    safety: [],
    retries: [],
  };
  const res = validateScript(bad);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => e.includes("15 words")));
  assert.ok(res.errors.some((e) => e.includes("exceeds 2500 chars")));
});

test("buildTtsPayload enforces Bulbul v4-flash contract and >2500 char guard", () => {
  const payload = buildTtsPayload({
    text: "नमस्ते, assistant.",
    speaker: DEFAULT_SPEAKERS[0],
  });
  assert.deepEqual(payload, {
    text: "नमस्ते, assistant.",
    language_code: "hi-IN",
    model: "bulbul:v4-flash",
    speaker: "ishita_enhi_companion",
    pace: 1.0,
    speech_sample_rate: 22050,
    output_audio_codec: "mp3",
    enable_preprocessing: true,
  });

  assert.throws(
    () => buildTtsPayload({ text: "x".repeat(MAX_TEXT_CHARS + 1), speaker: DEFAULT_SPEAKERS[0] }),
    /2500/,
  );
  assert.throws(() => buildTtsPayload({ text: "   ", speaker: DEFAULT_SPEAKERS[0] }), /non-empty/);
});

test("synthesizeLine sends verified header/body and decodes audios[0] mp3", async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "wtp-tts-ok-"));
  const expectedAudio = Buffer.from("ID3-fake-mp3-audio-payload");
  let captured;

  const stub = await startStubServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    captured = {
      method: req.method,
      url: req.url,
      headers: req.headers,
      body: JSON.parse(Buffer.concat(chunks).toString("utf8")),
    };
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        request_id: "req_stub_123",
        audios: [expectedAudio.toString("base64")],
      }),
    );
  });

  try {
    const result = await synthesizeLine({
      beatId: "B1",
      text: "नमस्ते, assistant.",
      speaker: "simran_hi_conversation",
      apiKey: FAKE_KEY,
      baseUrl: stub.baseUrl,
      outDir: tmpDir,
    });

    assert.equal(captured.method, "POST");
    assert.equal(captured.url, "/text-to-speech");
    assert.equal(captured.headers["api-subscription-key"], FAKE_KEY);
    assert.equal(captured.headers["content-type"], "application/json");
    assert.equal(captured.body.model, "bulbul:v4-flash");
    assert.equal(captured.body.language_code, "hi-IN");
    assert.equal(captured.body.speaker, "simran_hi_conversation");
    assert.equal(captured.body.pace, 1.0);
    assert.equal(captured.body.speech_sample_rate, 22050);
    assert.equal(captured.body.output_audio_codec, "mp3");
    assert.equal(captured.body.enable_preprocessing, true);

    assert.equal(result.status, 200);
    assert.equal(result.requestId, "req_stub_123");
    assert.equal(result.bytes, expectedAudio.length);

    const saved = await readFile(result.outputPath);
    assert.deepEqual(saved, expectedAudio);
    assert.equal(path.basename(result.outputPath), "B1-simran_hi_conversation.mp3");
  } finally {
    await stub.close();
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test("synthesizeLine aborts cleanly on timeout without leaking key or text", async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "wtp-tts-to-"));
  const secretPhrase = "SECRET_SCRIPT_LINE_NEVER_LOG";
  const stub = await startStubServer((_req, res) => {
    setTimeout(() => {
      if (!res.writableEnded) {
        res.writeHead(200);
        res.end("{}");
      }
    }, 500);
  });

  try {
    await assert.rejects(
      () =>
        synthesizeLine({
          beatId: "B1",
          text: secretPhrase,
          speaker: DEFAULT_SPEAKERS[0],
          apiKey: FAKE_KEY,
          baseUrl: stub.baseUrl,
          outDir: tmpDir,
          timeoutMs: 80,
        }),
      (err) => {
        assert.equal(err.code, "TTS_TIMEOUT");
        assert.ok(!err.message.includes(FAKE_KEY), "Error must not leak API key");
        assert.ok(!err.message.includes(secretPhrase), "Error must not leak script text");
        return true;
      },
    );
  } finally {
    await stub.close();
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test("synthesizeLine redacts key and script text on HTTP errors", async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "wtp-tts-err-"));
  const secretPhrase = "PRIVATE_STORY_TEXT";
  const stub = await startStubServer((_req, res) => {
    res.writeHead(403, {
      "Content-Type": "application/json",
      "x-request-id": "req_err_403",
    });
    res.end(JSON.stringify({ error: `bad key ${FAKE_KEY} for ${secretPhrase}` }));
  });

  try {
    await assert.rejects(
      () =>
        synthesizeLine({
          beatId: "B1",
          text: secretPhrase,
          speaker: DEFAULT_SPEAKERS[0],
          apiKey: FAKE_KEY,
          baseUrl: stub.baseUrl,
          outDir: tmpDir,
        }),
      (err) => {
        assert.equal(err.code, "TTS_HTTP_ERROR");
        assert.equal(err.status, 403);
        assert.equal(err.requestId, "req_err_403");
        assert.ok(!err.message.includes(FAKE_KEY), "Error must not leak API key");
        assert.ok(!err.message.includes(secretPhrase), "Error must not leak script text");
        return true;
      },
    );
  } finally {
    await stub.close();
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test("parseEnvText and redactSecret handle .env syntax and masking", () => {
  const env = parseEnvText(`
    # comment
    SARVAM_API_KEY="${FAKE_KEY}"
    TARA_SPEAKER='aparna_hi_customer'
    EMPTY=
  `);
  assert.equal(env.SARVAM_API_KEY, FAKE_KEY);
  assert.equal(env.TARA_SPEAKER, "aparna_hi_customer");
  assert.equal(env.EMPTY, "");
  assert.equal(redactSecret(`fail ${FAKE_KEY}!`, FAKE_KEY), "fail [REDACTED]!");
});

test("CLI --dry-run validates and makes zero API calls without any key", async () => {
  const tmpRepo = await mkdtemp(path.join(os.tmpdir(), "wtp-tts-cli-"));
  const logs = [];
  const errs = [];
  let fetchCalled = false;

  try {
    const code = await main(["--sample", "B1", "--dry-run"], {
      repoRoot: tmpRepo,
      env: {},
      logger: (msg) => logs.push(msg),
      errorLogger: (msg) => errs.push(msg),
      fetchImpl: async () => {
        fetchCalled = true;
        throw new Error("Should not call fetch in --dry-run");
      },
    });
    assert.equal(code, 0, errs.join("\n"));
    assert.equal(fetchCalled, false);
    const out = logs.join("\n");
    assert.ok(out.includes("model=bulbul:v4-flash"));
    assert.ok(out.includes("ishita_enhi_companion"));
    assert.ok(out.includes("simran_hi_conversation"));
    assert.ok(out.includes("aparna_hi_customer"));
    assert.ok(out.includes("36 clues"));
  } finally {
    await rm(tmpRepo, { recursive: true, force: true });
  }
});

test("CLI --sample loads key from .env, writes 3 mp3 files, and never logs key", async () => {
  const tmpRepo = await mkdtemp(path.join(os.tmpdir(), "wtp-tts-sample-"));
  const outDir = path.join(tmpRepo, "samples");
  const logs = [];
  const errs = [];
  const audio = Buffer.from("mp3bytes");

  await writeFile(path.join(tmpRepo, ".env"), `SARVAM_API_KEY=${FAKE_KEY}\n`);

  const stub = await startStubServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ request_id: "req_s", audios: [audio.toString("base64")] }));
  });

  try {
    const code = await main(["--sample", "B1", "--out", outDir, "--base-url", stub.baseUrl], {
      repoRoot: tmpRepo,
      env: {},
      logger: (msg) => logs.push(msg),
      errorLogger: (msg) => errs.push(msg),
    });
    assert.equal(code, 0, errs.join("\n"));
    assert.equal(logs.length, 3);
    assert.ok(!logs.join("\n").includes(FAKE_KEY));
    for (const speaker of DEFAULT_SPEAKERS) {
      const saved = await readFile(path.join(outDir, `B1-${speaker}.mp3`));
      assert.deepEqual(saved, audio);
    }
  } finally {
    await stub.close();
    await rm(tmpRepo, { recursive: true, force: true });
  }
});
