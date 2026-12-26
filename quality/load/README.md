# Load test (G3)

Our server only: Sarvam is faked (`SARVAM_MODE=fake`), rate limits are off, echo lines are off. The
point is to show that our own code, database and web container are never the bottleneck. In production
the limit is Sarvam's per-minute quota (see the technical solution, "Scale").

## How to run

```bash
docker compose -p wtp-load -f ops/compose.yaml -f quality/load/compose.load.yaml up -d --build
docker run --rm --network host -v "$PWD/quality/load:/load" -v "$PWD/app/public/samples:/samples:ro" \
  grafana/k6 run /load/walk.k6.js --summary-export /load/summary.json
docker compose -p wtp-load -f ops/compose.yaml -f quality/load/compose.load.yaml down -v
```

The load stack uses its own database volume (`wtp_load_db_data`) and port 8091, so it never touches the
dev stack on 8090.

## Result: 26 Dec 2026, 18:45 IST (this laptop, 8 cores)

Scenario (`walk.k6.js`): ramp to **50 walkers at once** over 30 s, hold 2 min, ramp down. Each walker
starts a walk, gives three voice answers (the 57 KB sample clip, 2–5 s apart), finishes and reads the
summary.

| Measure | Result | Threshold |
| --- | --- | --- |
| Whole walks | 709 | |
| Requests | 4,254 (23.6 a second) | |
| Failed requests | **0%** | under 1% |
| Voice answer, our server's share | p50 9.9 ms, **p95 12.8 ms**, max 142 ms | p95 under 1 s |
| Start walk | p95 7.4 ms | p95 under 500 ms |
| Finish walk | p95 8.9 ms | p95 under 500 ms |
| Memory at the end | server 334 MiB (limit 1 GiB), db 52 MiB, web 11 MiB | |

All thresholds pass. Raw numbers: `summary.json`.

## What this means

- With real Sarvam calls an answer takes 0.4–1.0 s (G2 live run, p95 855 ms), almost all of it Sarvam.
  Our share is about 1% of the 4.5 s budget.
- 50 walkers answering every 2–5 s is far more than real walks (an answer every few minutes), so the
  VPS (2 cores, 4.4 GB free) has plenty of room next to the other projects on it.
- The first limit at scale is Sarvam's: Saaras 150 requests a minute and chat 60 a minute. Echo lines
  (chat + Bulbul) turn off first, as the plan's cut order says.
