# Tasks: how multiple agents and machines share the work

The cards live in one file per phase. Each card is the single source of truth for who is doing what. `main` on GitHub is the shared board.

| File | Wave | Window (IST) |
| --- | --- | --- |
| [phase-0-foundation.md](phase-0-foundation.md) | 0 Foundation | 26 Dec 13:00 → 16:00 |
| [phase-1-prove-it.md](phase-1-prove-it.md) | 1 Prove it | 26 Dec 16:00 → 27 Dec 09:00 |
| [phase-2-full-story.md](phase-2-full-story.md) | 2 Full story | 27 Dec 09:00 → 21:00 |
| [phase-3-full-product.md](phase-3-full-product.md) | 3 Full product | 27 Dec 21:00 → 28 Dec 13:00 (freeze) |
| [phase-4-win-it.md](phase-4-win-it.md) | 4 Win it | 28 Dec 13:00 → 29 Dec 20:00 (submit) |
| [phase-5-habits.md](phase-5-habits.md) | 5 Habits and accounts | After the hackathon |

## Status values

| Status | Meaning |
| --- | --- |
| `TODO` | Free to claim once every card in **Needs** is `DONE` |
| `CLAIMED by <who> on <machine> at <IST time>` | Someone is working on it. Don't touch its folders |
| `BLOCKED: <reason>` | Waiting on a person or outside input. Say who |
| `DONE (<short sha>)` | Verify passed and the work is on `main` |
| `CUT: <reason>` | Dropped by decision (see the cut order in the plan) |

A claim older than 4 hours with no commits may be taken over, after a message to its owner.

## Protocol

1. `git pull --rebase origin main`
2. Choose a `TODO` card in the current wave whose Needs are all `DONE`. Prefer the critical path: K2 → D1/D2 → C1/C2 → B2 → B4 → D4 → D6.
3. **Claim:** set its status, then `git commit -am "chore(tasks): claim <ID>" && git pull --rebase origin main && git push origin HEAD:main`. If there is a conflict, someone beat you to it. Choose again.
4. Make a worktree: `git worktree add ../wtp-<id> -b <id>-<slug> origin/main`, and start the agent there with the starter prompt below.
5. Build test-first, writing only in **Writes in**.
6. **Done:** rebase, run **Verify**, set `Status: DONE (this commit)`, commit `<ID>: <summary>` and `git push origin HEAD:main`.
7. If the card unblocks others, post the ID in the team chat.

Commit message format: `<ID>: <imperative summary>`, for example `C2: map Prism probabilities to findings`. Housekeeping commits use `chore(tasks): ...`. No AI attribution lines (see [AGENT.md](../AGENT.md)).

## Card fields

`ID · Title · Lane · Owner · Status · Needs · Writes in · Requirements · Steps · Done when · Verify`

Lanes: **A** Platform · **B** Server · **C** Voice AI · **D** Walk · **E** UI · **F** Story · **G** Quality · **K** Contracts · **W** Win it. Owners: **P1** = Person 1 (Backend and AI), **P2** = Person 2 (App, UI and Story).

## Starter prompt (fill in from the card)

```text
You are the owner of card {{ID}} for Walk the Plot.

Read first:
1. AGENT.md
2. docs/plan/48h-plan.md
3. tasks/{{phase file}}: card {{ID}}
4. Product requirements: sections for {{Requirements}}
5. Technical solution: your card, contracts, structure and test plan
6. contracts/openapi.yaml and contracts/content-pack.schema.json

Claim the card first (AGENT.md section 2).
Goal: {{Title}}, following the card's Steps
You may write only in: {{Writes in}}
Dependencies: {{Needs}}. Use the provided fakes or mocks if one is not merged.
Done when: {{Done when}}
Verify with: {{Verify}}

Work test-first. Keep domain code free of frameworks.
Do not change contracts, add services, commit secrets or build later phases.
Do not add AI attribution to code, comments, commits, branches or docs.
Check current official documentation before calling an external API.
For UI, finish every state and save phone and laptop screenshots.
Commit straight to main with the card ID when done, and mark the card DONE.

Return: summary, files changed, tests run with results, risks and next card unblocked.
```
