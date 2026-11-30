import assert from 'node:assert/strict';
import test from 'node:test';
import { plannedVolume } from '../public/editor.js';

test('two handles count twice and a single handle once', () => {
  const exercises = [
    { id: 1, sets: [{ reps: 8, weight: 10 }, { reps: 8, weight: 10 }] },
    { id: 2, sets: [{ reps: 10, weight: 20 }] },
  ];
  assert.equal(plannedVolume(exercises, { byId: { 1: 2 }, def: 1 }), 520);
  assert.equal(plannedVolume(exercises, { byId: {}, def: 1 }), 360);
});
