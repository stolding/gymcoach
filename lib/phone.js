// Compact antwoord voor GymCoach Sync: het scherm onderweg. Alleen lezen.
// Teksten komen uit het woordenboek, in de taal van het account.
import * as engine from './engine.js';
import { figureFor } from '../public/bodymap.js';
import { report as muscleReport } from './muscleRecovery.js';
import { tr, fmtNum, fmtDate, fmtDay, userLang } from './lang.js';
import { localeOf } from '../public/i18n.js';
import { healthBlocks, scoreBlock } from './healthmd.js';
import * as actgoal from './actgoal.js';
import { deficitTone } from './goal.js';
import { slotHour, weekdayNum } from './weekdays.js';
import { isGym } from './gym.js';
import * as gymex from './gymex.js';

// Begin van een lopende sportschoolsessie, of null (na 4 uur telt hij niet meer als bezig).
const liveStart = (s) => {
  const t = Date.parse(s?.live?.start || '');
  return Number.isFinite(t) && Date.now() - t < 4 * 3600e3 ? new Date(t).toISOString() : null;
};

const PACE = { on: 'goal.tile.paceOn', ahead: 'goal.tile.paceAhead', behind: 'goal.tile.paceBehind', wait: 'goal.tile.paceWait' };

const whole = (n) => fmtNum(Math.round(Number(n) || 0), { maximumFractionDigits: 0 });
const kgText = (n) => fmtNum(Number(n) || 0, { maximumFractionDigits: 1 });
const optInt = (n) => {
  if (n == null || n === '') return null;
  const x = Math.round(Number(n));
  return Number.isFinite(x) ? x : null;
};
const optNum = (n, d = 1) => {
  if (n == null || n === '') return null;
  const x = Number(n);
  if (!Number.isFinite(x)) return null;
  const f = 10 ** d;
  return Math.round(x * f) / f;
};
const day10 = (d) => String(d || '').slice(0, 10);
const dayRow = (daily, today) => (daily || []).find((d) => day10(d.date) === today) || {};

function signedInt(n) {
  const x = Math.round(Number(n));
  if (!Number.isFinite(x)) return '';
  return (x > 0 ? '+' : '') + whole(x);
}

function setText(s) {
  const reps = whole(s.reps || 0);
  return s.weight > 0 ? `${reps} × ${kgText(s.weight)} kg` : reps;
}

function summaryOf(sets) {
  if (!sets.length) return '';
  const same = sets.every((s) => s.reps === sets[0].reps && s.weight === sets[0].weight);
  return same ? `${whole(sets.length)} × ${setText(sets[0])}` : sets.map(setText).join(' · ');
}

function exerciseBlock(e, index) {
  const sets = Array.isArray(e.sets) ? e.sets : [];
  return {
    title: e.title || '',
    muscle: engine.MUSCLE_NL[e.muscle] || e.muscle || '',
    note: e.note || '',
    summary: summaryOf(sets),
    sets: sets.map((s) => ({ text: setText(s), rest: s.rest > 0 ? Math.round(s.rest) : null })),
    index,
  };
}

const BROAD_ACT = new Set(['racket', 'teamsport', 'water', 'wintersport', 'vechtsport', 'dans', 'overig', 'kracht', 'yoga', 'hiit', 'elliptical']);
const normAct = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

function mondayOf(iso) {
  const [y, m, d] = String(iso || '').slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const wd = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 1 - wd);
  return dt.toISOString().slice(0, 10);
}

function outdoorHit(session, activities, today) {
  const start = mondayOf(today);
  const week = (activities || []).filter((a) => String(a.date || '').slice(0, 10) >= start);
  if (!session?.activity) return week.some((a) => ['wandelen', 'fietsen', 'hardlopen'].includes(a.type));
  if (session.activityLabel && BROAD_ACT.has(session.activity)) {
    const want = normAct(session.activityLabel);
    return week.some((a) => normAct(a.label) === want || normAct(a.name).includes(want));
  }
  return week.some((a) => a.type === session.activity);
}

function weekWhen(session, goals) {
  const g = actgoal.goalFor(session, goals);
  const week = tr('ui.stats.dezeWeek');
  if (g?.times > 0 && g?.minutes > 0) return `${week} · ${tr('goal.form.proposalLine', { times: g.times, min: g.minutes, km: '' })}`;
  return week;
}

// Afgevinkte sets van een sportschoolsessie deze week (uit het logboek van de Watch).
function gymDoneSets(s, gymLogs, today) {
  const from = mondayOf(today);
  return (gymLogs || []).filter((l) => l.planKey === s.key && String(l.date || l.start || '').slice(0, 10) >= from)
    .reduce((n, l) => n + (l.exercises || []).reduce((m, x) => m + (x.sets || []).length, 0), 0);
}

