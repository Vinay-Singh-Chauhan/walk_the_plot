# Shared by backup.sh, restore.sh and rollback.sh. Source it; do not run it.
#
# Picks the Compose file and env file:
#   - On the VPS the scripts sit in ~/walk-the-plot next to compose.prod.yaml and .env.prod.
#   - In the repo (local practice) they use ops/compose.yaml and the repo's .env, if present.
# Override with COMPOSE_FILE=... ENV_FILE=... when neither fits.

OPS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -z "${COMPOSE_FILE:-}" ]]; then
  if [[ -f "$OPS_DIR/.env.prod" && -f "$OPS_DIR/compose.prod.yaml" ]]; then
    COMPOSE_FILE="$OPS_DIR/compose.prod.yaml"
    ENV_FILE="${ENV_FILE:-$OPS_DIR/.env.prod}"
  else
    COMPOSE_FILE="$OPS_DIR/compose.yaml"
    ENV_FILE="${ENV_FILE:-$OPS_DIR/../.env}"
  fi
fi

compose() {
  if [[ -n "${ENV_FILE:-}" && -f "$ENV_FILE" ]]; then
    docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" "$@"
  else
    docker compose -f "$COMPOSE_FILE" "$@"
  fi
}

# Database service name in both compose files.
DB_SERVICE="${DB_SERVICE:-db}"

log() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" >&2; }
die() { log "ERROR: $*"; exit 1; }
