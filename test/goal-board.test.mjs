import test from 'node:test';
import assert from 'node:assert/strict';
import { stepsSummary, weekProgress } from '../lib/actgoal.js';

test('weekProgress telt alleen deze week en het juiste soort', () => {
  const acts = [
    { date: '2026-11-29', type: 'wandelen', minutes: 40, km: 3 }, // zondag vorige week
    { date: '2026-11-30', type: 'wandelen', minutes: 42, km: 3.8 },
    { date: '2026-12-01', type: 'fietsen', minutes: 60, km: 20 },
    { date: '2026-12-02', type: 'wandelen', minutes: 35.4, km: 3.04 },
    { date: '2026-12-03', type: 'wandelen', minutes: 50, km: 4 }, // morgen
  ];
  const [w] = weekProgress([{ id: 'wandelen', times: 3, minutes: 40, km: 4 }], acts, '2026-12-02');
  assert.deepEqual(w.done, { times: 2, minutes: 77, km: 6.8 });
  assert.equal(w.times, 3);
});

test('weekProgress laat onbekende doelen weg', () => {
  assert.deepEqual(weekProgress([{ id: 'bestaatniet', times: 1, minutes: 10 }], [], '2026-12-02'), []);
});

test('stepsSummary zonder vandaag, met gehaalde dagen', () => {
  const daily = [
    { date: '2026-11-30', steps: 9000 }, { date: '2026-12-01', steps: 7000 },
    { date: '2026-12-02', steps: 1200 }, { date: '2026-10-01', steps: 20000 },
  ];
  const s = stepsSummary(daily, 8000, '2026-12-02');
  assert.equal(s.days, 2); assert.equal(s.avg, 8000); assert.equal(s.hit, 1); assert.equal(s.today, 1200);
});

test('stepsSummary zonder stappen', () => {
  const s = stepsSummary([], null, '2026-12-02');
  assert.equal(s.avg, null); assert.equal(s.goal, 8000); assert.equal(s.days, 0);
});
