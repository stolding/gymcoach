// GymCoach Sync 2: de extra velden voor de iPhone (weekdagen, logboek, rapport).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { view, report } from '../lib/phone.js';

const plan = {
  week: 49,
  sessions: [
    { key: 'A', name: 'Full Body A', weekday: 0, slot: 4, exercises: [] },
    { key: 'B', name: 'Full Body B', weekday: 2, slot: 1, pushedAt: '2026-12-01T10:00:00Z', exercises: [] },
    { key: 'X1', name: 'Wandelen', outdoor: true, type: 'buiten', activity: 'wandelen', exercises: [] },
  ],
  muscles: {},
};

test('weekdagen: maandag eerst, vandaag gemarkeerd, vrije dag vanaf vandaag te vullen', () => {
  const v = view({ version: 'x', today: '2026-12-02', plan, workouts: [], sessions: {} });
  assert.equal(v.apiLevel, 2);
  assert.equal(v.days.length, 7);
  assert.equal(v.days[0].iso, '2026-11-30');
  assert.equal(v.days[2].today, true);
  assert.deepEqual(v.days[2].sessions.map((s) => [s.key, s.state]), [['B', 'device']]);
  assert.equal(v.days[1].canAdd, false, 'gisteren niet meer');
  assert.equal(v.days[3].canAdd, true);
  assert.equal(v.todayKey, 'B');
  const b = v.sessions.find((s) => s.key === 'B');
  assert.equal(b.hour, 9);
  assert.equal(v.sessions.find((s) => s.key === 'X1').weekday, null);
});

test('logboek: nieuwste eerst, beoordeeld als elke oefening een cijfer heeft', () => {
  const workouts = [
    { training_id: 1, date: '2026-11-28', title: 'Full Body C', duration_secs: 3600, volume: 6050 },
    { training_id: 2, date: '2026-11-30', title: 'Full Body A', duration_secs: 3480, volume: 6410 },
  ];
  const sessions = { 1: { detail: [{}, {}] }, 2: { detail: [{}, {}] } };
  const ratings = { 1: { a: 3, b: 4 }, 2: { a: 3 } };
  const v = view({ version: 'x', today: '2026-12-02', plan, workouts, sessions, ratings });
  assert.deepEqual(v.workouts.map((w) => [w.id, w.rated, w.fresh]), [['2', false, true], ['1', true, false]]);
  assert.equal(v.workouts[0].minutes, 58);
});

test('rapport: volume tegen de vorige keren en de beoordeling per oefening', () => {
  const r = report({
    id: '9', date: '2026-11-30', title: 'Full Body A', minutes: 58, volume: 6410, calories: 312, hrAvg: 118, hrMax: 162,
    compare: { n: 4, rows: [{ label: 'Volume', unit: 'kg', cur: 6410, ref: 6050, pct: 6, tone: 'up' }] },
    exercises: [{ key: '12', name: 'Goblet Squat', muscle: 'Benen', sets: [{ reps: 12, weight: 14 }, { reps: 12, weight: 14 }, { reps: 12, weight: 14 }], top: 14, e1rm: 19.6, prev: { e1rmDelta: 1.2 }, rating: 3 }],
  });
  assert.equal(r.volumePct, 6);
  assert.equal(r.exercises[0].rating, 3);
  assert.match(r.exercises[0].summary, /^3 × 12 × 14 kg$/);
  assert.equal(r.exercises[0].delta, 1.2);
});
