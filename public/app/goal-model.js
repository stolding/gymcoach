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
