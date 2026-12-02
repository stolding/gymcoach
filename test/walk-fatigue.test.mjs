import { test } from 'node:test';
import assert from 'node:assert/strict';
import { walkEvents, walkPace, report, recoveryAt, historyEvents, withSessionTimes, WALK_SETS } from '../lib/muscleRecovery.js';

const H = 3600000;
const now = Date.parse('2026-12-02T20:00:00+01:00');
const walk = (extra = {}) => ({ id: 'w1', date: '2026-12-02', start: '2026-12-02T18:00:00+01:00', name: 'Walking', minutes: 60, km: 6, ...extra });

test('tempo: sneller telt meer dan evenredig, zonder afstand 1', () => {
  assert.equal(walkPace(4), 0.5);
  assert.equal(walkPace(5), 0.8);
  assert.equal(walkPace(6), 1);
  assert.equal(walkPace(7), 1.4);
  assert.equal(walkPace(8), 1.8);
  assert.equal(walkPace(0), 1);
});

test('60 minuten op 6 km/u: kuiten 18 punten, bovenbenen en billen 9, hamstrings 6', () => {
  const ev = walkEvents([walk()], '2026-12-02', now);
  assert.equal(ev.length, Object.keys(WALK_SETS).length);
  const end = Date.parse('2026-12-02T19:00:00+01:00');
  assert.equal(recoveryAt(ev, 'calves', end), 82);
  assert.equal(recoveryAt(ev, 'quads', end), 91);
  assert.equal(recoveryAt(ev, 'glutes', end), 91);
  assert.equal(recoveryAt(ev, 'hamstrings', end), 94);
  // halveert in 12 uur
  assert.equal(recoveryAt(ev, 'calves', end + 12 * H), 91);
  assert.equal(recoveryAt(ev, 'pecs', end), 100);
});

test('korter dan 20 minuten, geen wandeling of rolstoel: telt niet', () => {
  const ev = walkEvents([
    walk({ minutes: 15 }),
    walk({ id: 'b', name: 'Cycling' }),
    walk({ id: 'c', name: 'Wheelchair Walk' }),
  ], '2026-12-02', now);
  assert.equal(ev.length, 0);
});

test('wandeltocht weegt 1,3 keer zwaarder', () => {
  const a = walkEvents([walk()], '2026-12-02', now).find((e) => e.muscle === 'calves');
  const b = walkEvents([walk({ name: 'Hiking' })], '2026-12-02', now).find((e) => e.muscle === 'calves');
  assert.ok(Math.abs(b.stimulus / a.stimulus - 1.3) < 1e-9);
});

test('een wandeling in de toekomst telt niet', () => {
  assert.equal(walkEvents([walk({ date: '2026-12-03', start: '2026-12-03T10:00:00+01:00' })], '2026-12-02', now).length, 0);
});

test('wandeling schuift niet mee naar een geplande training', () => {
  const ev = walkEvents([walk()], '2026-12-02', now);
  const sessions = [{ weekday: 3, slot: 'avond', exercises: [{ pattern: 'calf', sets: [{}] }] }];
  assert.deepEqual(withSessionTimes(ev, sessions, now).map((e) => e.at), ev.map((e) => e.at));
});

test('report en historyEvents nemen wandelingen mee', () => {
  assert.equal(historyEvents({}, '2026-12-02', now, [walk()]).length, 4);
  const r = report({}, '2026-12-02', now, null, [walk()]);
  assert.equal(r.empty, null);
  assert.ok(r.muscles.some((m) => m.key === 'calves' && m.pct < 90));
});
