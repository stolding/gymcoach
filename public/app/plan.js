// GymCoach — Tabblad Plan: weekplan, vorige weken, dagindeling, programma's op het toestel, trainingsoverzicht en de AI-coach.
// Deel van de app in de browser; public/app.js start alles.
import { bodyMap, MUSCLE_LABELS, figureFor, recoveryFill, fatiguePoints } from '../bodymap.js';
import { openEditor, plannedVolume } from '../editor.js';
import { t, t as tx, tmap, localeOf, fmtNum } from '../i18n.js';
import { askConfirm, askText } from '../dialogs.js';
import { ACCESSORY_ICON, sessionAccessoryKeys } from '../accessories.js';
import { $, ACT, ACT_GOAL_EASY, ACT_GOAL_IDS, DAY_SHORT, GOAL, api, busy, esc, planIso, planLabel, progName, state, toast } from './core.js';
import { coolMin, openExercise, openWarmCool } from './exercise.js';
import { periodStart } from './stats.js';
import { openWorkouts } from './workouts.js';
import { lc } from './body.js';
import { activityEditor, bindActivityEditor, goalView } from './goal.js';
import { weekdaysShort } from './review.js';
import { edCtx, loadTemplates, openSessionMaker } from './templates.js';
import { load } from './start.js';
import { renderSessionCards, renderWeekStrip } from './plan-view.js';
import { openShortDialog } from './short-dialog.js';
import { gymLive, isGym, isOutdoor, isoMonday, muscleRows, pushTargets, sessionStatus, weekStrip } from './plan-model.js';

// Kleur van een advies: omhoog, omlaag of neutraal.
export function noteClass(n = '') { return n.startsWith('↑') ? 'up' : n.startsWith('↓') ? 'down' : ''; }

export const FOCUS_LABELS = tmap({ armen: '§app.focuslabels.armen', borst: '§app.focuslabels.borst', schouders: '§app.focuslabels.schouders', bovenrug: '§app.focuslabels.bovenrug', onderrug: '§app.focuslabels.onderrug', core: '§app.focuslabels.core', billen: '§app.focuslabels.billen', benen: '§app.focuslabels.benen' });
export const FOCUS_WORDS = {
  armen: ['arm', 'biceps', 'triceps'], borst: ['borst', 'pecs', 'chest'], schouders: ['schouder', 'delt'],
  bovenrug: ['bovenrug', 'rug', 'lats', 'trapez'], onderrug: ['onderrug', 'lage rug'], core: ['buik', 'core', 'abs', 'romp'],
  billen: ['bil', 'glute'], benen: ['been', 'benen', 'quad', 'hamstring', 'kuit'],
};
const setsSummary = (e) => `${e.sets.length} × ${e.sets[0]?.reps} · ${e.sets[0]?.weight} kg`;
const MAX_MUSCLE = () => Math.max(1, ...Object.values(state.plan?.muscles || {}));

// ---------- vorige weken ----------
// Het tabblad Plan kan terugbladeren naar bewaarde weekplannen: per training gepland tegenover gedaan, per oefening.
const nlNum = (n) => Number(n || 0).toLocaleString(localeOf(), { maximumFractionDigits: 1 });
export let pastWeek = null;       // null = deze week, anders "2026-W44"
const exOpen = new Set(); // kaarten waarvan de oefeningenlijst open staat
let weekList = null;       // [{ week, planned, done, … }] uit het archief, nieuwste eerst
let pastData = null;       // het rapport van de bekeken week

// Haalt de lijst met bewaarde weken op (één keer per bezoek aan Plan).
export async function loadWeekList() {
  try { weekList = (await api('GET', '/api/plan/weeks')).weeks; } catch { weekList = []; }
  updateWeekNav();
}
// Zet de pijltjes aan of uit: terug als er een oudere week is, vooruit als je niet in deze week zit.
function updateWeekNav() {
  const cur = state.plan ? planLabel(state.plan) : null;
  const at = pastWeek || cur;
  const older = (weekList || []).filter((w) => w.week < at && w.week !== cur);
  $('#wkPrev').disabled = !older.length;
  $('#wkNext').disabled = !pastWeek;
}
// Naar een andere week; null = terug naar deze week.
async function gotoWeek(week) {
  const cur = state.plan ? planLabel(state.plan) : null;
  pastWeek = week && week !== cur ? week : null;
  document.querySelectorAll('#tab-plan .cur-only').forEach((el) => el.classList.toggle('hidden', !!pastWeek));
  $('#pastWeek').classList.toggle('hidden', !pastWeek);
  if (pastWeek) { $('#coachPanel').classList.add('hidden'); $('#pastWeek').innerHTML = '<div class="card muted">' + t('pk.loading') + '</div>'; try { pastData = await api('GET', '/api/plan/week?w=' + pastWeek); } catch (e) { pastData = null; toast(e.message, true); } }
  else { pastData = null; renderCoach(state.meta?.coach || null); }
  renderPlan();
}
$('#wkPrev').addEventListener('click', () => {
  const cur = state.plan ? planLabel(state.plan) : null, at = pastWeek || cur;
  const prev = (weekList || []).find((w) => w.week < at && w.week !== cur);
  if (prev) gotoWeek(prev.week);
});
$('#wkNext').addEventListener('click', () => {
  const cur = state.plan ? planLabel(state.plan) : null;
  const next = [...(weekList || [])].reverse().find((w) => w.week > pastWeek && w.week !== cur);
  gotoWeek(next ? next.week : null);
});

// Sets kort opschrijven: "3 × 10 × 20 kg" als ze gelijk zijn, anders "10×20 · 8×22 kg".
function setsShort(sets) {
  if (!sets?.length) return '—';
  const same = sets.every((x) => x.reps === sets[0].reps && x.weight === sets[0].weight);
  const kg = (w) => nlNum(w);
  return same ? `${sets.length} × ${sets[0].reps} × ${kg(sets[0].weight)} kg` : sets.map((x) => `${x.reps}×${kg(x.weight)}`).join(' · ') + ' kg';
}
const PW_STATUS = tmap({ ok: ['ok', '✓', '§app.pwstatus.ok'], less: ['less', '↓', '§app.pwstatus.less'], more: ['more', '↑', '§app.pwstatus.more'], missed: ['missed', '–', '§app.pwstatus.missed'] });

// Toont een vorige week: samenvatting en per training de oefeningen, gepland tegenover gedaan.
function renderPastWeek() {
  const [y, w] = pastWeek.split('-W');
  $('#planTitle').textContent = t('app.week2', { a: +w, y });
  updateWeekNav();
  const d = pastData;
  if (!d) { $('#planMeta').textContent = ''; $('#pastWeek').innerHTML = '<div class="card muted">' + t('app.geenPlanBewaardVoor') + '</div>'; return; }
  const sm = d.summary;
  $('#planMeta').innerHTML = `${t('app.terugkijken')} <span class="badge">${t('app.alleenBekijken')}</span> · <a href="#" id="pwBack">${t('app.naarDezeWeek')}</a>`;
  const card = (s) => {
    const dn = s.done;
    const when = dn ? new Date(dn.date + 'T12:00:00').toLocaleDateString(localeOf(), { weekday: 'short', day: 'numeric', month: 'short' }) : '';
    const rows = s.exercises.map((e) => {
      const [cls, ico, tip] = dn ? PW_STATUS[e.status] : ['none', '', t('app.nietGedaan')];
      return `<tr class="pw-${cls}"><td>${e.group ? `<span class="badge ss">${esc(e.group)}</span> ` : ''}${esc(e.title)}</td><td class="pw-n">${setsShort(e.planned)}</td><td class="pw-n">${dn ? setsShort(e.done) : ''}</td><td class="pw-st" title="${tip}" data-tip="${tip}">${ico}</td></tr>`;
    }).join('') + s.extra.map((e) => `<tr class="pw-extra"><td>${esc(e.title)} <span class="muted small">${t('app.nietGepland')}</span></td><td class="pw-n">—</td><td class="pw-n">${setsShort(e.done)}</td><td class="pw-st" data-tip="${t('app.extraGedaan')}">+</td></tr>`).join('');
    return `<article class="card pw-card ${dn ? 'pw-done' : 'pw-skip'}" data-key="${esc(s.key)}">
      <header class="row between wrap gap"><div><h3 style="margin:0">${esc(s.name)}${s.custom ? ` <span class="badge custom">${t('ed.badgeCustom')}</span>` : ''}</h3>
        <div class="small ${dn ? '' : 'muted'}">${dn ? `<span class="badge ok">${t('app.gedaan', { a: esc(when) })}</span> ${dn.minutes ? t('app.min6', { minutes: dn.minutes }) : ''}${dn.volume ? `${nlNum(dn.volume)} kg` : ''}` : '<span class="badge warn">' + t('app.nietGedaan') + '</span>'}</div></div>
        <div class="row gap wrap">${dn ? '<button type="button" class="btn ghost small" data-pw="view">' + t('app.rapport') + '</button>' : ''}
          <button type="button" class="btn ghost small" data-pw="copy">${t('app.kopieerNaarDezeWeek')}</button>
          <button type="button" class="btn ghost small" data-pw="tpl">${t('ed.asTemplate')}</button></div></header>
      ${s.exercises.length || s.extra.length ? `<table class="pw-tbl"><colgroup><col><col class="pw-cn"><col class="pw-cn"><col class="pw-cs"></colgroup><thead><tr><td>${t('app.oefening')}</td><td class="pw-n">${t('app.gepland')}</td><td class="pw-n">${t('app.gedaan2')}</td><td></td></tr></thead><tbody>${rows}</tbody></table>` : '<p class="muted small">' + t('app.geenOefeningen') + '</p>'}
    </article>`;
  };
  $('#pastWeek').innerHTML = `<div class="card pw-sum">
      <div class="pw-tiles">
        <div><span class="eyebrow">${t('tp.title')}</span><b>${t('app.van', { done: sm.done, planned: sm.planned })}</b></div>
        <div><span class="eyebrow">${t('app.setsGehaald')}</span><b>${t('app.van2', { doneSets: sm.doneSets, plannedSets: sm.plannedSets })}</b></div>
        <div><span class="eyebrow">${t('ed.volume')}</span><b>${nlNum(sm.volume)} kg</b></div>
        <div><span class="eyebrow">${t('app.tijd')}</span><b>${sm.minutes} min</b></div>
      </div>
      <div class="muted small pw-legend"><span class="pw-ok">${t('app.gehaald')}</span><span class="pw-less">${t('app.minderDanGepland')}</span><span class="pw-more">${t('app.meer')}</span><span class="pw-missed">${t('app.nietGedaan2')}</span></div>
    </div>
    <div class="pw-grid">${d.sessions.map(card).join('')}</div>`;
  $('#pwBack')?.addEventListener('click', (ev) => { ev.preventDefault(); gotoWeek(null); });
  $('#pastWeek').querySelectorAll('.pw-card').forEach((c) => {
    const s = d.sessions.find((x) => x.key === c.dataset.key);
    const src = d.plan?.sessions.find((x) => x.key === s.key);
    c.querySelector('[data-pw=view]')?.addEventListener('click', () => openWorkouts([s.done.id]));
    c.querySelector('[data-pw=copy]').addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
      try {
        const r = await api('POST', '/api/plan/session', { mode: 'copy', week: pastWeek, from: s.key, name: s.name });
        state.plan = r.plan; toast(t('app.staatNuOokIn', { name: s.name })); gotoWeek(null);
      } catch (e) { toast(e.message, true); }
    }));
    c.querySelector('[data-pw=tpl]').addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
      const name = await askText(t('ed.tplName'), s.name); if (!name || !src) return;
      try { await api('POST', '/api/templates', { name, session: src }); toast(t('ed.tplSaved', { name })); loadTemplates(); } catch (e) { toast(e.message, true); }
    }));
  });
}

