# ops: running Walk the Plot on the VPS

Everything here runs on our own VPS (or locally against `ops/compose.yaml` for practice). The
GitHub Actions deploy job copies `compose.prod.yaml` to `~/walk-the-plot` and writes `.env.prod`
there from the `production` environment secrets.

| File | What it does |
| --- | --- |
| `compose.yaml` | Local full stack: PostgreSQL, server, web on `http://localhost:8090` |
| `compose.prod.yaml` | Production: images from GHCR, only the web container published, on `127.0.0.1:$WEB_PORT` |
| `nginx/walk-the-plot.conf` | Host nginx server block: TLS (via certbot), HSTS, `X-Forwarded-*`, 2 MB body limit |
| `backup.sh` | `pg_dump` from the `db` container into `~/walk-the-plot/backups`, 7-day retention |
| `restore.sh` | `--check <file>` restores into a scratch database and counts rows; `<file>` restores over the live database |
| `rollback.sh <sha>` | Pins both images to an earlier commit's tag and restarts |
| `build-apk.sh` | Builds and verifies the signed release APK (A3) |
| `.env.production.example` | Every variable `.env.prod` needs, without values |

## One-time VPS setup

Assumes Ubuntu with Docker, the Compose plugin, nginx and certbot already installed (mdify runs on
the same host; nothing below touches its config or its port 8000).

1. **DNS:** an `A` record for `$DOMAIN` pointing at the VPS. Check with `dig +short $DOMAIN`.
2. **Folder:**
   ```bash
   mkdir -p ~/walk-the-plot/backups ~/walk-the-plot/lib && chmod 700 ~/walk-the-plot/backups
   ```
3. **Scripts:** nothing to do. Every deploy copies `compose.prod.yaml`, `backup.sh`, `restore.sh`,
   `rollback.sh`, `testers.sh` and `lib/compose-env.sh` into `~/walk-the-plot`.
4. **Host nginx** (fill in the two placeholders):
   ```bash
   export DOMAIN=walk.example.org WEB_PORT=8090
   sed -e "s/__DOMAIN__/$DOMAIN/g" -e "s/__WEB_PORT__/$WEB_PORT/g" ops/nginx/walk-the-plot.conf \
     | sudo tee /etc/nginx/sites-available/walk-the-plot >/dev/null
   sudo ln -s /etc/nginx/sites-available/walk-the-plot /etc/nginx/sites-enabled/walk-the-plot
   sudo nginx -t && sudo systemctl reload nginx
   ```
5. **TLS:** `sudo certbot --nginx -d $DOMAIN` (choose "redirect"). certbot adds the `listen 443 ssl`
   lines, the certificate and the HTTP to HTTPS redirect to this block, and renews it from its own
   timer. Check: `curl -sI https://$DOMAIN/api/v1/health` shows `strict-transport-security`.
6. **Secrets (repo owner only):** on GitHub, *Settings → Environments → New environment*
   `production`, then add the secrets `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `VPS_PORT`,
   `GIT_TOKEN_DEPLOY` (a token with `read:packages`), `SARVAM_API_KEY`, `DB_PASSWORD` (no single
   quote) and `DOMAIN`. Optional repository variables: `GHCR_USER` (whose token `GIT_TOKEN_DEPLOY` is,
   when that is not the repo owner), `WEB_PORT`, `VERCEL_ORIGIN`,
   `RATE_LIMIT_START_WALK`, `SARVAM_DAILY_CAP_INR`, `FEATURE_ECHO`, `FEATURE_HANDOFF`,
   `FEATURE_MAP_PUBLISH`. The deploy job (`.github/workflows/deploy.yml`) writes `.env.prod` with
   `chmod 600`, backs up the database, pulls the images tagged with the commit and checks health.
   Start it from *Actions → Deploy → Run workflow*. Set the repository variable
   `DEPLOY_ENABLED=true` to deploy on every push to `main` as well.
7. **Nightly backup** (02:15 server time):
   ```bash
   crontab -e
   15 2 * * * $HOME/walk-the-plot/backup.sh >> $HOME/walk-the-plot/backups/backup.log 2>&1
   ```
8. **Tester list by email** (every 2 hours, only when the list changed): turn on 2-Step
   Verification for stubdevs@gmail.com, create an app password at
   <https://myaccount.google.com/apppasswords>, and save it as the `production` secret
   `TESTER_MAIL_PASSWORD`. The next deploy adds the cron job; deleting the secret removes it at the
   deploy after. Test it with `./testers.sh email --force`; results are in `testers.log`.
9. **First restore drill:** `~/walk-the-plot/backup.sh` then
   `~/walk-the-plot/restore.sh --check ~/walk-the-plot/backups/<newest>.dump`. Record it in
   `quality/reports/backup-restore.md`.

## Day-to-day

| Task | Command (on the VPS, in `~/walk-the-plot`) |
| --- | --- |
| Status | `docker compose -f compose.prod.yaml --env-file .env.prod ps` |
| Logs (JSON, one line each) | `docker compose -f compose.prod.yaml --env-file .env.prod logs -f --tail 200 server` |
| Health | `curl -s http://127.0.0.1:$WEB_PORT/api/v1/health` |
| Back up now | `./backup.sh` (always before a release) |
| List people who signed up to test | `./testers.sh > testers.csv`, then Play Console → Closed testing → Testers → Upload CSV. Delete the file afterwards |
| Email the tester list now | `./testers.sh email --force` (it also goes out every 2 hours when it changes) |
| Delete a tester who asks | `./testers.sh remove <email>`, and remove them in Play Console and in old tester emails too |
| Practise a restore | `./restore.sh --check backups/<file>.dump` (live database untouched) |
| Real restore | `./restore.sh backups/<file>.dump` (asks you to type `RESTORE`; stops the server meanwhile) |
| Roll back | `./rollback.sh <40-char sha>`; undo with `./rollback.sh latest` |

