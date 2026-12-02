// Rapport van Voortgang en de bouwstenen (één opmaak voor beide PDF's).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reviewReport, balanceText, periodBuckets, niceMax } from '../lib/report.js';

const workouts = [
  { training_id: 1, date: '2026-11-23', title: 'Full Body A', duration_secs: 3420, volume: 6050 },
  { training_id: 2, date: '2026-11-30', title: 'Full Body A', duration_secs: 3480, volume: 6410, calories: 312 },
];

test('rapport: pdf met naam, onderdelen en een bestandsnaam zonder rare tekens', () => {
  const r = reviewReport({
    stats: {
      totals: { workouts: 2, programSessions: 2, minutes: 115, calories: 600, sets: 40, volume: 12460, avgVolume: 6230 },
      extra: { perWeek: 1, streak: 2, prs: 1 },
      muscles: [{ label: 'SpierA', sets: 10, setsPerWeek: 5 }],
      exercises: [{ name: 'SeatedRow', sessions: 2, maxWeight: 27, bestE1rm: 36, progressPct: 4 }],
      cardio: {},
    },
    extra: { balance: { push: 10, pull: 20, upper: 30, lower: 5 }, strength: [] },
    analysis: { records: [{ date: '2026-11-30', name: 'SeatedRow', set: '10 × 27 kg', e1rm: 36, pct: 4 }] },
    workouts, detail: { 2: 8 }, from: '2026-11-17', to: '2026-12-02', days: 14, userName: 'Andre',
  });
  const text = r.buffer.toString('latin1');
  assert.equal(text.slice(0, 5), '%PDF-');
  assert.match(text, /SeatedRow/);
  assert.match(text, /SpierA/);
  assert.match(text, /Full Body A/);
  assert.match(r.filename, /^GymCoach .+\.pdf$/);
  assert.doesNotMatch(r.filename, /[^\x20-\x7e]/);
});

test('balans als zin: trekken tegen duwen en weinig benen', () => {
  const s = balanceText({ push: 42, pull: 74, upper: 116, lower: 44 });
  assert.match(s, /^Je trekt 1,8 keer zoveel als je duwt/);
  assert.match(s, /44 van de 160 sets/);
  assert.equal(balanceText({ push: 10, pull: 11, upper: 20, lower: 15 }), 'Duwen en trekken, en boven en onder, zijn in balans.');
  assert.equal(balanceText({}), null);
});

test('weken in de periode, ook lege weken', () => {
  const b = periodBuckets(workouts, '2026-11-16', '2026-12-02');
  assert.equal(b.byMonth, false);
  assert.deepEqual(b.list.map((x) => x.sessions), [0, 1, 1]);
  assert.equal(b.list[2].volume, 6410);
});

test('mooie asgrenzen', () => {
  assert.equal(niceMax(3.3), 4);
  assert.equal(niceMax(11400), 20000);
  assert.equal(niceMax(8100), 10000);
  assert.equal(niceMax(0), 1);
});