function sessionBlock(s, status, activities, today, goals, gymLogs = []) {
  const outdoor = !!(s.outdoor || s.type === 'buiten');
  const hit = outdoor ? outdoorHit(s, activities, today) : status[s.key];
  const done = hit || null;
  const exercises = outdoor ? [] : (s.exercises || []).map(exerciseBlock);
  const isG = isGym(s);
  return {
    key: s.key,
    name: s.name || '',
    minutes: optInt(s.estMinutes),
    when: outdoor ? weekWhen(s, goals) : '',
    outdoor,
    advice: outdoor || isG ? (s.advice || '') : '',
    // sportschool: geen oefeningen; de knop Start sessie zet de Apple Watch aan
    gym: isG,
    // buiten: de soort (wandelen, fietsen …), zodat de Watch de juiste workout start
    ...(outdoor ? { activity: s.activity || 'wandelen' } : {}),
    ...(isG ? {
      focus: s.focus || null,
      focusLabel: s.focus ? tr('gym.focus.' + s.focus) : '',
      liveStart: done ? null : liveStart(s),
      doneMinutes: optInt(done?.minutes), doneKcal: optInt(done?.kcal), doneHrAvg: optInt(done?.hrAvg), doneHrMax: optInt(done?.hrMax),
      rating: optInt(s.result?.rating),
      // voor de Watch: per oefening de sets met gewicht, rust en de stap in kilo's
      gymExercises: (s.exercises || []).map((e) => ({
        id: String(e.id), title: e.title || '', step: Number(e.step) || 0, lo: optInt(e.repRange?.[0]), hi: optInt(e.repRange?.[1]), first: !!e.first,
        sets: (e.sets || []).map((x) => ({ reps: Math.round(Number(x.reps) || 0), weight: Number(x.weight) || 0, rest: Math.round(Number(x.rest) || 60) })),
      })),
      doneSets: gymDoneSets(s, gymLogs, today),
    } : {}),
    done: !!done,
    doneDate: done?.date ? fmtDay(done.date) : '',
    onDevice: !!s.pushedAt,
    superset: (s.exercises || []).some((e) => e.group),
    short: !!s.short,
    shifts: (s.shifts || []).map((sh) => tr('plan.shift', { title: sh.title, from: sh.from, muscle: tr('bm.' + sh.muscle), pct: Math.round(100 - Number(sh.pct || 0)) })),
    exercises,
  };
}

function foodLine(f) {
  if (f.state === 'notarget') return tr('goal.tile.noTarget');
  if (f.state === 'over') return tr('goal.tile.over', { over: whole(f.over) });
  if (f.state === 'protein') return tr('goal.tile.protein', { g: whole(f.protein), target: whole(f.proteinTarget) });
  if (f.state === 'on') return tr('goal.tile.on', { left: whole(f.left) });
  return tr('goal.tile.none');
}

// Zelfde drempels als de tegel op Overzicht, voor een dag zonder opgeslagen doel.
function classifyFood(intake, protein, target, proteinTarget) {
  if (intake == null) return { state: 'none', left: target, over: 0 };
  if (!(target > 0)) return { state: 'notarget', left: null, over: 0 };
  const over = Math.max(0, intake - target);
  if (intake > target * 1.05) return { state: 'over', left: 0, over };
  if (protein != null && proteinTarget > 0 && protein < proteinTarget * 0.9 && intake >= target * 0.5) {
    return { state: 'protein', left: Math.max(0, target - intake), over: 0 };
  }
  return { state: 'on', left: Math.max(0, target - intake), over: 0 };
}

function foodEnergy(goalView, intake, target) {
  const calc = goalView?.calc;
  if (!calc?.ok) return { maintenance: null, rmr: null, tone: null, spark: [] };
  const maintenance = Math.round(calc.maintenance);
  const rmr = Math.round(calc.rmr);
  const spark = (goalView.days || [])
    .filter((d) => !d.open && (d.intake > 0 || d.maintenance > 0 || d.target > 0))
    .slice(-8)
    .map((d) => ({
      intake: d.intake ?? null,
      target: d.target ?? null,
      maintenance: d.maintenance ?? null,
      rmr: d.rmr ?? null,
    }));
  return {
    maintenance, rmr, spark,
    tone: deficitTone({ intake, maintenance, target, rmr }),
  };
}

function foodBlock(goalView, row) {
  const carbs = optInt(row.carbsG);
  const fat = optInt(row.fatG);
  const board = goalView.board?.food;
  if (board) {
    return {
      kcal: board.intake ?? null, target: board.target ?? null,
      protein: board.protein ?? null, proteinTarget: board.proteinTarget ?? null,
      carbs, fat, line: foodLine(board),
      ...foodEnergy(goalView, board.intake, board.target),
    };
  }
  const intake = optInt(row.intakeKcal);
  const protein = optInt(row.proteinG);
  const target = goalView.calc?.ok && goalView.calc.target > 0 ? Math.round(goalView.calc.target) : null;
  const proteinTarget = goalView.calc?.ok && goalView.calc.protein > 0 ? Math.round(goalView.calc.protein) : null;
  const energy = foodEnergy(goalView, intake, target);
  if (intake == null && protein == null && target == null && carbs == null && fat == null && energy.maintenance == null) return null;
  const state = classifyFood(intake, protein, target, proteinTarget);
  return { kcal: intake, target, protein, proteinTarget, carbs, fat, line: foodLine({ ...state, protein, proteinTarget }), ...energy };
}

function trackPlace(r) {
  const bits = [];
  if (r.week > 0 && r.weeks > 0) bits.push(tr('ui.progress.weekOf', { week: whole(r.week), weeks: whole(r.weeks) }));
  if (r.pct != null && Number.isFinite(Number(r.pct))) bits.push(tr('ui.progress.pctOf', { pct: fmtNum(r.pct, { maximumFractionDigits: 1 }) }));
  if (r.startDate && r.endDate) bits.push(tr('ui.progress.span', { from: fmtDate(r.startDate), to: fmtDate(r.endDate) }));
  return bits.join(' · ');
}

function trackName(r) {
  if (r.kind === 'weight') return tr('goal.legend.weight');
  if (r.kind === 'muscle') return tr('goal.legend.muscle');
  return r.name || '';
}

function chartPoints(list) {
  const out = [];
  for (const p of list || []) {
    const d = String(p.x || '').slice(0, 10);
    const y = optNum(p.y);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || y == null || !(y > 0)) continue;
    out.push({ d, y });
  }
  return out;
}