Rollback needs the full commit SHA because CI tags images with `${{ github.sha }}`. Schema changes
stay backward compatible, so a rollback never needs a database restore.

## Request limits and client addresses

The server limits per client IP (technical solution, "Starting limits"): start walk 30 an hour
(120 in production through `RATE_LIMIT_START_WALK`, for judges sharing one Wi-Fi address),
voice answers 30 a minute, map 60 a minute, handoff redeem 10 an hour. The 8 voice answers per walk
are enforced by the walk module. Over the limit the server returns `429` problem+json with
`Retry-After`.

The request path is `client -> host nginx -> web container nginx -> server`. The host nginx
**overwrites** `X-Forwarded-For` with the real peer; the web container appends its own hop. The
server believes `X-Forwarded-For` only from `TRUSTED_PROXIES` (default in `compose.prod.yaml`:
loopback plus Docker's private ranges) and takes the right-most untrusted hop as the client.
If real users share one mobile network address and hit limits, raise them in
`server/src/main/resources/application.yaml` (`wtp.rate-limit`).

## CORS

Allowed browser origins are exactly: `PUBLIC_ORIGIN` (comma list, normally `https://$DOMAIN`),
`VERCEL_ORIGIN` (comma list, the Vercel production URL) and `https://localhost` (the Android app).
Wildcards are refused at startup.

## Logs

The server writes one JSON object per line (Logstash shape) with `requestId`. Tokens,
`X-Walk-Token`, keys, passwords, latitude and longitude, and transcripts are replaced with
`[REDACTED]` by the log writer itself. Quick check after a test walk:

```bash
docker compose -f compose.prod.yaml --env-file .env.prod logs server \
  | grep -E -c 'sk_[A-Za-z0-9]{6}|[0-9]{1,3}\.[0-9]{5,}, ?[0-9]{1,3}\.[0-9]{5,}'   # expect 0
```

## Release keystore

The release key lives **outside the repo** at `~/.walk-the-plot/release.jks` (PKCS12, RSA 4096,
alias `walktheplot`, valid about 27 years), with its password only in
`~/.walk-the-plot/keystore.properties` (`chmod 600`, keys `storeFile`, `storePassword`, `keyAlias`,
`keyPassword`). `app/android/app/build.gradle` reads that file, or the env variables
`WTP_KEYSTORE_FILE`, `WTP_KEYSTORE_PASSWORD`, `WTP_KEY_ALIAS`, `WTP_KEY_PASSWORD` in CI.

- **Back it up now** to a password manager or an encrypted drive. If it is lost, installed apps can
  never be updated; users must uninstall and reinstall.
- Never commit it, paste it into chat, or put it in a GitHub secret without base64 and the
  `production` environment.
- To build on another machine, copy both files to `~/.walk-the-plot/` there and `chmod 600` them.

## Publish the APK

```bash
VITE_API_BASE=https://$DOMAIN ops/build-apk.sh --publish
```

`ops/build-apk.sh` builds the web app with mocks off, syncs Capacitor, runs `assembleRelease`,
verifies the signature with `apksigner`, and refuses the APK if it is debuggable, allows cleartext,
allows backup, lacks the network security config, or contains an `.env` file or anything that looks
like a Sarvam key. `--publish` copies it to `app/public/download/walk-the-plot.apk` plus
`walk-the-plot.json` (version, size, SHA-256; both gitignored) for the `/download` page.

The Deploy workflow does this on every push to `main` that touches the app (and when started by hand).
Its `apk` job runs `ops/build-apk.sh --publish` with version code `100 + run number` and version name
`1.2.<run number>`, then uploads both files to the rolling `android-latest` release, moving its tag to the
commit. The `build` job puts the newest of those in the web image (it checks the SHA-256), so each deploy
serves the APK of the latest push at `/download/walk-the-plot.apk`. A failed Android build does not stop
the web deploy; the site then keeps the last published APK.

Nothing is published or deployed before CI has passed for the same commit. The job needs four secrets in the
`production` environment, which only `main` may use. Use the keystore that signed `android-1.0` and `android-1.1`, or
phones that have them cannot update:

```bash
base64 -w0 <release keystore> | gh secret set ANDROID_KEYSTORE_BASE64 --env production
gh secret set ANDROID_KEYSTORE_PASSWORD --env production   # prompts; never pass a password on the command line
gh secret set ANDROID_KEY_ALIAS --env production
gh secret set ANDROID_KEY_PASSWORD --env production
```

Without them the job warns and skips, and the site serves `android-1.1`. Optional repository variable:
`APK_API_BASE` (default `https://walktheplot.stubdevs.in`), the server the app talks to.

To publish a build by hand instead, raise `versionCode`, build with `--publish`, then:

```bash
gh release create android-<version> app/public/download/walk-the-plot.apk app/public/download/walk-the-plot.json \
  --target <commit the APK was built from> --title "Android app <version>" --latest=false
```

To serve one from the VPS without rebuilding the web image:

```bash
ssh $VPS 'sudo mkdir -p /var/www/walk-the-plot/download'
scp app/public/download/walk-the-plot.apk app/public/download/walk-the-plot.json $VPS:/tmp/ && \
  ssh $VPS 'sudo install -m 644 /tmp/walk-the-plot.apk /tmp/walk-the-plot.json /var/www/walk-the-plot/download/ && rm /tmp/walk-the-plot.*'
```

The host nginx serves `/download/walk-the-plot.apk` from that folder first, so the download page's
QR code works at `https://$DOMAIN/download/walk-the-plot.apk`.
