import assert from 'node:assert/strict';
import test from 'node:test';
import { estKcal } from '../public/editor.js';

test('strength calories use 3.5 MET over the whole session, rest included', () => {
  // 90 kg, 60 min: 3.5 × 90 = 315. The old 8 MET rate would be 720.
  assert.equal(estKcal(60, 90), 315);
  // Full Body A: ~62 min at ~90.2 kg was ~746 kcal and the machine recorded 329.
  assert.equal(estKcal(62, 90.2), 326);
  assert.equal(estKcal(0, 90), null);
  assert.equal(estKcal(60, 0), null);
  assert.equal(estKcal(60, null), null);
});
