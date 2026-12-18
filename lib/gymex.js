// Sportschool met oefeningen: een eigen lijst toestellen en vrije gewichten (zoals bij Basic-Fit),
// een sessie die aanvult op wat de Gym Monster deze week al doet, en de sets die je op de Apple Watch afvinkt.
// Gewichten zijn per oefening: een kilo op een toestel is geen kilo op de Gym Monster. Progressie: eerst herhalingen, dan zwaarder.
import { exerciseMuscles } from './engine.js';
import { weekdayNum } from './weekdays.js';
import { tr } from './lang.js';

// Uitrusting die je in Instellingen aan- of uitzet.
export const EQUIPMENT = ['machines', 'cable', 'dumbbells', 'barbell', 'bodyweight'];
// Stap in kilo's per soort uitrusting (stapel van een toestel, dumbbells per 2 kg).
const STEP = { machines: 5, cable: 2.5, dumbbells: 2, barbell: 2.5, bodyweight: 0 };

// [id, Engelse naam, patroon, soort, uitrusting, startgewicht, eigen spierverdeling (optioneel)]; de naam in de taal van de gebruiker staat in de woordenboeken (gymex.<id>)
const LIST = [
  ['g-legpress', 'Leg press', 'squat', 'compound', 'machines', 60],
  ['g-hacksquat', 'Hack squat', 'squat', 'compound', 'machines', 40],
  ['g-gobletsquat', 'Goblet squat', 'squat', 'compound', 'dumbbells', 14],
  ['g-smithsquat', 'Smith machine squat', 'squat', 'compound', 'barbell', 40],
  ['g-rdl-db', 'Dumbbell Romanian deadlift', 'hinge', 'compound', 'dumbbells', 14],
  ['g-rdl-bb', 'Barbell Romanian deadlift', 'hinge', 'compound', 'barbell', 40],
  ['g-legcurl', 'Leg curl', 'hinge', 'isolation', 'machines', 30, { hamstrings: 1 }],
  ['g-legext', 'Leg extension', 'squat', 'isolation', 'machines', 30, { quads: 1 }],
  ['g-lunge', 'Dumbbell lunges', 'lunge', 'compound', 'dumbbells', 8],
  ['g-splitsquat', 'Bulgarian split squat', 'lunge', 'compound', 'dumbbells', 8],
  ['g-hipthrust', 'Hip thrust machine', 'glute', 'compound', 'machines', 40],
  ['g-kickback', 'Cable glute kickback', 'glute', 'isolation', 'cable', 10],
  ['g-chestpress', 'Chest press machine', 'hpush', 'compound', 'machines', 30],
  ['g-dbbench', 'Dumbbell bench press', 'hpush', 'compound', 'dumbbells', 14],
  ['g-bbbench', 'Barbell bench press', 'hpush', 'compound', 'barbell', 40],
  ['g-pushup', 'Push-ups', 'hpush', 'compound', 'bodyweight', 0],
  ['g-seatedrow', 'Seated row machine', 'hpull', 'compound', 'machines', 35],
  ['g-cablerow', 'Seated cable row', 'hpull', 'compound', 'cable', 30],
  ['g-dbrow', 'One-arm dumbbell row', 'hpull', 'compound', 'dumbbells', 16],
  ['g-latpull', 'Lat pulldown', 'vpull', 'compound', 'machines', 35],
  ['g-assistpull', 'Assisted pull-up', 'vpull', 'compound', 'machines', 30],
  ['g-shoulderpress', 'Shoulder press machine', 'vpush', 'compound', 'machines', 20],
  ['g-dbpress', 'Dumbbell shoulder press', 'vpush', 'compound', 'dumbbells', 10],
  ['g-latraise', 'Dumbbell lateral raise', 'lat', 'isolation', 'dumbbells', 6],
  ['g-cablelat', 'Cable lateral raise', 'lat', 'isolation', 'cable', 5],
  ['g-reversefly', 'Reverse fly machine', 'rear', 'isolation', 'machines', 20],
  ['g-facepull', 'Cable face pull', 'rear', 'isolation', 'cable', 15],
  ['g-dbcurl', 'Dumbbell curl', 'curl', 'isolation', 'dumbbells', 8],
  ['g-cablecurl', 'Cable curl', 'curl', 'isolation', 'cable', 15],
  ['g-pushdown', 'Cable triceps pushdown', 'tri', 'isolation', 'cable', 20],
  ['g-overhead', 'Overhead dumbbell triceps extension', 'tri', 'isolation', 'dumbbells', 10],
  ['g-cablecrunch', 'Cable crunch', 'core', 'isolation', 'cable', 25],
  ['g-kneeraise', 'Hanging knee raise', 'core', 'isolation', 'bodyweight', 0],
  ['g-calfraise', 'Calf raise machine', 'calf', 'isolation', 'machines', 40],
];
export const GYM_EXERCISES = LIST.map(([id, en, pattern, type, equipment, start, fixed]) => ({
  id, en, get name() { return tr(`gymex.${id}`); }, pattern, type, equipment, start, step: STEP[equipment], ...(fixed ? { fixedMuscles: fixed } : {}),
}));
const BY_ID = new Map(GYM_EXERCISES.map((e) => [e.id, e]));
export const gymExercise = (id) => BY_ID.get(String(id)) || null;

