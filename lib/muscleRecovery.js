// Herstel per spiergroep uit afgeronde sets, wandelingen en sportschoolsessies (geschat uit focus en duur). Niet het weekplan en niet de herstelscore uit rusthartslag/HRV.
// Vermoeidheid van een set halveert elke 24 uur, een blok van 6 uur is een kwart daarvan.
// Een wandeling is vooral vermoeidheid door verbruik, geen schade, en halveert elke 12 uur.
import { exerciseMuscles, LIB_MUSCLE, PATTERNS, volOf } from './engine.js';
import { SLOW_HEAVY, SLOW_MAX } from './signals.js';
import { tr } from './lang.js';
import { classify } from './acttypes.js';
import { sessionInstant, weekOrigin } from './weekdays.js';
import { gymEvents } from './gym.js';

const HALF_LIFE_H = 24;
export const SET_COST = 12; // procentpunten die een gewone werkset de hoofdspier kost, vóór de tijd
export const FRESH = 90; // vanaf dit percentage telt een spier als uitgerust
const DAYS = 28;
const KEYS = new Set(Object.values(LIB_MUSCLE));

// Wandelen in werksets per uur bij een stevig tempo (5,5–6,5 km/u): kuiten het meest, dan bovenbeen en billen.
export const WALK_SETS = { calves: 1.5, quads: 0.75, glutes: 0.75, hamstrings: 0.5 };
export const WALK_HALF_LIFE_H = 12;
export const WALK_MIN_MINUTES = 20;
const HIKE = 1.3; // wandeltocht: ongelijk terrein en hoogteverschil

// Sneller wandelen vraagt meer dan evenredig van kuiten en heupen. Zonder afstand: 1.
export function walkPace(kmh) {
  if (!(kmh > 0)) return 1;
  if (kmh < 4.5) return 0.5;
  if (kmh < 5.5) return 0.8;
  if (kmh < 6.5) return 1;
  if (kmh < 7.5) return 1.4;
  return 1.8;
}

const PATTERN_BY_ID = new Map();
for (const [pk, p] of Object.entries(PATTERNS)) {
  for (const id of p.ids || []) PATTERN_BY_ID.set(Number(id), pk);
}

function median(arr) {
  const a = arr.filter((x) => x > 0).sort((x, y) => x - y);
  if (!a.length) return null;
  return a[Math.floor(a.length / 2)];
}

