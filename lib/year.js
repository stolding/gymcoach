// Jaaroverzicht: 52 weken op één A4. Staven per week. Trainingen gestapeld per soort, Gym Monster en de rest.
import { Report, C, L, R, W, num as fnum, span, longDate } from './report.js';
import { tr, fmtNum, fmtDate, userLang } from './lang.js';
import { localeOf } from '../public/i18n.js';

const iso = (d) => {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
const day10 = (d) => String(d || '').slice(0, 10);
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

function mondayOf(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export function mondayKey(dateStr) {
  const d = mondayOf(day10(dateStr) + 'T12:00:00');
  return d ? iso(d) : null;
}

// 52 maandagen, de lopende week als laatste.
export function yearWeeks(now = new Date()) {
  const end = mondayOf(now);
  const keys = [];
  for (let i = 51; i >= 0; i--) {
    const d = new Date(end);
    d.setDate(d.getDate() - i * 7);
    keys.push(iso(d));
  }
  return keys;
}

function avg(xs) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

function monthKey(dateStr) {
  const s = day10(dateStr);
  return /^\d{4}-\d{2}/.test(s) ? s.slice(0, 7) : null;
}

// Alle maanden van de eerste meting of training tot nu. Minuten zijn gym plus overige sport. Gewicht is het maandgemiddelde.
function bagPush(map, key, value) {
  const bag = map.get(key) || [];
  bag.push(value);
  map.set(key, bag);
}

export function yearsSpan({ workouts = [], activities = [], bodyLog = [], history = {}, now = new Date() } = {}) {
  const minutes = new Map();
  const sessions = new Map();
  const volume = new Map();
  const kg = new Map();
  const muscle = new Map();
  const fat = new Map();
  const touch = (date) => {
    const k = monthKey(date);
    if (!k) return null;
    if (!minutes.has(k)) minutes.set(k, 0);
    if (!sessions.has(k)) sessions.set(k, 0);
    if (!volume.has(k)) volume.set(k, 0);
    return k;
  };
  for (const w of workouts) {
    const k = touch(w.date);
    if (!k) continue;
    minutes.set(k, minutes.get(k) + Math.round(num(w.duration_secs) / 60));
    sessions.set(k, sessions.get(k) + 1);
  }
  for (const a of activities) {
    const k = touch(a.date);
    if (!k) continue;
    minutes.set(k, minutes.get(k) + Math.round(num(a.minutes)));
    sessions.set(k, sessions.get(k) + 1);
  }
  for (const h of Object.values(history || {})) {
    for (const l of h.log || []) {
      const k = touch(l.date);
      if (!k) continue;
      let v = 0;
      for (const s of l.sets || []) {
        const reps = num(s.reps), weight = num(s.weight);
        if (reps <= 0 && weight <= 0) continue;
        v += num(s.vol) > 0 ? num(s.vol) : reps * weight;
      }
      volume.set(k, volume.get(k) + v);
    }
  }
  for (const b of bodyLog) {
    const k = monthKey(b.date);
    if (!k) continue;
    if (num(b.kg) > 0) { touch(b.date); bagPush(kg, k, num(b.kg)); }
    if (num(b.muscle) > 0) { touch(b.date); bagPush(muscle, k, num(b.muscle)); }
    if (num(b.fat) > 0) { touch(b.date); bagPush(fat, k, num(b.fat)); }
  }
  const known = [...minutes.keys()].sort();
  if (!known.length) return { months: [] };
  const end = [monthKey(iso(now)), known.at(-1)].filter(Boolean).sort().at(-1);
  const months = [];
  let [y, m] = known[0].split('-').map(Number);
  const [ey, em] = end.split('-').map(Number);
  while (y < ey || (y === ey && m <= em)) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    const weights = kg.get(key) || [];
    const muscles = muscle.get(key) || [];
    const fats = fat.get(key) || [];
    months.push({
      key,
      minutes: minutes.get(key) || 0,
      sessions: sessions.get(key) || 0,
      volume: Math.round(volume.get(key) || 0),
      kg: weights.length ? round1(avg(weights)) : null,
      muscle: muscles.length ? round1(avg(muscles)) : null,
      fat: fats.length ? round1(avg(fats)) : null,
    });
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return { months };
}
function round1(n) {
  return Math.round(n * 10) / 10;
}

function addCount(bag, key, type, n = 1) {
  if (!bag[key]) return;
  bag[key][type] = (bag[key][type] || 0) + n;
}

export function yearSeries({ workouts = [], history = {}, activities = [], bodyLog = [], scores = [], now = new Date() } = {}) {
  const weeks = yearWeeks(now);
  const from = weeks[0];
  const to = iso(new Date(now));
  const inRange = (d) => { const s = day10(d); return s >= from && s <= to; };
  const bucket = () => Object.fromEntries(weeks.map((k) => [k, []]));
  const kg = bucket();
  const ex = Object.fromEntries(weeks.map((k) => [k, 0]));
  const minutes = Object.fromEntries(weeks.map((k) => [k, 0]));
  const trainings = Object.fromEntries(weeks.map((k) => [k, {}]));
  let sessions = 0, minSum = 0, sets = 0, volume = 0, exercises = 0;
  let heavy = null;
  for (const w of workouts) {
    if (!inRange(w.date)) continue;
    const k = mondayKey(w.date);
    if (!k || !(k in minutes)) continue;
    sessions++;
    const m = Math.round(num(w.duration_secs) / 60);
    minutes[k] += m;
    minSum += m;
    addCount(trainings, k, 'gym');
  }
  for (const a of activities) {
    if (!inRange(a.date)) continue;
    const k = mondayKey(a.date);
    if (!k || !(k in minutes)) continue;
    sessions++;
    const m = Math.round(num(a.minutes));
    minutes[k] += m;
    minSum += m;
    addCount(trainings, k, String(a.type || 'overig') || 'overig');
  }
  for (const h of Object.values(history || {})) {
    for (const l of h.log || []) {
      if (!inRange(l.date)) continue;
      const k = mondayKey(l.date);
      if (!k || !(k in ex)) continue;
      ex[k]++;
      exercises++;
      for (const s of l.sets || []) {
        const reps = num(s.reps), weight = num(s.weight);
        if (reps <= 0 && weight <= 0) continue;
        sets++;
        volume += num(s.vol) > 0 ? num(s.vol) : reps * weight;
        if (weight > 0 && (!heavy || weight > heavy.weight)) heavy = { weight, reps, name: h.name || '', date: day10(l.date) };
      }
    }
  }
  const weighed = [];
  const muscle = [];
  for (const b of bodyLog) {
    if (!inRange(b.date)) continue;
    const k = mondayKey(b.date);
    if (k && k in kg && num(b.kg) > 0) { kg[k].push(num(b.kg)); weighed.push({ date: day10(b.date), kg: num(b.kg) }); }
    if (num(b.muscle) > 0) muscle.push({ date: day10(b.date), kg: num(b.muscle) });
  }
  weighed.sort((a, b) => a.date.localeCompare(b.date));
  muscle.sort((a, b) => a.date.localeCompare(b.date));
  const scored = scores.filter((s) => s && s.total != null && inRange(s.date)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const first = scored[0], last = scored.at(-1);
  const scoreBag = Object.fromEntries(weeks.map((k) => [k, []]));
  for (const s of scored) {
    const k = mondayKey(s.date);
    if (k && scoreBag[k]) scoreBag[k].push(Number(s.total));
  }
  let held = null;
  const scoreWeek = {};
  for (const week of weeks) {
    if (scoreBag[week].length) held = round1(avg(scoreBag[week]));
    scoreWeek[week] = held;
  }
  const rows = weeks.map((week) => ({
    week,
    kg: kg[week].length ? round1(avg(kg[week])) : null,
    score: scoreWeek[week],
    exercises: ex[week],
    minutes: minutes[week],
    trainings: trainings[week],
  }));
  return {
    from, to, weeks: rows,
    kpi: {
      sessions, minutes: minSum, exercises, sets, volume: Math.round(volume),
      weeksTrained: rows.filter((r) => r.minutes > 0 || r.exercises > 0).length,
      weeks: rows.length,
      score: last ? round1(Number(last.total)) : null,
      scoreDelta: first && last && first !== last ? round1(Number(last.total) - Number(first.total)) : null,
      weight: weighed.length ? round1(weighed.at(-1).kg) : null,
      weightDelta: weighed.length >= 2 ? round1(weighed.at(-1).kg - weighed[0].kg) : null,
      muscleFrom: muscle.length ? round1(muscle[0].kg) : null,
      muscleTo: muscle.length >= 2 ? round1(muscle.at(-1).kg) : null,
      heavy,
    },
  };
}

function signed(n, digits = 1) {
  const v = fmtNum(Math.abs(n), { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return n > 0 ? `+${v}` : n < 0 ? `−${v}` : v;
}

// Jaaroverzicht op één A4, in dezelfde opmaak als het rapport van Voortgang.
export function yearPdf(data, { userName = '', made = new Date() } = {}) {
  const k = data.kpi || {};
  const rows = data.weeks || [];
  const rep = new Report({ title: tr('year.title'), period: span(data.from, data.to), userName, made });
  const p = rep.pdf;
  const has = (r) => r.minutes > 0 || r.exercises > 0 || r.kg != null || Object.keys(r.trainings || {}).length > 0;
  const firstIdx = Math.max(0, rows.findIndex(has));
  const firstDate = rows[firstIdx]?.week;
  const since = firstDate && firstIdx > 0 ? tr('rep.since', { date: longDate(firstDate) }) : '';
  rep.y = 96;
  rep.tiles([
    [tr('year.score'), k.score == null ? '—' : fnum(k.score, 1), k.scoreDelta == null ? '' : `${signed(k.scoreDelta)} ${since}`.trim()],
    [tr('year.weight'), k.weight == null ? '—' : `${fnum(k.weight, 1)} kg`, k.weightDelta == null ? '' : `${signed(k.weightDelta)} kg ${since}`.trim()],
    [tr('year.sessions'), fnum(k.sessions), since],
    [tr('year.hours'), `${fnum(Math.round((k.minutes || 0) / 6) / 10, 1)} ${tr('year.hourUnit')}`, k.sessions ? tr('rep.avgMin', { n: fnum(Math.round((k.minutes || 0) / k.sessions)) }) : ''],
    [tr('year.volume'), (k.volume || 0) >= 10000 ? `${fnum((k.volume || 0) / 1000, 1)} t` : `${fnum(k.volume)} kg`, tr('year.gym')],
    [tr('year.sets'), fnum(k.sets), ''],
    [tr('year.weeks'), tr('rep.weeksOf', { a: fnum(k.weeksTrained), b: fnum(rows.length - firstIdx) }), firstIdx > 0 ? tr('rep.sinceFirst') : ''],
    [tr('year.exercises'), fnum(k.exercises), k.heavy ? `${tr('year.heaviest')}: ${fnum(k.heavy.weight, 1)} kg` : ''],
  ]);
  let month = '';
  const labels = rows.map((r) => {
    const m = r.week.slice(0, 7);
    if (m === month) return '';
    month = m;
    return new Date(`${r.week}T12:00:00`).toLocaleDateString(localeOf(userLang()), { month: 'short' }).replace(/\./g, '');
  });
  const box = (title, unit, draw) => {
    rep.label(L, rep.y + 14, title);
    if (unit) p.text(R, rep.y + 14, unit, { size: 7, color: C.muted, align: 'right' });
    draw(rep.y + 20);
    rep.y += 20 + 98;
  };
  box(tr('year.scoreWeek'), '', (y) => rep.weekLine({ x: L, y, w: W, h: 84, values: rows.map((r) => r.score), labels, greyUntil: firstIdx }));
  box(tr('year.weightWeek'), 'kg', (y) => rep.weekLine({ x: L, y, w: W, h: 84, values: rows.map((r) => r.kg), labels, greyUntil: firstIdx }));
  const gym = rows.map((r) => r.trainings?.gym || 0);
  const other = rows.map((r) => Object.entries(r.trainings || {}).reduce((n, [key, v]) => n + (key === 'gym' ? 0 : v), 0));
  box(tr('year.sessionsWeek'), '', (y) => rep.bars({ x: L, y, w: W, h: 84, values: gym, stack: other, labels, greyUntil: firstIdx }));
  rep.y -= 6;
  rep.legend([{ color: C.blue, text: tr('year.gym') }, { color: C.blue2, text: tr('rep.outside') }]);
  box(tr('year.minutesWeek'), 'min', (y) => rep.bars({ x: L, y, w: W, h: 84, values: rows.map((r) => r.minutes), labels, greyUntil: firstIdx }));
  const bits = [firstIdx > 0 ? tr('rep.yearGrey') : '', tr('year.note')];
  if (k.muscleFrom != null && k.muscleTo != null) bits.push(`${tr('year.muscle')}: ${fnum(k.muscleFrom, 1)} → ${fnum(k.muscleTo, 1)} kg.`);
  rep.note(bits.filter(Boolean).join(' '), { size: 7.5 });
  return rep.finish();
}
