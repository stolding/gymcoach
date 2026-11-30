import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDay, applyMeasures } from '../lib/withings.js';

const group = (measures) => {
  const rec = { segments: {} };
  const saw = applyMeasures(rec, measures, { positions: new Set() });
  return { rec, saw };
};

test('type 167 is the foot conductance, including a decimal', () => {
  const { rec, saw } = group([
    { type: 167, value: 482, unit: -1 },
    { type: 229, value: 459, unit: -1 },
  ]);
  assert.equal(saw, true);
  assert.equal(rec.nerve, 48.2);
});

test('a whole conductance value stays', () => {
  const { rec } = group([{ type: 167, value: 70, unit: 0 }]);
  assert.equal(rec.nerve, 70);
});

test('the 0-100 score does not replace the conductance', () => {
  const { rec, saw } = group([
    { type: 167, value: 482, unit: -1 },
    { type: 196, value: 78, unit: 0 },
    { type: 158, value: 70, unit: 0 },
    { type: 159, value: 78, unit: 0 },
  ]);
  assert.equal(saw, true);
  assert.equal(rec.nerve, 48.2);
});

test('a score without conductance is not stored', () => {
  const { rec, saw } = group([
    { type: 196, value: 78, unit: 0 },
    { type: 229, value: 459, unit: -1 },
    { type: 1, value: 820, unit: -1 },
  ]);
  assert.equal(saw, false);
  assert.equal(rec.nerve, undefined);
  assert.equal(rec.kg, 82);
});

test('a later conductance replaces an earlier one', () => {
  const rec = { segments: {} };
  const ctx = { positions: new Set() };
  applyMeasures(rec, [{ type: 167, value: 519, unit: -1 }], ctx);
  applyMeasures(rec, [{ type: 196, value: 78, unit: 0 }, { type: 167, value: 482, unit: -1 }], ctx);
  assert.equal(rec.nerve, 48.2);
});

test('a full refetch replaces a stored score with the conductance', () => {
  const { rec, saw } = group([{ type: 167, value: 482, unit: -1 }, { type: 1, value: 820, unit: -1 }]);
  const entry = applyDay({ kg: 80, nerve: 78, nerveRank: 3, source: 'withings' }, rec, { incremental: false, sawNerve: saw });
  assert.equal(entry.nerve, 48.2);
  assert.equal(entry.nerveRank, undefined);
  assert.equal(entry.kg, 82);
});

test('a full refetch drops a stored score when that day has no conductance', () => {
  const { rec, saw } = group([{ type: 196, value: 78, unit: 0 }, { type: 1, value: 820, unit: -1 }]);
  const entry = applyDay({ kg: 82, nerve: 78, nerveRank: 3, source: 'withings' }, rec, { incremental: false, sawNerve: saw });
  assert.equal(entry.nerve, undefined);
  assert.equal(entry.nerveRank, undefined);
});

test('a normal sync leaves an older conductance when the update has none', () => {
  const entry = applyDay(
    { kg: 82, nerve: 48.2, source: 'withings' },
    { segments: {}, kg: 81 },
    { incremental: true, sawNerve: false },
  );
  assert.equal(entry.nerve, 48.2);
  assert.equal(entry.kg, 81);
});