function trackRows(goalView) {
  return (goalView?.tracks || []).map((r) => {
    const name = trackName(r);
    if (!name) return null;
    const state = PACE[r.state] ? r.state : 'wait';
    const line = chartPoints(r.line);
    const row = {
      name,
      unit: r.unit === 'kg' ? 'kg' : '',
      note: r.kind === 'strength' && r.unit !== 'kg' ? tr('goal.legend.index') : '',
      start: r.start > 0 ? optNum(r.start) : null,
      now: r.now > 0 ? optNum(r.now) : null,
      target: r.target > 0 ? optNum(r.target) : null,
      state,
      pace: tr(PACE[state]),
      place: trackPlace(r),
      when: r.nowDate ? fmtDay(r.nowDate) : '',
    };
    if (line.length >= 2) {
      row.line = line;
      row.points = chartPoints(r.points);
    }
    return row;
  }).filter(Boolean);
}

function goalBlock(goalView) {
  const comp = goalView.outcome?.composition;
  const goals = goalView.strengths || [];
  if (!comp && !goals.length) return null;
  const lines = [];
  if (comp) lines.push(tr('goal.tile.weight', { weight: signedInt(comp.weightDeltaKg), date: fmtDate(comp.endDate) }));
  if (comp?.muscleDeltaKg > 0) lines.push(tr('goal.tile.muscle', { muscle: kgText(comp.muscleDeltaKg) }));
  for (const g of goals) {
    const name = g.label || g.name || '';
    if (name) lines.push(tr('goal.tile.strength', { name, pct: whole(g.pct), date: fmtDate(g.endDate) }));
  }
  if (!lines.length) return null;
  const paceState = (comp ? goalView.board?.weight?.state : goalView.board?.strength?.state) || 'wait';
  return { lines, pace: tr(PACE[paceState] || 'goal.tile.paceWait'), paceState: PACE[paceState] ? paceState : 'wait' };
}

function signalLine(s) {
  if (s.key === 'restHr') return tr('sig.restHr', { recent: s.recent, base: s.base, d: (s.delta > 0 ? '+' : '') + s.delta });
  if (s.key === 'hrv') return tr('sig.hrv', { recent: s.recent, base: s.base, p: s.pct });
  if (s.key === 'reps') return tr('sig.reps', { recent: s.recent, base: s.base });
  if (s.key === 'slow') return tr('sig.slow', { recent: s.recent, base: s.base });
  return '';
}

function recoveryBlock(r) {
  if (!r) return null;
  const detail = (r.signals || []).map(signalLine).filter(Boolean).join('\n');
  return { state: r.state, label: tr('sig.state.' + r.state), detail, note: tr('sig.' + r.state + 'Text') };
}

function volumeNote(cur, prev) {
  if (!prev) return tr('app.geenVergelijking');
  if (!cur) return tr('app.vorigeWeekKg', { a: whole(prev) });
  const d = Math.round(((cur - prev) / prev) * 100);
  return `${d >= 0 ? '▲' : '▼'} ${whole(Math.abs(d))}% ${tr('app.tOVVorige')}`;
}

function weekPlanBlock(plan, history, settings) {
  const list = plan?.sessions || [];
  const all = list.flatMap((s) => s.exercises || []);
  const vf = engine.volumeFactors(history || {});
  let sets = 0, vol = 0, heavier = 0;
  for (const e of all) {
    const st = e.sets || [];
    sets += st.length;
    const f = (e.id != null && vf.byId[e.id]) || vf.def || 1;
    for (const s of st) vol += f * (Number(s.reps) || 0) * (Number(s.weight) || 0);
    if (/^↑/.test(e.note || '')) heavier++;
  }
  const mins = list.reduce((n, s) => n + (Number(s.estMinutes) || 0), 0);
  const ranked = Object.entries(plan?.muscles || {}).filter(([, v]) => Number(v) > 0).sort((a, b) => b[1] - a[1]);
  const top = ranked.slice(0, 4);
  const max = top[0]?.[1] || 1;
  const g = settings?.goal || plan?.goal || '';
  return {
    week: optInt(plan?.week) || 0,
    goal: ['spieropbouw', 'combinatie', 'afvallen', 'gemengd', 'circuit', 'buiten'].includes(g) ? tr('app.goal.' + g) : '',
    focus: (plan?.focus || []).map((f) => tr('focus.' + f)),
    figure: figureFor(settings || {}),
    sessions: list.length,
    avgMinutes: list.length ? Math.round(mins / list.length) : 0,
    sets, exercises: all.length, volume: Math.round(vol), heavier,
    scores: ranked.map(([key, value]) => ({ key, value: Math.round(Number(value) * 10) / 10 })),
    muscles: top.map(([k, v]) => ({ name: tr('bm.' + k), value: Math.round(Number(v) * 10) / 10, share: Math.round((v / max) * 1000) / 1000 })),
    balance: balanceForPhone(plan, settings),
  };
}

