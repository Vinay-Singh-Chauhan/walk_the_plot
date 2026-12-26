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
3. **Scripts:** from a checkout, copy the ops scripts next to the compose file:
   ```bash
   scp ops/backup.sh ops/restore.sh ops/rollback.sh $VPS:~/walk-the-plot/
   scp ops/lib/compose-env.sh $VPS:~/walk-the-plot/lib/
   ssh $VPS 'chmod 750 ~/walk-the-plot/*.sh'
   ```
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
6. **Secrets:** set the `production` environment secrets on GitHub (list in
   `.env.production.example`). The deploy job writes `.env.prod` with `chmod 600`.
7. **Nightly backup** (02:15 server time):
   ```bash
   crontab -e
   15 2 * * * $HOME/walk-the-plot/backup.sh >> $HOME/walk-the-plot/backups/backup.log 2>&1
   ```
8. **First restore drill:** `~/walk-the-plot/backup.sh` then
   `~/walk-the-plot/restore.sh --check ~/walk-the-plot/backups/<newest>.dump`. Record it in
   `quality/reports/backup-restore.md`.

## Day-to-day

| Task | Command (on the VPS, in `~/walk-the-plot`) |
| --- | --- |
| Status | `docker compose -f compose.prod.yaml --env-file .env.prod ps` |
| Logs (JSON, one line each) | `docker compose -f compose.prod.yaml --env-file .env.prod logs -f --tail 200 server` |
| Health | `curl -s http://127.0.0.1:$WEB_PORT/api/v1/health` |
| Back up now | `./backup.sh` (always before a release) |
| Practise a restore | `./restore.sh --check backups/<file>.dump` (live database untouched) |
| Real restore | `./restore.sh backups/<file>.dump` (asks you to type `RESTORE`; stops the server meanwhile) |
| Roll back | `./rollback.sh <40-char sha>`; undo with `./rollback.sh latest` |

Rollback needs the full commit SHA because CI tags images with `${{ github.sha }}`. Schema changes
stay backward compatible, so a rollback never needs a database restore.

## Request limits and client addresses

The server limits per client IP (technical solution, "Starting limits"): start walk 30 an hour,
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

## Publish the APK

`ops/build-apk.sh` (run locally, keystore outside the repo) builds, signs and verifies the release
APK and copies it to `app/public/download/walk-the-plot.apk` (gitignored). To serve it from the VPS
without rebuilding the web image:

```bash
sudo mkdir -p /var/www/walk-the-plot/download
scp app/public/download/walk-the-plot.apk $VPS:/tmp/ && \
  ssh $VPS 'sudo install -m 644 /tmp/walk-the-plot.apk /var/www/walk-the-plot/download/ && rm /tmp/walk-the-plot.apk'
```

The host nginx serves `/download/walk-the-plot.apk` from that folder first, so the download page's
QR code works at `https://$DOMAIN/download/walk-the-plot.apk`.
