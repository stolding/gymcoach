// GymCoach — Doel: pure berekeningen voor de stand per doel en de tabel per dag (getest in test/goal-model.test.mjs).
// Geen DOM, geen vertalingen: goal.js zet dit om in tekst.

const clamp01 = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

// Kleur van de status: op of voor schema groen, achter oranje, nog geen meting grijs.
export function paceTone(state) {
  if (state === 'on' || state === 'ahead') return 'ok';
  if (state === 'behind') return 'attn';
  return 'muted';
}

// Hoe ver je bent van start naar doel (0–1). Een stap de verkeerde kant op telt als 0.
export function trackProgress(tr) {
  const span = Number(tr?.target) - Number(tr?.start);
  if (!Number.isFinite(span) || span === 0) return 0;
  return clamp01((Number(tr.now) - Number(tr.start)) / span);
}

// Weekdoel voor een activiteit: wat er nog open staat.
export function activityStand(a) {
  const goalMin = (Number(a?.times) || 0) * (Number(a?.minutes) || 0);
  const done = a?.done || { times: 0, minutes: 0, km: 0 };
  const left = Math.max(0, (Number(a?.times) || 0) - (done.times || 0));
  const leftMin = Math.max(0, goalMin - (done.minutes || 0));
  const leftKm = a?.km ? Math.max(0, Math.round((a.km - (done.km || 0)) * 10) / 10) : 0;
  const finished = left === 0 && leftMin === 0 && leftKm < 0.05;
  return {
    progress: goalMin ? clamp01((done.minutes || 0) / goalMin) : 0,
    finished, left, leftMin, leftKm,
    tone: finished ? 'ok' : (done.times || 0) > 0 ? 'attn' : 'muted',
  };
}

// Stappen: gemiddelde tegen het doel.
export function stepsStand(s) {
  if (!s || !(s.avg > 0)) return null;
  return { progress: clamp01(s.avg / s.goal), tone: s.avg >= s.goal ? 'ok' : 'attn', share: s.days ? s.hit / s.days : 0 };
}

// Kolommen van "Per dag" die in de getoonde dagen ten minste één waarde hebben.
export const DAY_COLS = ['kg', 'muscle', 'intake', 'target', 'diff', 'protein', 'active'];
export function visibleCols(days) {
  return DAY_COLS.filter((k) => (days || []).some((d) => d?.[k] != null));
}

// Laatste n dagen, nieuwste eerst.
export function recentDays(days, n = 7, all = false) {
  const list = [...(days || [])].reverse();
  return all ? list : list.slice(0, n);
}

// Begindatum van het doel: lichaamsdoel, anders het vroegste krachtdoel.
export function goalStart(view) {
  const comp = view?.outcome?.composition;
  if (comp?.startDate) return comp.startDate;
  const ds = (view?.strengths || []).map((g) => g.startDate).filter(Boolean).sort();
  return ds[0] || null;
}

// ---------- doelvenster ----------
const DAY_MS = 86400000;
const dnum = (iso) => Math.round(Date.parse(String(iso).slice(0, 10) + 'T12:00:00Z') / DAY_MS);
export const MONTH_DAYS = 30.44;
// Vandaag in de eigen tijdzone als JJJJ-MM-DD.
export function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
export function addDaysISO(iso, n) {
  const d = new Date(String(iso).slice(0, 10) + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + Math.round(n));
  return d.toISOString().slice(0, 10);
}
export function daysBetween(a, b) { return dnum(b) - dnum(a); }

// Welke keuze bovenaan hoort bij een bewaard doel.
export function modeOf(view) {
  const comp = view?.outcome?.composition;
  if (!comp) return (view?.strengths || []).length ? 'none' : 'lose';
  const d = Number(comp.weightDeltaKg) || 0;
  return d < 0 ? 'lose' : d > 0 ? 'gain' : 'keep';
}

// Lichaamsdoel uit het venster. Ongewijzigd: precies het bewaarde doel terug, zodat het niet opnieuw begint.
// f: { mode, target, endDate, muscleOn, muscleKg }, now: { kg, muscle }, saved: bewaarde composition of null.
export function compositionFromForm(f, now, today, saved = null) {
  if (f.mode === 'none') return { composition: null };
  const nowKg = Number(now?.kg);
  if (!(nowKg > 0)) return { error: 'weight' };
  const target = f.mode === 'keep' ? nowKg : Number(String(f.target ?? '').replace(',', '.'));
  if (!Number.isFinite(target) || target <= 0) return { error: 'input' };
  const days = daysBetween(today, f.endDate);
  if (!Number.isFinite(days) || days < 7) return { error: 'date' };
  const muscleKg = f.muscleOn ? Number(String(f.muscleKg ?? '').replace(',', '.')) : 0;
  if (f.muscleOn && !(muscleKg > 0)) return { error: 'input' };
  if (muscleKg > 0 && !(Number(now?.muscle) > 0)) return { error: 'muscle' };
  if (saved) {
    const savedTarget = Math.round((Number(saved.startWeight) + Number(saved.weightDeltaKg)) * 10) / 10;
    const sameTarget = f.mode === 'keep' ? Number(saved.weightDeltaKg) === 0 : Math.abs(savedTarget - target) < 0.05;
    const sameMuscle = Math.abs((Number(saved.muscleDeltaKg) || 0) - muscleKg) < 0.05;
    if (sameTarget && saved.endDate === f.endDate && sameMuscle) {
      return { composition: { weightDeltaKg: saved.weightDeltaKg, musclePct: saved.musclePct ?? null, weeks: saved.weeks } };
    }
  }
  const weightDeltaKg = f.mode === 'keep' ? 0 : Math.round((target - nowKg) * 10) / 10;
  const musclePct = muscleKg > 0 ? Math.round((muscleKg / Number(now.muscle)) * 1000) / 10 : null;
  return { composition: { weightDeltaKg, musclePct, weeks: Math.round((days / 7) * 100) / 100 } };
}

// Krachtdoel uit een rij. Ongewijzigd: de bewaarde maanden, zodat het doel niet opnieuw begint.
export function strengthFromRow(r, today) {
  if (!r.muscle) return null;
  const pct = Number(r.pct);
  if (r.saved && Number(r.saved.pct) === pct && r.saved.endDate === r.endDate) return { muscle: r.muscle, pct, months: r.saved.months };
  const days = daysBetween(today, r.endDate);
  return { muscle: r.muscle, pct, months: Math.max(1, Math.round((days / MONTH_DAYS) * 10) / 10) };
}
