#!/usr/bin/env bash
# People who signed up on the website for the closed test on Google Play. Run on the VPS.
#
#   ./testers.sh                       # every email, one per line, oldest first
#   ./testers.sh > testers.csv         # a file for Play Console → Closed testing → Testers → Upload CSV
#   ./testers.sh remove a@example.com  # someone asked to be deleted (also remove them in Play Console)
#
# These are personal data: delete the file once it is uploaded.
set -euo pipefail
# shellcheck source=lib/compose-env.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/compose-env.sh"

sql() {
  # The container's own POSTGRES_USER/POSTGRES_DB are used, so no password goes on a command line.
  compose exec -T "$DB_SERVICE" sh -c 'exec psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -X -q -A -t -v ON_ERROR_STOP=1 "$@"' sh "$@"
}

case "${1:-list}" in
  list)
    emails="$(sql <<<'SELECT email FROM tester ORDER BY created_at, email;')"
    [[ -z "$emails" ]] || printf '%s\n' "$emails"
    log "testers: $(grep -c . <<<"$emails" || true) signed up"
    ;;
  remove)
    [[ -n "${2:-}" ]] || die "usage: testers.sh remove <email>"
    removed="$(sql -v email="$2" <<<"DELETE FROM tester WHERE email = lower(trim(:'email')) RETURNING 1;")"
    if [[ -n "$removed" ]]; then log "testers: removed"; else die "that email is not on the list"; fi
    ;;
  *) die "usage: testers.sh [list | remove <email>]" ;;
esac
