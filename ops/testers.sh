#!/usr/bin/env bash
# People who signed up on the website for the closed test on Google Play. Run on the VPS.
#
#   ./testers.sh                       # every email, one per line, oldest first
#   ./testers.sh > testers.csv         # a file for Play Console → Closed testing → Testers → Upload CSV
#   ./testers.sh email                 # mail the list as a CSV to the team, only if it changed since last time
#   ./testers.sh email --force         # mail it even if nothing changed, to check that mail works
#   ./testers.sh schedule              # every deploy runs this: installs the daily job (09:00 in India)
#   ./testers.sh remove a@example.com  # someone asked to be deleted (also remove them in Play Console)
#
# Mail goes from the team's Gmail account to itself. It needs that account's app password as
# TESTER_MAIL_PASSWORD in .env.prod, which the deploy writes from the GitHub secret of that name.
#
# These are personal data: delete the file once it is uploaded.
set -euo pipefail
# shellcheck source=lib/compose-env.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/compose-env.sh"

sql() {
  # The container's own POSTGRES_USER/POSTGRES_DB are used, so no password goes on a command line.
  compose exec -T "$DB_SERVICE" sh -c 'exec psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -X -q -A -t -v ON_ERROR_STOP=1 "$@"' sh "$@"
}

list_emails() { sql <<<'SELECT email FROM tester ORDER BY created_at, email;'; }

MAIL_ADDRESS="${TESTER_MAIL_ADDRESS:-stubdevs@gmail.com}"
MAIL_URL="${TESTER_MAIL_URL:-smtps://smtp.gmail.com:465}"
SENT_MARK="$OPS_DIR/.testers-sent"
CRON_MARK="# walk-the-plot testers"

# Read, not sourced: nothing in the settings file is run. Google shows app passwords with spaces.
mail_password() {
  [[ -f "$ENV_FILE" ]] || return 0
  sed -n "s/^TESTER_MAIL_PASSWORD='\(.*\)'\$/\1/p" "$ENV_FILE" | tail -1 | tr -d ' '
}

send_mail() {
  local emails="$1" count="$2" password="$3" boundary message
  boundary="wtp-$(date +%s)-$$"
  message="$(mktemp)"
  trap 'rm -f "$message"' RETURN
  {
    printf 'From: Walk the Plot <%s>\nTo: <%s>\nDate: %s\n' "$MAIL_ADDRESS" "$MAIL_ADDRESS" "$(LC_ALL=C date -R)"
    printf 'Subject: Walk the Plot testers: %s signed up\nMIME-Version: 1.0\n' "$count"
    printf 'Content-Type: multipart/mixed; boundary="%s"\n\n' "$boundary"
    printf -- '--%s\nContent-Type: text/plain; charset=utf-8\n\n' "$boundary"
    printf 'The full tester list is attached (%s).\n\nUpload it in Play Console: Closed testing, Testers, your email list, Upload CSV.\nThen delete this email: it holds personal data.\n\n' "$count"
    printf -- '--%s\nContent-Type: text/csv; charset=utf-8; name="testers.csv"\n' "$boundary"
    printf 'Content-Disposition: attachment; filename="testers.csv"\nContent-Transfer-Encoding: base64\n\n'
    printf '%s\n' "$emails" | base64
    printf '\n--%s--\n' "$boundary"
  } | sed 's/$/\r/' >"$message"
  # The password goes in on standard input, so it never shows in the process list.
  curl -sS --max-time 60 --url "$MAIL_URL" --mail-from "$MAIL_ADDRESS" --mail-rcpt "$MAIL_ADDRESS" \
    --upload-file "$message" --config - <<<"user = \"$MAIL_ADDRESS:$password\""
}

case "${1:-list}" in
  list)
    emails="$(list_emails)"
    [[ -z "$emails" ]] || printf '%s\n' "$emails"
    log "testers: $(grep -c . <<<"$emails" || true) signed up"
    ;;
  email)
    password="$(mail_password)"
    [[ "$password" =~ ^[A-Za-z0-9]+$ ]] || die "TESTER_MAIL_PASSWORD is missing or not an app password (see ops/README.md)"
    emails="$(list_emails)"
    count="$(grep -c . <<<"$emails" || true)"
    mark="$(sha256sum <<<"$emails" | cut -d' ' -f1)"
    if [[ "${2:-}" != "--force" ]]; then
      [[ "$count" -gt 0 ]] || { log "testers: nobody has signed up, no mail sent"; exit 0; }
      [[ "$mark" != "$(cat "$SENT_MARK" 2>/dev/null || true)" ]] || { log "testers: no change, no mail sent"; exit 0; }
    fi
    send_mail "$emails" "$count" "$password" || die "mail was not sent; the next run tries again"
    printf '%s\n' "$mark" >"$SENT_MARK"
    log "testers: mailed $count to the team"
    ;;
  schedule)
    command -v crontab >/dev/null || die "cron is not installed on this server"
    # Other jobs live in this crontab too. If it cannot be read, leave it alone.
    if ! current="$(LC_ALL=C crontab -l 2>&1)"; then
      [[ "$current" == *"no crontab for"* ]] || die "could not read the crontab; nothing changed"
      current=""
    fi
    kept="$(grep -vF "$CRON_MARK" <<<"$current" || true)"
    wanted="$kept"
    if [[ -n "$(mail_password)" ]]; then
      # Cron runs on the server's clock.
      at="$(date -d 'TZ="Asia/Kolkata" 09:00' +'%-M %-H')"
      wanted="${kept:+$kept$'\n'}$at * * * \"$OPS_DIR/testers.sh\" email >>\"$OPS_DIR/testers.log\" 2>&1 $CRON_MARK"
      state="daily mail is on"
    else
      state="daily mail is off: no TESTER_MAIL_PASSWORD"
    fi
    [[ "$wanted" == "$current" ]] || printf '%s\n' "$wanted" | crontab -
    log "testers: $state"
    ;;
  remove)
    [[ -n "${2:-}" ]] || die "usage: testers.sh remove <email>"
    removed="$(sql -v email="$2" <<<"DELETE FROM tester WHERE email = lower(trim(:'email')) RETURNING 1;")"
    if [[ -n "$removed" ]]; then log "testers: removed"; else die "that email is not on the list"; fi
    ;;
  *) die "usage: testers.sh [list | email [--force] | schedule | remove <email>]" ;;
esac
