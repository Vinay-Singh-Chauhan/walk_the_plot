#!/usr/bin/env bash
# Nightly PostgreSQL backup with 7-day retention.
#
#   ops/backup.sh                       # writes ~/walk-the-plot/backups/walktheplot-<UTC time>.dump
#   BACKUP_DIR=/tmp/b ops/backup.sh     # somewhere else
#
# Uses `docker compose exec db pg_dump` (custom format, compressed), checks the dump can be read
# back with pg_restore --list, then deletes dumps older than RETENTION_DAYS (default 7).
# Prints the new file's path on stdout. Cron line: see ops/README.md.
set -euo pipefail
# shellcheck source=lib/compose-env.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/compose-env.sh"

BACKUP_DIR="${BACKUP_DIR:-$HOME/walk-the-plot/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"

[[ "$RETENTION_DAYS" =~ ^[0-9]+$ && "$RETENTION_DAYS" -ge 1 ]] || die "RETENTION_DAYS must be a whole number of days"

umask 077
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
file="$BACKUP_DIR/walktheplot-$stamp.dump"
partial="$file.partial"
trap 'rm -f "$partial"' EXIT

log "backup: dumping database from service '$DB_SERVICE' ($COMPOSE_FILE)"
# The container's own POSTGRES_USER/POSTGRES_DB are used, so no password goes on a command line.
compose exec -T "$DB_SERVICE" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --compress=6 --no-owner --no-privileges' >"$partial"

[[ -s "$partial" ]] || die "backup is empty"
compose exec -T "$DB_SERVICE" pg_restore --list <"$partial" >/dev/null || die "backup cannot be read back by pg_restore"

mv "$partial" "$file"
chmod 600 "$file"
trap - EXIT
log "backup: wrote $(du -h "$file" | cut -f1) to $file"

# Retention: keep the last RETENTION_DAYS days of dumps.
deleted="$(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'walktheplot-*.dump' -mtime +"$((RETENTION_DAYS - 1))" -print -delete | wc -l)"
log "backup: removed $deleted dump(s) older than $RETENTION_DAYS days"

echo "$file"
