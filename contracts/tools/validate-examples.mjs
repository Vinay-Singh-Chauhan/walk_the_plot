#!/usr/bin/env node
// Validates openapi.yaml itself, then every file in examples/ against the
// response it documents (or the content-pack schema for packs).
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileErrors, validate as validateOpenApiDocument } from '@readme/openapi-parser';
import { EXAMPLES_DIR, OPENAPI_PATH, createOpenApiValidator, formatAjvErrors, loadOpenApi, readJson } from './lib.mjs';
import { validatePack } from './validate-pack.mjs';

/** Every example and the documented response it must match. */
export const EXAMPLES = {
  'health.json': { method: 'get', path: '/health', status: 200 },
  'walk-start.json': { method: 'post', path: '/walks', status: 201 },
  'answer-problem-two-findings.json': { method: 'post', path: '/walks/{id}/answers', status: 200 },
  'answer-clear.json': { method: 'post', path: '/walks/{id}/answers', status: 200 },
  'answer-needs-tap.json': { method: 'post', path: '/walks/{id}/answers', status: 200 },
  'answer-stop.json': { method: 'post', path: '/walks/{id}/answers', status: 200 },
  'summary.json': { method: 'get', path: '/walks/{id}/summary', status: 200 },
  'report.json': { method: 'patch', path: '/reports/{id}', status: 200 },
  'complaint.json': { method: 'post', path: '/reports/{id}/complaint', status: 200 },
  'map-reports.json': { method: 'get', path: '/reports', status: 200 },
  'error-409.json': { method: 'post', path: '/walks/{id}/answers', status: 409 },
  'handoff.json': { method: 'post', path: '/walks/{id}/handoff', status: 201 },
  'handoff-redeemed.json': { method: 'post', path: '/handoffs/redeem', status: 200 },
  'account-session.json': { method: 'post', path: '/auth/google', status: 200 },
  'account.json': { method: 'get', path: '/me', status: 200 },
  'walk-days.json': { method: 'get', path: '/me/days', status: 200 },
  'activity-summary.json': { method: 'get', path: '/me/summary', status: 200 },
  'case-progress.json': { method: 'get', path: '/me/progress', status: 200 },
  'sample-pack.json': { pack: true },
};

export async function validateOpenApiFile() {
  const result = await validateOpenApiDocument(OPENAPI_PATH);
  return result.valid ? [] : [compileErrors(result)];
}

/** Returns { file, errors[] } for every example, and flags unmapped files. */
export function validateExamples() {
  const validator = createOpenApiValidator(loadOpenApi());
  const results = [];
  const files = readdirSync(EXAMPLES_DIR).filter((f) => f.endsWith('.json')).sort();
  for (const file of files) {
    const target = EXAMPLES[file];
    const data = readJson(join(EXAMPLES_DIR, file));
    if (!target) {
      results.push({ file, errors: ['no entry in EXAMPLES; say which response it shows'] });
    } else if (target.pack) {
      results.push({ file, errors: validatePack(data) });
    } else {
      const { ok, errors } = validator.validateResponse(target, data);
      results.push({ file, errors: ok ? [] : [formatAjvErrors(errors)] });
    }
  }
  for (const file of Object.keys(EXAMPLES)) {
    if (!files.includes(file)) results.push({ file, errors: ['listed in EXAMPLES but missing from examples/'] });
  }
  return results;
}

async function main() {
  let failed = false;
  const docErrors = await validateOpenApiFile();
  if (docErrors.length) {
    failed = true;
    console.error(`FAIL openapi.yaml\n${docErrors.join('\n')}`);
  } else {
    console.log('ok   openapi.yaml (OpenAPI 3.1 document is valid)');
  }
  for (const { file, errors } of validateExamples()) {
    if (errors.length) {
      failed = true;
      console.error(`FAIL examples/${file}\n${errors.map((e) => `  ${e}`).join('\n')}`);
    } else {
      console.log(`ok   examples/${file}`);
    }
  }
  return failed ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main();
}
