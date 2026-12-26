// GreenShift load test (k6). Run with scripts/loadtest.ps1.
// Ramps up to 60 virtual users so the API's Horizontal Pod Autoscaler adds pods,
// then ramps down so you can watch it scale back in. Takes about 7 minutes.
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://localhost:8080';
const QUICK = __ENV.QUICK === '1'; // QUICK=1 runs a 20-second smoke version

export const options = {
  stages: QUICK
    ? [{ duration: '10s', target: 5 }, { duration: '10s', target: 0 }]
    : [
        { duration: '1m', target: 20 },  // warm up
        { duration: '2m', target: 60 },  // ramp up: CPU rises, HPA adds API pods
        { duration: '3m', target: 60 },  // hold: scaled out
        { duration: '1m', target: 0 },   // ramp down: HPA removes pods after a few minutes
      ],
  thresholds: {
    http_req_failed: ['rate<0.01'],    // fewer than 1% errors
    http_req_duration: ['p(95)<1500'], // 95% of requests faster than 1.5 s
  },
};

export default function () {
  const forecasts = http.get(`${BASE}/api/forecasts?hours=48`);
  check(forecasts, { 'forecasts: status 200': (r) => r.status === 200 });

  const stats = http.get(`${BASE}/api/stats`);
  check(stats, { 'stats: status 200': (r) => r.status === 200 });

  sleep(0.5);
}
