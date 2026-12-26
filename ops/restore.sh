#!/usr/bin/env bash
# Restore a dump made by ops/backup.sh.
#
#   ops/restore.sh --check <file>   # safe drill: restore into a scratch database, count rows, drop it
#   ops/restore.sh <file>           # REAL restore over the live database (asks to type RESTORE)
#   ops/restore.sh --yes <file>     # real restore without the prompt (scripts only)
#
# A real restore stops the server (so nothing writes mid-restore), replaces every object from the
# dump, starts the server again and waits for /api/v1/health.
set -euo pipefail
# shellcheck source=lib/compose-env.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/compose-env.sh"

mode="live"
assume_yes="false"
while [[ $# -gt 1 ]]; do
  case "$1" in
    --check) mode="check"; shift ;;
    --yes) assume_yes="true"; shift ;;
    *) die "unknown option: $1" ;;
  esac
done
[[ $# -eq 1 ]] || die "usage: ops/restore.sh [--check|--yes] <file.dump>"
file="$1"
[[ -f "$file" && -s "$file" ]] || die "no such dump: $file"

compose exec -T "$DB_SERVICE" pg_restore --list <"$file" >/dev/null || die "not a pg_dump custom-format file: $file"

psql_in_db() {
  # psql inside the container, as the container's own user. $1 = database ("@live" = the app's
  # database from the container's POSTGRES_DB), rest = psql args.
  local db="$1"; shift
  compose exec -T "$DB_SERVICE" sh -c 'db="$0"; [ "$db" = "@live" ] && db="$POSTGRES_DB"; psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$db" "$@"' "$db" "$@"
}

count_rows() {
  # Exact row count of every user table, one "schema.table=N" per line.
  local db="$1"
  printf '%s\n' "SELECT format('SELECT %L || ''='' || count(*) FROM %I.%I', schemaname || '.' || relname, schemaname, relname) FROM pg_stat_user_tables ORDER BY schemaname, relname \gexec" \
    | psql_in_db "$db" -At
}

if [[ "$mode" == "check" ]]; then
  scratch="walktheplot_restore_check"
  log "restore --check: restoring into scratch database '$scratch'"
  psql_in_db postgres -q -c "DROP DATABASE IF EXISTS $scratch;" -c "CREATE DATABASE $scratch;"
  compose exec -T "$DB_SERVICE" sh -c 'pg_restore -U "$POSTGRES_USER" -d "$0" --no-owner --no-privileges --exit-on-error' "$scratch" <"$file"
  count_rows "$scratch"
  psql_in_db postgres -q -c "DROP DATABASE $scratch;"
  log "restore --check: OK, scratch database dropped; live database untouched"
  exit 0
fi

if [[ "$assume_yes" != "true" ]]; then
  echo "This REPLACES the live database with $file." >&2
  read -r -p "Type RESTORE to continue: " answer
  [[ "$answer" == "RESTORE" ]] || die "cancelled"
fi

log "restore: stopping the server"
compose stop server

log "restore: replacing database contents"
compose exec -T "$DB_SERVICE" sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --no-privileges --single-transaction --exit-on-error' <"$file"
count_rows @live || true

log "restore: starting the server"
compose up -d server

for _ in $(seq 1 24); do
  if compose exec -T server curl -fsS http://127.0.0.1:8080/api/v1/health >/dev/null 2>&1; then
    log "restore: server healthy after restore"
    exit 0
  fi
  sleep 5
done
compose logs --tail 80 server >&2 || true
die "server did not become healthy after restore"
