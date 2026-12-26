# Backup and restore drill: 26 Dec 2026

Card A2. Practised locally against `ops/compose.yaml` (PostgreSQL 17 container `db`, server image
built from this commit). Docker 29.8.2, Compose 5.6.0. Repeat it on the VPS once it exists (see
"Still to do").

## What was run

The schema has no Flyway migrations yet (B3 not landed), so the drill seeded a throwaway table
`drill.street_report_sample` with 250 rows, then dropped the `drill` schema afterwards.

| Step | Command | Result | Time |
| --- | --- | --- | --- |
| 1. Back up | `ops/backup.sh` | `walktheplot-20261226T084533Z.dump`, 8 KB, custom format, `chmod 600`, checked with `pg_restore --list` | 0.4 s |
| 2. Restore drill (safe) | `ops/restore.sh --check <file>` | Restored into scratch DB `walktheplot_restore_check`: `drill.street_report_sample=250`, `public.flyway_schema_history=0`; scratch DB dropped, live DB untouched | 0.9 s |
| 3. Simulate data loss | `DELETE ... WHERE id > 50` | 50 rows left | |
| 4. Real restore | `ops/restore.sh --yes <file>` | Server stopped, `pg_restore --clean --if-exists --single-transaction`, 250 rows back, server started | 6.8 s |
| 5. Server starts on the restored DB | `curl /api/v1/health`, `/actuator/health/readiness` | `{"status":"healthy"}`, `{"status":"UP"}` | |
| 6. Retention | planted an 8-day-old `walktheplot-20261218T000000Z.dump`, ran `ops/backup.sh` | "removed 1 dump(s) older than 7 days"; the two fresh dumps kept | |
| 7. Log scan | `docker compose logs server \| grep -E -c 'sk_…\|lat,lng pairs'` | `0` | |

Raw output (abridged):

```text
backup: wrote 8.0K to .../walktheplot-20261226T084533Z.dump
restore --check: restoring into scratch database 'walktheplot_restore_check'
drill.street_report_sample=250
public.flyway_schema_history=0
restore --check: OK, scratch database dropped; live database untouched
rows_after_loss=50
restore: stopping the server
restore: replacing database contents
drill.street_report_sample=250
restore: starting the server
restore: server healthy after restore
rows_after_restore=250
{"status":"healthy"}
{"status":"UP"}
backup: removed 1 dump(s) older than 7 days
```

## Result

Pass. A dump made by `backup.sh` restores both into a scratch database and over the live one, and
the server starts and reports ready on the restored data.

## Still to do (needs the VPS, A1)

- Install the cron line from `ops/README.md` and check `backups/backup.log` the next morning.
- Run `./backup.sh && ./restore.sh --check backups/<newest>.dump` on the VPS once real tables
  exist (after B3), and add a row to this file with the table counts.
- Copy one dump off the VPS (`scp`) so a lost VPS does not also lose the backups.
