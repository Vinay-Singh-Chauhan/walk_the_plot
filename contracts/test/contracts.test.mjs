import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { renderMockExamples, OUTPUT_PATH as MOCKS_PATH } from '../tools/gen-mock-examples.mjs';
import { CONTRACTS_DIR, EXAMPLES_DIR, PACK_SCHEMA_PATH, loadOpenApi, readJson } from '../tools/lib.mjs';
import { validateExamples, validateOpenApiFile } from '../tools/validate-examples.mjs';
import { checkPackRules, validatePack } from '../tools/validate-pack.mjs';

const samplePack = () => structuredClone(readJson(join(EXAMPLES_DIR, 'sample-pack.json')));

describe('openapi.yaml and examples', () => {
  test('openapi.yaml is a valid OpenAPI 3.1 document', async () => {
    assert.deepEqual(await validateOpenApiFile(), []);
  });

  test('every example validates against the response it documents', () => {
    const failures = validateExamples().filter((r) => r.errors.length);
    assert.deepEqual(failures, []);
  });

  test('enums match the PRD exactly', () => {
    const s = loadOpenApi().components.schemas;
    assert.deepEqual(s.ProblemType.enum, ['POTHOLE', 'GARBAGE', 'STREETLIGHT']);
    assert.deepEqual(s.ClueKey.enum, ['POTHOLE', 'GARBAGE', 'STREETLIGHT', 'CLEAR']);
    assert.deepEqual(s.Outcome.enum, ['PROBLEM', 'CLEAR', 'UNCLEAR', 'NEEDS_TAP', 'STOP']);
    assert.deepEqual(s.ReportStatus.enum, ['DRAFT', 'CONFIRMED', 'FIXED', 'DELETED']);
    assert.deepEqual(s.BeatType.enum, ['NARRATION', 'QUESTION', 'ENDING']);
    assert.deepEqual(s.EvaluatorType.enum, ['STREET', 'EXAM']);
  });

  test('content-pack schema enums match openapi.yaml', () => {
    const api = loadOpenApi().components.schemas;
    const pack = readJson(PACK_SCHEMA_PATH).$defs;
    for (const name of ['ClueKey', 'BeatType', 'EvaluatorType']) {
      assert.deepEqual(pack[name].enum, api[name].enum, name);
    }
  });

  test('every private path requires its own token; map list, health, start, redeem, tester sign-up and Google sign-in are public', () => {
    const doc = loadOpenApi();
    assert.deepEqual(doc.components.securitySchemes.walkToken, {
      type: 'apiKey',
      in: 'header',
      name: 'X-Walk-Token',
      description: doc.components.securitySchemes.walkToken.description,
    });
    assert.equal(doc.components.securitySchemes.accountToken.in, 'header');
    assert.equal(doc.components.securitySchemes.accountToken.name, 'X-Account-Token');
    const publicOps = new Set([
      'get /health',
      'post /walks',
      'get /reports',
      'post /handoffs/redeem',
      'post /testers',
      'post /auth/google',
    ]);
    const isAccount = (path) => path === '/auth/logout' || path === '/me' || path.startsWith('/me/');
    for (const [path, item] of Object.entries(doc.paths)) {
      for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
        if (!item[method]) continue;
        const key = `${method} ${path}`;
        const security = item[method].security ?? doc.security;
        if (publicOps.has(key)) assert.deepEqual(security, [], key);
        else assert.deepEqual(security, [isAccount(path) ? { accountToken: [] } : { walkToken: [] }], key);
      }
    }
  });

  test('account replies hold no name, email or Google ID', () => {
    const { Account, AccountSession } = loadOpenApi().components.schemas;
    assert.deepEqual(Object.keys(Account.properties), ['heightCm', 'createdAt']);
    assert.deepEqual(Object.keys(AccountSession.properties), ['token', 'expiresAt', 'account']);
  });
});

describe('validate-pack', () => {
  test('accepts the sample pack', () => {
    assert.deepEqual(validatePack(samplePack()), []);
  });

  test('rejects a dangling next', () => {
    const pack = samplePack();
    pack.beats.find((b) => b.id === 'B2').next = 'B9';
    const errors = validatePack(pack);
    assert.ok(errors.some((e) => e.includes('next "B9" does not resolve')), errors.join('\n'));
  });

  test('rejects a STREET question missing a clue key', () => {
    const pack = samplePack();
    delete pack.beats.find((b) => b.id === 'Q1').clues.STREETLIGHT;
    const errors = validatePack(pack);
    assert.ok(errors.some((e) => e.includes('missing clue key STREETLIGHT')), errors.join('\n'));
    assert.ok(errors.some((e) => e.startsWith('schema:')), 'the schema also rejects it');
  });

  test('rejects an empty clue list', () => {
    const pack = samplePack();
    pack.beats.find((b) => b.id === 'Q1').clues.CLEAR = [];
    assert.ok(validatePack(pack).some((e) => e.includes('missing clue key CLEAR')));
  });

  test('rejects a cycle and a path that never reaches ENDING', () => {
    const pack = samplePack();
    pack.beats.find((b) => b.id === 'B2').next = 'B1';
    const errors = checkPackRules(pack);
    assert.ok(errors.some((e) => e.startsWith('cycle: B1 -> Q1 -> B2 -> B1')), errors.join('\n'));
    assert.ok(errors.some((e) => e.includes('"END" is not reachable')), errors.join('\n'));
  });

  test('rejects a narration with no next and an unknown firstBeat', () => {
    const pack = samplePack();
    delete pack.beats.find((b) => b.id === 'B2').next;
    pack.firstBeat = 'B0';
    const errors = checkPackRules(pack);
    assert.ok(errors.some((e) => e.includes('"B2" has no next')), errors.join('\n'));
    assert.ok(errors.some((e) => e.includes('firstBeat "B0" does not resolve')), errors.join('\n'));
  });

  test('rejects a bad checksum and a missing caption', () => {
    const pack = samplePack();
    pack.beats[0].audio.sha256 = 'abc';
    delete pack.beats[1].audio.caption;
    const [schemaError] = validatePack(pack);
    assert.match(schemaError, /sha256/);
    assert.match(schemaError, /caption/);
  });

  test('accepts lines and sfx, and rejects unknown line kinds and empty lists', () => {
    const pack = samplePack();
    assert.ok(pack.lines?.stop?.length && pack.sfx?.chime, 'sample pack should show lines and sfx');
    assert.deepEqual(validatePack(pack), []);

    const unknown = samplePack();
    unknown.lines.shout = unknown.lines.stop;
    assert.ok(validatePack(unknown).length > 0);

    const empty = samplePack();
    empty.lines.thinking = [];
    assert.ok(validatePack(empty).length > 0);
  });
});

describe('generated app files are in sync', () => {
  test('app/src/api/mocks/examples.ts matches contracts/examples', () => {
    assert.equal(readFileSync(MOCKS_PATH, 'utf8'), renderMockExamples(), 'run `pnpm gen:mocks`');
  });

  test('app/src/api/schema.d.ts matches openapi.yaml', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wtp-types-'));
    try {
      const out = join(dir, 'schema.d.ts');
      execFileSync(join(CONTRACTS_DIR, 'node_modules', '.bin', 'openapi-typescript'), ['openapi.yaml', '-o', out], {
        cwd: CONTRACTS_DIR,
        stdio: 'ignore',
      });
      const committed = readFileSync(join(CONTRACTS_DIR, '..', 'app', 'src', 'api', 'schema.d.ts'), 'utf8');
      assert.equal(committed, readFileSync(out, 'utf8'), 'run `pnpm gen:types`');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
