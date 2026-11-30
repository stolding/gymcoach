import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildPlan } from '../lib/engine.js';

const lib = JSON.parse(readFileSync(new URL('../lib/library.snapshot.json', import.meta.url), 'utf8'));
const history = {};
for (const e of lib) {
  if (e.tab !== 'Training') continue;
  history[String(e.id)] = { log: [
    { date: '2026-11-01', sets: [{ reps: 10, weight: 20 }, { reps: 10, weight: 20 }] },
    { date: '2026-11-08', sets: [{ reps: 10, weight: 20 }, { reps: 10, weight: 20 }] },
  ] };
}

function primarySets(sessions) {
  const out = {};
  for (const s of sessions) {
    if (s.short || s.outdoor) continue;
    for (const e of s.exercises || []) {
      for (const [k, w] of Object.entries(e.muscles || {})) if (w >= 1) out[k] = (out[k] || 0) + e.sets.length;
    }
  }
  return out;
}

const base = { goal: 'combinatie', daysPerWeek: 3, experience: 'gevorderd', warmup: 'on', cooldown: 'on', deloadEveryWeeks: 0 };

test('strength and circuit days last at least 60 minutes even when the slider is lower', () => {
  const settings = { ...base, minutesPerSession: 45 };
  const plan = buildPlan({
    settings, library: lib, history, week: 3, snapshot: [],
    dayTypes: ['combinatie', 'circuit', 'combinatie'], weekdays: [0, 2, 4], slots: [4, 4, 4], shorts: true,
  });
  const machine = plan.sessions.filter((s) => !s.short && !s.outdoor);
  assert.equal(machine.length, 3);
  for (const s of machine) assert.ok(s.estMinutes >= 60, `${s.key} ${s.type} is ${s.estMinutes} min`);
  const shorts = plan.sessions.filter((s) => s.short);
  assert.deepEqual(shorts.map((s) => s.weekday), [1, 3, 5]);
  for (const s of shorts) assert.ok(s.estMinutes >= 25 && s.estMinutes <= 30, `${s.name} is ${s.estMinutes} min`);
  const reg = primarySets(plan.sessions);
  const topMean = Object.values(reg).sort((a, b) => b - a).slice(0, 3).reduce((n, v) => n + v, 0) / 3;
  for (const s of shorts) {
    const primes = [...new Set(s.exercises.flatMap((e) => Object.entries(e.muscles || {}).filter(([, w]) => w >= 1).map(([k]) => k)))];
    const mean = primes.reduce((n, k) => n + (reg[k] || 0), 0) / primes.length;
    assert.ok(mean < topMean, `${s.name} averages ${mean}, the busiest muscles average ${topMean}`);
  }
});

test('outdoor cardio keeps the slider and a deload week stays shorter without short days', () => {
  const outdoor = buildPlan({
    settings: { ...base, minutesPerSession: 40 }, library: lib, history, week: 2, snapshot: [],
    dayTypes: ['buiten'], weekdays: [1], slots: [4],
  });
  assert.equal(outdoor.sessions[0].estMinutes, 40);
  const deload = buildPlan({
    settings: { ...base, minutesPerSession: 45, deloadEveryWeeks: 4 }, library: lib, history, week: 4, snapshot: [],
    dayTypes: ['combinatie', 'combinatie'], weekdays: [0, 3], slots: [4, 4], shorts: true,
  });
  assert.equal(deload.deload, true);
  assert.equal(deload.sessions.some((s) => s.short), false);
  assert.ok(deload.sessions.every((s) => s.estMinutes < 60));
});
