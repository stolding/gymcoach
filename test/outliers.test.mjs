import test from 'node:test';
import assert from 'node:assert/strict';
import { splitBodyLog } from '../lib/outliers.js';

const series = (kgs, start = '2026-11-10') => kgs.map((kg, i) => {
  const d = new Date(start + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i * 2);
  return { date: d.toISOString().slice(0, 10), kg, fat: 25 };
});

test('één onmogelijke weging valt eruit', () => {
  const log = series([90.4, 90.1, 90.3, 89.9, 90.2, 79.1, 90.0]);
  const { clean, suspects } = splitBodyLog(log);
  assert.equal(suspects.length, 1);
  assert.equal(suspects[0].kg, 79.1);
  assert.equal(suspects[0].suspect.ref, 90.2);
  assert.equal(clean.length, 6);
});

test('gewone schommelingen en geleidelijk afvallen blijven', () => {
  const log = series([90, 91.2, 89.6, 90.8, 89.2, 89.9, 88.8, 88.5, 88.1, 87.6]);
  assert.equal(splitBodyLog(log).suspects.length, 0);
});

test('toch meetellen houdt de meting', () => {
  const log = series([90.4, 90.1, 79.1, 90.3, 89.9]);
  const date = log[2].date;
  const r = splitBodyLog(log, [date]);
  assert.equal(r.suspects.length, 0); assert.equal(r.clean.length, 5);
});

test('te weinig buren: niets afkeuren', () => {
  assert.equal(splitBodyLog(series([90, 79])).suspects.length, 0);
  assert.equal(splitBodyLog([]).suspects.length, 0);
});

test('metingen zonder gewicht blijven staan', () => {
  const log = [...series([90, 90.2, 90.1]), { date: '2026-11-30', fat: 24 }];
  const r = splitBodyLog(log);
  assert.equal(r.clean.length, 4);
});