function dayOf(today, now) {
  const s = String(today || '').slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const local = new Date(now - new Date(now).getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

// Tijdstip van een afgeronde training. Alleen een datum: middag UTC. Nooit later dan nu, en geen toekomstige dag.
function stamp(date, today, now) {
  const s = String(date || '');
  const day = s.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > today) return null;
  let t = s.length > 10 ? Date.parse(s) : NaN;
  if (!Number.isFinite(t)) t = Date.parse(day + 'T12:00:00Z');
  if (!Number.isFinite(t)) return null;
  return Math.min(t, now);
}

// Zelfde spieren als de spierkaart: hoofdspier 1, meewerkend 0,5. Patroon via het oefening-id, anders de catalogusnaam.
function musclesOf(entry) {
  if (entry?.fixedMuscles) return { ...entry.fixedMuscles };
  const pattern = entry?.pattern || (entry?.id != null ? PATTERN_BY_ID.get(Number(entry.id)) : undefined); // sportschooloefeningen hebben hun patroon zelf
  const raw = entry?.muscle;
  const direct = KEYS.has(raw) ? raw : undefined;
  const weights = exerciseMuscles({ pattern, muscle: direct ? undefined : raw });
  if (direct) weights[direct] = Math.max(Number(weights[direct]) || 0, 1);
  return weights;
}

// Dicht bij spierfalen telt zwaarder. De vertraging in de set is de proxy voor RIR; een gemist doel ook.
function effortOf(set) {
  let e = 1;
  const slow = set?.slow;
  if (slow != null && slow !== '' && Number.isFinite(Number(slow))) {
    const p = Number(slow);
    if (p >= SLOW_MAX) e = 1.25;
    else if (p >= SLOW_HEAVY) e = 1;
    else e = 0.75;
  }
  const target = Number(set?.target);
  const reps = Number(set?.reps);
  if (target > 0 && reps > 0 && reps < target) e = Math.max(e, 1.15);
  return e;
}

// Volume telt mee tegen de gebruikelijke set van díe oefening, begrensd zodat een beenpers geen tien curls wordt.
function volScale(set, med) {
  const v = volOf(set);
  if (!(v > 0) || !(med > 0)) return 1;
  return Math.min(1.4, Math.max(0.6, v / med));
}

function collect(history, today, now) {
  const events = [];
  for (const h of Object.values(history || {})) {
    if (!h || !Array.isArray(h.log)) continue;
    const weights = Object.entries(musclesOf(h)).filter(([k, w]) => w > 0 && KEYS.has(k));
    if (!weights.length) continue;
    const vols = [];
    for (const l of h.log) for (const s of l.sets || []) {
      const v = volOf(s);
      if (v > 0) vols.push(v);
    }
    const med = median(vols);
    for (const l of h.log) {
      const at = stamp(l.date, today, now);
      if (at == null) continue;
      for (const s of l.sets || []) {
        if (!(Number(s.reps) > 0) || !(Number(s.weight) > 0)) continue;
        const load = effortOf(s) * volScale(s, med);
        if (!(load > 0)) continue;
        for (const [k, w] of weights) events.push({ muscle: k, at, stimulus: SET_COST * w * load });
      }
    }
  }
  return events;
}

// Wandelingen uit Apple Health (vanaf 20 minuten) als prikkels. Ze vallen op het einde van de wandeling
// en schuiven niet mee naar een geplande training (fixed).
export function walkEvents(activities, today, now = Date.now()) {
  const day = dayOf(today, now);
  const events = [];
  for (const a of activities || []) {
    if (!a || a.raw === 'speediance') continue;
    const kind = a.type ? { type: a.type, label: a.label } : classify(a.name);
    if (kind.type !== 'wandelen' || /rolstoel|wheelchair/i.test(`${kind.label} ${a.name || ''}`)) continue;
    const minutes = Number(a.minutes);
    if (!(minutes >= WALK_MIN_MINUTES)) continue;
    const begin = stamp(a.start || a.date, day, now);
    if (begin == null) continue;
    const at = Math.min(now, begin + (String(a.start || '').length > 10 ? minutes * 60000 : 0));
    const km = Number(a.km);
    const pace = walkPace(km > 0 ? km / (minutes / 60) : 0);
    const terrain = /hiking|wandeltocht/i.test(`${kind.label} ${a.name || ''}`) ? HIKE : 1;
    const load = (minutes / 60) * pace * terrain;
    for (const [muscle, sets] of Object.entries(WALK_SETS)) {
      events.push({ muscle, at, stimulus: SET_COST * sets * load, half: WALK_HALF_LIFE_H, fixed: true, walk: true });
    }
  }
  return events;
}

// Afgeronde sets en wandelingen als prikkels. Het weekplan telt ze op bij geplande dagen.
export function historyEvents(history, today, now = Date.now(), activities = []) {
  const day = dayOf(today, now);
  return [...collect(history, day, now), ...walkEvents(activities, today, now), ...gymEvents(activities, (x) => stamp(x, day, now), SET_COST, now)];
}

function localDay(at) {
  const d = new Date(at);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

// De stip staat op het geplande dagdeel. De sets kunnen een blok eerder of later vallen.
// Zet ze op die stip, zodat het gekleurde blok en de training hetzelfde blok zijn.
export function withSessionTimes(events, sessions, now = Date.now()) {
  const list = sessions || [];
  if (!list.length || !events?.length) return events || [];
  const origin = weekOrigin(now);
  const span = 6 * 3600000;
  const blockOf = (t) => Math.floor((t - origin) / span);
  const anchors = [];
  list.forEach((s, i) => {
    const at = sessionInstant(list, i, origin);
    if (!(at <= now)) return;
    const muscles = {};
    for (const e of s.exercises || []) {
      for (const [k, w] of Object.entries(exerciseMuscles(e))) {
        if (w > 0) muscles[k] = Math.max(muscles[k] || 0, w);
      }
    }
    if (Object.keys(muscles).length) anchors.push({ at, muscles });
  });
  if (!anchors.length) return events;
  return events.map((e) => {
    if (e.fixed) return e;
    const day = localDay(e.at);
    let best = null;
    for (const a of anchors) {
      if (localDay(a.at) !== day) continue;
      const w = a.muscles[e.muscle] || 0;
      if (!(w > 0)) continue;
      const dist = Math.abs(a.at - e.at);
      if (!best || w > best.w || (w === best.w && dist < best.dist)) best = { at: a.at, w, dist };
    }
    if (!best || blockOf(best.at) === blockOf(e.at)) return e;
    return { ...e, at: best.at };
  });
}

export function recoveryAt(events, key, at, digits = 0) {
  return pctAt(events, key, at, digits);
}

// Halvering over de echte verstreken tijd. Zes uur haalt een kwart van de dag eraf, niet de hele dag.
// Elke prikkel zakt met zijn eigen halveringstijd (set 24 uur, wandeling 12 uur); de som is de vermoeidheid.
function decayFatigue(f, dt, halfH = HALF_LIFE_H) {
  if (!(f > 0) || !(dt > 0)) return Math.max(0, f || 0);
  const left = f * (0.5 ** (dt / (halfH * 3600000)));
  return left < 1e-9 ? 0 : left;
}

function fatigueAt(events, key, at) {
  let f = 0;
  for (const e of events) {
    if (e.muscle !== key || !(e.at <= at)) continue;
    f += decayFatigue(e.stimulus, at - e.at, e.half || HALF_LIFE_H);
  }
  return f;
}

function pctAt(events, key, at, digits = 0) {
  const left = 100 - fatigueAt(events, key, at);
  if (!Number.isFinite(left)) return 100;
  // Uitgerust blijft 100. Onder 0 is de vermoeidheid hoger dan 100 punten; dat getal blijft zichtbaar.
  const capped = Math.min(100, left);
  const scale = 10 ** Math.max(0, digits);
  return Math.round(capped * scale) / scale;
}

function daysBack(today, n) {
  const start = Date.parse(today + 'T12:00:00Z');
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() - i);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

function atDay(day, today, now) {
  if (day === today) return now;
  const t = Date.parse(day + 'T23:59:59.999Z');
  return Number.isFinite(t) ? t : now;
}

// Actuele stand en het verloop (herstelpercentage, 100 = uitgerust) over de laatste weken.
export function report(history, today, now = Date.now(), sessions = null, activities = []) {
  const day = dayOf(today, now);
  const events = withSessionTimes(historyEvents(history, day, now, activities), sessions, now);
  const note = tr('rec.note');
  const legend = tr('rec.legend');
  if (!events.length) return { note, legend, empty: tr('rec.empty'), fresh: FRESH, setCost: SET_COST, muscles: [], series: [], scores: [] };
  const muscles = [...new Set(events.map((e) => e.muscle))].map((key) => ({
    key,
    name: tr('bm.' + key),
    pct: pctAt(events, key, now, 1),
  })).sort((a, b) => a.pct - b.pct || String(a.name).localeCompare(String(b.name), 'nl'));
  const days = daysBack(day, DAYS);
  const series = muscles.map((m) => ({
    key: m.key,
    points: days.map((d) => ({ d, y: pctAt(events, m.key, atDay(d, day, now), 1) })),
  }));
  // Vermoeidheidspunten (100 − herstel), ook 0 als de spier helemaal hersteld is. Zo kan het figuur 100% groen kleuren.
  // Een spier zonder afgeronde sets staat er niet bij en krijgt geen verzonnen percentage.
  const scores = muscles.map((m) => ({ key: m.key, value: 100 - m.pct }));
  return { note, legend, empty: null, fresh: FRESH, setCost: SET_COST, muscles, series, scores };
}