// Toestellen en spullen per oefening (namen in de woordenboeken: gymgear.<id>), voor "Nodig" op de kaart en de afdruk.
const GEAR = {'g-legpress': ['legpress'], 'g-hacksquat': ['hacksquat'], 'g-gobletsquat': ['dumbbells'], 'g-smithsquat': ['smith'], 'g-rdl-db': ['dumbbells'], 'g-rdl-bb': ['barbell'], 'g-legcurl': ['legcurl'], 'g-legext': ['legext'], 'g-lunge': ['dumbbells'], 'g-splitsquat': ['dumbbells', 'bench'], 'g-hipthrust': ['hipthrust'], 'g-kickback': ['cable'], 'g-chestpress': ['chestpress'], 'g-dbbench': ['dumbbells', 'bench'], 'g-bbbench': ['barbell', 'bench'], 'g-pushup': ['mat'], 'g-seatedrow': ['seatedrow'], 'g-cablerow': ['cable'], 'g-dbrow': ['dumbbells', 'bench'], 'g-latpull': ['latpull'], 'g-assistpull': ['assistpull'], 'g-shoulderpress': ['shoulderpress'], 'g-dbpress': ['dumbbells', 'bench'], 'g-latraise': ['dumbbells'], 'g-cablelat': ['cable'], 'g-reversefly': ['pecdeck'], 'g-facepull': ['cable'], 'g-dbcurl': ['dumbbells'], 'g-cablecurl': ['cable'], 'g-pushdown': ['cable'], 'g-overhead': ['dumbbells'], 'g-cablecrunch': ['cable'], 'g-kneeraise': ['pullupbar'], 'g-calfraise': ['calf']};
export const gearOf = (id) => GEAR[String(id)] || [];

// Alles wat een sessie nodig heeft, in volgorde van de oefeningen, met het bereik van de dumbbells: [{ id, label }].
export function gearList(exercises) {
  const order = [];
  const dumbbells = [];
  for (const e of exercises || []) {
    for (const g of gearOf(e.id)) if (!order.includes(g)) order.push(g);
    if (gearOf(e.id).includes('dumbbells')) for (const s of e.sets || []) if (Number(s.weight) > 0) dumbbells.push(Number(s.weight));
  }
  return order.map((g) => {
    let label = tr('gymgear.' + g);
    if (g === 'dumbbells' && dumbbells.length) {
      const lo = Math.min(...dumbbells), hi = Math.max(...dumbbells);
      label += ` (${lo === hi ? lo : `${lo}–${hi}`} kg)`;
    }
    return { id: g, label };
  });
}

// Volgorde van bewegingspatronen per focus; de grootste tekorten van de week schuiven naar voren.
const ORDER = {
  heel: ['squat', 'hpush', 'vpull', 'hinge', 'hpull', 'vpush', 'lunge', 'lat', 'core'],
  boven: ['hpush', 'vpull', 'hpull', 'vpush', 'lat', 'rear', 'curl', 'tri'],
  benen: ['squat', 'hinge', 'lunge', 'glute', 'calf', 'core'],
};
// Sets, herhalingen en rust, zoals op de Gym Monster per doel.
const RX = {
  spieropbouw: { compound: { sets: 3, lo: 8, hi: 12, rest: 90 }, isolation: { sets: 3, lo: 10, hi: 15, rest: 60 } },
  combinatie: { compound: { sets: 3, lo: 10, hi: 12, rest: 75 }, isolation: { sets: 3, lo: 12, hi: 15, rest: 60 } },
  afvallen: { compound: { sets: 3, lo: 12, hi: 15, rest: 60 }, isolation: { sets: 2, lo: 15, hi: 20, rest: 45 } },
};
const DEFICIT = 6; // onder 6 sets per spiergroep per week is een tekort (zelfde regel als de korte training)