// Tabblad Plan: weekoverzicht, spierkaart, trainingen en knoppen.
export function renderPlan() {
  const plan = state.plan;
  const wrap = $('#sessions');
  const coachOn = !!(state.settings?.ai?.provider && state.settings.ai.provider !== 'none');
  $('#coachBtn')?.classList.toggle('hidden', !coachOn);
  if (!plan || state.setup?.needed) {
    $('#planTitle').textContent = t('ui.plan.weekplan');
    $('#planMeta').innerHTML = state.setup?.needed ? '' + t('app.nogGeenPlanDoorloop') + ' <a href="#" data-go-tab="home">' + t('ui.tabs.overzicht') + '</a>' + t('app.speedianceAccountJeVoorkeuren') + '' : t('app.nogGeenPlanKlik');
    $('#planOverview').innerHTML = ''; renderSessionCards(wrap, []); $('#weekStrip').classList.add('hidden'); updateWeekPush(); return;
  }
  if (pastWeek) return renderPastWeek();
  $('#planTitle').textContent = t('app.week3', { w: planIso(plan).w, y: planIso(plan).y });
  updateWeekNav();
  // Een wandeling of andere activiteit telt mee zodra er deze week een bijpassende binnenkomst is.
  const nPlan = plan.sessions.length;
  const nDone = plan.sessions.filter((x) => (x.outdoor || x.type === 'buiten') ? outdoorActs(x).length > 0 : doneOf(x)).length;
  $('#planMeta').innerHTML = t('app.perWeekBron', { a: GOAL[plan.goal] || plan.goal, daysPerWeek: plan.daysPerWeek, b: esc(String(plan.source || '').replace('regels', t('app.src.rules'))) }) + (plan.deload ? ' · <span class="badge warn"' + (plan.deloadReason === 'recovery' ? ` title="${t('sig.deloadEarly')}"` : '') + '>' + t('app.deloadWeek') + (plan.deloadReason === 'recovery' ? ' · ' + t('sig.deloadEarlyShort') : '') + '</span>' : '')
    + (nDone ? ` · <span class="badge ok">${t('app.vanGedaan', { nDone, nGym: nPlan, a: nDone >= nPlan ? t('app.weekCompleet') : '' })}</span>` : '');

  renderStrip();
  renderWeekMap();
  updateWeekPush();
}

// Weekstrook ma–zo boven het plan: per dag de trainingen met hun status; slepen verplaatst een training naar een andere dag.
function renderStrip() {
  const plan = state.plan, el = $('#weekStrip');
  if (!plan || !el) return;
  el.classList.remove('hidden');
  const todayKey = new Date(); todayKey.setHours(0, 0, 0, 0);
  renderWeekStrip(el, weekStrip(plan, doneOf, planIso(plan)), {
    drag: !pastWeek,
    // korte training op een vrije dag, vandaag of later
    canAdd: (d) => !pastWeek && d.date >= todayKey,
    addShort: (d) => openShortDialog(d.d, d.date, (_, key) => {
      renderPlan();
      requestAnimationFrame(() => {
        const card = document.querySelector(`#sessions .session[data-key="${CSS.escape(key)}"]`);
        card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card?.classList.add('flash');
      });
    }),
    open: (key) => {
      const card = document.querySelector(`#sessions .session[data-key="${CSS.escape(key)}"]`);
      card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card?.classList.remove('flash'); void card?.offsetWidth; card?.classList.add('flash');
    },
    drop: async (key, weekday) => {
      const s = state.plan?.sessions?.find((x) => x.key === key);
      if (!s || pastWeek) return;
      const slot = Number.isInteger(Number(s.slot)) ? Number(s.slot) : 4;
      if (Number(s.weekday) === weekday && s.weekday !== '' && s.weekday != null) return;
      try { state.plan = (await api('POST', '/api/plan/when', { key, weekday, slot })).plan; renderPlan(); } catch (e) { toast(e.message, true); }
    },
  });
}

// Knop "Zet de week op Gym Monster": alleen als er nog concepten of gewijzigde trainingen zijn.
function updateWeekPush() {
  const btn = $('#weekPushBtn'); if (!btn) return;
  const n = state.plan && !pastWeek && !state.setup?.needed ? pushTargets(state.plan, doneOf).length : 0;
  btn.classList.toggle('hidden', !n);
  btn.textContent = t('plan.pushWeek', { n });
}
$('#weekPushBtn')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
  const list = pushTargets(state.plan, doneOf);
  if (!list.length) return;
  if (!await askConfirm(t('plan.pushWeekConfirm', { n: list.length, names: list.map((x) => progName(state.plan, x)).join(', ') }), { okText: t('app.zetOpToestel') })) return;
  let n = 0;
  try {
    for (const x of list) {
      toast(t('plan.pushWeekBusy', { name: x.name, i: n + 1, n: list.length }));
      await api('POST', '/api/plan/push', { sessionKey: x.key, dryRun: false });
      n++;
    }
  } finally {
    if (n) toast(t('plan.pushWeekDone', { n, total: list.length }), n < list.length);
    await load();
  }
}));

