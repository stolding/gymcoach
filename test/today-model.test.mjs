// Kaart Vandaag en tegels van deze week: welke gegevens het Overzicht toont (public/app/today-model.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextTraining, mostTired, sparkPoints, weekDelta, weekTiles } from '../public/app/today-model.js';

const plan = { sessions: [
  { key: 'A', name: 'Full Body A', exercises: [{ id: 1, sets: [{ reps: 10, weight: 20 }, { reps: 10, weight: 20 }] }, { id: 2, sets: [{ reps: 8, weight: 30 }] }] },
  { key: 'C', name: 'Cardio buiten', outdoor: true, advice: 'Rustig tempo', exercises: [] },
] };

test('volgende training: gym met sets en gepland volume', () => {
  const n = nextTraining({ plan, overview: { next: { key: 'A', name: 'Full Body A', estMinutes: 61, count: 2, exercises: ['Squat', 'Row'], pushedAt: null } } });
  assert.equal(n.kind, 'gym');
  assert.equal(n.sets, 3);
  assert.equal(n.volume, 10 * 20 * 2 + 8 * 30);
  assert.deepEqual(n.exercises, ['Squat', 'Row']);
  assert.equal(n.pushed, false);
});

test('volgende training: buiten en geen plan', () => {
  assert.equal(nextTraining({ plan, overview: { next: { key: 'C', name: 'Cardio buiten', estMinutes: 40 } } }).kind, 'outdoor');
  assert.equal(nextTraining({ plan, overview: { next: { key: 'C', name: 'Cardio buiten', estMinutes: 40 } } }).advice, 'Rustig tempo');
  assert.equal(nextTraining({ overview: {} }).kind, 'none');
  assert.equal(nextTraining(null).kind, 'none');
});

test('meest vermoeid: hoogste eerst, alleen met vermoeidheid, hooguit drie', () => {
  const muscles = [{ key: 'a', pct: 100 }, { key: 'b', pct: 40 }, { key: 'c', pct: 70 }, { key: 'd', pct: 55 }, { key: 'e', pct: 90 }];
  const top = mostTired({ muscleRecovery: { muscles } });
  assert.deepEqual(top.map((m) => m.key), ['b', 'd', 'c']);
  assert.deepEqual(top.map((m) => m.fatigue), [60, 45, 30]);
  assert.ok(top.every((m) => m.color));
  assert.deepEqual(mostTired({ muscleRecovery: { muscles: [{ key: 'a', pct: 100 }] } }), []);
  assert.deepEqual(mostTired({}), []);
});

test('sparkline: punten binnen het vak, leeg bij te weinig waarden', () => {
  const pts = sparkPoints([1, 3, 2], 100, 20, 2).split(' ').map((p) => p.split(',').map(Number));
  assert.equal(pts.length, 3);
  assert.deepEqual(pts[0], [0, 18]);
  assert.deepEqual(pts[1], [50, 2]);
  assert.equal(sparkPoints([5]), '');
  assert.equal(sparkPoints([]), '');
});

test('verschil met vorige week', () => {
  assert.deepEqual(weekDelta(110, 100), { pct: 10, up: true });
  assert.deepEqual(weekDelta(90, 100), { pct: 10, up: false });
  assert.equal(weekDelta(0, 100), null);
  assert.equal(weekDelta(100, 0), null);
});

test('tegels: gewicht goed of slecht volgens het doel, score per status', () => {
  const base = { overview: { week: { volume: 5400, prevVolume: 5200, minutes: 84, calories: 568 }, body: { kg: 82, fat: 21.6, slope: -0.25, spark: [84, 83, 82] }, goal: 'afvallen' } };
  const t1 = weekTiles({ ...base, healthScore: { status: 'ok', record: { total: 6.4 }, delta4w: 0.3, trend: 'up', since: '2026-10-06', history: [{ total: 6.1 }, { total: 6.4 }] } });
  assert.equal(t1.volume.delta.up, true);
  assert.equal(t1.body.good, true);
  assert.equal(t1.score.state, 'ok');
  assert.equal(t1.score.total, 6.4);
  assert.ok(t1.score.spark);
  const t2 = weekTiles({ ...base, overview: { ...base.overview, goal: 'spieropbouw' }, healthScore: { status: 'nobirth' } });
  assert.equal(t2.body.good, false);
  assert.equal(t2.score.state, 'nobirth');
  assert.equal(weekTiles({ overview: { week: {} } }).body, null);
  assert.equal(weekTiles({ overview: { week: {} }, healthScore: { status: 'ok', record: { total: null } } }).score.state, 'empty');
});
