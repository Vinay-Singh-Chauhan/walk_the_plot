# Contract checks: 2026-12-26

Card G2. These are the contract checks that already exist; G2 adds no new validator. The server checks use
`server/src/test/java/com/walktheplot/contract/OpenApiContract.java`, which validates real responses
against `contracts/openapi.yaml`.

| Check | Command | Result |
| --- | --- | --- |
| Contract package: OpenAPI 3.1 valid, examples validate, enums match the PRD, X-Walk-Token on private paths, pack validator (8 cases), generated app files in sync | `cd contracts && pnpm test` | 15 of 15 pass |
| Walk API against OpenAPI (`WalkApiContractTests`) | `cd server && ./mvnw -B verify` | 14 of 14 pass |
| Report contract examples and negative cases (`OpenApiContractTests`) | same | 4 of 4 pass |
| Report API against OpenAPI (`ReportApiIntegrationTests`) | same | 37 of 37 pass |
| Handoff API against OpenAPI (`HandoffApiIntegrationTests`) | same | 7 of 7 pass |
| Walk/report ownership (`WalkReportOwnershipTests`) | same | 1 of 1 pass |
| Whole server build | `cd server && ./mvnw -B verify` | 554 tests, 0 failures, 8 skipped (live Sarvam tests, which need `-Plive` and the key) |

All checks pass. Nothing was found that needs another lane to fix.
