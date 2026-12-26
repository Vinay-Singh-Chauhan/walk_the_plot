# CI additions waiting for the workflow token scope

`.github/workflows/` is held back until the user grants the token the `workflow` scope. These are
the jobs the Quality and Ops lanes want added then. Copy them into the existing CI workflow
(or a new `security.yml`), unchanged unless a reviewer says otherwise.

## 1. Security scans on every push to main and every PR (G1, PRD "VAPT steps" 1)

```yaml
  secrets:
    name: Gitleaks (full history)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - name: Gitleaks
        run: |
          docker run --rm -v "$PWD:/repo" -w /repo ghcr.io/gitleaks/gitleaks:v8.30.1 \
            git /repo --log-opts=--all --redact --exit-code 1 -v

  trivy:
    name: Trivy (dependencies, secrets, Dockerfiles)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: '21', cache: maven }
      - name: Resolve Maven dependencies (so Trivy reads ~/.m2 instead of Maven Central)
        run: cd server && ./mvnw -B -q dependency:go-offline
      - name: Trivy fs
        run: |
          docker run --rm -v "$PWD:/src:ro" -v "$HOME/.m2:/root/.m2:ro" aquasec/trivy:0.77.0 fs \
            --scanners vuln,secret,misconfig --severity CRITICAL,HIGH --exit-code 1 \
            --skip-dirs /src/app/node_modules --skip-dirs /src/contracts/node_modules /src

  semgrep:
    name: Semgrep
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Semgrep
        run: |
          docker run --rm -v "$PWD:/src:ro" semgrep/semgrep:1.189.0 semgrep scan --metrics=off \
            --config p/default --config p/java --config p/typescript \
            --exclude node_modules --exclude target --exclude dist --error --severity ERROR /src
```

Trivy will fail until finding 1 in `quality/security/scans-2026-12-26.md` (web image runs as root)
is fixed or added to a `.trivyignore` with a reason. Semgrep fails only on ERROR severity; the one
WARNING (exported launcher activity) is accepted.

## 2. AI-attribution check (already a script)

`.github/scripts/check-attribution.sh` exists; make sure the workflow runs it on PR titles,
bodies and every commit message in the push.

## 3. Deploy job: extra `.env.prod` lines (A2)

The deploy job that writes `.env.prod` should add (see `ops/.env.production.example`):

```bash
PUBLIC_ORIGIN=https://${DOMAIN}
VERCEL_ORIGIN=${{ vars.VERCEL_ORIGIN }}       # e.g. https://walk-the-plot.vercel.app
```

`TRUSTED_PROXIES` can stay unset (compose default). Also add a pre-deploy step that runs
`~/walk-the-plot/backup.sh` on the VPS (PRD "Deployment": back up before every release).

## 4. Release APK in CI (A3, optional)

Only if building the APK locally with `ops/build-apk.sh` becomes a bottleneck. Store the keystore
as a base64 GitHub secret in the `production` environment, decode it to `$RUNNER_TEMP`, and pass
`WTP_KEYSTORE_FILE`, `WTP_KEYSTORE_PASSWORD`, `WTP_KEY_ALIAS`, `WTP_KEY_PASSWORD` as env to
`ops/build-apk.sh`. Never upload the keystore as an artifact.