// Dag, datum en dagdeel van een training in de week van het plan.
function sessionDay(s, plan) {
  const name = weekdayName(s?.weekday);
  if (!name) return t('plan.noDay');
  const { y, w } = planIso(plan);
  const d = isoMonday(y, w); d.setDate(d.getDate() + Number(s.weekday));
  const slot = slotText(s?.slot);
  return `${name} ${d.toLocaleDateString(localeOf(), { day: 'numeric', month: 'short' }).replace('.', '')}${slot ? ' · ' + slot : ''}`;
}
// Uitkomst van een gedane sportschoolsessie: duur, hartslag, energie en het cijfer van na afloop.
function gymDoneLine(s) {
  const d = doneOf(s); if (!d) return '';
  const parts = [t('gym.doneLine', { min: d.minutes ?? '—' })];
  if (d.hrAvg) parts.push(t('gym.hr', { avg: d.hrAvg, max: d.hrMax ?? '—' }));
  if (d.kcal) parts.push(t('gym.kcal', { kcal: d.kcal }));
  if (s.result?.rating) parts.push(t('gym.rating', { n: s.result.rating }));
  return `<p class="small gym-done">✓ ${esc(parts.join(' · '))}</p>${s.result?.note ? `<p class="muted small">${esc(s.result.note)}</p>` : ''}`;
}
// Afgevinkte sets van deze sessie in de week van het plan, per oefening (uit het logboek van de Watch).
function gymDoneSets(s, plan) {
  const { y, w } = planIso(plan);
  const mon = isoMonday(y, w);
  const from = `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, '0')}-${String(mon.getDate()).padStart(2, '0')}`;
  const out = Object.assign(new Map(), { cardio: [] });
  for (const l of state.gymLogs || []) {
    if (l.planKey !== s.key || String(l.date || l.start || '').slice(0, 10) < from) continue;
    for (const x of l.exercises || []) {
      if (CARDIO_IDS.includes(x.id)) out.cardio.push(x); // warming-up/cooling-down: apart, zonder sets
      else out.set(x.id, [...(out.get(x.id) || []), ...(x.sets || [])]);
    }
  }
  return out;
}
// Warming-up en cooling-down (op tijd) in het logboek; die hebben geen sets.
const CARDIO_IDS = ['warmup', 'cooldown'];
// Sets als tekst: "3 × 12 · 60 kg" (eigen gewicht zonder kilo's).
const gymSetsText = (sets) => {
  if (!sets?.length) return '';
  const reps = [...new Set(sets.map((x) => x.reps))];
  const kg = Math.max(...sets.map((x) => Number(x.weight) || 0));
  const r = reps.length === 1 ? `${sets.length} × ${reps[0]}` : sets.map((x) => x.reps).join('/');
  return `${r} · ${kg > 0 ? `${fmtNum(kg)} kg` : t('gym.bodyweight')}`;
};
// Toestellen en spullen die de sessie nodig heeft (zelfde lijst als lib/gymex.js gearList), met het bereik van de dumbbells.
function gymGear(s) {
  const byId = new Map((state.gymCatalog || []).map((x) => [x.id, x.gear || []]));
  const order = [], db = [];
  for (const e of s.exercises || []) {
    const g = byId.get(String(e.id)) || [];
    for (const k of g) if (!order.includes(k)) order.push(k);
    if (g.includes('dumbbells')) for (const x of e.sets || []) if (Number(x.weight) > 0) db.push(Number(x.weight));
  }
  return order.map((k) => {
    if (k !== 'dumbbells' || !db.length) return t('gymgear.' + k);
    const lo = Math.min(...db), hi = Math.max(...db);
    return `${t('gymgear.' + k)} (${lo === hi ? fmtNum(lo) : `${fmtNum(lo)}–${fmtNum(hi)}`} kg)`;
  });
}
// Oefeningen van een sportschoolsessie: wat je nodig hebt, voorschrift, wat je afvinkte, en ruilen of weghalen.
function gymRows(s, plan, done) {
  const doneBy = gymDoneSets(s, plan);
  const rows = (s.exercises || []).map((e, i) => {
    const did = doneBy.get(String(e.id));
    // één regel per oefening: naam, sets, en (zolang niet gedaan) ruilen en weghalen als kleine knoppen
    const tools = done ? '' : `<button type="button" class="gx-btn" data-act="gym-swap" data-i="${i}" title="${esc(t('gym.swap'))}" aria-label="${esc(t('gym.swap'))}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg></button><button type="button" class="gx-btn" data-act="gym-drop" data-i="${i}" title="${esc(t('gym.drop'))}" aria-label="${esc(t('gym.drop'))}">✕</button>`;
    return `<div class="row-item gym-ex${did ? ' ex-done' : ''}${done ? ' gx-done' : ''}">${did ? '<span class="ri-check">✓</span>' : '<span class="ri-dot"></span>'}<span class="ri-name" title="${esc(e.title)}">${esc(e.title)}</span><span class="ri-sum">${esc(did ? gymSetsText(did) : gymSetsText(e.sets))}${!did && e.first ? '*' : ''}</span>${tools}</div>`;
  }).join('') + [...doneBy.entries()].filter(([id]) => !(s.exercises || []).some((e) => String(e.id) === id)).map(([id, sets]) => {
    // oefening die je erbij deed (niet in het plan)
    const name = (state.gymCatalog || []).find((x) => x.id === id)?.name || id;
    return `<div class="row-item gym-ex ex-done gx-done"><span class="ri-check">✓</span><span class="ri-name" title="${esc(name)}">${esc(name)}</span><span class="ri-sum">${esc(gymSetsText(sets))}</span></div>`;
  }).join('') + doneBy.cardio.map((x) => {
    // warming-up/cooling-down van de Watch: "Warming-up · Fiets", 10 min
    const name = x.title || t('gym.' + x.id);
    return `<div class="row-item gym-ex ex-done gx-done"><span class="ri-check">✓</span><span class="ri-name" title="${esc(name)}">${esc(name)}</span><span class="ri-sum">${esc(x.minutes)} min</span></div>`;
  }).join('');
  if (!rows) return '';
  const firstNote = !done && (s.exercises || []).some((e) => e.first) ? `<p class="muted small">* ${esc(t('gym.first'))}</p>` : '';
  const gear = gymGear(s);
  const need = gear.length ? `<p class="small gym-need"><span class="muted">${esc(t('gym.need'))}:</span> ${gear.map((g) => `<span class="gym-gear">${esc(g)}</span>`).join(' ')}</p>` : '';
  return `${need}<div class="ex-fold">${rows}</div>${firstNote}${done ? '' : `<p class="muted small">${esc(t('gym.exercisesNote'))} <button type="button" class="linklike" data-act="gym-rebuild">${esc(t('gym.rebuild'))}</button></p>`}`;
}
// Kaart van een sportschoolsessie: oefeningen (of alleen duur en focus); starten gaat op de iPhone of de Watch, de Watch meet.
function gymCard(s, plan, slotBtns) {
  const d = doneOf(s);
  const meta = [`${s.estMinutes || 60} min`, s.focus ? t('gym.focus.' + s.focus) : t('gym.noFocus')].join(' · ');
  const st = d ? '' : gymLive(s) ? `<p class="small"><span class="st-pill st-live">${esc(t('plan.status.live'))}</span> ${esc(t('gym.liveSince', { time: new Date(s.live.start).toLocaleTimeString(localeOf(), { hour: '2-digit', minute: '2-digit' }) }))}</p>` : `<p class="muted small">${esc(t('gym.startOnPhone'))}</p>`;
  return { key: s.key, outdoorClass: d ? ' gym done' : ' gym', outdoorHtml: `
      <header data-open="plan" tabindex="0" role="button" title="${esc(t('ui.plan.openSession'))}" aria-label="${esc(t('ui.plan.openSession'))}"><div><h3>${esc(s.name)}</h3><div class="muted small">${esc(sessionDay(s, plan))} · ${esc(meta)}</div></div>
        <div class="out-ico" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/></svg></div></header>
      ${s.exercises?.length ? '' : `<p class="small">${esc(s.advice || '')}</p>`}
      ${gymRows(s, plan, !!d)}
      ${gymDoneLine(s)}${st}
      <footer><button class="btn ghost" data-act="gym-log">${esc(t('gym.editSets'))}</button>${s.exercises?.length ? `<button class="btn ghost" data-act="gym-print">${esc(t('gym.print'))}</button>` : ''}${slotBtns}</footer>` };
}
// Gegevens voor één trainingskaart (plan-view.js tekent hem). selMuscle licht oefeningen van die spiergroep uit.
function sessionCard(s, plan) {
  const slotBtns = `<button class="btn ghost" data-act="replace">${t('ed.replace')}</button><button class="btn ghost" data-act="remove">${t('ed.removeFromPlan')}</button>`;
  if (isGym(s)) return gymCard(s, plan, slotBtns);
  if (isOutdoor(s)) return { key: s.key, outdoorClass: outdoorCardClass(s), outdoorHtml: `
      <header data-open="plan" tabindex="0" role="button" title="${esc(t('ui.plan.openSession'))}" aria-label="${esc(t('ui.plan.openSession'))}"><div><h3>${weekdayBadge(s)}${esc(s.name)}</h3><div class="muted small">${outdoorMeta(s)}</div></div>
        <div class="out-ico" aria-hidden="true">${ACT[s.activity]?.[2] || '🚶‍♂️🚴'}</div></header>
      <p class="small">${esc(s.advice || '')}</p>
      ${outdoorDone(s)}
      ${outdoorGoalLine(s)}
      ${outdoorMeters(s)}
      <p class="muted small">${t('app.geenProgrammaVoorDe')}</p>
      ${outdoorActBanners(s)}
      <footer>${slotBtns}</footer>` };
  const done = doneOf(s);
  const status = sessionStatus(s, done);
  const coachOn = !!(state.settings?.ai?.provider && state.settings.ai.provider !== 'none');
  const badges = [];
  if (s.locked) badges.push({ cls: 'lock-on', label: '🔒 ' + t('ed.badgeLocked'), title: t('ed.locked') });
  if (s.edited) badges.push({ label: t('ed.badgeEdited') });
  if (s.custom) badges.push({ cls: 'custom', label: t('ed.badgeCustom') });
  if (s.short) badges.push({ label: t('app.shortBadge') });
  if (s.lightened) badges.push({ label: t('sig.lightened'), title: t('sig.lightenedHint') });
  if (s.type && s.type !== 'eigen' && plan.goal === 'gemengd') badges.push({ label: DAY_SHORT[s.type] || s.type });
  else if (s.type === 'circuit') badges.push({ label: t('app.cardioCircuit') });
  // uitlichting van de gekozen spiergroep
  let mhSets = 0;
  const mh = (e) => {
    if (!selMuscle) return {};
    const w = e?.muscles?.[selMuscle] || 0;
    if (!w) return { mh: 'dim' };
    mhSets += e.sets.length * w;
    return { mh: w >= 1 ? 'primary' : 'secondary', tag: t(w >= 1 ? 'plan.primary' : 'plan.secondary') };
  };
  const rows = [];
  const nWarm = s.warmup ? (s.warmup.mobility?.length || 0) + (s.warmup.cable?.length || 0) : 0;
  if (nWarm) rows.push({ kind: 'warm', name: t('ed.warmup'), sum: t('app.oef6Min', { a: nWarm }), ...(selMuscle ? { mh: 'dim' } : {}) });
  (s.exercises || []).forEach((e, i) => rows.push({
    kind: 'ex', i, name: e.title, done: exDone(s, e), focus: !!e.focus,
    group: e.group ? `${e.group}${s.exercises.slice(0, i + 1).filter((x) => x.group === e.group).length}` : '',
    sum: e.sets?.length ? setsSummary(e) : '—', dir: /^↑/.test(e.note || '') ? 'up' : /^↓/.test(e.note || '') ? 'down' : '', ...mh(e),
  }));
  if (s.cooldown?.length) rows.push({ kind: 'cool', name: t('ed.cooldown'), sum: t('app.stretchesMin', { n: s.cooldown.length, a: coolMin(s.cooldown) }), ...(selMuscle ? { mh: 'dim' } : {}) });
  const sets = (s.exercises || []).reduce((n, e) => n + (e.sets?.length || 0), 0);
  const lockItem = { act: 'lock', label: s.locked ? t('ed.unlock') : t('ed.lock'), title: s.locked ? t('ed.unlockHint') : t('ed.lockHint') };
  const tail = [{ sep: true }, { act: 'replace', label: t('ed.replace') }, { act: 'remove', label: t('ed.removeFromPlan'), danger: true }];
  const menu = [lockItem, ...(s.edited ? [{ act: 'revert', label: t('ed.reset') }] : [])];
  let primary;
  if (status === 'done') { primary = { act: 'view', label: t('app.bekijkTraining') }; menu.push({ act: 'push', label: t('app.opnieuwOpToestel') }); }
  else {
    primary = status === 'device' ? { act: 'push', label: t('app.opnieuwOpToestel') }
      : status === 'changed' ? { act: 'push', label: t('app.opnieuwOpToestelZetten'), accent: true }
      : { act: 'push', label: t('app.zetOpGymMonster'), accent: true };
    if (coachOn) menu.push({ act: 'coach', label: t('app.aiAdvies'), title: t('app.laatDeAiCoach') });
    menu.push({ act: 'dry', label: t('app.controleer') });
  }
  const card = {
    key: s.key, status, dayText: sessionDay(s, plan), name: s.name, badges,
    meta: [t('app.min3', { estMinutes: s.estMinutes }), t('app.oefeningen', { count: (s.exercises || []).length }), t('today.sets', { n: sets })].join(' · '),
    accHtml: accessoryIcons(s), whenHtml: whenPick(s),
    shifts: (s.shifts || []).map((sh) => t('plan.shift', { title: sh.title, from: sh.from, muscle: t('bm.' + sh.muscle), pct: fatiguePoints(sh.pct) })),
    rows, doneHtml: doneBanner(s), primary, menu: [...menu, ...tail],
  };
  if (selMuscle) {
    card.mhNone = mhSets === 0;
    card.mhSum = mhSets ? t('app.mhSets', { n: fmtNum(mhSets), m: lc(MUSCLE_LABELS[selMuscle] || selMuscle) }) : t('app.mhNone', { m: lc(MUSCLE_LABELS[selMuscle] || selMuscle) });
  }
  return card;
}
// Tekent de trainingskaarten van deze week.
function renderSessions() {
  const plan = state.plan, wrap = $('#sessions');
  if (!plan || pastWeek || !wrap) return;
  renderSessionCards(wrap, plan.sessions.map((s) => sessionCard(s, plan)));
}

// Zelfde telling als "4 van 5 gedaan": kracht uit het plan én een wandeling die deze week binnen is.
export function planRingCount() {
  const plan = state.plan;
  const gym = state.overview?.week?.done || 0;
  if (!plan?.sessions?.length) return { done: gym };
  const done = plan.sessions.filter((x) => (x.outdoor || x.type === 'buiten') ? outdoorActs(x).length > 0 : doneOf(x)).length;
  return { done };
}
// training uit het plan die deze week al gedaan is
const normName = (x) => String(x || '').toLowerCase().replace(/[（(].*?[)）]/g, '').replace(/[^a-z0-9]+/g, '');
export const doneOf = (s) => state.planDone?.[s.key] || null;
const exDone = (s, e) => { const d = doneOf(s); return !!(d && (d.exercises ? d.exercises.includes(normName(e.title)) : true)); };
// Groene balk "Gedaan" bij een training die deze week al is gedaan.
function doneBanner(s) {
  const d = doneOf(s); if (!d) return '';
  const day = new Date(d.date + 'T12:00:00').toLocaleDateString(localeOf(), { weekday: 'short', day: 'numeric', month: 'short' });
  const facts = [d.minutes ? `${d.minutes} min` : null, d.volume ? `${d.volume.toLocaleString(localeOf())} kg` : null, d.kcal ? `${d.kcal} kcal` : null].filter(Boolean).join(' · ');
  return `<div class="done-banner"><span class="done-check">✓</span><div><b>${t('app.gedaanOp', { a: esc(day) })}</b>${facts ? `<div class="small">${esc(facts)}</div>` : ''}</div></div>`;
}

