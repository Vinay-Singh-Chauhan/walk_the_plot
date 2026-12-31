# AGENT.md: how every agent works on Walk the Plot

Applies to every coding agent and every person, on any machine. If this file and a doc disagree, stop and ask a person.

## 1. Read first, in this order

1. This file
2. [docs/plan/48h-plan.md](docs/plan/48h-plan.md): calendar, lanes, critical path, cut order
3. Your task card in [tasks/](tasks/README.md)
4. The sections of [docs/brd/product-requirements.md](docs/brd/product-requirements.md) and [docs/prd/technical-solution.md](docs/prd/technical-solution.md) that your card names
5. `contracts/openapi.yaml` and `contracts/content-pack.schema.json` (once K2 is done)

## 2. Claim before you code

1. Pick a card whose status is `TODO` and whose **Needs** are all `DONE`, in the current wave.
2. Edit its status line to `CLAIMED by <person>/<agent> on <machine> at <IST time>`.
3. Commit and push at once:
   ```bash
   git commit -am "chore(tasks): claim <ID>" && git pull --rebase origin main && git push origin HEAD:main
   ```
   If the rebase conflicts on that card, someone else got it first. Pick another card.
4. Work on one card at a time.

## 3. Where you work

- One git worktree per card: `git worktree add ../wtp-<id> -b <id>-<slug> origin/main`. Branch names use the card ID, for example `b2-submit-answer`, **never** a tool name such as `claude/...` or `copilot/...`.
- Write **only** in the folders listed in your card's **Writes in**. For anything else, use the fakes, mocks or ports from K2.
- `contracts/` changes only when both people agree. Change the doc first, then the contract, and regenerate types and mocks in the same commit.

## 4. How you build

- **Test first** for domain rules, decision rules, the state machine, adapters, contracts and security. Write the failing test, make it pass, then clean up.
- **Hexagonal:** domain code imports only Java or TypeScript, never Spring, SQL, React or Sarvam. ArchUnit enforces this on the server.
- Follow the state names, API paths and enum values in the docs **exactly**.
- **Sarvam:** check the current docs at <https://docs.sarvam.ai> before writing any call. Never guess a field, voice or limit. Every Sarvam product sits behind its own Java port with a fake. Every external call has a timeout, a fallback and a log line that contains no audio, transcript, location, token or key.
- **UI:** use the `hallmark` and `frontend-design` skills. Use tokens from `app/src/ui/tokens` only, with no default component styling, stock art, placeholder text or purple gradients. Design every state: loading, empty, error, offline and permission denied. Fit 360 px phones up to laptops, respect reduced motion, keep contrast at 4.5:1 or better, and make buttons at least 56 px tall. Save screenshots at 360 px, a large phone and a laptop to `quality/screenshots/<ID>/`.
- Build only P0 items for the current wave. No Exam Case, payments or extra services, and no login except the optional Google sign-in in [phase 5](tasks/phase-5-habits.md).

## 5. Finish: commit straight to main

```bash
git fetch origin && git rebase origin/main
<run the card's Verify commands>
# mark the card: Status: DONE (<short sha or "this commit">)
git add -A && git commit -m "<ID>: <imperative summary>"
git push origin HEAD:main
```

- Commit on **every** finished card, and more often for large ones (`<ID>: ...` each time).
- Use the responsible person's own git name and email.
- Never push failing tests. Never disable or skip a failing test to get green.
- Remove your worktree when done: `git worktree remove ../wtp-<id>`.

## 6. No AI attribution, anywhere

- No "Generated with", "Written by AI", 🤖, AI tool links, badges or signatures in code, comments, commit messages, branch names or docs.
- No `Co-Authored-By:` lines for AI tools.
- Run `scripts/install-hooks.sh` once per clone. The `commit-msg` hook rejects these lines.
- Naming **Sarvam** products as part of the product is required. That is not attribution.

## 7. Secrets and privacy

- Keys live **only** in `.env`, which is gitignored (copy it from `.env.example`). Never commit a key, print it, log it or send it to the browser or the APK.
- The pre-commit check rejects anything that looks like a Sarvam key (`sk_...`).
- Never log or store recordings. Save only the answer point, never the route. Delete transcripts after 7 days.

## 8. Stop and ask a person when

- a contract, state name, API path or enum would have to change
- two sources disagree, including Sarvam docs vs our docs
- you need a real secret, a signing key, VPS access or a paid action
- a task fails twice for the same reason

Don't guess, and don't widen your card's scope.

## 9. Report back

When you finish, give a summary, the files changed, the tests run with their results, any remaining risks, and the next card this unblocks.

## 10. Commands (after K1)

| Task | Command |
| --- | --- |
| Server tests | `cd server && ./mvnw verify` |
| App tests | `cd app && pnpm test` |
| App dev (mocks) | `cd app && pnpm dev:mock` |
| Full stack (local) | `docker compose -f ops/compose.yaml --env-file .env up --build` → http://localhost:8090 |
| Deploy | push to `main` (GitHub Actions → GHCR → VPS), or *Actions → Deploy → Run workflow* |
| Contracts → TS types | `cd app && pnpm gen:api` |
| Validate story pack | `cd app && pnpm validate:pack` |
| Android debug build | `cd app && pnpm build && npx cap sync android && (cd android && ./gradlew assembleDebug)` |
