// Shared helpers for the contract validators.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormatsModule from 'ajv-formats';
import { parse as parseYaml } from 'yaml';

const addFormats = addFormatsModule.default ?? addFormatsModule;

export const CONTRACTS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OPENAPI_PATH = join(CONTRACTS_DIR, 'openapi.yaml');
export const PACK_SCHEMA_PATH = join(CONTRACTS_DIR, 'content-pack.schema.json');
export const EXAMPLES_DIR = join(CONTRACTS_DIR, 'examples');

const OPENAPI_DEFS_ID = 'https://walktheplot.app/contracts/openapi-schemas.json';

export function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function loadOpenApi() {
  return parseYaml(readFileSync(OPENAPI_PATH, 'utf8'));
}

export function newAjv() {
  const ajv = new Ajv2020({ allErrors: true, strict: true, strictTypes: false, strictRequired: false });
  addFormats(ajv);
  // OpenAPI file payloads; never validated as JSON.
  ajv.addFormat('binary', true);
  return ajv;
}

/** Rewrites OpenAPI component refs so the schemas compile as plain JSON Schema 2020-12. */
function rewriteRefs(node) {
  if (Array.isArray(node)) return node.map(rewriteRefs);
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === '$ref' && typeof v === 'string' && v.startsWith('#/components/schemas/')) {
        out[k] = `${OPENAPI_DEFS_ID}#/$defs/${v.slice('#/components/schemas/'.length)}`;
      } else {
        out[k] = rewriteRefs(v);
      }
    }
    return out;
  }
  return node;
}

/** Follows a local `#/components/...` ref inside the OpenAPI document. */
function deref(doc, node) {
  let cur = node;
  while (cur && typeof cur.$ref === 'string' && !cur.$ref.startsWith('#/components/schemas/')) {
    cur = cur.$ref
      .slice(2)
      .split('/')
      .reduce((acc, part) => acc?.[part], doc);
  }
  return cur;
}

/**
 * Returns a validator for the body of one documented response, so an example
 * proves both its shape and that the operation really returns that schema.
 */
export function createOpenApiValidator(doc = loadOpenApi()) {
  const ajv = newAjv();
  ajv.addSchema({ $id: OPENAPI_DEFS_ID, $defs: rewriteRefs(doc.components.schemas) });

  function schemaFor({ method, path, status, mediaType }) {
    const op = doc.paths?.[path]?.[method];
    if (!op) throw new Error(`No operation ${method.toUpperCase()} ${path} in openapi.yaml`);
    const res = deref(doc, op.responses?.[String(status)]);
    if (!res) throw new Error(`${method.toUpperCase()} ${path} does not document status ${status}`);
    const content = res.content ?? {};
    const type = mediaType ?? Object.keys(content)[0];
    const media = content[type];
    if (!media?.schema) throw new Error(`${method.toUpperCase()} ${path} ${status} has no ${type} schema`);
    return rewriteRefs(media.schema);
  }

  return {
    ajv,
    validateResponse(target, data) {
      const validate = ajv.compile(schemaFor(target));
      const ok = validate(data);
      return { ok, errors: validate.errors ?? [] };
    },
    validateSchema(name, data) {
      const validate = ajv.getSchema(`${OPENAPI_DEFS_ID}#/$defs/${name}`);
      if (!validate) throw new Error(`No schema ${name} in openapi.yaml`);
      const ok = validate(data);
      return { ok, errors: validate.errors ?? [] };
    },
  };
}

export function formatAjvErrors(errors) {
  return errors.map((e) => `  ${e.instancePath || '/'} ${e.message}`).join('\n');
}