// cardio buiten: activiteiten van deze week die bij deze training horen
const BROAD_ACT = new Set(['racket', 'teamsport', 'water', 'wintersport', 'vechtsport', 'dans', 'overig', 'kracht', 'yoga', 'hiit', 'elliptical']);
function outdoorActs(s) {
  const week = (state.activities || []).filter((a) => a.date >= periodStart('week'));
  if (!s?.activity) return week.filter((a) => ['wandelen', 'fietsen', 'hardlopen'].includes(a.type));
  if (s.activityLabel && BROAD_ACT.has(s.activity)) {
    const want = normName(s.activityLabel);
    return week.filter((a) => normName(a.label) === want || normName(a.name).includes(want));
  }
  return week.filter((a) => a.type === s.activity);
}
function outdoorBadge(s) {
  return s?.activityLabel || ACT[s?.activity]?.[0] || DAY_SHORT.buiten;
}
function outdoorTotals(s) {
  const acts = outdoorActs(s);
  const min = Math.round(acts.reduce((n, a) => n + (Number(a.minutes) || 0), 0));
  const km = Math.round(acts.reduce((n, a) => n + (Number(a.km) || 0), 0) * 10) / 10;
  return { acts, min, km };
}
// Zonder binnenkomst blijft de planning staan. Mét binnenkomst staan minuten en kilometers in de kop en in het overzicht.
// Gehaald: dichte groene rand. Al bezig maar het weekdoel nog open: gestippelde oranje rand.
function outdoorCardClass(s) {
  const o = outdoorTotals(s);
  if (!o.acts.length) return '';
  const open = goalsForCard(s).some((g) => {
    const leftTimes = Math.max(0, g.times - o.acts.length);
    const leftMin = Math.max(0, g.times * g.minutes - o.min);
    const leftKm = g.km ? Math.max(0, Number(g.km) - o.km) : 0;
    return leftTimes > 0 || leftMin > 0 || leftKm > 0.05;
  });
  return open ? ' partial' : ' done';
}
function outdoorDone(s) {
  if (outdoorTotals(s).acts.length) return '';
  const name = outdoorBadge(s);
  return '<p class="muted small">' + (s?.activity ? t('app.dezeWeekNogGeenAct', { name: esc(name) }) : t('app.dezeWeekNogGeen')) + '</p>';
}
function outdoorMeta(s) {
  const badge = `<span class="badge">${esc(outdoorBadge(s))}</span>`;
  const goals = goalsForCard(s);
  if (goals.length === 1 && goals[0].times > 0 && goals[0].minutes > 0) {
    return `${esc(t('goal.form.proposalLine', { times: goals[0].times, min: goals[0].minutes, km: '' }))} ${badge}`;
  }
  return `${t('app.min', { estMinutes: s.estMinutes })} ${badge}`;
}
export function actGoalName(id) { return id === 'padel' ? t('nt.act.padel') : (ACT[id]?.[0] || id); }
export function actGoalText(p) {
  if (!p) return '';
  const km = p.km ? t('goal.form.proposalKm', { km: Number(p.km).toLocaleString(localeOf()) }) : '';
  return t('goal.form.proposalLine', { times: p.times, min: p.minutes, km });
}
export function fixedActId(session) {
  if (!session?.outdoor && session?.type !== 'buiten') return '';
  if (normName(session.activityLabel) === 'padel') return 'padel';
  if (session.activity && ACT_GOAL_IDS.includes(session.activity)) return session.activity;
  return '';
}
export function goalsForCard(session) {
  const all = goalView?.activityGoals || [];
  const id = fixedActId(session);
  if (id) return all.filter((g) => g.id === id);
  if (session?.outdoor || session?.type === 'buiten') return all.filter((g) => ACT_GOAL_EASY.includes(g.id));
  return [];
}
function outdoorGoalLine(s) {
  return goalsForCard(s).map((g) => `<p class="small">${esc(t('goal.form.yourWeek', { name: actGoalName(g.id), a: actGoalText(g) }))}</p>`).join('');
}
function actNum(n, unit) {
  const v = Number(n) || 0;
  return unit === 'km' ? v.toLocaleString(localeOf(), { maximumFractionDigits: 1 }) : Math.round(v).toLocaleString(localeOf());
}
function actMeter(label, done, goal, unit) {
  const d = Math.max(0, Number(done) || 0);
  const g = Math.max(0, Number(goal) || 0);
  if (!(g > 0)) return '';
  const slack = unit === 'km' ? 0.05 : 0.5;
  const over = d > g + slack;
  const scale = Math.max(d, g);
  const planPct = (Math.min(d, g) / scale) * 100;
  const extraPct = over ? ((d - g) / scale) * 100 : 0;
  const extraBit = over ? (unit === '×' ? actNum(d - g, unit) + '×' : actNum(d - g, unit) + ' ' + unit) : '';
  const pair = unit === '×' ? `${actNum(d, unit)}× / ${actNum(g, unit)}×` : `${actNum(d, unit)} / ${actNum(g, unit)} ${unit}`;
  const right = pair + (extraBit ? ' · ' + t('app.actExtra', { a: extraBit }) : '');
  return `<div class="act-meter"><div class="row between"><span>${esc(label)}</span><span>${esc(right)}</span></div>
    <div class="act-track" role="img" aria-label="${esc(t('app.actMeter', { label, done: actNum(d, unit), goal: actNum(g, unit), unit: unit === '×' ? '×' : unit }))}"><span class="act-plan ${d + slack >= g ? 'ok' : 'mid'}" style="width:${planPct}%"></span><span class="act-extra" style="width:${extraPct}%"></span></div></div>`;
}
function outdoorMeters(s) {
  const o = outdoorTotals(s);
  return goalsForCard(s).map((g) => {
    const rows = [
      actMeter(t('app.actTimes'), o.acts.length, g.times, '×'),
      g.minutes > 0 && g.times > 0 ? actMeter(t('app.actMin'), o.min, g.times * g.minutes, 'min') : '',
      g.km ? actMeter(t('app.afstand'), o.km, g.km, 'km') : '',
    ].join('');
    return rows ? `<div class="act-meters">${rows}</div>` : '';
  }).join('');
}
function actWhen(date) {
  return new Date(date + 'T12:00:00').toLocaleDateString(localeOf(), { weekday: 'short', day: 'numeric', month: 'short' });
}
function actFacts(a) {
  return [
    a.minutes ? `${Math.round(a.minutes)} min` : null,
    a.km ? `${Number(a.km).toLocaleString(localeOf(), { maximumFractionDigits: 1 })} km` : null,
    a.kcal ? `${Math.round(a.kcal)} kcal` : null,
  ].filter(Boolean).join(' · ');
}
// Wat Apple Health deze week al binnenkreeg, op dezelfde balk als een gedane gymtraining.
function outdoorDoneBanners(s) {
  return [...outdoorTotals(s).acts]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.start || '').localeCompare(String(b.start || '')))
    .map((a) => {
      const facts = actFacts(a);
      return `<div class="done-banner"><span class="done-check">✓</span><div><b>${t('app.gedaanOp', { a: esc(actWhen(a.date)) })}</b>${facts ? `<div class="small">${esc(facts)}</div>` : ''}</div></div>`;
    }).join('');
}
// Wat er nog ontbreekt tot het weekdoel: keren, minuten en kilometers.
function outdoorRemainBanners(s) {
  const o = outdoorTotals(s);
  const goals = goalsForCard(s);
  return goals.map((g) => {
    const leftTimes = Math.max(0, g.times - o.acts.length);
    const leftMin = Math.max(0, g.times * g.minutes - o.min);
    const leftKm = g.km ? Math.max(0, Math.round((Number(g.km) - o.km) * 10) / 10) : 0;
    const bits = [];
    if (leftTimes) bits.push(`${leftTimes}×`);
    if (leftMin) bits.push(`${leftMin} min`);
    if (leftKm) bits.push(`${leftKm.toLocaleString(localeOf(), { maximumFractionDigits: 1 })} km`);
    if (!bits.length) return '';
    const title = goals.length > 1 ? t('app.resterendFor', { name: actGoalName(g.id) }) : t('app.resterend');
    return `<div class="remain-banner"><span class="remain-mark" aria-hidden="true">–</span><div><b>${esc(title)}</b><div class="small">${esc(bits.join(' · '))}</div></div>`;
  }).join('');
}
function outdoorActBanners(s) {
  const html = outdoorDoneBanners(s) + outdoorRemainBanners(s);
  return html ? `<div class="session-status">${html}</div>` : '';
}

let selMuscle = null;
let allMuscles = false; // alle spiergroepen tonen in plaats van de top 8
// Herstelpercentages voor het weekfiguur. Onbekend is uitgerust (100). Vermoeidheid mag boven 100.
function weekRecoveryScores(plan) {
  const known = new Map((state.muscleRecovery?.muscles || []).map((m) => [m.key, Number(m.pct)]));
  const block = nowGridBlock(plan);
  if (block != null) {
    for (const row of plan.balance.rows) {
      const n = Number(row.blocks[block]);
      if (Number.isFinite(n)) known.set(row.key, n);
    }
  }
  const scores = {};
  for (const k of new Set([...Object.keys(plan.muscles || {}), ...known.keys()])) {
    const n = known.get(k);
    scores[k] = Number.isFinite(n) ? n : 100;
  }
  return scores;
}
function nowGridBlock(plan) {
  const rows = plan?.balance?.rows;
  if (!rows?.[0]?.blocks?.length) return null;
  const hours = Number(plan.balance.blockHours) || 6;
  const per = Math.max(1, Math.round(24 / hours));
  const now = new Date();
  const day = (now.getDay() + 6) % 7;
  const h = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  const block = day * per + Math.min(per - 1, Math.floor(h / hours));
  return block < rows[0].blocks.length ? block : null;
}
function fatigueLabel(pct) {
  const fresh = recoveryReading(pct);
  const f = Math.round((100 - fresh) * 10) / 10;
  return t('rec.fatiguePct', { n: fmtNum(f, { maximumFractionDigits: 1 }) });
}
// Spierkaart en sets per spiergroep van het weekplan (klikbaar per spiergroep).
function renderWeekMap() {
  const plan = state.plan;
  if (!plan) return;
  if (selMuscle && !plan.muscles?.[selMuscle]) selMuscle = null;
  const fatigue = weekRecoveryScores(plan);
  // top 8 (of alle), met de richtlijnband 6–12 sets; vermoeidheid alleen waar die er is
  const mr = muscleRows(plan.muscles, fatigue, { all: allMuscles || !!selMuscle });
  const fatOf = (k) => (k in fatigue ? ` · ${esc(fatigueLabel(fatigue[k]))}` : '');
  let detail = '';
  if (selMuscle) {
    const rows = [];
    for (const s of plan.sessions) s.exercises.forEach((e, i) => {
      const w = e.muscles?.[selMuscle];
      if (w) rows.push(`<li><button class="linklike" data-jump="${esc(s.key)}|${i}"><b>${esc(s.name)}</b> · ${esc(e.title)}</button> <span class="muted">${t('app.sets', { n: e.sets.length, a: w < 1 ? t('app.secundair') : '' })}</span></li>`);
    });
    detail = `<div class="msel"><div class="row between"><b>${t('app.setsDezeWeek', { a: esc(MUSCLE_LABELS[selMuscle]), b: Math.round(plan.muscles[selMuscle] * 10) / 10 })}${fatOf(selMuscle)}</b><button class="btn small ghost" data-clear>${t('app.allesTonen')}</button></div><ul>${rows.join('')}</ul></div>`;
  }
  $('#planOverview').innerHTML = `<div class="card week-map">
    <div class="wm-fig">${bodyMap(plan.muscles || {}, { height: 340, title: t('app.spiergroepenDezeWeek'), selected: selMuscle, figure: figureFor(state.settings || {}) })}
      ${intensityLegend()}
      <div class="muted small wm-hint">${t('app.klikOpEenSpiergroep')}</div></div>
    <div class="wm-info">
      <div class="eyebrow">${t('app.spiergroepenDezeWeek')}</div>
      ${plan.focus?.length ? `<div class="chips-inline">${plan.focus.map((f) => `<span class="chip on">${esc(FOCUS_LABELS[f] || f)}</span>`).join('')}</div>` : '<div class="muted small">' + t('app.geenFocusGekozenEvenwichtig') + '</div>'}
      ${plan.wish ? `<div class="wish">“${esc(plan.wish)}”</div>` : ''}
      <div class="row between wrap gap wm-bars-head"><div class="eyebrow" style="margin:0">${t('app.setsPerSpiergroepIncl')}${mr.total > 8 && !allMuscles ? ' · ' + t('plan.topN', { n: 8 }) : ''}</div>
        <span class="muted small">${t('plan.band')}${mr.total > 8 ? ` · <button type="button" class="linklike" data-allm>${allMuscles ? t('plan.showTop', { n: 8 }) : t('plan.showAll', { n: mr.total })}</button>` : ''}</span></div>
      <div class="mbars">${mr.rows.map((r) => `<button class="mbar ${selMuscle === r.key ? 'on' : selMuscle ? 'off' : ''}" data-m="${r.key}" aria-pressed="${selMuscle === r.key}"><span>${esc(MUSCLE_LABELS[r.key] || r.key)}</span><div class="ht mband-ht"><i class="mband" style="left:${mr.band.left}%;width:${mr.band.width}%"></i><div class="hf" style="width:${r.w}%"></div></div><b>${fmtNum(r.sets)}</b><span class="mfat">${r.fatigue ? `<span class="fat-pill">${esc(t('rec.fatiguePct', { n: r.fatigue }))}</span>` : ''}</span></button>`).join('')}</div>
      ${detail}
      ${balanceHtml(plan)}
      ${plan.balance?.rows?.length ? `<p class="muted small">${t('rec.legend')}</p>` : ''}
    </div></div>`;
  highlightSessions();
  bindWhenDrop();
  bindWhenDrag();
  watchNowLine();
}

