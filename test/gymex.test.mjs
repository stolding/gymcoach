// Sportschool met oefeningen (lib/gymex.js): samenstellen naast de Gym Monster-week, progressie per oefening, sets uit de Watch.
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildExercises, nextRx, parseSets, historyFrom, gymExercise, weekLoad, GYM_EXERCISES } from '../lib/gymex.js';
import { exerciseMuscles, sessionMuscles } from '../lib/engine.js';
import { historyEvents } from '../lib/muscleRecovery.js';

const gm = (key, weekday, patterns) => ({ key, weekday, exercises: patterns.map((p) => ({ pattern: p, sets: [{}, {}, {}] })) });

test('every gym exercise has a pattern with muscles and a known equipment step', () => {
  for (const e of GYM_EXERCISES) {
    assert.ok(Object.keys(e.fixedMuscles || exerciseMuscles({ pattern: e.pattern })).length, e.id);
    assert.ok(e.step >= 0, e.id);
  }
});

test('a gym session fills the week: legs first when the Gym Monster week is mostly upper body', () => {
  const week = [gm('A', 0, ['hpush', 'vpull', 'hpush', 'vpush']), gm('B', 2, ['hpull', 'vpull', 'hpush'])];
  const s = { key: 'X1', gym: true, focus: 'heel', estMinutes: 45, weekday: 4 };
  const ex = buildExercises(s, { sessions: [...week, s], settings: {}, history: {} });
  assert.ok(ex.length >= 3);
  assert.equal(new Set(ex.map((e) => e.id)).size, ex.length); // geen oefening dubbel
  const legs = ex.filter((e) => ['squat', 'hinge', 'lunge'].includes(e.pattern)).length;
  assert.ok(legs >= 2, 'benen hebben het grootste tekort');
});

test('only exercises with the equipment that is switched on', () => {
  const s = { key: 'X1', gym: true, focus: 'boven', estMinutes: 60 };
  const ex = buildExercises(s, { sessions: [s], settings: { gymEquipment: ['dumbbells'] }, history: {} });
  assert.ok(ex.length > 0);
  assert.ok(ex.every((e) => e.equipment === 'dumbbells'));
  assert.deepEqual(buildExercises({ key: 'X2', focus: 'cardio', estMinutes: 60 }, { sessions: [] }), []);
});

test('progression per exercise: reps first, then one equipment step heavier', () => {
  const ex = gymExercise('g-legpress');
  const rx = { lo: 10, hi: 12 };
  assert.deepEqual(nextRx(ex, [], rx), { weight: 60, reps: 10, first: true });
  assert.deepEqual(nextRx(ex, [{ sets: [{ reps: 10, weight: 60 }, { reps: 10, weight: 60 }] }], rx), { weight: 60, reps: 11 });
  assert.deepEqual(nextRx(ex, [{ sets: [{ reps: 12, weight: 60 }, { reps: 12, weight: 60 }] }], rx), { weight: 65, reps: 10, up: true });
  assert.equal(nextRx(gymExercise('g-dbcurl'), [{ sets: [{ reps: 15, weight: 8 }] }], { lo: 12, hi: 15 }).weight, 10); // dumbbells per 2 kg
});

test('sets from the Watch are checked and become history with real muscle stimulus', () => {
  const sets = parseSets(JSON.stringify([{ id: 'g-legpress', sets: [{ reps: 12, weight: 60 }, { reps: -1, weight: 60 }] }, { id: 'onbekend', sets: [{ reps: 5, weight: 5 }] }]));
  assert.equal(sets.length, 1);
  assert.equal(sets[0].sets.length, 1);
  const hist = historyFrom([{ id: 'w1', start: '2026-12-17T17:05:00Z', date: '2026-12-17', planKey: 'X1', exercises: sets }]);
  assert.equal(hist['g-legpress'].log[0].sets[0].weight, 60);
  const ev = historyEvents(hist, '2026-12-17', Date.parse('2026-12-17T20:00:00Z'));
  assert.ok(ev.some((e) => e.muscle === 'quads' && e.stimulus > 0));
});

test('a gym session with exercises counts its real sets in the week map; leg curl hits the hamstrings only', () => {
  const s = { gym: true, exercises: [{ ...gymExercise('g-legcurl'), sets: [{}, {}, {}] }] };
  assert.deepEqual(sessionMuscles(s), { hamstrings: 3 });
  assert.equal(weekLoad([{ key: 'X1', exercises: [{ gym: true, pattern: 'hinge', fixedMuscles: { hamstrings: 1 }, sets: [{}, {}] }] }]).hamstrings, 2);
});

test('a warm-up and cool-down from the Watch are kept with their minutes, but do not count as exercise history', () => {
  const list = parseSets(JSON.stringify([
    { id: 'warmup', minutes: 10, title: 'Warming-up · Fiets' },
    { id: 'g-legpress', sets: [{ reps: 10, weight: 62.5 }] },
    { id: 'cooldown', minutes: 0, title: 'leeg' },
  ]));
  assert.deepEqual(list.map((x) => x.id), ['warmup', 'g-legpress']);
  assert.equal(list[0].minutes, 10);
  assert.equal(list[1].sets[0].weight, 62.5);
  const hist = historyFrom([{ id: 'a', date: '2026-12-18', exercises: list }]);
  assert.deepEqual(Object.keys(hist), ['g-legpress']);
});
