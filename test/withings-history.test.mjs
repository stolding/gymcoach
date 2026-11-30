import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dir = await mkdtemp(path.join(tmpdir(), 'gc-withings-'));
process.env.GYMCOACH_DATA = dir;
const { FETCH_VERSION, applyDay, applyMeasures, incrementalOnly } = await import('../lib/withings.js');

test.after(async () => { await rm(dir, { recursive: true, force: true }); });

const synced = { lastUpdate: 1700000000, fetchVersion: FETCH_VERSION };

test('a normal Withings sync only asks for changes since the last fetch', () => {
  assert.equal(incrementalOnly(synced), true);
  assert.equal(incrementalOnly(synced, {}), true);
  assert.equal(incrementalOnly(synced, { full: false }), true);
});

test('asking for history fetches every day again', () => {
  assert.equal(incrementalOnly(synced, { full: true }), false);
});

test('the first sync and a new fetch version fetch history', () => {
  assert.equal(incrementalOnly({}), false);
  assert.equal(incrementalOnly({ fetchVersion: FETCH_VERSION }), false);
  assert.equal(incrementalOnly({ lastUpdate: 1, fetchVersion: FETCH_VERSION - 1 }), false);
});

test('a full refetch replaces a stored score with the foot conductance', () => {
  const rec = { segments: {} };
  const saw = applyMeasures(rec, [
    { type: 1, value: 820, unit: -1 },
    { type: 167, value: 482, unit: -1 },
    { type: 196, value: 78, unit: 0 },
    { type: 229, value: 459, unit: -1 },
  ], { positions: new Set() });
  const entry = applyDay({ kg: 80, nerve: 78, fat: 21, source: 'withings' }, rec, { incremental: false, sawNerve: saw });
  assert.equal(saw, true);
  assert.equal(entry.nerve, 48.2);
  assert.equal(entry.kg, 82);
  assert.equal(entry.fat, 21);
});

test('a full refetch drops a stored score when that day has no conductance', () => {
  const rec = { segments: {} };
  const saw = applyMeasures(rec, [
    { type: 1, value: 820, unit: -1 },
    { type: 229, value: 459, unit: -1 },
  ], { positions: new Set() });
  const entry = applyDay({ kg: 82, nerve: 78, source: 'withings' }, rec, { incremental: false, sawNerve: saw });
  assert.equal(saw, false);
  assert.equal(entry.nerve, undefined);
  assert.equal(entry.kg, 82);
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

test('an empty segment map is left off the saved day', () => {
  const entry = applyDay({ kg: 82, segments: { 1: { muscle: 3 } } }, { segments: {}, kg: 82 }, { incremental: false, sawNerve: false });
  assert.equal(entry.segments, undefined);
});