// Herstel als balk door de week. Alleen aanwezig als de week als één plan is gemaakt.
function weekdayName(n) {
  const d = Number(n);
  if (!Number.isInteger(d) || d < 0 || d > 6) return '';
  return new Date(2026, 0, 5 + d).toLocaleDateString(localeOf(), { weekday: 'short' }).replace('.', '');
}
export const DAY_SLOTS = [[6, 9], [9, 12], [12, 15], [15, 18], [18, 21], [21, 24]];
const slotText = (n) => { const s = DAY_SLOTS[Number(n)]; return s ? `${s[0]}\u2013${s[1]}` : ''; };
function whenPick(s) {
  if (s?.outdoor || s?.type === 'buiten' || s?.weekday != null && s.weekday !== '') return '';
  const names = weekdaysShort();
  return `<div class="when-pick">
    <select data-when="day" aria-label="${t('app.placeDay')}"><option value="">${t('app.placeDay')}</option>${names.map((name, d) => `<option value="${d}">${esc(name)}</option>`).join('')}</select>
    <select data-when="slot" aria-label="${t('app.placeTime')}">${DAY_SLOTS.map((sl, n) => `<option value="${n}"${n === 4 ? ' selected' : ''}>${sl[0]}\u2013${sl[1]}</option>`).join('')}</select>
    <span class="muted small">${t('app.placeHint')}</span>
  </div>`;
}
function accessoryIcons(s) {
  const keys = sessionAccessoryKeys(s);
  if (!keys.length) return '';
  const names = keys.map((k) => t('acc.' + k));
  return `<div class="acc-icos" title="${esc(names.join(', '))}" aria-label="${esc(t('app.accessories') + ': ' + names.join(', '))}">${keys.map((k) => `<span class="acc-ico">${ACCESSORY_ICON[k] || ''}</span>`).join('')}</div>`;
}

function weekdayBadge(s) {
  if (s?.outdoor || s?.type === 'buiten') return `<span class="badge">${esc(t('ui.stats.dezeWeek'))}</span> `;
  const name = weekdayName(s?.weekday);
  if (!name) return '';
  const slot = slotText(s?.slot);
  return `<span class="badge">${esc(name)}${slot ? ` ${esc(slot)}` : ''}</span> `;
}
// Een kolom is 6 uur en bevat twee dagdelen. Het bolletje houdt zijn helft van de kolom.
function slotInColumn(dayBlock, fromSlot) {
  const start = dayBlock * 6;
  const found = [];
  DAY_SLOTS.forEach((s, i) => { if (s[0] >= start && s[0] < start + 6) found.push(i); });
  if (!found.length) return 0;
  const half = Number(fromSlot) % 2 === 1 ? 1 : 0;
  return found[Math.min(half, found.length - 1)];
}
// Legenda bij het intensiteitsfiguur: geen, weinig, gemiddeld en veel sets (zelfde trappen als bodyMap). titleKey: week of één training.
export function intensityLegend(titleKey = 'int.legend') {
  const item = (lv, key) => `<span class="int-item"><span class="sq m${lv}"></span>${esc(t(key))}</span>`;
  return `<div class="int-legend small"><span class="muted int-title">${esc(t(titleKey))}</span>${item(0, 'int.none')}${item(1, 'int.few')}${item(2, 'int.mid')}${item(3, 'int.many')}</div>`;
}
// Herstelpercentage zoals het binnenkomt. Alleen de balkhoogte blijft binnen 0–100; het getal niet.
export function recoveryReading(pct) {
  const n = Number(pct);
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : 0;
}
// Zelfde kleur als het figuur. Elke vermoeidheid kleurt mee, ook een meewerkende spier.
function weekGridFill(pct) {
  return recoveryFill(pct);
}
const WB_GRAD = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><defs><linearGradient id="wbGrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--attn)"/><stop offset="1" stop-color="var(--ok)"/></linearGradient></defs><rect x="1.5" y="1.5" width="13" height="13" rx="2" fill="url(#wbGrad)"/></svg>';
const WB_STACK = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="1.5" y="9" width="13" height="5.5" rx="1.2" fill="var(--attn)"/><rect x="1.5" y="1.5" width="13" height="6.5" rx="1.2" fill="var(--ok)"/></svg>';
function balanceHtml(plan) {
  const b = plan.balance;
  if (!b?.rows?.length || !b?.rows[0]?.blocks) return '';
  const mix = state.settings?.recoveryBars === 'stack' ? 'stack' : 'gradient';
  const perDay = (b.blockHours ? 24 / b.blockHours : 4);
  const head = `<div class="wb-days">${[0, 1, 2, 3, 4, 5, 6].map((d) => `<span data-drop-day="${d}">${esc(weekdayName(d))}</span>`).join('')}</div>`;
  const body = b.rows.map((row) => {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const segs = row.blocks.slice(d * perDay, (d + 1) * perDay).map((pct, j) => {
        const block = d * perDay + j;
        const hit = (row.hits || []).find((h) => h.block === block);
        const jump = hit ? ` data-jump="${esc(hit.key)}|${hit.i}"` : '';
        const dot = hit ? `<i class="wb-dot ${hit.role === 'prime' ? 'prime' : ''}"${pastWeek ? '' : ` draggable="true" data-drag="${esc(hit.key)}" title="${esc(t('app.dragWhen'))}"`}></i>` : '';
        const fresh = recoveryReading(pct);
        const fatigue = 100 - fresh;
        const barFresh = Math.max(0, Math.min(100, fresh));
        const inner = mix === 'stack' ? `<span class="wb-stack"><i class="wb-fresh" style="height:${barFresh}%"></i><i class="wb-tired" style="height:${100 - barFresh}%;background:${weekGridFill(fresh)}"></i></span>` : '';
        const paint = mix === 'stack' ? '' : ` style="background:${weekGridFill(fresh)}"`;
        const label = t('rec.fatiguePct', { n: fmtNum(fatigue, { maximumFractionDigits: 1 }) });
        const tip = hit ? `${hit.name} · ${label}` : label;
        const drop = ` data-drop-block="${block}"`;
        return `<span class="wb-seg ${mix}${hit ? ' has-hit' : ''}" title="${esc(tip)}"${paint}${jump}${drop}>${inner}${dot}</span>`;
      }).join('');
      days.push(`<span class="wb-day">${segs}</span>`);
    }
    return `<div class="wb-line"><span class="wb-name">${esc(t('bm.' + row.key))}</span><span class="wb-track">${days.join('')}</span></div>`;
  }).join('');
  const modeBtn = (id, icon) => `<button type="button" class="wb-mode-btn${mix === id ? ' on' : ''}" data-wb-mode="${id}" title="${esc(t(id === 'stack' ? 'plan.balanceStack' : 'plan.balanceGradient'))}" aria-pressed="${mix === id}" aria-label="${esc(t(id === 'stack' ? 'plan.balanceStack' : 'plan.balanceGradient'))}">${icon}</button>`;
  return `<div class="wb"><div class="wb-top"><div class="eyebrow">${t('plan.balanceTitle')}</div><div class="wb-mode" role="group" aria-label="${esc(t('plan.balanceMode'))}">${modeBtn('gradient', WB_GRAD)}${modeBtn('stack', WB_STACK)}</div></div><div class="wb-bar"><div class="wb-line wb-head"><span></span>${head}</div>${body}<i class="wb-now" hidden title="${esc(t('plan.balanceNow'))}"></i></div><p class="muted small">${t(mix === 'stack' ? 'plan.balanceStack' : 'plan.balanceGradient')} ${t('plan.balanceHint')} ${t('plan.balanceNowLine')} ${t('plan.balanceDays')}</p></div>`;
}
// Waar de klok nu staat: juiste dag, juist blok van 6 uur, en de plek binnen dat blok.
function placeNowLine() {
  const bar = document.querySelector('#planOverview .wb-bar');
  const line = bar?.querySelector('.wb-now');
  const days = bar?.querySelector('.wb-track')?.querySelectorAll(':scope > .wb-day');
  if (!bar || !line || !days?.length) return;
  const now = new Date();
  const day = (now.getDay() + 6) % 7;
  const blockHours = Number(state.plan?.balance?.blockHours) || 6;
  const per = Math.max(1, Math.round(24 / blockHours));
  const hours = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  const block = Math.min(per - 1, Math.floor(hours / blockHours));
  const into = Math.min(1, Math.max(0, (hours - block * blockHours) / blockHours));
  const seg = days[day]?.children[block];
  const head = bar.querySelector('.wb-days');
  const tracks = bar.querySelectorAll('.wb-track');
  const last = tracks[tracks.length - 1];
  if (!seg || !head || !last) { line.hidden = true; return; }
  const barBox = bar.getBoundingClientRect();
  const segBox = seg.getBoundingClientRect();
  const top = head.getBoundingClientRect().top - barBox.top;
  const bottom = last.getBoundingClientRect().bottom - barBox.top;
  line.hidden = false;
  line.style.left = `${segBox.left - barBox.left + segBox.width * into}px`;
  line.style.top = `${top}px`;
  line.style.height = `${Math.max(0, bottom - top)}px`;
}
let nowLineObs = null;
function watchNowLine() {
  const bar = document.querySelector('#planOverview .wb-bar');
  if (!bar) return;
  placeNowLine();
  nowLineObs?.disconnect();
  nowLineObs = new ResizeObserver(() => placeNowLine());
  nowLineObs.observe(bar);
}
function bindWhenDrag() {
  document.querySelectorAll('[data-drag]').forEach((el) => {
    el.addEventListener('dragstart', (ev) => {
      ev.stopPropagation();
      ev.dataTransfer.setData('text/plain', el.dataset.drag);
      ev.dataTransfer.effectAllowed = 'move';
      el.classList.add('dragging');
    });
    el.addEventListener('dragend', () => {
      el.classList.remove('dragging');
      document.querySelectorAll('.wb-over').forEach((n) => n.classList.remove('wb-over'));
    });
    el.addEventListener('click', (ev) => ev.stopPropagation());
    el.addEventListener('keydown', (ev) => ev.stopPropagation());
  });
}
function bindWhenDrop() {
  document.querySelectorAll('[data-drop-day], [data-drop-block]').forEach((el) => {
    el.addEventListener('dragover', (ev) => { ev.preventDefault(); el.classList.add('wb-over'); if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move'; });
    el.addEventListener('dragleave', () => el.classList.remove('wb-over'));
    el.addEventListener('drop', (ev) => { ev.preventDefault(); el.classList.remove('wb-over'); dropWhen(ev, el); });
  });
}
async function dropWhen(ev, el) {
  const key = ev.dataTransfer?.getData('text/plain');
  const s = state.plan?.sessions?.find((x) => x.key === key);
  if (!s || pastWeek) return;
  let weekday;
  let slot;
  if (el.dataset.dropBlock != null) {
    const block = +el.dataset.dropBlock;
    const per = state.plan?.balance?.blockHours ? Math.round(24 / state.plan.balance.blockHours) : 4;
    weekday = Math.floor(block / per);
    const fromSlot = Number.isInteger(Number(s.slot)) ? Number(s.slot) : 4;
    slot = slotInColumn(block % per, fromSlot);
  } else {
    weekday = +el.dataset.dropDay;
    slot = Number.isInteger(Number(s.slot)) ? Number(s.slot) : 4;
  }
  if (Number(s.weekday) === weekday && Number(s.slot ?? 4) === slot) return;
  try {
    state.plan = (await api('POST', '/api/plan/when', { key, weekday, slot })).plan;
    renderPlan();
  } catch (e) { toast(e.message, true); }
}
async function setRecoveryBars(mode) {
  const next = mode === 'stack' ? 'stack' : 'gradient';
  if ((state.settings?.recoveryBars === 'stack' ? 'stack' : 'gradient') === next) return;
  const prev = state.settings.recoveryBars;
  state.settings.recoveryBars = next;
  renderWeekMap();
  try {
    const r = await api('PUT', '/api/settings', { recoveryBars: next });
    state.settings = r.settings;
  } catch (e) {
    state.settings.recoveryBars = prev;
    renderWeekMap();
    toast(e.message, true);
  }
}

// gekozen spiergroep ook in de trainingskaarten uitlichten (primair sterk, secundair licht, rest gedimd): de kaarten opnieuw tekenen
function highlightSessions() { renderSessions(); }
$('#planOverview').addEventListener('click', (ev) => {
  const modeBtn = ev.target.closest('[data-wb-mode]');
  if (modeBtn) { setRecoveryBars(modeBtn.dataset.wbMode); return; }
  if (ev.target.closest('[data-clear]')) { selMuscle = null; renderWeekMap(); return; }
  if (ev.target.closest('[data-allm]')) { allMuscles = !allMuscles; renderWeekMap(); return; }
  const j = ev.target.closest('[data-jump]');
  if (j) {
    const [key, i] = j.dataset.jump.split('|');
    const row = document.querySelector(`#sessions .session[data-key="${CSS.escape(key)}"] .ex-fold .row-item[data-open="ex"][data-i="${i}"]`);
    if (row) {
      const card = row.closest('.session');
      card.classList.remove('ex-shut');
      exOpen.add(key);
      card.querySelector('.ex-fold-btn')?.setAttribute('aria-expanded', 'true');
      row.scrollIntoView({ behavior: 'smooth', block: 'center' }); row.classList.remove('mh-flash'); void row.offsetWidth; row.classList.add('mh-flash');
    }
    return;
  }
  const t = ev.target.closest('[data-m]'); if (!t) return;
  const m = t.dataset.m;
  if (!state.plan?.muscles?.[m]) return;
  selMuscle = selMuscle === m ? null : m;
  renderWeekMap();
});

// ---------- programma's op het toestel ----------
let programs = null;
// Haalt de programma's op het toestel op.
async function loadPrograms(btn) {
  const box = $('#programsBox');
  box.innerHTML = '<span class="muted">' + t('app.programmaSOphalenBij') + '</span>';
  try { programs = (await api('GET', '/api/programs')).programs; renderPrograms(); }
  catch (e) { box.innerHTML = `<span class="down">${esc(e.message)}</span>`; }
}
// Lijst met programma's op het toestel, met opruimen van oude GymCoach-programma's.
function renderPrograms() {
  const box = $('#programsBox');
  if (!programs.length) { box.innerHTML = '<span class="muted">' + t('app.geenEigenProgrammaS') + '</span>'; return; }
  const cur = state.plan ? `GC ${planLabel(state.plan)} ` : null;
  box.innerHTML = `<div class="row between wrap gap"><span class="muted">${t('app.programmaSVanGymcoach', { n: programs.length, a: programs.filter((p) => p.gymcoach).length })}</span>
    <div class="row gap wrap"><button class="btn small ghost" data-p="old">${t('app.selecteerOudeGymcoachProgramma')}</button><button class="btn small ghost" data-p="none">${t('app.nietsSelecteren')}</button></div></div>
    <div class="tablewrap"><table class="progtable"><thead><tr><th></th><th>${t('nt.name')}</th><th>${t('app.aangemaakt')}</th><th class="num">${t('ed.exercises')}</th></tr></thead><tbody>
    ${programs.map((p) => `<tr><td><input type="checkbox" class="pchk" value="${esc(p.id)}" aria-label="${t('app.selectItem', { name: esc(p.name) })}"></td>
      <td>${esc(p.name)} ${p.gymcoach ? `<span class="badge ${cur && p.name.startsWith(cur) ? 'ok' : ''}">${cur && p.name.startsWith(cur) ? t('app.huidigeWeek') : 'GymCoach'}</span>` : ''}</td>
      <td class="muted">${p.created ? esc(new Date(p.created).toLocaleString(localeOf(), { dateStyle: 'short', timeStyle: 'short' })) : '—'}</td>
      <td class="num">${p.exercises ?? '—'}</td></tr>`).join('')}</tbody></table></div>
    <div class="row gap end" style="margin-top:.6rem"><button class="btn danger" data-p="del">${t('app.verwijderGeselecteerde')}</button></div>`;
}
$('#programsBox').addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-p]'); if (!b) return;
  const cur = state.plan ? `GC ${planLabel(state.plan)} ` : '\u0000';
  const boxes = [...document.querySelectorAll('.pchk')];
  if (b.dataset.p === 'old') boxes.forEach((c) => { const p = programs.find((x) => String(x.id) === c.value); c.checked = !!p?.gymcoach && !p.name.startsWith(cur); });
  if (b.dataset.p === 'none') boxes.forEach((c) => { c.checked = false; });
  if (b.dataset.p === 'del') {
    const ids = boxes.filter((c) => c.checked).map((c) => c.value);
    if (!ids.length) { toast(t('app.selecteerEerstEenOf'), true); return; }
    const names = programs.filter((p) => ids.includes(String(p.id))).map((p) => '• ' + p.name);
    if (!await askConfirm(t('app.dezeProgrammaSDefinitief', { n: ids.length, a: names.slice(0, 15).join('\n'), b: names.length > 15 ? t('app.enNog', { a: names.length - 15 }) : '' }), { danger: true, okText: t('tp.delete') })) return;
    await busy(b, async () => {
      const r = await api('POST', '/api/programs/delete', { ids });
      toast(t('app.verwijderd', { n: r.done.length, a: r.failed.length ? t('app.mislukt', { n: r.failed.length, error: r.failed[0].error }) : '' }), r.failed.length > 0);
      await loadPrograms();
    });
  }
});
$('#programsLoad').addEventListener('click', (ev) => busy(ev.currentTarget, () => loadPrograms()));