function weekdayShort(n) {
  return new Date(2026, 0, 5 + n).toLocaleDateString(localeOf(userLang()), { weekday: 'short' }).replace('.', '');
}
// De telefoon toont dezelfde blokken. cells blijft het herstel aan het eind van de dag, voor een oudere app.
function balanceForPhone(plan, settings) {
  const b = plan?.balance;
  const rows = b?.rows;
  if (!rows?.length) return null;
  const mode = settings?.recoveryBars === 'stack' ? 'stack' : 'gradient';
  if (rows[0]?.cells) {
    return {
      mode,
      days: (b.days || []).map((d) => String(d?.name || '')),
      rows: rows.map((r) => ({
        name: tr('bm.' + r.key),
        cells: (r.cells || []).map((c) => ({ pct: Math.round(Number(c.pct) || 0), role: c.role || '' })),
      })),
    };
  }
  if (!rows[0]?.blocks) return null;
  const per = Math.max(1, Math.round(24 / (Number(b.blockHours) || 6)));
  return {
    mode,
    days: [0, 1, 2, 3, 4, 5, 6].map(weekdayShort),
    rows: rows.map((r) => ({
      name: tr('bm.' + r.key),
      blocks: r.blocks.map((pct) => Math.round(Number(pct) || 0)),
      hits: (r.hits || []).map((h) => ({ block: h.block, role: h.role === 'prime' ? 'prime' : 'secondary' })),
      cells: [0, 1, 2, 3, 4, 5, 6].map((d) => {
        const start = d * per;
        const slice = r.blocks.slice(start, start + per);
        const pct = slice.length ? Math.round(Number(slice[slice.length - 1]) || 0) : 0;
        const hit = (r.hits || []).find((h) => h.block >= start && h.block < start + per);
        return { pct, role: hit?.role === 'prime' ? 'prime' : hit ? 'secondary' : '' };
      }),
    })),
  };
}

function lastPoint(bodyLog, key) {
  const rows = [...(bodyLog || [])].filter((b) => Number(b[key]) > 0).sort((a, b) => day10(a.date).localeCompare(day10(b.date)));
  if (!rows.length) return null;
  const row = rows[rows.length - 1];
  return { value: optNum(row[key]), date: day10(row.date) };
}

function bodyBlock(bodyLog, overview, now) {
  const kg = now?.kg > 0 ? { value: optNum(now.kg), date: now.kgDate || '' } : lastPoint(bodyLog, 'kg');
  const muscle = now?.muscle > 0 ? { value: optNum(now.muscle), date: now.muscleDate || '' } : lastPoint(bodyLog, 'muscle');
  const fat = lastPoint(bodyLog, 'fat');
  if (!kg && !muscle && !fat) return null;
  const spark = (overview.body?.spark || []).map(Number).filter((x) => x > 0);
  return {
    kg: kg?.value ?? null, date: kg?.date ? fmtDay(kg.date) : '',
    muscle: muscle?.value ?? null, muscleDate: muscle?.date ? fmtDay(muscle.date) : '',
    fat: fat?.value ?? null,
    slope: overview.body?.slope != null ? overview.body.slope : null,
    slopeNote: overview.body?.slope == null ? tr('app.teWeinigMetingen') : tr('app.kgWeek', { a: overview.body.slope > 0 ? '+' : '', slope: kgText(overview.body.slope) }),
    spark,
  };
}

const COMP_PHONE = [
  ['kg', 'kg', 'down'], ['fat', '%', 'down'], ['fatMass', 'kg', 'down'],
  ['muscle', 'kg', 'up'], ['fatFree', 'kg', 'up'], ['musclePct', '%', 'up'],
  ['ffmi', '', 'up'], ['ecwTbw', '', 'down'], ['restHr', 'bpm', 'down'], ['pwv', 'm/s', 'down'],
  ['hrv', 'ms', 'up'], ['vo2max', 'ml/kg/min', 'up'],
];
const MARK_KIND = [
  ['gym', 'app.gymMonster', '#4cc26a'], ['hiit', 'app.act.hiit', '#ff9f43'], ['wandelen', 'app.act.wandelen', '#6c9cff'],
  ['fietsen', 'app.act.fietsen', '#e5b84b'], ['overig', 'app.act.overig', '#9a9ca1'], ['hardlopen', 'app.act.hardlopen', '#ff6b9a'],
  ['kracht', 'app.act.kracht', '#4cc26a'], ['yoga', 'app.act.yoga', '#c77dff'], ['zwemmen', 'app.act.zwemmen', '#4cc9e5'],
  ['water', 'app.act.water', '#3f8fe0'], ['racket', 'app.act.racket', '#d6e04b'], ['wintersport', 'app.act.wintersport', '#a9dcff'],
  ['roeien', 'app.act.roeien', '#9b8cff'], ['teamsport', 'app.act.teamsport', '#3fd29a'], ['vechtsport', 'app.act.vechtsport', '#e0705a'],
  ['dans', 'app.act.dans', '#ff8fd0'], ['elliptical', 'app.act.elliptical', '#7fd1ae'],
];

