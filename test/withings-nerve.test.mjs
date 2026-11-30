import test from 'node:test';
import assert from 'node:assert/strict';
import { applyMeasures } from '../lib/withings.js';

const group = (measures) => {
  const rec = { segments: {} };
  const saw = applyMeasures(rec, measures, { positions: new Set() });
  return { rec, saw };
};

test('type 167 stays when type 229 comes later in the same group', () => {
  const { rec, saw } = group([
    { type: 167, value: 70, unit: 0 },
    { type: 229, value: 459, unit: -1 },
  ]);
  assert.equal(saw, true);
  assert.equal(rec.nerve, 70);
});

test('type 167 wins when conductance is stored first', () => {
  const { rec } = group([
    { type: 229, value: 459, unit: -1 },
    { type: 167, value: 700, unit: -1 },
  ]);
  assert.equal(rec.nerve, 70);
});

test('conductance alone is not the nerve score', () => {
  const { rec, saw } = group([
    { type: 229, value: 459, unit: -1 },
    { type: 1, value: 820, unit: -1 },
  ]);
  assert.equal(saw, false);
  assert.equal(rec.nerve, undefined);
  assert.equal(rec.kg, 82);
});

test('a later group can still set the score after a conductance-only group', () => {
  const rec = { segments: {} };
  const ctx = { positions: new Set() };
  assert.equal(applyMeasures(rec, [{ type: 229, value: 459, unit: -1 }], ctx), false);
  assert.equal(applyMeasures(rec, [{ type: 167, value: 70, unit: 0 }], ctx), true);
  assert.equal(rec.nerve, 70);
});
