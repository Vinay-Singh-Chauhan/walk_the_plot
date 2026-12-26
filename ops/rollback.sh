#!/usr/bin/env bash
# Pin both images to an earlier commit and restart. Run on the VPS in ~/walk-the-plot.
#
#   ops/rollback.sh <full 40-character commit SHA>
#   ops/rollback.sh latest            # undo a rollback
#
# CI tags every image with the commit SHA (and latest), so any pushed commit can be pinned. The
# pin is IMAGE_TAG in .env.prod; the next deploy from CI rewrites .env.prod and un-pins it.
# Database changes are backward compatible (technical solution, "Deployment"), so a rollback
# never needs a restore. Take a backup first anyway: ops/backup.sh.
set -euo pipefail
# shellcheck source=lib/compose-env.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/compose-env.sh"

[[ $# -eq 1 ]] || die "usage: ops/rollback.sh <commit-sha|latest>"
tag="$1"
[[ "$tag" == "latest" || "$tag" =~ ^[0-9a-f]{40}$ ]] || die "give the full 40-character commit SHA (images are tagged with it), or 'latest'"
[[ -n "${ENV_FILE:-}" && -f "$ENV_FILE" ]] || die "no env file found (expected .env.prod next to compose.prod.yaml)"
[[ "$COMPOSE_FILE" == *compose.prod.yaml ]] || die "rollback is for production (compose.prod.yaml); locally just rebuild"

log "rollback: pinning images to '$tag'"
tmp="$(mktemp "${ENV_FILE}.XXXXXX")"
chmod 600 "$tmp"
grep -v '^IMAGE_TAG=' "$ENV_FILE" >"$tmp" || true
echo "IMAGE_TAG=$tag" >>"$tmp"
mv "$tmp" "$ENV_FILE"

compose pull server web
compose up -d

web_port="$(grep -E '^WEB_PORT=' "$ENV_FILE" | tail -1 | cut -d= -f2)"
web_port="${web_port:-8090}"
for _ in $(seq 1 18); do
  if curl -fsS "http://127.0.0.1:${web_port}/api/v1/health" >/dev/null 2>&1; then
    log "rollback: healthy on '$tag'"
    compose images server web
    exit 0
  fi
  sleep 10
done
compose logs --tail 80 server >&2 || true
die "not healthy on '$tag' after rollback; pin another SHA or run: ops/rollback.sh latest"
