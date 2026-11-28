import assert from 'node:assert/strict';
import test from 'node:test';
import { accessoryKeysOf, sessionAccessoryKeys } from '../public/accessories.js';
import { accessoriesOf } from '../lib/engine.js';

test('an own workout lists the bar, the bench and the handles', () => {
  const keys = sessionAccessoryKeys({
    exercises: [
      { title: 'Dual-Handle Bench Press' },
      { title: 'Barbell Bench Press' },
      { title: 'Standing Dual-Handle Chest Fly' },
      { title: 'Dual-Handle Bent-Over Row' },
    ],
  });
  assert.deepEqual(keys, ['barbell', 'bench', 'handles']);
});

test('a seated press on the training tab needs the bench and the handles', () => {
  assert.deepEqual(accessoryKeysOf({ title: 'Seated Dual-Handle Neutral-Grip Shoulder Press', tab: 'Training' }), ['bench', 'handles']);
  assert.deepEqual(accessoriesOf({ name: 'Tricep Rope Pushdown' }), ['rope']);
});
