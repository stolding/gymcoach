import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDay, applyMeasures, mergeMeasureGroups } from '../lib/withings.js';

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

test('type 196 is the score even when 167 and 229 are in the same group', () => {
  const { rec, saw } = group([
    { type: 167, value: 471, unit: -1 },
    { type: 229, value: 459, unit: -1 },
    { type: 196, value: 78, unit: 0 },
  ]);
  assert.equal(saw, true);
  assert.equal(rec.nerve, 78);
});

test('the higher foot score wins over type 167, and a later 167 does not replace it', () => {
  const rec = { segments: {} };
  const ctx = { positions: new Set() };
  applyMeasures(rec, [
    { type: 167, value: 471, unit: -1 },
    { type: 158, value: 70, unit: 0 },
    { type: 159, value: 78, unit: 0 },
  ], ctx);
  assert.equal(rec.nerve, 78);
  applyMeasures(rec, [{ type: 167, value: 40, unit: 0 }], ctx);
  assert.equal(rec.nerve, 78);
});

test('type 196 wins over a foot score', () => {
  const { rec } = group([
    { type: 158, value: 90, unit: 0 },
    { type: 196, value: 78, unit: 0 },
    { type: 159, value: 92, unit: 0 },
  ]);
  assert.equal(rec.nerve, 78);
});

test('the saved day keeps the score rank and drops the helper', () => {
  const { rec, saw } = group([{ type: 196, value: 78, unit: 0 }, { type: 1, value: 820, unit: -1 }]);
  const entry = applyDay({ kg: 80, nerve: 47.1, source: 'withings' }, rec, { incremental: false, sawNerve: saw });
  assert.equal(entry.nerve, 78);
  assert.equal(entry._nerveRank, undefined);
  assert.equal(entry.nerveRank, 3);
  assert.equal(entry.kg, 82);
});

test('a fractional conductance reading is not the score, even as type 196', () => {
  const { rec, saw } = group([
    { type: 167, value: 482, unit: -1 },
    { type: 196, value: 482, unit: -1 },
    { type: 229, value: 459, unit: -1 },
  ]);
  assert.equal(saw, false);
  assert.equal(rec.nerve, undefined);
});

test('the foot score stays when today only adds fractional conductance', () => {
  const { rec, saw } = group([
    { type: 167, value: 482, unit: -1 },
    { type: 196, value: 482, unit: -1 },
    { type: 158, value: 70, unit: 0 },
    { type: 159, value: 78, unit: 0 },
  ]);
  assert.equal(saw, true);
  assert.equal(rec.nerve, 78);
});

test('a full refetch drops a stored 48.2 when the day has no whole score', () => {
  const { rec, saw } = group([{ type: 167, value: 482, unit: -1 }, { type: 1, value: 820, unit: -1 }]);
  const entry = applyDay({ kg: 80, nerve: 48.2, nerveRank: 1, source: 'withings' }, rec, { incremental: false, sawNerve: saw });
  assert.equal(entry.nerve, undefined);
  assert.equal(entry.nerveRank, undefined);
  assert.equal(entry.kg, 82);
});

test('a later sync with only type 167 does not replace the stored score', () => {
  const { rec, saw } = group([{ type: 167, value: 40, unit: 0 }, { type: 1, value: 810, unit: -1 }]);
  const entry = applyDay({ kg: 80, nerve: 78, nerveRank: 3, source: 'withings' }, rec, { incremental: true, sawNerve: saw });
  assert.equal(entry.nerve, 78);
  assert.equal(entry.nerveRank, 3);
  assert.equal(entry.kg, 81);
});

test('a separate nerve response is merged onto the weight group', () => {
  const groups = mergeMeasureGroups(
    [{ grpid: 5, date: 1, measures: [{ type: 1, value: 820, unit: -1 }, { type: 167, value: 482, unit: -1 }] }],
    [{ grpid: 5, date: 1, measures: [{ type: 196, value: 78, unit: 0 }] }],
  );
  const rec = { segments: {} };
  applyMeasures(rec, groups[0].measures, { positions: new Set() });
  assert.equal(rec.nerve, 78);
  assert.equal(groups[0].measures.length, 3);
});