let saveTimer;
// Bewaart het plan kort na een wijziging (debounce).
export function savePlanSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try { state.plan = (await api('PUT', '/api/plan', state.plan)).plan; renderPlan(); toast(t('app.opgeslagen')); } catch (e) { toast(e.message, true); }
  }, 300);
}

// Gepland volume van een training, dezelfde rekening als de editor: beide handgrepen tellen mee.
function sessionVolume(s) {
  return plannedVolume(s.exercises, state.volFactors);
}
const sessionSets = (s) => (s.exercises || []).reduce((n, e) => n + (e.sets?.length || 0), 0);
// Vermoeidheid van de spieren in deze training. Alleen spieren met afgeronde sets hebben een percentage.
function sessionFatigue(s) {
  const known = new Map((state.muscleRecovery?.muscles || []).map((m) => [m.key, m.pct]));
  const scores = {};
  const rows = Object.entries(s.muscles || {}).filter(([, v]) => v > 0).map(([k, load]) => {
    const pct = known.has(k) ? known.get(k) : null;
    if (pct != null) scores[k] = pct;
    return { k, pct, load };
  });
  rows.sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101) || b.load - a.load);
  return { scores, rows };
}
// Huidige herstel plus de geplande sets. Een gewone set kost setCost punten op de hoofdspier, hetzelfde als lib/muscleRecovery.js.
function sessionAfter(s, done) {
  const cost = Number(state.muscleRecovery?.setCost) > 0 ? Number(state.muscleRecovery.setCost) : 12;
  const known = new Map((state.muscleRecovery?.muscles || []).map((m) => [m.key, m.pct]));
  const scores = {};
  const rows = Object.entries(s.muscles || {}).filter(([, v]) => v > 0).map(([k, load]) => {
    const now = known.has(k) ? known.get(k) : null;
    // al gedaan: die sets zitten al in de huidige stand; anders aftrekken van 100% als de spier nog geen historie heeft
    const pct = done ? now : Math.round(Math.min(100, (now == null ? 100 : now) - cost * load));
    if (pct != null) scores[k] = pct;
    return { k, pct, load };
  });
  rows.sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101) || b.load - a.load);
  return { scores, rows };
}
// Gekozen spiergroep in het trainingsoverzicht, zodat een klik de rest dimt.
let planPick = { key: null, muscle: null };
// Overzicht van één training: spieren en intensiteit, vermoeidheid, tijd en volume, en de oefeningen.
export function openSession(session) {
  const dlg = $('#planDlg');
  if (!dlg || !session) return;
  const vol = sessionVolume(session);
  const sets = sessionSets(session);
  const done = session.outdoor ? null : doneOf(session);
  const tile = (label, value, sub, actual) => `<div><div class="eyebrow">${esc(label)}</div><div class="mid">${esc(String(value))}</div>${sub ? `<div class="muted small">${esc(sub)}</div>` : ''}${actual != null && actual !== '' ? `<div class="real">${esc(String(actual))}</div><div class="muted small">${esc(t('app.werkelijk'))}</div>` : ''}</div>`;
  const outdoor = session.outdoor ? outdoorTotals(session) : null;
  const actGoal = session.outdoor ? (goalsForCard(session)[0] || null) : null;
  const tiles = outdoor ? [
    tile(t('app.tijd'), session.estMinutes != null ? `${session.estMinutes} min` : '—', t('app.gepland'), outdoor.acts.length ? `${outdoor.min} min` : null),
    ...(actGoal?.km ? [tile(t('app.afstand'), `${Number(actGoal.km).toLocaleString(localeOf())} km`, t('app.gepland'), outdoor.km ? `${outdoor.km.toLocaleString(localeOf())} km` : null)] : []),
    ...(actGoal ? [tile(t('goal.title'), actGoalText(actGoal), t('goal.form.perWeek'))] : []),
  ] : [
    tile(t('app.tijd'), session.estMinutes != null ? `${session.estMinutes} min` : '—', t('app.gepland'), done?.minutes ? `${done.minutes} min` : null),
    tile(t('ed.volume'), vol ? `${Math.round(vol).toLocaleString(localeOf())} kg` : '—', t('app.gepland'), done?.volume ? `${Number(done.volume).toLocaleString(localeOf())} kg` : null),
    tile(t('ed.sets'), sets || '—', done?.sets != null ? t('app.gepland') : '', done?.sets != null ? String(done.sets) : null),
    tile(t('ed.exercises'), (session.exercises || []).length, Array.isArray(done?.exercises) ? t('app.gepland') : '', Array.isArray(done?.exercises) ? String(done.exercises.length) : null),
  ];
  const muscles = Object.entries(session.muscles || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const fat = sessionFatigue(session);
  const after = sessionAfter(session, done);
  const fatBy = new Map(fat.rows.map((r) => [r.k, r.pct]));
  const afterBy = new Map(after.rows.map((r) => [r.k, r.pct]));
  if (planPick.key !== session.key) planPick = { key: session.key, muscle: null };
  if (planPick.muscle && !muscles.some(([k]) => k === planPick.muscle)) planPick.muscle = null;
  const pick = planPick.muscle;
  const fig = figureFor(state.settings || {});
  // rest is herstel (100 = uitgerust). De balk toont vermoeidheid; boven 100 punten blijft het vak rood en het getal loopt door.
  const splitCell = (rest) => {
    if (rest == null) return '<div class="cell"><div class="ht split"></div><b>—</b></div>';
    const fresh = recoveryReading(rest);
    const fatigue = fatiguePoints(fresh);
    const barFresh = Math.max(0, Math.min(100, fresh));
    const barTired = 100 - barFresh;
    const full = t('rec.fatiguePct', { n: fatigue });
    const cut = full.lastIndexOf(' ');
    const pct = cut < 0 ? full : full.slice(0, cut);
    const word = cut < 0 ? '' : full.slice(cut + 1);
    return `<div class="cell fat"><div class="ht split"><div class="hf tired" style="width:${barTired}%;background:${recoveryFill(fresh)}"></div><div class="hf fresh" style="width:${barFresh}%"></div></div><b class="fat-read"><span class="fat-pct">${esc(pct)}</span>${word ? `<span class="fat-word">${esc(word)}</span>` : ''}</b></div>`;
  };
  const figs = muscles.length ? `<div class="plan-board">
    <div class="plan-row figs">
      <span></span>
      <div class="plan-fig">
        <div class="eyebrow">${esc(t('ui.plan.intensity'))}</div>
        ${bodyMap(session.muscles || {}, { height: 168, title: t('ui.plan.intensity'), figure: fig, selected: pick })}
        <p class="muted small">${esc(t('ui.plan.intensityNote'))}</p>
        ${intensityLegend('int.legendSession')}
      </div>
      <div class="plan-fig">
        <div class="eyebrow">${esc(t('ui.plan.fatigue'))}</div>
        ${bodyMap(fat.scores, { height: 168, title: t('ui.plan.fatigue'), figure: fig, scale: 'recovery', selected: pick })}
        <p class="muted small">${esc(t('ui.plan.fatigueNote'))}</p>
      </div>
      <div class="plan-fig">
        <div class="eyebrow">${esc(t('ui.plan.after'))}</div>
        ${bodyMap(after.scores, { height: 168, title: t('ui.plan.after'), figure: fig, scale: 'recovery', selected: pick })}
        <p class="muted small">${esc(t(done ? 'ui.plan.afterDone' : 'ui.plan.afterNote'))}</p>
      </div>
    </div>
    ${muscles.map(([k, v]) => `<button type="button" class="plan-row${pick === k ? ' on' : pick ? ' off' : ''}" data-m="${esc(k)}" aria-pressed="${pick === k}">
        <span>${esc(MUSCLE_LABELS[k] || k)}</span>
        <div class="cell"><div class="ht"><div class="hf" style="width:${(v / muscles[0][1]) * 100}%"></div></div><b>${fmtNum(v)}</b></div>
        ${splitCell(fatBy.has(k) ? fatBy.get(k) : null)}
        ${splitCell(afterBy.has(k) ? afterBy.get(k) : null)}
      </button>`).join('')}
  </div>` : '';
  const rows = session.outdoor ? `<p class="small">${esc(session.advice || '')}</p>${outdoorDone(session)}${outdoorActBanners(session)}${activityEditor(session)}` : isGym(session) ? `<p class="small">${esc(session.advice || '')}</p>${gymDoneLine(session)}<p class="muted small">${esc(session.focus ? t('gym.focusNote') : t('gym.noFocusNote'))}</p>` : `
    ${session.warmup && (session.warmup.mobility.length + session.warmup.cable.length) ? `<button type="button" class="row-item wc" data-open="warm"><span class="ri-dot warm"></span><span class="ri-name">${t('ed.warmup')}</span><span class="ri-sum">${t('app.oef6Min', { a: session.warmup.mobility.length + session.warmup.cable.length })}</span><span class="ri-chev" aria-hidden="true">›</span></button>` : ''}
    ${(session.exercises || []).map((e, i) => `<button type="button" class="row-item${exDone(session, e) ? ' ex-done' : ''}" data-open="ex" data-i="${i}">
        ${exDone(session, e) ? '<span class="ri-check" title="' + t('app.gedaan3') + '">✓</span>' : `<span class="ri-dot ${e.focus ? 'focus' : ''}"></span>`}
        <span class="ri-name">${e.group ? `<span class="badge ss">${esc(e.group)}</span> ` : ''}${esc(e.title)}</span>
        <span class="ri-sum">${e.sets?.length ? setsSummary(e) : '—'}</span>
        <span class="ri-chev" aria-hidden="true">›</span>
      </button>`).join('')}
    ${session.cooldown?.length ? `<button type="button" class="row-item wc" data-open="cool"><span class="ri-dot cool"></span><span class="ri-name">${t('ed.cooldown')}</span><span class="ri-sum">${t('app.stretchesMin', { n: session.cooldown.length, a: coolMin(session.cooldown) })}</span><span class="ri-chev" aria-hidden="true">›</span></button>` : ''}`;
  dlg.innerHTML = `<form method="dialog" class="exd">
    <div class="exd-head"><div><div class="eyebrow">${esc(t('ui.plan.weekplan'))}</div><h2>${esc(session.name)}</h2></div>
      <button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button></div>
    <div class="wo-tiles">${tiles.join('')}</div>
    ${figs}
    <div>${rows}</div>
  </form>`;
  bindActivityEditor(dlg, session);
  dlg.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.open === 'ex') openExercise(session, +b.dataset.i);
    else openWarmCool(session, b.dataset.open);
  }));
  if (!dlg.dataset.bound) {
    dlg.dataset.bound = '1';
    dlg.addEventListener('click', (ev) => {
      const hit = ev.target.closest('[data-m]');
      if (!hit || ev.target.closest('[data-open]')) return;
      const key = hit.dataset.m;
      const s = state.plan?.sessions?.find((x) => x.key === planPick.key);
      if (!key || !s || !(s.muscles?.[key] > 0)) return;
      planPick.muscle = planPick.muscle === key ? null : key;
      const top = dlg.scrollTop;
      openSession(s);
      dlg.scrollTop = top;
    });
  }
  if (!dlg.open) dlg.showModal();
}
$('#sessions').addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' && ev.key !== ' ') return;
  const head = ev.target.closest('header[data-open="plan"]');
  if (!head || ev.target !== head) return;
  ev.preventDefault();
  head.click();
});
$('#sessions').addEventListener('change', async (ev) => {
  const sel = ev.target.closest('[data-when]');
  if (!sel) return;
  const card = sel.closest('.session');
  const session = state.plan?.sessions?.find((s) => s.key === card?.dataset.key);
  const day = card?.querySelector('[data-when="day"]')?.value;
  const slot = card?.querySelector('[data-when="slot"]')?.value;
  if (!session || day === '' || day == null) return;
  try {
    state.plan = (await api('POST', '/api/plan/when', { key: session.key, weekday: +day, slot: +slot })).plan;
    renderPlan();
  } catch (e) { toast(e.message, true); }
});
$('#sessions').addEventListener('click', async (ev) => {
  const card = ev.target.closest('.session'); if (!card) return;
  const session = state.plan.sessions.find((s) => s.key === card.dataset.key);
  const open = ev.target.closest('[data-open]');
  if (open) {
    if (open.dataset.open === 'plan') { openSession(session); return; }
    if (open.dataset.open === 'ex') openExercise(session, +open.dataset.i);
    else openWarmCool(session, open.dataset.open);
    return;
  }
  const btn = ev.target.closest('button[data-act]');
  if (!btn) return;
  btn.closest('details')?.removeAttribute('open');
  const act = btn.dataset.act;
  if (act === 'gym-log') { openGymLog(session); return; }
  if (act === 'gym-print') { window.open('/api/plan/gym.pdf?key=' + encodeURIComponent(session.key), '_blank', 'noopener'); return; }
  if (act === 'gym-rebuild' || act === 'gym-swap' || act === 'gym-drop') {
    const action = act === 'gym-rebuild' ? 'rebuild' : act === 'gym-swap' ? 'swap' : 'remove';
    await busy(btn, async () => {
      try { state.plan = (await api('POST', '/api/plan/gym-exercises', { key: session.key, action, index: +btn.dataset.i })).plan; renderPlan(); } catch (e) { toast(e.message, true); }
    });
    return;
  }
  if (act === 'fold') {
    const shut = card.classList.toggle('ex-shut');
    if (shut) exOpen.delete(session.key); else exOpen.add(session.key);
    btn.setAttribute('aria-expanded', shut ? 'false' : 'true');
    return;
  }
  if (act === 'view') { const d = doneOf(session); if (d) openWorkouts([d.id]); return; }
  if (act === 'coach') { coachRequest(btn, { session: session.key }); return; }
  if (act === 'remove') {
    if (!await askConfirm(t('ed.removeFromPlanConfirm', { name: session.name }))) return;
    try { state.plan = (await api('DELETE', '/api/plan/session?key=' + encodeURIComponent(session.key))).plan; renderPlan(); } catch (e) { toast(e.message, true); }
    return;
  }
  if (act === 'replace') { openSessionMaker({ replaceKey: session.key }); return; }
  if (act === 'lock' || act === 'revert') {
    if (act === 'revert' && !await askConfirm(t('ed.resetConfirm'))) return;
    const p = JSON.parse(JSON.stringify(state.plan));
    const i = p.sessions.findIndex((x) => x.key === session.key);
    if (act === 'lock') p.sessions[i].locked = !p.sessions[i].locked;
    else {
      const o = p.sessions[i].original; if (!o) return;
      const was = p.sessions[i];
      p.sessions[i] = { ...o, locked: false };
      if (was.pushedAt || was.changedAfterPush) p.sessions[i].changedAfterPush = true;
    }
    try { state.plan = (await api('PUT', '/api/plan', p)).plan; renderPlan(); toast(act === 'lock' ? (state.plan.sessions[i].locked ? t('ed.lockedToast') : t('ed.unlockedToast')) : t('ed.revertedToast')); } catch (e) { toast(e.message, true); }
    return;
  }
  if (act === 'edit') {
    openEditor(session.key, edCtx());
    return;
  }
  if (act === 'push' && !await askConfirm(t('app.alsProgrammaOpJe', { a: progName(state.plan, session) }), { okText: t('app.zetOpToestel') })) return;
  await busy(btn, async () => {
    const r = await api('POST', '/api/plan/push', { sessionKey: session.key, dryRun: act === 'dry' });
    if (act === 'dry') {
      if (r.weekPlan) { state.plan = r.weekPlan; renderPlan(); }
      const n = r.plan.exercises.length, a = r.plan.exercises.reduce((s, e) => s + e.sets.length, 0);
      toast(t(r.sorted ? 'app.controleSorted' : 'app.controleOkOefeningenSets', { n, a }));
    }
    else { toast(t('app.opJeGymMonster', { name: r.plan.name })); await load(); }
  });
});