function daysBefore(date, n) {
  const t = new Date(`${date}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() - n);
  return t.toISOString().slice(0, 10);
}

// Apple Watch op Lichaam: hartslag in rust, HRV en VO2max. Zijn er Apple-dagen voor de rusthartslag, dan verdwijnt de weegschaal uit die reeks.
function withWatchDays(bodyLog, daily) {
  const rows = daily || [];
  const appleRest = rows.some((d) => Number(d.restHr) > 30 && day10(d.date));
  const extra = rows.filter((d) => day10(d.date) && (Number(d.restHr) > 30 || d.hrv || d.vo2max));
  const out = (bodyLog || []).map((b) => {
    const o = { ...b };
    if (appleRest) delete o.restHr;
    return o;
  });
  if (!extra.length) return out;
  const byDay = new Map(out.map((b) => [day10(b.date), b]));
  for (const d of extra) {
    const date = day10(d.date);
    const rest = Number(d.restHr) > 30 ? Math.round(Number(d.restHr)) : null;
    const hrv = Number(d.hrv) > 0 ? Math.round(Number(d.hrv)) : null;
    const vo2 = Number(d.vo2max) > 0 ? Math.round(Number(d.vo2max) * 10) / 10 : null;
    const b = byDay.get(date);
    if (b) {
      if (rest) b.restHr = rest;
      if (hrv) b.hrv = hrv;
      if (vo2) b.vo2max = vo2;
    } else {
      const n = { date };
      if (rest) n.restHr = rest;
      if (hrv) n.hrv = hrv;
      if (vo2) n.vo2max = vo2;
      out.push(n);
      byDay.set(date, n);
    }
  }
  return out;
}

function compositionLog(bodyLog) {
  return [...(bodyLog || [])].map((b) => {
    const o = { ...b, date: day10(b.date) };
    if (Number(b.muscle) > 0 && Number(b.kg) > 0) o.musclePct = Math.round((b.muscle / b.kg) * 1000) / 10;
    return o;
  }).filter((b) => b.date).sort((a, b) => a.date.localeCompare(b.date));
}

function lastOnOrBefore(log, key, until) {
  let hit = null;
  for (const b of log) {
    if (!(Number(b[key]) > 0)) continue;
    if (until && b.date > until) break;
    hit = b;
  }
  return hit;
}

function compBands(key, settings, daily) {
  const year = Number(settings?.birthYear);
  const age = year > 1900 ? new Date().getFullYear() - year : null;
  const sex = ['m', 'v'].includes(settings?.sex) ? settings.sex : (['m', 'v'].includes(settings?.bandSex) ? settings.bandSex : '');
  const h = Number(settings?.heightCm) > 0 ? Number(settings.heightCm) / 100 : null;
  const band = (from, to, cls) => ({ from, to, cls });
  if (key === 'restHr') {
    const apple = (daily || []).some((d) => Number(d.restHr) > 30);
    const note = tr('app.richtwaardeOnder75Goed') + (apple ? ' · ' + tr('app.restHrBron') : '');
    return { bands: [band(0, 75, 'ok'), band(75, 90, 'warn'), band(90, 400, 'bad')], note };
  }
  if (key === 'ffmi') {
    if (sex !== 'm' && sex !== 'v') return { bands: [], note: tr('app.vulGeslachtOfDe2') };
    const edge = sex === 'm' ? [18, 20, 22, 25] : [15, 17, 19, 21];
    const cls = ['ffmi1', 'ffmi2', 'ffmi3', 'ffmi4', 'ffmi5'];
    const from = [0, edge[0], edge[1], edge[2], edge[3] + 0.05];
    const to = [edge[0], edge[1], edge[2], edge[3] + 0.05, 80];
    return { bands: cls.map((c, i) => band(from[i], to[i], c)), note: tr(sex === 'm' ? 'ui.ffmi.men' : 'ui.ffmi.women') };
  }
  if (key === 'vo2max') {
    if ((sex !== 'm' && sex !== 'v') || !(age > 0)) return { bands: [], note: tr('ui.vo2.need') + ' ' + tr('sig.vo2Note') };
    const rows = sex === 'm' ? [[42, 47], [40, 45], [37, 42], [34, 39], [30, 35]] : [[33, 38], [31, 36], [29, 34], [26, 31], [23, 28]];
    const idx = age < 30 ? 0 : age < 40 ? 1 : age < 50 ? 2 : age < 60 ? 3 : 4;
    const label = ['20–29', '30–39', '40–49', '50–59', '60+'][idx];
    const [avg, good] = rows[idx];
    return {
      bands: [band(0, avg, 'vo2low'), band(avg, good, 'vo2avg'), band(good, 100, 'vo2good')],
      note: `${tr(sex === 'm' ? 'ui.ffmi.men' : 'ui.ffmi.women')}, ${label}. ${tr('sig.vo2Note')}`,
    };
  }
  if (key === 'pwv') {
    if (!(age > 0)) return { bands: [], note: tr('app.vulJeGeboortejaarIn') };
    const rows = [[6.5, 7.5], [7.0, 8.5], [7.8, 9.5], [8.8, 10.5], [10.3, 11.5], [12.0, 13.0]];
    const idx = age < 30 ? 0 : age < 40 ? 1 : age < 50 ? 2 : age < 60 ? 3 : age < 70 ? 4 : 5;
    const label = ['< 30', '30–39', '40–49', '50–59', '60–69', '70+'][idx];
    const [avgTop, stiff] = rows[idx];
    return {
      bands: [band(0, avgTop + 0.05, 'pwvok'), band(avgTop + 0.05, stiff + 0.05, 'pwvmid'), band(stiff + 0.05, 30, 'pwvhigh')],
      note: label,
    };
  }
  if (key === 'ecwTbw') {
    return {
      bands: [band(0, 0.4, 'ok'), band(0.4, 0.45, 'warn'), band(0.45, 1, 'bad')],
      note: tr('ui.ecw.note'),
    };
  }
  if (key === 'hrv') return { bands: [], note: tr('sig.hrvNote') };
  if (key === 'kg' && h) {
    const a = 18.5 * h * h, b = 25 * h * h, c = 30 * h * h;
    return { bands: [band(0, a, 'warn'), band(a, b, 'ok'), band(b, c, 'warn'), band(c, 400, 'bad')], note: tr('app.gezondGewichtBijCm', { a: Math.round(h * 100), b: Math.round(a), c: Math.round(b) }) };
  }
  if (key === 'fat' && sex && age) {
    const t = sex === 'm'
      ? (age < 40 ? [8, 20, 25] : age < 60 ? [11, 22, 28] : [13, 25, 30])
      : (age < 40 ? [21, 33, 39] : age < 60 ? [23, 34, 40] : [24, 36, 42]);
    return { bands: [band(0, t[0], 'warn'), band(t[0], t[1], 'ok'), band(t[1], t[2], 'warn'), band(t[2], 100, 'bad')], note: tr('app.gezondVoorJouwLeeftijd', { a: t[0], b: t[1] }) };
  }
  return { bands: [], note: '' };
}

function zoneOf(bands, value) {
  const hit = (bands || []).find((b) => value >= b.from && value < b.to);
  return hit ? hit.cls : '';
}

function compositionBlock(bodyLog, settings, daily) {
  const h = Number(settings?.heightCm) > 0 ? Number(settings.heightCm) / 100 : null;
  const log = compositionLog(withWatchDays(bodyLog, daily)).map((b) => {
    const o = { ...b };
    if (h && Number(b.fatFree) > 0) o.ffmi = Math.round((b.fatFree / (h * h)) * 10) / 10;
    if (Number(b.ecw) > 0 && Number(b.water) > 0) o.ecwTbw = Math.round((b.ecw / b.water) * 1000) / 1000;
    return o;
  });
  const metrics = [];
  for (const [key, unit, good] of COMP_PHONE) {
    const cur = lastOnOrBefore(log, key);
    if (!cur) continue;
    let old = lastOnOrBefore(log, key, daysBefore(cur.date, 30));
    if (!old) old = log.find((b) => Number(b[key]) > 0);
    const same = !old || old.date === cur.date;
    const places = key === 'ecwTbw' ? 1000 : 10;
    const delta = same ? null : Math.round((Number(cur[key]) - Number(old[key])) * places) / places;
    const quiet = key === 'ecwTbw' && delta != null && Math.abs(delta) < 0.005;
    const guide = compBands(key, settings, daily);
    metrics.push({
      key, label: tr('app.comp.' + key), unit,
      value: optNum(cur[key]) ?? 0,
      delta, since: same ? '' : old.date.slice(5),
      better: quiet || delta == null || delta === 0 ? null : (delta > 0) === (good === 'up'),
      zone: zoneOf(guide.bands, Number(cur[key])),
      note: guide.note,
      bands: guide.bands,
      points: log.filter((b) => Number(b[key]) > 0).map((b) => ({ d: b.date, y: optNum(b[key]) ?? 0 })),
    });
  }
  const last = lastOnOrBefore(log, 'kg');
  return { measured: last ? tr('app.laatsteMeting', { a: last.date }) : '', metrics };
}

function activityMarks(workouts, activities) {
  const seen = new Set();
  const marks = [];
  const add = (date, kind) => {
    const d = day10(date);
    if (!d || seen.has(`${d}:${kind}`)) return;
    seen.add(`${d}:${kind}`);
    marks.push({ d, kind });
  };
  for (const w of workouts || []) add(w.date, 'gym');
  for (const a of activities || []) add(a.date, a.type || 'overig');
  const used = new Set(marks.map((m) => m.kind));
  const legend = MARK_KIND.filter(([kind]) => used.has(kind)).map(([kind, key, color]) => ({ kind, label: tr(key), color }));
  return { marks, legend };
}

// ---------- GymCoach Sync 2 (iPhone met vijf tabbladen) ----------
// Alles hieronder is aanvullend: een oudere app leest de velden erboven en negeert deze.

const addDays = (iso, n) => {
  const t = new Date(`${String(iso).slice(0, 10)}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};
const weekdayOf = (iso) => (new Date(`${String(iso).slice(0, 10)}T12:00:00Z`).getUTCDay() + 6) % 7;

// Zelfde status als de weekstrook op de computer: gedaan, buiten, op het toestel, gewijzigd of concept.
function sessionState(s, done) {
  if (done) return 'done';
  if (isGym(s)) return liveStart(s) ? 'live' : 'gym';
  if (s.outdoor || s.type === 'buiten') return 'outdoor';
  if (s.pushedAt) return 'device';
  if (s.changedAfterPush) return 'changed';
  return 'draft';
}

// De zeven dagen van deze week (maandag eerst) met hun trainingen. canAdd: vrije dag vanaf vandaag (korte training).
function weekDays(list, status, today) {
  const monday = mondayOf(today);
  return [0, 1, 2, 3, 4, 5, 6].map((d) => {
    const iso = addDays(monday, d);
    const items = list
      .filter((s) => !(s.outdoor || s.type === 'buiten') && weekdayNum(s.weekday) === d)
      .sort((a, b) => (Number(a.slot) || 0) - (Number(b.slot) || 0))
      .map((s) => ({ key: s.key, name: s.name || '', state: sessionState(s, status[s.key]), short: !!s.short || /^K\d+$/.test(String(s.key)) }));
    return {
      d, iso, label: weekdayShort(d), day: Number(iso.slice(8, 10)),
      today: iso === today, past: iso < today,
      sessions: items,
      canAdd: iso >= today && !items.length,
    };
  });
}

// Recente Gym Monster-trainingen voor het logboek. rated: alle oefeningen hebben een beoordeling.
function workoutRows(workouts, sessions, wh, ratings, prs, today) {
  const recordsOn = new Map();
  for (const p of prs || []) recordsOn.set(p.date, (recordsOn.get(p.date) || 0) + 1);
  return [...(workouts || [])].filter((w) => w.date)
    .sort((a, b) => day10(b.date).localeCompare(day10(a.date)) || Number(b.training_id) - Number(a.training_id))
    .slice(0, 20)
    .map((w) => {
      const id = String(w.training_id);
      const date = day10(w.date);
      const detail = Array.isArray(sessions?.[id]?.detail) ? sessions[id].detail : [];
      const given = Object.keys(ratings?.[id] || {}).length;
      const h = wh?.[id] || {};
      return {
        id, date, day: fmtDay(date),
        title: w.title || tr('ui.settings.training'),
        minutes: w.duration_secs ? Math.round(w.duration_secs / 60) : null,
        volume: Math.round(Number(w.volume) || 0),
        kcal: optInt(w.calories ?? h.kcal),
        hrAvg: optInt(h.hrAvg),
        exercises: detail.length || null,
        records: recordsOn.get(date) || 0,
        rated: detail.length > 0 && given >= detail.length,
        fresh: date >= addDays(today, -2),
      };
    });
}

// Wandelen, fietsen en andere workouts uit Apple Health (zonder de Gym Monster-kopieën).
function activityRows(activities) {
  return [...(activities || [])].filter((a) => a?.date && a.raw !== 'speediance')
    .sort((a, b) => String(b.start || b.date).localeCompare(String(a.start || a.date)))
    .slice(0, 12)
    .map((a) => {
      const named = a.type && a.type !== 'overig' ? tr('app.act.' + a.type) : '';
      return {
        id: String(a.id || ''), date: day10(a.date), day: fmtDay(day10(a.date)),
        name: named && !named.startsWith('app.') ? named : (a.label || a.name || tr('app.act.overig')),
        minutes: optInt(a.minutes), km: optNum(a.km, 1), kcal: optInt(a.kcal), hrAvg: optInt(a.hrAvg),
        source: String(a.source || '').replace(/\s*\([^)]*\)\s*$/, ''),
      };
    });
}