// Uitrusting die aan staat (standaard alles).
export function equipmentOf(settings) {
  const raw = settings?.gymEquipment;
  const list = Array.isArray(raw) ? raw.filter((x) => EQUIPMENT.includes(x)) : EQUIPMENT;
  return list.length ? list : EQUIPMENT;
}

// Spierverdeling van een sportschooloefening (eigen verdeling, anders die van het patroon).
export const musclesOfGym = (e) => (e?.fixedMuscles ? { ...e.fixedMuscles } : exerciseMuscles({ pattern: e?.pattern }));

// Hoofdspier-sets per spiergroep in de andere trainingen van de week (alleen spieren met gewicht 1).
export function weekLoad(sessions, skipKey = null) {
  const out = {};
  for (const s of sessions || []) {
    if (s.key === skipKey) continue;
    for (const e of s.exercises || []) {
      const n = e.sets?.length || 0;
      if (!n) continue;
      const m = e.gym ? musclesOfGym(e) : exerciseMuscles(e);
      for (const [k, w] of Object.entries(m)) if (w >= 1) out[k] = (out[k] || 0) + n;
    }
  }
  return out;
}

// Spieren die de dag ervoor of erna al zwaar geraakt worden (Gym Monster-training op een buurdag).
function neighbourMuscles(sessions, day, skipKey) {
  const hit = new Set();
  if (day == null) return hit;
  for (const s of sessions || []) {
    const d = weekdayNum(s.weekday);
    if (s.key === skipKey || d == null || Math.abs(d - day) !== 1 || s.short) continue;
    for (const e of s.exercises || []) for (const [k, w] of Object.entries(e.gym ? musclesOfGym(e) : exerciseMuscles(e))) if (w >= 1) hit.add(k);
  }
  return hit;
}

// Voorschrift voor de volgende keer uit het logboek van deze oefening: eerst herhalingen tot de bovengrens, dan een stap zwaarder.
export function nextRx(ex, log, rx) {
  const step = ex.step || 0;
  if (!log?.length) return { weight: ex.start, reps: rx.lo, first: true };
  const last = log[log.length - 1];
  const sets = (last.sets || []).filter((s) => Number(s.reps) > 0);
  if (!sets.length) return { weight: ex.start, reps: rx.lo, first: true };
  const w = Math.max(...sets.map((s) => Number(s.weight) || 0));
  const work = sets.filter((s) => (Number(s.weight) || 0) === w);
  const minReps = Math.min(...work.map((s) => Number(s.reps)));
  if (!step) return { weight: 0, reps: Math.min(rx.hi + 5, Math.max(rx.lo, minReps + 1)) }; // eigen gewicht: alleen herhalingen
  if (work.every((s) => Number(s.reps) >= rx.hi)) return { weight: w + step, reps: rx.lo, up: true };
  if (minReps >= rx.lo) return { weight: w, reps: Math.min(rx.hi, minReps + 1) };
  return { weight: w, reps: rx.lo };
}

// Seconden voor een oefening: per set de herhalingen (4 s) en de rust, plus een minuut om in te stellen.
const exSeconds = (e) => 60 + (e.sets || []).reduce((t, s) => t + (Number(s.reps) || 0) * 4 + (Number(s.rest) || 0), 0);

// Eén oefening met sets voor in de sessie.
function exerciseFor(ex, history, rxGoal) {
  const rx = rxGoal[ex.type] || rxGoal.compound;
  const p = nextRx(ex, history?.[ex.id]?.log, rx);
  return {
    id: ex.id, gym: true, title: ex.name, pattern: ex.pattern, type: ex.type, equipment: ex.equipment, step: ex.step,
    ...(ex.fixedMuscles ? { fixedMuscles: ex.fixedMuscles } : {}),
    repRange: [rx.lo, rx.hi],
    sets: Array.from({ length: rx.sets }, () => ({ reps: p.reps, weight: p.weight, rest: rx.rest })),
    ...(p.first ? { first: true } : {}), ...(p.up ? { up: true } : {}),
  };
}

