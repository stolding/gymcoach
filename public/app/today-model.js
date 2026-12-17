// GymCoach — gegevens voor de kaart Vandaag en de tegels van deze week op het Overzicht.
// Puur: geen DOM en geen lit-html, zodat het in Node te testen is (test/today-model.test.mjs). De sjablonen staan in today.js.
import { fatiguePoints, recoveryFill } from '../bodymap.js';
import { plannedVolume } from '../editor.js';

// Volgende training: soort (gym, buiten of geen plan) en wat er op de kaart staat.
export function nextTraining(state) {
  const o = state?.overview || {};
  const n = o.next;
  if (!n) return { kind: 'none' };
  const sessions = state?.plan?.sessions || [];
  const outdoor = sessions.find((x) => x.name === n.name && x.outdoor);
  if (outdoor) return { kind: 'outdoor', key: n.key, name: n.name, minutes: n.estMinutes, advice: outdoor.advice || '' };
  const ses = sessions.find((x) => x.key === n.key);
  // sportschool: geen oefeningen; starten gaat op de iPhone
  if (n.gym || ses?.gym) return { kind: 'sportschool', key: n.key, name: n.name, minutes: n.estMinutes, focus: n.focus || ses?.focus || null, advice: ses?.advice || '' };
  const exs = ses?.exercises || [];
  const sets = exs.reduce((a, e) => a + (e.sets?.length || 0), 0);
  const volume = exs.length ? Math.round(plannedVolume(exs, state?.volFactors)) : 0;
  return {
    kind: 'gym', key: n.key, name: n.name, minutes: n.estMinutes, count: n.count,
    sets, volume, exercises: n.exercises || [], pushed: !!n.pushedAt,
  };
}

// De meest vermoeide spiergroepen (hoogste vermoeidheid eerst), alleen als er vermoeidheid is.
export function mostTired(state, limit = 3) {
  const muscles = state?.muscleRecovery?.muscles;
  if (!Array.isArray(muscles)) return [];
  return muscles
    .map((m) => ({ key: m.key, name: m.name || m.key, fatigue: fatiguePoints(m.pct), color: recoveryFill(m.pct) }))
    .filter((m) => m.fatigue > 0)
    .sort((a, b) => b.fatigue - a.fatigue)
    .slice(0, limit);
}

// Punten voor een kleine lijn (sparkline) in een vak van w × h; leeg bij minder dan twee waarden.
export function sparkPoints(values, w = 96, h = 28, pad = 3) {
  const v = (values || []).map(Number).filter(Number.isFinite);
  if (v.length < 2) return '';
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
  return v.map((y, i) => `${((i / (v.length - 1)) * w).toFixed(1)},${(h - pad - ((y - lo) / span) * (h - 2 * pad)).toFixed(1)}`).join(' ');
}

// Verschil met vorige week in procent; null als er geen vergelijking is.
export function weekDelta(cur, prev) {
  if (!prev || !cur) return null;
  const pct = Math.round(((cur - prev) / prev) * 100);
  return { pct: Math.abs(pct), up: pct >= 0 };
}

// De vier tegels van deze week: volume, trainingstijd, lichaamsgewicht en gezondheidsscore.
export function weekTiles(state) {
  const o = state?.overview || {};
  const w = o.week || {};
  const b = o.body;
  const goalUp = o.goal === 'spieropbouw';
  const hs = state?.healthScore;
  const rec = hs?.record;
  const hist = (hs?.history || []).map((p) => p.total).filter((x) => x != null);
  let score;
  if (!hs) score = { state: 'none' };
  else if (hs.status === 'nobirth' || hs.status === 'under18') score = { state: hs.status };
  else if (!rec || hs.status === 'empty' || rec.total == null) score = { state: 'empty' };
  else score = { state: 'ok', total: rec.total, delta: hs.delta4w, trend: hs.trend || 'flat', since: hs.since, spark: sparkPoints(hist) };
  return {
    volume: { value: w.volume || 0, prev: w.prevVolume || 0, delta: weekDelta(w.volume, w.prevVolume) },
    minutes: { value: w.minutes || 0, kcal: w.calories || 0 },
    body: b ? { kg: b.kg, fat: b.fat ?? null, slope: b.slope ?? null, good: b.slope == null ? null : (goalUp ? b.slope >= 0 : b.slope <= 0), spark: sparkPoints(b.spark) } : null,
    score,
  };
}
