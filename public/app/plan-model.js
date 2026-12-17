// GymCoach — gegevens voor het tabblad Plan: status per training, de weekstrook, wat er nog naar het toestel moet en de spiergroepen.
// Puur: geen DOM en geen lit-html, zodat het in Node te testen is (test/plan-model.test.mjs). De sjablonen staan in plan-view.js.
import { fatiguePoints } from '../bodymap.js';

export const isOutdoor = (s) => !!(s?.outdoor || s?.type === 'buiten');
// Sportschoolsessie: geen oefeningen, de Apple Watch meet hem (lib/gym.js).
export const isGym = (s) => !!(s?.gym || s?.type === 'sportschool');
// Loopt de sessie nu (gestart op de iPhone, hooguit 4 uur geleden)?
export const gymLive = (s, now = Date.now()) => { const t = Date.parse(s?.live?.start || ''); return Number.isFinite(t) && now - t < 4 * 3600e3; };

// Status van een training: gedaan, op het toestel, gewijzigd na het zetten, of nog een concept.
export function sessionStatus(s, done) {
  if (done) return 'done';
  if (isOutdoor(s)) return 'outdoor';
  if (isGym(s)) return gymLive(s) ? 'live' : 'gym';
  if (s?.pushedAt) return 'device';
  if (s?.changedAfterPush) return 'changed';
  return 'draft';
}

// Maandag (lokale tijd, 12:00) van ISO-week w in jaar y.
export function isoMonday(y, w) {
  const jan4 = new Date(y, 0, 4, 12);
  const mon1 = new Date(jan4); mon1.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7));
  const d = new Date(mon1); d.setDate(mon1.getDate() + (w - 1) * 7);
  return d;
}

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

// De weekstrook: zeven dagen met hun trainingen (op dagdeel), trainingen zonder dag, en de buitentrainingen.
export function weekStrip(plan, doneOf, { y, w }, today = new Date()) {
  const mon = isoMonday(y, w);
  const sessions = plan?.sessions || [];
  const item = (s) => ({ key: s.key, name: s.name, minutes: s.estMinutes || 0, slot: Number.isInteger(Number(s.slot)) ? Number(s.slot) : 4, status: sessionStatus(s, doneOf(s)) });
  const days = [0, 1, 2, 3, 4, 5, 6].map((d) => {
    const date = new Date(mon); date.setDate(mon.getDate() + d);
    const list = sessions.filter((s) => !isOutdoor(s) && s.weekday != null && s.weekday !== '' && Number(s.weekday) === d).map(item).sort((a, b) => a.slot - b.slot);
    return { d, date, isToday: dayKey(date) === dayKey(today), sessions: list };
  });
  const unplanned = sessions.filter((s) => !isOutdoor(s) && (s.weekday == null || s.weekday === '' || !Number.isInteger(Number(s.weekday)))).map(item);
  const outdoor = sessions.filter(isOutdoor).map((s) => ({ key: s.key, name: s.name, done: !!doneOf(s) }));
  return { days, unplanned, outdoor };
}

// Trainingen die nog naar de Gym Monster moeten: geen buiten, niet gedaan, en nog niet (of gewijzigd na) gezet.
export function pushTargets(plan, doneOf) {
  return (plan?.sessions || []).filter((s) => {
    const st = sessionStatus(s, doneOf(s));
    return st === 'draft' || st === 'changed';
  });
}

// Sets per spiergroep: de grootste eerst, standaard de top `limit`, met de richtlijnband (6–12 sets) op dezelfde schaal.
// recovery: herstelpercentage per spiergroep; vermoeidheid alleen als er echt vermoeidheid is.
export function muscleRows(muscles, recovery = {}, { limit = 8, all = false, band = [6, 12] } = {}) {
  const sorted = Object.entries(muscles || {}).filter(([, v]) => Number(v) > 0).sort((a, b) => b[1] - a[1]);
  const shown = all ? sorted : sorted.slice(0, limit);
  const max = Math.max(band[1], ...sorted.map(([, v]) => Number(v)), 1);
  const pct = (v) => Math.round((v / max) * 1000) / 10;
  return {
    total: sorted.length,
    band: { left: pct(band[0]), width: pct(band[1] - band[0]) },
    rows: shown.map(([key, v]) => {
      const f = key in recovery ? fatiguePoints(recovery[key]) : 0;
      const sets = Math.round(Number(v) * 10) / 10;
      return { key, sets, w: pct(v), fatigue: f > 0 ? f : 0, under: sets < band[0], over: sets > band[1] };
    }),
  };
}