// Vraag de AI-coach om advies: voor het hele plan, of met { session } voor één training.
function coachRequest(btn, payload = {}) {
  if (!(state.settings?.ai?.provider && state.settings.ai.provider !== 'none')) return;
  return busy(btn, async () => {
    const p = $('#coachPanel');
    p.classList.remove('hidden'); p.innerHTML = '<span class="muted">' + t('app.coachDenktNa') + '</span>';
    p.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    try { const c = await api('POST', '/api/coach', payload); if (state.meta) state.meta.coach = c; renderCoach(c); }
    catch (e) { p.innerHTML = `<span class="muted">${esc(e.message)}</span>`; throw e; }
  });
}
$('#coachBtn').addEventListener('click', (ev) => coachRequest(ev.currentTarget));

// Paneel met het advies van de AI-coach en de voorgestelde aanpassingen.
export function renderCoach(c) {
  const p = $('#coachPanel');
  if (!c) { p.classList.add('hidden'); p.innerHTML = ''; return; }
  p.classList.remove('hidden');
  // al afgehandeld: alleen een korte regel, het advies is nog terug te lezen
  if (c.done) {
    const when = new Date(c.doneAt || c.at).toLocaleString(localeOf(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    p.innerHTML = `<div class="row between wrap gap"><div class="small"><b>${t('ui.settings.aiCoach')}</b> ${t('app.op', { a: c.done === 'applied' ? t('app.adviesToegepast', { n: c.applied }) : t('app.adviesGenegeerd'), b: esc(when) })}</div>
      <button type="button" class="btn ghost small" id="coachShow">${t('app.toonAdvies')}</button></div><div class="advice hidden" id="coachText" style="margin-top:.6rem">${esc(c.advice)}</div>`;
    p.classList.add('coach-done');
    $('#coachShow').addEventListener('click', (ev) => { const t = $('#coachText'); t.classList.toggle('hidden'); ev.currentTarget.textContent = t.classList.contains('hidden') ? tx('app.toonAdvies') : tx('app.verbergAdvies'); });
    return;
  }
  p.classList.remove('coach-done');
  // voorstellen voor je eigen (bewerkte, vastgezette of zelf gemaakte) trainingen staan standaard uit: jij kiest
  const adjLine = (a) => {
    if (a.kind === 'swap' || (!a.kind && a.swapToId && !a.part)) return t('app.adj.diffSwap', { from: esc(a.title), to: esc(a.swapTitle || a.swapToId) });
    if (a.kind === 'drop') return t('app.adj.diffDrop', { title: esc(a.title) });
    if (a.kind === 'move') return t('app.adj.diffMove', { title: esc(a.title), to: esc(a.moveToName || a.moveTo) });
    if (a.kind === 'warmup' || a.kind === 'cooldown' || a.part) return t('app.adj.diffWarm', { part: esc(t('app.adj.part.' + (a.part || 'cable'))), from: esc(a.title), to: esc(a.swapTitle || a.swapToId) });
    return esc(a.title);
  };
  p.innerHTML = `<h2>${t('app.aiCoach', { a: c.sessionName ? ` · ${esc(c.sessionName)}` : '' })} <span class="muted">(${esc(c.provider)} · ${esc(c.model)})</span></h2>
    <p class="muted small">${t('app.coachReviewLead')}</p>
    <div class="advice">${esc(c.advice)}</div>
    ${c.adjustments?.some((a) => a.own) ? '<p class="muted small" style="margin:.5rem 0 0">' + t('app.voorstellenVoorJeEigen') + '</p>' : ''}
    ${c.adjustments?.length ? `<div style="margin-top:.75rem">${c.adjustments.map((a, i) => `
      <label class="adj"><input type="checkbox" data-i="${i}"${a.own ? '' : ' checked'}>
        <span><b>${esc(a.sessionName || a.session)}</b>${a.own ? ' <span class="badge custom">' + t('app.eigenOpbouw') + '</span>' : ''}: ${adjLine(a)}<br><span class="muted">${esc(a.reason || '')}</span></span></label>`).join('')}
      <div class="row gap" style="margin-top:.6rem"><button class="btn accent" id="applyBtn">${t('app.geselecteerdeToepassen')}</button><button class="btn ghost" id="dismissBtn">${t('app.negeren')}</button></div></div>` : '<p class="muted">' + t('app.geenAanpassingenVoorgesteld') + '</p><button class="btn ghost small" id="dismissBtn">' + t('pk.close') + '</button>'}`;
  $('#applyBtn')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
    const chosen = [...p.querySelectorAll('input[type=checkbox]:checked')].map((x) => c.adjustments[+x.dataset.i]);
    const r = await api('POST', '/api/coach/apply', { adjustments: chosen });
    state.plan = r.plan; state.meta.coach = r.coach; renderPlan(); renderCoach(r.coach); toast(t('app.aanpassingEnToegepast', { applied: r.applied }));
  }));
  $('#dismissBtn')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
    const r = await api('POST', '/api/coach/dismiss'); state.meta.coach = r.coach; renderCoach(r.coach);
  }));
}

