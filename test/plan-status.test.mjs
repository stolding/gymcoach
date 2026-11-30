import assert from 'node:assert/strict';
import test from 'node:test';
import { planLabel, planStatus } from '../lib/engine.js';

test('a finished session keeps the sets and exercises that were actually done', () => {
  const plan = { generatedAt: '2026-11-30T08:00:00', sessions: [{ key: 'A', name: 'Full Body A' }] };
  const week = planLabel(plan);
  const status = planStatus(plan, [{
    training_id: '1',
    date: '2026-11-30',
    title: `GC ${week} Full Body A`,
    duration_secs: 3480,
    volume: 5933,
    calories: 329,
  }], {
    1: {
      detail: [
        { actionLibraryName: 'Squat', finishedReps: [{ finishedCount: 8, weight: 20 }, { finishedCount: 8, weight: 20 }] },
        { actionLibraryName: 'Row', finishedReps: [{ finishedCount: 10, weight: 15 }] },
        { actionLibraryName: 'Skip', finishedReps: [{ finishedCount: 0, weight: 0 }] },
      ],
    },
  }, week);
  assert.equal(status.A.minutes, 58);
  assert.equal(status.A.volume, 5933);
  assert.equal(status.A.sets, 3);
  assert.equal(status.A.exercises.length, 2);
});
