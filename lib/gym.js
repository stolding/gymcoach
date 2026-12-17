// Sportschoolsessie: een training buiten de Gym Monster zonder vaste oefeningen, alleen dag, duur en focus.
// De Apple Watch meet hem (via GymCoach Sync); de workout komt als activiteit terug met de sleutel van de sessie (planKey).
// Zonder die sleutel telt een krachttraining op de geplande dag (of, zonder dag, ergens in die week).

export const GYM_TYPE = 'sportschool';
export const GYM_FOCUS = ['heel', 'boven', 'benen', 'cardio'];
export const GYM_MINUTES = [30, 45, 60, 75, 90];

// Geschatte werksets per uur per spiergroep, per focus. Bewust voorzichtig: we weten niet wat je deed.
export const GYM_SETS = {
  heel: { pecs: 2.5, lats: 2.5, quads: 2.5, glutes: 2, hamstrings: 1.5, frontDelts: 1, sideDelts: 1, biceps: 1, triceps: 1, abs: 1 },
  boven: { pecs: 4, lats: 4, frontDelts: 1.5, sideDelts: 2, rearDelts: 1.5, biceps: 2, triceps: 2, traps: 1 },
  benen: { quads: 5, glutes: 4, hamstrings: 3.5, calves: 2, adductors: 1.5, abs: 1 },
  cardio: { quads: 1.5, glutes: 1, hamstrings: 0.75, calves: 1.5 },
};
// soorten activiteiten (acttypes.js) die als sportschoolsessie mogen tellen
const MATCH_TYPES = { heel: ['kracht', 'hiit'], boven: ['kracht', 'hiit'], benen: ['kracht', 'hiit'], cardio: ['kracht', 'hiit', 'elliptical', 'roeien', 'fietsen', 'hardlopen'] };
const MIN_MINUTES = 15;

// Is dit een sportschoolsessie?
export const isGym = (s) => !!(s && (s.gym || s.type === GYM_TYPE));

// Geldige focus of null.
export const cleanFocus = (f) => (GYM_FOCUS.includes(String(f)) ? String(f) : null);

// Duur afgerond op 5 minuten, tussen 15 en 180.
export const cleanMinutes = (m, fallback = 60) => {
  const n = Math.round((Number(m) || fallback) / 5) * 5;
  return Math.min(180, Math.max(15, n));
};

// Nieuwe sportschoolsessie voor het plan.
export function gymSession({ key, name, minutes, focus, advice = '' }) {
  const f = cleanFocus(focus);
  const s = {
    key, name: String(name || 'Sportschool').slice(0, 40), type: GYM_TYPE, gym: true,
    exercises: [], muscles: {}, estMinutes: cleanMinutes(minutes), custom: true, locked: true,
    ...(f ? { focus: f } : {}), ...(advice ? { advice } : {}),
  };
  s.muscles = gymMuscles(s);
  return s;
}

// Geschatte sets per spiergroep van een geplande sessie (focus × duur). Zonder focus: niets.
export function gymMuscles(session) {
  const sets = GYM_SETS[cleanFocus(session?.focus)];
  if (!sets) return {};
  const hours = (Number(session.estMinutes) || 60) / 60;
  return Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, Math.round(v * hours * 10) / 10]));
}

// Weekdag (0 = maandag) van een datum JJJJ-MM-DD.
const weekdayOfIso = (iso) => (new Date(`${String(iso).slice(0, 10)}T12:00:00Z`).getUTCDay() + 6) % 7;

// Welke activiteit hoort bij deze sessie? acts: activiteiten van die week; used: al gekoppelde id's.
// Eerst op sleutel (van de Watch), dan een passende workout op de geplande dag (of in de week als er geen dag is).
export function matchActivity(session, acts, used = new Set()) {
  const free = (acts || []).filter((a) => a && !used.has(String(a.id)));
  const byKey = free.find((a) => a.planKey && a.planKey === session.key);
  if (byKey) return byKey;
  const types = MATCH_TYPES[cleanFocus(session.focus) || 'heel'];
  const day = Number.isInteger(Number(session.weekday)) && session.weekday !== '' && session.weekday != null ? Number(session.weekday) : null;
  return free.find((a) => !a.planKey && types.includes(a.type) && (Number(a.minutes) || 0) >= MIN_MINUTES
    && (day == null || weekdayOfIso(a.date) === day)) || null;
}

// Status zoals planStatus die geeft, uit een activiteit.
export function statusOf(a) {
  return {
    id: `act:${a.id}`, date: String(a.date).slice(0, 10), title: a.label || a.name || '', gym: true,
    minutes: a.minutes != null ? Math.round(Number(a.minutes)) : null, volume: 0, kcal: a.kcal ?? null,
    hrAvg: a.hrAvg ?? null, hrMax: a.hrMax ?? null, exercises: null, sets: null,
  };
}

// Prikkels voor spierherstel uit gedane sportschoolsessies met focus. Geschat, dus met factor 0,8.
// at: einde van de sessie; stimulus in dezelfde eenheid als een werkset (setCost per set).
export function gymEvents(activities, stamp, setCost, now = Date.now()) {
  const events = [];
  for (const a of activities || []) {
    const sets = GYM_SETS[cleanFocus(a?.focus)];
    const minutes = Number(a?.minutes);
    if (!sets || !(minutes >= MIN_MINUTES)) continue;
    const begin = stamp(a.start || a.date);
    if (begin == null) continue;
    const at = Math.min(now, begin + (String(a.start || '').length > 10 ? minutes * 60000 : 0));
    const load = (minutes / 60) * 0.8;
    for (const [muscle, n] of Object.entries(sets)) events.push({ muscle, at, stimulus: setCost * n * load, gym: true });
  }
  return events;
}
