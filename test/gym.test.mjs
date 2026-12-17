// Sportschoolsessie (lib/gym.js): plan-sessie, koppelen aan een Apple Health-workout en spierherstel.
import assert from 'node:assert/strict';
import test from 'node:test';
import { gymSession, gymMuscles, matchActivity, isGym, cleanMinutes } from '../lib/gym.js';
import { planLabel, planStatus, sessionMuscles } from '../lib/engine.js';
import { historyEvents } from '../lib/muscleRecovery.js';

test('a gym session has no exercises, is locked and estimates muscles from focus and duration', () => {
  const s = gymSession({ key: 'X1', name: 'Sportschool', minutes: 60, focus: 'benen' });
  assert.equal(isGym(s), true);
  assert.deepEqual(s.exercises, []);
  assert.equal(s.locked, true);
  assert.equal(s.estMinutes, 60);
  assert.ok(s.muscles.quads > 0 && !s.muscles.pecs);
  assert.deepEqual(sessionMuscles(s), gymMuscles(s));
  assert.deepEqual(gymMuscles({ estMinutes: 60 }), {}); // zonder focus geen schatting
  assert.equal(cleanMinutes(62), 60);
  assert.equal(cleanMinutes(500), 180);
  assert.equal(gymSession({ key: 'X2', focus: 'onzin' }).focus, undefined);
});

test('the workout with the plan key wins over another strength workout that day', () => {
  const s = { key: 'X1', gym: true, weekday: 3, focus: 'heel' };
  const acts = [
    { id: 'a', date: '2026-12-17', type: 'kracht', minutes: 40 },
    { id: 'b', date: '2026-12-17', type: 'kracht', minutes: 62, planKey: 'X1' },
  ];
  assert.equal(matchActivity(s, acts).id, 'b');
});

test('without a key only a long enough workout on the planned day counts', () => {
  const s = { key: 'X1', gym: true, weekday: 3 };
  assert.equal(matchActivity(s, [{ id: 'a', date: '2026-12-16', type: 'kracht', minutes: 60 }]), null); // woensdag
  assert.equal(matchActivity(s, [{ id: 'a', date: '2026-12-17', type: 'kracht', minutes: 10 }]), null); // te kort
  assert.equal(matchActivity(s, [{ id: 'a', date: '2026-12-17', type: 'wandelen', minutes: 60 }]), null); // geen kracht
  assert.equal(matchActivity(s, [{ id: 'a', date: '2026-12-17', type: 'kracht', minutes: 45 }]).id, 'a');
  assert.equal(matchActivity(s, [{ id: 'a', date: '2026-12-17', type: 'kracht', minutes: 45, planKey: 'X9' }]), null); // hoort bij een andere sessie
});

test('planStatus marks a gym session done from the activities of that week', () => {
  const plan = { generatedAt: '2026-12-14T08:00:00', sessions: [{ key: 'X1', name: 'Sportschool', gym: true, type: 'sportschool', weekday: 3, exercises: [] }] };
  const week = planLabel(plan);
  const acts = [{ id: 'h1', date: '2026-12-17', type: 'kracht', label: 'Krachttraining', minutes: 62, kcal: 418, hrAvg: 117, hrMax: 156, planKey: 'X1' }];
  const st = planStatus(plan, [], {}, week, acts);
  assert.equal(st.X1.minutes, 62);
  assert.equal(st.X1.kcal, 418);
  assert.equal(st.X1.hrAvg, 117);
  assert.equal(st.X1.gym, true);
  assert.deepEqual(planStatus(plan, [], {}, week, []), {});
  // een week later telt dezelfde workout niet
  assert.deepEqual(planStatus(plan, [], {}, '2026-W52', acts), {});
});

test('a gym workout with a focus adds estimated fatigue; without a focus it adds none', () => {
  const now = Date.parse('2026-12-17T20:00:00Z');
  const base = { id: 'h1', date: '2026-12-17', start: '2026-12-17T17:00:00Z', type: 'kracht', minutes: 60 };
  const withFocus = historyEvents({}, '2026-12-17', now, [{ ...base, focus: 'boven' }]).filter((e) => e.gym);
  assert.ok(withFocus.some((e) => e.muscle === 'pecs' && e.stimulus > 0));
  assert.ok(!withFocus.some((e) => e.muscle === 'quads'));
  assert.equal(historyEvents({}, '2026-12-17', now, [base]).filter((e) => e.gym).length, 0);
});