// Afwijkende wegingen, met de tekst van de computer.
function suspectRows(list) {
  return (list || []).slice(-3).reverse().map((b) => ({
    date: b.date, day: fmtDay(b.date), kg: optNum(b.kg), ref: optNum(b.suspect?.ref),
    line: tr('sus.line', { date: fmtDate(b.date), kg: kgText(b.kg), ref: kgText(b.suspect?.ref) }),
  }));
}

function actGoalName(id, type) {
  if (id === 'padel') return tr('nt.act.padel');
  return tr('app.act.' + (type || id));
}

// Weekdoelen voor activiteiten (wandelen 3× 45 min …) met wat je deze week deed.
function activityGoalRows(rows) {
  return (rows || []).map((a) => {
    const goalMin = (Number(a.times) || 0) * (Number(a.minutes) || 0);
    const done = a.done || {};
    const left = Math.max(0, (Number(a.times) || 0) - (Number(done.times) || 0));
    const leftMin = Math.max(0, goalMin - (Number(done.minutes) || 0));
    return {
      id: a.id, name: actGoalName(a.id, actgoal.PRESETS?.[a.id]?.type),
      times: optInt(a.times) || 0, minutes: optInt(a.minutes) || 0,
      doneTimes: optInt(done.times) || 0, doneMinutes: optInt(done.minutes) || 0,
      left, leftMin, finished: left === 0 && leftMin === 0,
      progress: goalMin ? Math.min(1, Math.round(((Number(done.minutes) || 0) / goalMin) * 1000) / 1000) : 0,
    };
  });
}