// Open menu's (⋯ op een kaart en in de kop van Plan) sluiten bij een klik ernaast of met Escape.
document.addEventListener('click', (ev) => {
  document.querySelectorAll('details.s2-more[open], details.more-menu[open]').forEach((d) => { if (!d.contains(ev.target)) d.removeAttribute('open'); });
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') document.querySelectorAll('details.s2-more[open], details.more-menu[open]').forEach((d) => d.removeAttribute('open'));
});
$('#genBtn')?.addEventListener('click', () => $('#genBtn').closest('details')?.removeAttribute('open'));

// ---------- gedane sets van een sportschoolsessie bewerken ----------
// Venster met per oefening de sets (herhalingen × kg) van die dag: aanpassen, set of oefening toevoegen of weghalen.
// Begint met wat de Watch stuurde, of anders met het voorschrift. Bewaren vervangt het logboek van die dag.
export function openGymLog(session) {
  const d = doneOf(session);
  const now = new Date();
  const day = d?.date || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const catalog = new Map((state.gymCatalog || []).map((x) => [x.id, x]));
  const log = (state.gymLogs || []).find((l) => l.planKey === session.key && String(l.date || l.start || '').slice(0, 10) === day);
  // werkkopie: [{ id, title, sets: [{ reps, weight }] }]
  const cardio = (log?.exercises || []).filter((x) => CARDIO_IDS.includes(x.id)); // blijven bewaard, niet te bewerken
  let draft = log
    ? log.exercises.filter((x) => !CARDIO_IDS.includes(x.id)).map((x) => ({ id: x.id, title: catalog.get(x.id)?.name || x.id, sets: x.sets.map((s) => ({ reps: s.reps, weight: s.weight })) }))
    : (session.exercises || []).map((e) => ({ id: String(e.id), title: e.title, sets: (e.sets || []).map((s) => ({ reps: s.reps, weight: s.weight })) }));
  $('#gymLogDlg')?.remove(); // telkens een nieuw venster, zodat oude knop-handlers niet blijven hangen
  const dlg = document.createElement('dialog'); dlg.id = 'gymLogDlg'; dlg.className = 'wide-dlg'; document.body.appendChild(dlg);
  const options = () => [...catalog.values()].filter((x) => !draft.some((e) => e.id === x.id))
    .sort((a, b) => a.name.localeCompare(b.name, localeOf())).map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
  const exHtml = (e, i) => `<section class="gl-ex" data-i="${i}">
      <div class="gl-head"><b>${esc(e.title)}</b><button type="button" class="gx-btn" data-gl="del-ex" aria-label="${esc(t('gym.drop'))}" title="${esc(t('gym.drop'))}">✕</button></div>
      ${e.sets.map((s, j) => `<div class="gl-set" data-j="${j}"><span class="muted small">${esc(t('gym.pdf.set', { n: j + 1 }))}</span>
        <label class="gl-num"><input type="number" inputmode="numeric" min="0" max="199" step="1" data-f="reps" value="${esc(String(s.reps))}" aria-label="${esc(t('gym.log.reps'))}"><span class="muted small">${esc(t('gym.log.reps'))}</span></label>
        <span class="muted">×</span>
        <label class="gl-num"><input type="number" inputmode="decimal" min="0" max="999" step="0.5" data-f="weight" value="${esc(String(s.weight))}" aria-label="kg"><span class="muted small">kg</span></label>
        <button type="button" class="gx-btn" data-gl="del-set" aria-label="${esc(t('gym.drop'))}">✕</button></div>`).join('')}
      <button type="button" class="linklike small" data-gl="add-set">${esc(t('gym.log.addSet'))}</button>
    </section>`;
  const render = () => {
    dlg.innerHTML = `<form method="dialog" class="exd">
      <div class="exd-head"><div><div class="eyebrow">${esc(t('gym.log.title'))}</div><h2>${esc(session.name)} · ${esc(fmtDayShort(day))}</h2></div>
        <button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button></div>
      <p class="muted small">${esc(t('gym.log.hint'))}</p>
      <div class="gl-list">${draft.length ? draft.map(exHtml).join('') : `<p class="muted">${esc(t('gym.log.empty'))}</p>`}</div>
      <div class="row gap wrap gl-add"><select id="glAdd" aria-label="${esc(t('gym.log.add'))}">${options()}</select><button type="button" class="btn ghost" data-gl="add-ex">${esc(t('gym.log.add'))}</button></div>
      <div class="row gap end"><button value="close" class="btn ghost">${t('ed.cancel')}</button><button type="button" class="btn accent" data-gl="save">${esc(t('ed.save'))}</button></div>
    </form>`;
  };
  render();
  dlg.addEventListener('input', (ev) => {
    const inp = ev.target.closest('input[data-f]'); if (!inp) return;
    const i = +inp.closest('.gl-ex').dataset.i, j = +inp.closest('.gl-set').dataset.j;
    const v = Number(String(inp.value).replace(',', '.'));
    draft[i].sets[j][inp.dataset.f] = Number.isFinite(v) ? v : 0;
  });
  dlg.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-gl]'); if (!b) return;
    const act = b.dataset.gl;
    const i = b.closest('.gl-ex') ? +b.closest('.gl-ex').dataset.i : -1;
    if (act === 'del-ex') { draft.splice(i, 1); render(); }
    else if (act === 'del-set') { draft[i].sets.splice(+b.closest('.gl-set').dataset.j, 1); render(); }
    else if (act === 'add-set') { const last = draft[i].sets[draft[i].sets.length - 1] || { reps: 10, weight: 0 }; draft[i].sets.push({ ...last }); render(); }
    else if (act === 'add-ex') {
      const x = catalog.get($('#glAdd')?.value); if (!x) return;
      const planned = (session.exercises || []).find((e) => String(e.id) === x.id);
      draft.push({ id: x.id, title: x.name, sets: planned ? planned.sets.map((s) => ({ reps: s.reps, weight: s.weight })) : [{ reps: 10, weight: 0 }, { reps: 10, weight: 0 }, { reps: 10, weight: 0 }] });
      render();
    } else if (act === 'save') {
      await busy(b, async () => {
        try {
          const r = await api('POST', '/api/plan/gym-log', { key: session.key, date: day, exercises: [...cardio, ...draft.map((e) => ({ id: e.id, sets: e.sets.filter((s) => Number(s.reps) > 0) }))] });
          state.gymLogs = r.gymLogs; dlg.close(); toast(t('gym.log.saved')); await load();
        } catch (e) { toast(e.message, true); }
      });
    }
  });
  dlg.showModal();
}
// "vr 18 dec" voor een datum JJJJ-MM-DD.
const fmtDayShort = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(localeOf(), { weekday: 'short', day: 'numeric', month: 'short' });