// Oefeningen voor een sportschoolsessie: per patroon één oefening met de uitrusting die er is,
// tekorten van de week eerst, spieren die op een buurdag al zwaar gaan achteraan, binnen de duur (min. 5 min inlopen).
export function buildExercises(session, { sessions = [], settings = {}, history = {} } = {}) {
  const focus = ['heel', 'boven', 'benen'].includes(session.focus) ? session.focus : 'heel';
  if (session.focus === 'cardio') return [];
  const rxGoal = RX[settings.goal] || RX.combinatie;
  const eq = new Set(equipmentOf(settings));
  const load = weekLoad(sessions, session.key);
  const near = neighbourMuscles(sessions, weekdayNum(session.weekday), session.key);
  const prims = (pk) => Object.entries(exerciseMuscles({ pattern: pk })).filter(([, w]) => w >= 1).map(([k]) => k);
  const score = (pk) => prims(pk).reduce((t, m) => t + Math.max(0, DEFICIT - (load[m] || 0)) - (near.has(m) ? 4 : 0), 0);
  const patterns = ORDER[focus].map((pk, i) => ({ pk, i, s: score(pk) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.pk);
  const budget = Math.max(15, Number(session.estMinutes) || 60) * 60 - 5 * 60;
  const out = [];
  let sec = 0;
  const pick = (pk) => {
    const cands = GYM_EXERCISES.filter((e) => e.pattern === pk && eq.has(e.equipment) && !out.some((x) => x.id === e.id));
    if (!cands.length) return null;
    return cands.find((e) => history?.[e.id]?.log?.length) || cands[0]; // dezelfde oefening als vorige keer, voor de progressie
  };
  for (const pk of [...patterns, ...patterns]) { // tweede ronde: een tweede oefening voor de grootste tekorten als er tijd over is
    if (out.length >= 8) break;
    const ex = pick(pk);
    if (!ex) continue;
    const e = exerciseFor(ex, history, rxGoal);
    const t = exSeconds(e);
    if (sec + t > budget) continue;
    out.push(e);
    sec += t;
  }
  // de ingestelde volgorde (zware oefeningen eerst), zodat je niet heen en weer loopt
  const rank = (e) => (e.type === 'compound' ? 0 : 1);
  return out.sort((a, b) => rank(a) - rank(b));
}

// Nieuw voorschrift voor een bestaande sessie (bijv. een week later): zelfde oefeningen, gewicht uit het logboek.
export function represcribe(session, history, settings) {
  if (!session?.exercises?.length) return session;
  const rxGoal = RX[settings?.goal] || RX.combinatie;
  session.exercises = session.exercises.map((e) => {
    const ex = gymExercise(e.id);
    return ex ? exerciseFor(ex, history, rxGoal) : e;
  });
  return session;
}

// Warming-up en cooling-down (op tijd, zonder sets); tellen niet mee voor spierherstel of progressie.
export const CARDIO = ['warmup', 'cooldown'];

// Gedane sets uit de workout (metadata GCSets van de Watch) → een logboekregel. Ongeldige regels vallen weg.
export function parseSets(raw) {
  let list = raw;
  if (typeof raw === 'string') { try { list = JSON.parse(raw); } catch { return []; } }
  if (!Array.isArray(list)) return [];
  return list.map((x) => {
    const id = String(x?.id || '');
    // warming-up of cooling-down op tijd: minuten en het toestel (titel van de Watch)
    if (CARDIO.includes(id)) return { id, minutes: Math.round(Number(x?.minutes) || 0), title: String(x?.title || '').slice(0, 60) };
    return {
      id,
      sets: (Array.isArray(x?.sets) ? x.sets : []).map((s) => ({ reps: Math.round(Number(s?.reps) || 0), weight: Math.round((Number(s?.weight) || 0) * 10) / 10 }))
        .filter((s) => s.reps > 0 && s.reps < 200 && s.weight >= 0 && s.weight < 1000).slice(0, 20),
    };
  }).filter((x) => (CARDIO.includes(x.id) ? x.minutes > 0 && x.minutes <= 180 : gymExercise(x.id) && x.sets.length)).slice(0, 24);
}

// Logboek van sportschooloefeningen als historie (zelfde vorm als buildHistory), sleutel = oefening-id.
// id: null zoals bij oefeningen die niet in de Speediance-bibliotheek staan; pattern en fixedMuscles voor spierherstel.
export function historyFrom(logs) {
  const hist = {};
  for (const l of logs || []) {
    for (const x of l.exercises || []) {
      const ex = gymExercise(x.id);
      if (!ex) continue;
      const h = (hist[ex.id] ||= { id: null, gymId: ex.id, name: ex.name, muscle: null, pattern: ex.pattern, ...(ex.fixedMuscles ? { fixedMuscles: ex.fixedMuscles } : {}), gym: true, log: [] });
      h.log.push({ date: l.start || l.date, trainingId: `gym:${l.id}`, sets: x.sets.map((s) => ({ ...s, vol: s.reps * s.weight })) });
    }
  }
  for (const h of Object.values(hist)) h.log.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return hist;
}
