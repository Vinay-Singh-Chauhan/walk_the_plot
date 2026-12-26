// G3 load test: whole walks against our server only (Sarvam faked, rate limits off; see compose.load.yaml).
//   docker run --rm --network host -v "$PWD/quality/load:/load" -v "$PWD/app/public/samples:/samples:ro" \
//     grafana/k6 run /load/walk.k6.js --summary-export /load/summary.json
// BASE defaults to the load stack on :8091. Each virtual walker: start, three voice answers, finish, summary.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';

const BASE = __ENV.BASE || 'http://localhost:8091';
const API = `${BASE}/api/v1`;
const clip = open('/samples/sample-answer.mp3', 'b');
const answerMs = new Trend('answer_ms', true);

export const options = {
  scenarios: {
    walkers: {
      executor: 'ramping-vus',
      stages: [
        { duration: '30s', target: 50 },
        { duration: '2m', target: 50 },
        { duration: '20s', target: 0 },
      ],
    },
  },
  thresholds: {
    // PRD: one answer has a 4.5 s budget end to end; our share (Sarvam faked) must be far below it.
    answer_ms: ['p(95)<1000'],
    'http_req_duration{name:start}': ['p(95)<500'],
    'http_req_duration{name:finish}': ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export default function () {
  const start = http.post(`${API}/walks`, '{}', {
    headers: { 'Content-Type': 'application/json' },
    tags: { name: 'start' },
  });
  if (!check(start, { 'walk started': (r) => r.status === 201 })) return;
  const { walkId, token } = start.json();
  const auth = { 'X-Walk-Token': token };

  for (const beatId of ['Q1', 'Q2', 'Q3']) {
    sleep(2 + Math.random() * 3); // walking between questions
    const res = http.post(
      `${API}/walks/${walkId}/answers`,
      {
        audio: http.file(clip, 'answer.mp3', 'audio/mpeg'),
        clientAnswerId: uuid(),
        beatId,
        lat: String(12.97 + Math.random() / 100),
        lng: String(77.59 + Math.random() / 100),
        accuracyM: '12',
      },
      { headers: auth, tags: { name: 'answer' } },
    );
    answerMs.add(res.timings.duration);
    check(res, { 'answer accepted': (r) => r.status === 200 });
  }

  const finish = http.post(`${API}/walks/${walkId}/finish`, JSON.stringify({ steps: 1200, activeSeconds: 600 }), {
    headers: { ...auth, 'Content-Type': 'application/json' },
    tags: { name: 'finish' },
  });
  check(finish, { 'walk finished': (r) => r.status === 200 });
  const summary = http.get(`${API}/walks/${walkId}/summary`, { headers: auth, tags: { name: 'summary' } });
  check(summary, { 'summary read': (r) => r.status === 200 });
}
