import test from 'node:test';
import assert from 'node:assert/strict';
import { bandTone, ffmiLevel, groupMetrics } from '../public/app/body-model.js';

test('groupMetrics verdeelt en laat lege groepen weg', () => {
  const g = groupMetrics(['kg', 'fat', 'bone', 'restHr', 'hrv', 'nieuw']);
  assert.deepEqual(g.map((x) => x.id), ['comp', 'heart']);
  assert.deepEqual(g[0].big, ['kg', 'fat']);
  assert.deepEqual(g[0].small, ['bone', 'nieuw']);
  assert.deepEqual(g[1].small, ['restHr', 'hrv']);
});

test('groupMetrics conditie', () => {
  const g = groupMetrics(['vo2max', 'ecwTbw']);
  assert.equal(g.length, 1); assert.equal(g[0].id, 'fit'); assert.deepEqual(g[0].small, ['vo2max', 'ecwTbw']);
});

test('bandTone', () => {
  assert.equal(bandTone('ok'), 'ok'); assert.equal(bandTone('pwvmid'), 'attn'); assert.equal(bandTone('vo2low'), 'bad');
  assert.equal(bandTone('ffmi3'), 'level'); assert.equal(bandTone(null), null); assert.equal(bandTone('iets'), null);
  assert.equal(ffmiLevel('ffmi4'), 'high'); assert.equal(ffmiLevel('ok'), null);
});
