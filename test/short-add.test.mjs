import assert from 'node:assert/strict';
import test from 'node:test';
import { buildShortSession, shortOptions } from '../lib/engine.js';

const sets = (n = 3) => Array.from({ length: n }, () => ({ reps: 8, weight: 20 }));
const lib = [
  { id: 93, name: 'Lateral Raise', muscle: 'Side Delts', tab: 'Training' },
  { id: 465, name: 'Lateral Raise Cable', muscle: 'Side Delts', tab: 'Training' },
  { id: 2547, name: 'Face Pull', muscle: 'Rear Delts', tab: 'Training' },
  { id: 199, name: 'Curl', muscle: 'Biceps', tab: 'Training' },
  { id: 335, name: 'Curl 2', muscle: 'Biceps', tab: 'Training' },
  { id: 319, name: 'Pushdown', muscle: 'Triceps', tab: 'Training' },
  { id: 471, name: 'Calf', muscle: 'Calves', tab: 'Training' },
  { id: 438005852536833, name: 'Calf 2', muscle: 'Calves', tab: 'Training' },
  { id: 550, name: 'Romanian Deadlift', muscle: 'Hamstrings', tab: 'Training' },
  { id: 448, name: 'Stiff Leg Deadlift', muscle: 'Hamstrings', tab: 'Training' },
];
// ma: veel biceps en triceps; wo: niets; vr: kuiten
const week = [
  { key: 'A', weekday: 0, slot: 4, exercises: [{ id: 199, pattern: 'curl', muscle: 'Biceps', sets: sets(8) }, { id: 319, pattern: 'tri', muscle: 'Triceps', sets: sets(8) }] },
  { key: 'B', weekday: 4, slot: 4, exercises: [{ id: 471, pattern: 'calf', muscle: 'Calves', sets: sets(10) }] },
];

test('shortOptions: grootste tekort eerst, buren van de dag afgeraden', () => {
  const o = shortOptions(week, 1); // di: naast ma (biceps, triceps)
  const by = Object.fromEntries(o.options.map((x) => [x.muscle, x]));
  assert.equal(by.biceps.blocked, true);
  assert.equal(by.triceps.blocked, true);
  assert.equal(by.calves.blocked, false);
  assert.ok(!o.suggested.includes('biceps'));
  assert.ok(o.suggested.length >= 1 && o.suggested.length <= 3);
  assert.ok(o.suggested.every((m) => by[m].sets < 6));
});

test('buildShortSession maakt een korte training voor de gekozen spiergroepen op die dag', () => {
  const before = JSON.stringify(week);
  const s = buildShortSession(week, { day: 2, muscles: ['hamstrings', 'sideDelts'], minutes: 25, key: 'K1', settings: { goal: 'combinatie' }, library: lib });
  assert.equal(JSON.stringify(week), before);
  assert.ok(s);
  assert.equal(s.short, true); assert.equal(s.weekday, 2); assert.equal(s.key, 'K1');
  const mus = new Set(s.exercises.map((e) => e.muscle));
  assert.ok(mus.has('Hamstrings') && mus.has('Side Delts'), [...mus].join());
  assert.ok(s.estMinutes >= 15 && s.estMinutes <= 30, String(s.estMinutes));
});

test('een gekozen spiergroep met alleen oefeningen die al gepland staan krijgt er toch een', () => {
  const s = buildShortSession(week, { day: 2, muscles: ['biceps'], minutes: 15, settings: { goal: 'combinatie' }, library: lib });
  assert.ok(s && s.exercises.some((e) => e.muscle === 'Biceps'));
});

test('zonder bruikbare spiergroep: null', () => {
  assert.equal(buildShortSession(week, { day: 2, muscles: ['bestaatniet'], settings: {}, library: lib }), null);
});