// Gemiddelde inname over de laatste gesloten dagen (zonder vandaag).
function foodAverage(goalView) {
  const rows = (goalView?.days || []).filter((d) => !d.open && Number(d.intake) > 0).slice(-7);
  if (!rows.length) return null;
  const avg = (k) => {
    const xs = rows.map((d) => Number(d[k])).filter((x) => x > 0);
    return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
  };
  return { days: rows.length, kcal: avg('intake'), protein: avg('protein') };
}

// Eén payload voor alle tabbladen. `goalView` is de uitkomst van goal.assemble.
// Voor de Watch: alle sportschooloefeningen met de uitrusting die je sportschool heeft (Instellingen), om er tijdens
// een sessie een toe te voegen. Startgewicht: wat je de laatste keer deed, anders het startgewicht van de oefening.
function gymCatalogFor(settings, gymLogs) {
  const have = Array.isArray(settings.gymEquipment) ? settings.gymEquipment : gymex.EQUIPMENT;
  const last = new Map();
  for (const l of gymLogs || []) for (const x of l.exercises || []) if (x.sets?.length) last.set(x.id, x.sets[x.sets.length - 1]);
  return gymex.GYM_EXERCISES.filter((e) => have.includes(e.equipment))
    .map((e) => ({ id: e.id, title: e.name, step: e.step || 0, weight: Number(last.get(e.id)?.weight ?? e.start) || 0, reps: Math.round(Number(last.get(e.id)?.reps) || 10), first: !last.has(e.id) }))
    .sort((a, b) => a.title.localeCompare(b.title, localeOf(userLang())));
}

