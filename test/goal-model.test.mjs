import test from 'node:test';
import assert from 'node:assert/strict';
import { activityStand, goalStart, paceTone, recentDays, stepsStand, trackProgress, visibleCols } from '../public/app/goal-model.js';

test('paceTone', () => {
  assert.equal(paceTone('on'), 'ok'); assert.equal(paceTone('ahead'), 'ok');
  assert.equal(paceTone('behind'), 'attn'); assert.equal(paceTone('wait'), 'muted'); assert.equal(paceTone(undefined), 'muted');
});

test('trackProgress afvallen en kracht', () => {
  assert.equal(trackProgress({ start: 82, now: 81.5, target: 80 }), 0.25);
  assert.equal(trackProgress({ start: 82, now: 83, target: 80 }), 0); // verkeerde kant op
  assert.equal(trackProgress({ start: 100, now: 103, target: 105 }), 0.6);
  assert.equal(trackProgress({ start: 100, now: 110, target: 105 }), 1);
  assert.equal(trackProgress({ start: 100, now: 100, target: 100 }), 0);
});

test('activityStand', () => {
  const a = activityStand({ times: 3, minutes: 40, km: 4, done: { times: 1, minutes: 42, km: 3.8 } });
  assert.equal(a.left, 2); assert.equal(a.leftMin, 78); assert.equal(a.finished, false); assert.equal(a.tone, 'attn');
  assert.equal(activityStand({ times: 2, minutes: 30, done: { times: 2, minutes: 65, km: 0 } }).finished, true);
  assert.equal(activityStand({ times: 2, minutes: 30, done: { times: 0, minutes: 0, km: 0 } }).tone, 'muted');
});

test('stepsStand', () => {
  assert.equal(stepsStand({ avg: null }), null);
  const s = stepsStand({ avg: 6000, goal: 8000, hit: 7, days: 28 });
  assert.equal(s.tone, 'attn'); assert.equal(s.progress, 0.75); assert.equal(s.share, 0.25);
  assert.equal(stepsStand({ avg: 9000, goal: 8000, hit: 20, days: 28 }).tone, 'ok');
});

test('visibleCols laat lege kolommen weg', () => {
  const days = [{ kg: null, muscle: null, intake: 1900, target: 1990, diff: -90, protein: null, active: null }, { kg: 82, intake: null }];
  assert.deepEqual(visibleCols(days), ['kg', 'intake', 'target', 'diff']);
});

test('recentDays nieuwste eerst', () => {
  const d = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ n }));
  assert.deepEqual(recentDays(d).map((x) => x.n), [9, 8, 7, 6, 5, 4, 3]);
  assert.equal(recentDays(d, 7, true).length, 9);
});

test('goalStart', () => {
  assert.equal(goalStart({ outcome: { composition: { startDate: '2026-11-15' } } }), '2026-11-15');
  assert.equal(goalStart({ strengths: [{ startDate: '2026-11-20' }, { startDate: '2026-11-10' }] }), '2026-11-10');
  assert.equal(goalStart({}), null);
});

import { addDaysISO, compositionFromForm, daysBetween, modeOf, strengthFromRow } from '../public/app/goal-model.js';

test('modeOf', () => {
  assert.equal(modeOf({ outcome: { composition: { weightDeltaKg: -2 } } }), 'lose');
  assert.equal(modeOf({ outcome: { composition: { weightDeltaKg: 0 } } }), 'keep');
  assert.equal(modeOf({ outcome: { composition: { weightDeltaKg: 1.5 } } }), 'gain');
  assert.equal(modeOf({ strengths: [{}] }), 'none');
  assert.equal(modeOf({}), 'lose');
});

test('compositionFromForm nieuw doel', () => {
  const today = '2026-12-02';
  const r = compositionFromForm({ mode: 'lose', target: '80', endDate: addDaysISO(today, 112), muscleOn: false }, { kg: 82, muscle: 34.7 }, today);
  assert.deepEqual(r.composition, { weightDeltaKg: -2, musclePct: null, weeks: 16 });
  const k = compositionFromForm({ mode: 'keep', endDate: addDaysISO(today, 70), muscleOn: true, muscleKg: '1' }, { kg: 82, muscle: 34.7 }, today);
  assert.equal(k.composition.weightDeltaKg, 0); assert.equal(k.composition.musclePct, 2.9);
  assert.equal(compositionFromForm({ mode: 'none' }, {}, today).composition, null);
  assert.equal(compositionFromForm({ mode: 'lose', target: '80', endDate: today }, { kg: 82 }, today).error, 'date');
  assert.equal(compositionFromForm({ mode: 'lose', target: '80', endDate: '2027-03-01' }, { kg: null }, today).error, 'weight');
});

test('compositionFromForm ongewijzigd geeft het bewaarde doel terug', () => {
  const saved = { startWeight: 82.4, weightDeltaKg: -2.4, musclePct: null, muscleDeltaKg: 0, weeks: 16, endDate: '2027-03-07' };
  const r = compositionFromForm({ mode: 'lose', target: '80', endDate: '2027-03-07', muscleOn: false }, { kg: 82, muscle: 34 }, '2026-12-02', saved);
  assert.deepEqual(r.composition, { weightDeltaKg: -2.4, musclePct: null, weeks: 16 });
});

test('strengthFromRow', () => {
  const saved = { pct: 5, months: 6, endDate: '2027-05-17' };
  assert.deepEqual(strengthFromRow({ muscle: 'Lats', pct: '5', endDate: '2027-05-17', saved }, '2026-12-02'), { muscle: 'Lats', pct: 5, months: 6 });
  assert.equal(strengthFromRow({ muscle: 'Lats', pct: '5', endDate: addDaysISO('2026-12-02', 183) }, '2026-12-02').months, 6);
  assert.equal(strengthFromRow({ muscle: '' }, '2026-12-02'), null);
  assert.equal(daysBetween('2026-12-02', '2026-12-09'), 7);
});
