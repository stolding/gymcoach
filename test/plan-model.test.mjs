// Tabblad Plan: status, weekstrook, week naar het toestel en de spiergroepen (public/app/plan-model.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { sessionStatus, isoMonday, weekStrip, pushTargets, muscleRows } from '../public/app/plan-model.js';

test('status van een training', () => {
  assert.equal(sessionStatus({}, { id: 1 }), 'done');
  assert.equal(sessionStatus({ outdoor: true }, null), 'outdoor');
  assert.equal(sessionStatus({ pushedAt: '2026-12-01' }, null), 'device');
  assert.equal(sessionStatus({ changedAfterPush: true }, null), 'changed');
  assert.equal(sessionStatus({}, null), 'draft');
});

test('maandag van een ISO-week', () => {
  const m = isoMonday(2026, 49);
  assert.deepEqual([m.getFullYear(), m.getMonth(), m.getDate(), m.getDay()], [2026, 10, 30, 1]);
  const m1 = isoMonday(2027, 1);
  assert.deepEqual([m1.getFullYear(), m1.getMonth(), m1.getDate()], [2027, 0, 4]);
});

const plan = { sessions: [
  { key: 'A', name: 'Full Body A', weekday: 0, slot: 4, estMinutes: 58 },
  { key: 'K', name: 'Kort', weekday: 0, slot: 1, estMinutes: 25, pushedAt: 'x' },
  { key: 'B', name: 'Full Body B', weekday: 2, slot: 4, changedAfterPush: true },
  { key: 'C', name: 'Full Body C' },
  { key: 'W', name: 'Wandelen', outdoor: true },
] };
const doneOf = (s) => (s.key === 'A' ? { id: 1 } : null);

test('weekstrook: dagen, volgorde op dagdeel, zonder dag en buiten', () => {
  const st = weekStrip(plan, doneOf, { y: 2026, w: 49 }, new Date(2026, 11, 2, 9));
  assert.equal(st.days.length, 7);
  assert.deepEqual(st.days[0].sessions.map((x) => x.key), ['K', 'A']);
  assert.equal(st.days[0].sessions[1].status, 'done');
  assert.equal(st.days[2].isToday, true);
  assert.equal(st.days[2].sessions[0].status, 'changed');
  assert.deepEqual(st.unplanned.map((x) => x.key), ['C']);
  assert.deepEqual(st.outdoor.map((x) => x.key), ['W']);
});

test('week naar het toestel: concepten en gewijzigde, geen gedane, gezette of buiten', () => {
  assert.deepEqual(pushTargets(plan, doneOf).map((s) => s.key), ['B', 'C']);
});

test('spiergroepen: top 8, schaal met de richtlijn, vermoeidheid alleen als die er is', () => {
  const muscles = { a: 27.5, b: 23, c: 4, d: 12, e: 9, f: 8, g: 7, h: 6, i: 5, j: 0 };
  const r = muscleRows(muscles, { a: 62, b: 100 });
  assert.equal(r.total, 9);
  assert.equal(r.rows.length, 8);
  assert.equal(r.rows[0].key, 'a');
  assert.equal(r.rows[0].w, 100);
  assert.equal(r.rows[0].fatigue, 38);
  assert.equal(r.rows[1].fatigue, 0);
  assert.equal(r.rows[0].over, true);
  assert.equal(muscleRows(muscles, {}, { all: true }).rows.length, 9);
  const small = muscleRows({ x: 3 });
  assert.equal(small.band.left, 50);
  assert.equal(small.band.width, 50);
  assert.equal(small.rows[0].under, true);
});
