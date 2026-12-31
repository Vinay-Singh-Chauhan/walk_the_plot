# contracts

The frozen agreement between the app and the server. The PRD section "Contracts to freeze first" is the source these files follow.

| File | What it is |
| --- | --- |
| `openapi.yaml` | OpenAPI 3.1 for every `/api/v1` path, its status codes, the `X-Walk-Token` and `X-Account-Token` headers, problem+json errors and the enums |
| `content-pack.schema.json` | JSON Schema 2020-12 for a story content pack |
| `examples/*.json` | One example per response shape, plus `sample-pack.json` (B1 → Q1 → B2 → END) |
| `tools/validate-examples.mjs` | Checks `openapi.yaml` itself, then each example against the response it documents (`EXAMPLES` map) |
| `tools/validate-pack.mjs` | Checks a pack against the schema and the graph rules: every `next` resolves, every path reaches ENDING, no cycles, every beat reachable, STREET questions have all four clue keys |
| `tools/gen-mock-examples.mjs` | Writes `app/src/api/mocks/examples.ts`, the typed copy of the examples that the MSW mocks serve |
| `test/contracts.test.mjs` | Proves all of the above, and that the generated app files are in sync |

Generated into the app (never edit by hand): `app/src/api/schema.d.ts` and `app/src/api/mocks/examples.ts`.

## Commands

```bash
cd contracts
pnpm install
pnpm validate                                # openapi.yaml + every example
pnpm validate:pack examples/sample-pack.json # any pack file
pnpm lint                                    # Redocly lint of openapi.yaml
pnpm gen                                     # gen:types + gen:mocks
pnpm test
```

## Changing a contract

1. Both people agree on the change.
2. Change the doc first (PRD "Contracts to freeze first", or the BRD section it comes from).
3. Change `openapi.yaml` or `content-pack.schema.json`, and the examples that show it. Add every new example to `EXAMPLES` in `tools/validate-examples.mjs` and to `MOCK_EXAMPLES` in `tools/gen-mock-examples.mjs`.
4. Run `pnpm gen`, then update `app/src/api/client.ts`, `app/src/api/mocks/handlers.ts` and `app/src/api/contentPack.ts` if the shape changed.
5. Run `pnpm validate && pnpm lint && pnpm test`.
6. Commit the doc, the contract, the examples, the generated types and the mocks together in one small `K2: ...` commit.

A published pack version never changes. Fixes to a pack create a new `version`.