export function view({ version, name, today, plan, settings = {}, workouts = [], sessions = {}, history = {}, bodyLog = [], daily = [], goalView = {}, recovery, activities = [], health = null, score = null, prevPlan = null, workoutHealth = {}, ratings = {}, suspects = [], latest = null, gymLogs = [] }) {
  const localized = engine.localizePlan(plan);
  const status = engine.planStatus(localized, workouts, sessions, null, activities);
  const ov = engine.overview({ workouts, history, bodyLog, plan: localized, settings, sessions, prevPlan, activities });
  const row = dayRow(daily, today);
  const list = localized?.sessions || [];
  const next = list.find((s) => !status[s.key]);
  const recent = [...(workouts || [])].filter((w) => w.date)
    .sort((a, b) => day10(a.date).localeCompare(day10(b.date))).slice(-8).reverse()
    .map((w) => ({
      date: fmtDay(day10(w.date)),
      title: w.title || tr('ui.settings.training'),
      minutes: w.duration_secs ? Math.round(w.duration_secs / 60) : null,
    }));
  return {
    version: String(version || ''),
    name: name || '',
    gymCatalog: list.some(isGym) ? gymCatalogFor(settings, gymLogs) : [],
    today: fmtDay(today),
    iso: today,
    fetchedAt: new Date().toISOString(),
    week: {
      done: list.length ? list.filter((s) => (s.outdoor || s.type === 'buiten') ? outdoorHit(s, activities, today) : !!status[s.key]).length : (optInt(ov.week.done) || 0),
      target: optInt(ov.week.target) || 0,
      planned: list.length,
      minutes: optInt(ov.week.minutes) || 0,
      streak: optInt(ov.streak) || 0,
      kcal: optInt(ov.week.calories) || 0,
      volume: optInt(ov.week.volume) || 0,
      volumeNote: volumeNote(ov.week.volume, ov.week.prevVolume),
    },
    weekStand: ov.weekStand || null,
    weekPlan: weekPlanBlock(localized, history, settings),
    muscleRecovery: { ...muscleReport(history, today, Date.now(), localized?.sessions, activities), figure: figureFor(settings || {}) },
    tip: ov.tip || '',
    deload: !!(localized && localized.deload),
    recovery: recoveryBlock(recovery),
    steps: { today: optInt(row.steps), goal: optInt(goalView.stepGoal) || 8000 },
    food: foodBlock(goalView, row),
    sessions: list.map((s) => ({
      ...sessionBlock(s, status, activities, today, goalView.activityGoals || settings.activityGoals, gymLogs),
      weekday: weekdayNum(s.weekday), hour: weekdayNum(s.weekday) == null ? null : slotHour(s.slot),
      state: sessionState(s, (s.outdoor || s.type === 'buiten') ? outdoorHit(s, activities, today) : status[s.key]),
    })),
    nextKey: next ? next.key : null,
    apiLevel: 2,
    todayKey: (list.find((s) => !(s.outdoor || s.type === 'buiten') && weekdayNum(s.weekday) === weekdayOf(today) && !status[s.key]) || {}).key || null,
    days: weekDays(list, status, today),
    workouts: workoutRows(workouts, sessions, workoutHealth, ratings, ov.prs, today),
    latest,
    activities: activityRows(activities),
    suspects: suspectRows(suspects),
    activityGoals: activityGoalRows(goalView.activityWeek),
    stepsStand: goalView.steps ? { goal: optInt(goalView.steps.goal) || 8000, avg: optInt(goalView.steps.avg), days: optInt(goalView.steps.days) || 0, hit: optInt(goalView.steps.hit) || 0 } : null,
    foodAvg: foodAverage(goalView),
    // spiergroepen met minder dan 6 sets deze week (zelfde regel als de korte training), kleinste eerst
    deficits: localized ? engine.shortOptions(list, weekdayOf(today), localized.muscles).options
      .filter((o) => o.deficit && !['forearms', 'traps'].includes(o.muscle)).slice(0, 3).map((o) => ({ key: o.muscle, name: tr('bm.' + o.muscle), sets: o.sets })) : [],
    goalSince: goalView.outcome?.composition?.startDate ? fmtDate(goalView.outcome.composition.startDate) : '',
    goal: goalBlock(goalView),
    tracks: trackRows(goalView),
    body: bodyBlock(bodyLog, ov, goalView.now),
    composition: { ...compositionBlock(bodyLog, settings, daily), ...activityMarks(workouts, activities) },
    recent,
    progress: (ov.strength || []).map((p) => ({
      name: p.name, e1rm: optNum(p.e1rm) || 0, delta: optNum(p.deltaPct) || 0,
      spark: (p.spark || []).map(Number).filter((x) => Number.isFinite(x)),
    })),
    records: (ov.prs || []).slice(0, 5).map((p) => ({ name: p.name, date: fmtDay(p.date), e1rm: optNum(p.e1rm) || 0 })),
    health: health?.text ? { text: String(health.text).slice(0, 12000), at: health.at || '', blocks: healthBlocks(health.text) } : null,
    score: scoreBlock(score, tr),
  };
}

// Rapport van één training voor de iPhone: tijd, volume, hartslag, kcal tegen de vorige keren, en per oefening de sets met de beoordeling (1–5).
export function report(d) {
  const cmp = d?.compare;
  const row = (unit) => (cmp?.rows || []).find((r) => r.unit === unit) || null;
  const vol = row('kg');
  return {
    id: String(d.id || ''), date: day10(d.date), day: fmtDay(day10(d.date)), title: d.title || '',
    minutes: optInt(d.minutes), volume: optInt(d.volume),
    kcal: optInt(d.calories ?? d.healthKcal), hrAvg: optInt(d.hrAvg), hrMax: optInt(d.hrMax),
    volumePct: vol && Number.isFinite(Number(vol.pct)) ? Math.round(Number(vol.pct)) : null,
    compareNote: cmp?.n ? tr('app.phoneCompare', { n: cmp.n }) : '',
    compare: (cmp?.rows || []).map((r) => ({ label: r.label, unit: r.unit, cur: optNum(r.cur), ref: optNum(r.ref), pct: optInt(r.pct), tone: r.tone })),
    exercises: (d.exercises || []).map((e) => ({
      key: String(e.key), name: e.name || '', muscle: e.muscle || '',
      summary: summaryOf((e.sets || []).map((s) => ({ reps: s.reps, weight: s.weight }))),
      top: optNum(e.top), e1rm: optNum(e.e1rm),
      delta: e.prev && Number.isFinite(Number(e.prev.e1rmDelta)) ? optNum(e.prev.e1rmDelta) : null,
      rating: e.rating ?? null,
    })),
    scale: tr('rate.scale'),
  };
}
