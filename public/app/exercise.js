// GymCoach — Oefeningen: detailpopup, uitleg en beelden, warming-up en cooldown, wisselen en een nieuw plan laten maken.
// Deel van de app in de browser; public/app.js start alles.
import { bodyMap, MUSCLE_LABELS } from '../bodymap.js';
import { t, t as tx, localeOf, doseText } from '../i18n.js';
import { isTimedItem, warmRows } from '../warmedit.js';
import { askConfirm } from '../dialogs.js';
import { $, DAY_SHORT, DAY_TYPES, api, esc, pushMob, state, toast } from './core.js';
import { DAY_SLOTS, FOCUS_LABELS, FOCUS_WORDS, noteClass, openSession, renderCoach, renderPlan, savePlanSoon } from './plan.js';
import { weekdaysShort } from './review.js';

// Herhalingen × kilo, afgerond op 0,1. Zelfde rekening als repsTimesKg in lib/engine.js.
function repsTimesKg(sets) {
  const n = (sets || []).reduce((t, s) => t + (Number(s?.reps) || 0) * (Number(s?.weight) || 0), 0);
  return Math.round(n * 10) / 10;
}
const fmtLoad = (n) => String(Math.round(Number(n) * 10) / 10);

// Laatste vijf keer, compact naast het advies en "vorige keer". Zonder logs: niets extra's.
function exerciseRecentHtml(id) {
  const rows = state?.exerciseRecent?.[String(id)] || [];
  if (!rows.length) return '';
  const showRest = rows.some((r) => r.rest > 0);
  return `<aside class="exd-hist"><div class="eyebrow">${esc(t('ed.recent'))}</div>
    <table class="settable exd-hist-table"><thead><tr><th>${t('app.datum')}</th><th>${t('ed.sets')}</th><th class="num">kg</th><th class="num">${t('ed.total')}</th>${showRest ? `<th class="num">${t('app.rust')}</th>` : ''}</tr></thead><tbody>
      ${rows.map((r) => `<tr><td>${esc(r.date)}</td><td>${esc(String(r.reps))}</td><td class="num">${esc(String(r.kg))}</td><td class="num">${esc(fmtLoad(r.total))}</td>${showRest ? `<td class="num">${r.rest > 0 ? esc(String(r.rest)) + ' s' : ''}</td>` : ''}</tr>`).join('')}
    </tbody></table></aside>`;
}

// ---------- detailpopup per oefening ----------
export function openExercise(session, i) {
  const e = session.exercises[i];
  const dlg = $('#exDlg');
  dlg.classList.remove('ex-wide');
  const muscles = Object.entries(e.muscles || {}).length ? e.muscles : null;
  const sc = {};
  // spiergroepen van deze oefening (zelfde logica als de server)
  const PM = { squat: { quads: 1, glutes: .5, adductors: .5 }, hinge: { hamstrings: 1, glutes: 1, lowerBack: .5 }, hpush: { pecs: 1, frontDelts: .5, triceps: .5 }, hpull: { lats: 1, traps: .5, rearDelts: .5, biceps: .5 }, vpull: { lats: 1, biceps: .5 }, vpush: { frontDelts: 1, sideDelts: .5, triceps: .5 }, lunge: { quads: 1, glutes: 1, adductors: .5 }, glute: { glutes: 1, hamstrings: .5 }, lat: { sideDelts: 1 }, rear: { rearDelts: 1, traps: .5 }, curl: { biceps: 1, forearms: .5 }, tri: { triceps: 1 }, core: { abs: 1 }, calf: { calves: 1 } };
  Object.assign(sc, muscles || PM[e.pattern] || {});
  const ramp = e.rampUp ? Math.max(0.5, Math.round(e.sets[0]?.weight || 0) / 2) : null;
  const recent = exerciseRecentHtml(e.id);
  const planned = [...(ramp ? [{ reps: 8, weight: ramp }] : []), ...(e.sets || []).map((x) => ({ reps: x.reps, weight: x.weight }))];
  const plannedTotal = repsTimesKg(planned);
  dlg.innerHTML = `<form method="dialog" class="exd">
    <div class="exd-head">
      <div><div class="eyebrow">${esc(session.name)} · ${esc(e.patternLabel)}${e.focus ? ' · <span class="accent-text">' + t('app.focus') + '</span>' : ''}</div><h2>${esc(e.title)}</h2>
        <div class="muted small">${t('app.doelHerhalingen', { a: esc(e.muscle || ''), b: e.type === 'compound' ? t('app.samengesteldeOefening') : 'isolatieoefening', c: e.repRange[0], d: e.repRange[1] })}</div></div>
      <button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button>
    </div>
    <div class="exd-body">
      <div class="exd-map">${bodyMap(sc, { height: 170, title: t('app.spierenInDezeOefening') })}<div class="muted small" style="text-align:center">${Object.keys(sc).map((k) => esc(MUSCLE_LABELS[k] || k)).join(' · ')}</div></div>
      <div class="exd-main">
        <div class="exd-lead">
          <div class="note ${noteClass(e.note)}"><b>${t('ed.advice')}</b> ${esc(e.note || '—')}</div>
          ${recent || (e.basis ? `<div class="muted small">${t('app.vorigeKeer', { a: esc(e.basis) })}</div>` : `<div class="muted small">${t('ed.noHistory')}</div>`)}
          ${ramp ? `<div class="small">${t('app.begintMetEenOpwarmset', { ramp })}</div>` : ''}
          ${recent ? '' : (e.restNote ? `<div class="muted small">${esc(e.restNote)}</div>` : '')}${e.volumeNote ? `<div class="muted small">${esc(e.volumeNote)}</div>` : ''}
        </div>
        <div class="rx">
          <label>${t('ed.sets')}<input type="number" min="1" max="6" data-f="sets" value="${e.sets.length}"></label>
          <label>${t('ed.reps')}<input type="number" min="1" max="30" data-f="reps" value="${e.sets[0]?.reps}"></label>
          <label>kg<input type="number" min="0.5" step="0.5" data-f="weight" value="${e.sets[0]?.weight}"></label>
          <label>${t('app.rustS')}<input type="number" min="10" step="5" data-f="rest" value="${e.sets[0]?.rest}"></label>
          <div class="exd-sum"><span>${t('ed.total')}</span><b>${esc(fmtLoad(plannedTotal))} kg</b></div>
        </div>
        <table class="settable"><thead><tr><th>${t('ed.set')}</th><th class="num">${t('ed.reps')}</th><th class="num">kg</th><th class="num">${t('ed.total')}</th><th class="num">${t('app.rust')}</th></tr></thead><tbody>
          ${ramp ? `<tr class="muted"><td>${t('ed.warmSet')}</td><td class="num">8</td><td class="num">${ramp}</td><td class="num">${esc(fmtLoad(repsTimesKg([{ reps: 8, weight: ramp }])))}</td><td class="num">45 s</td></tr>` : ''}
          ${e.sets.map((x, n) => `<tr><td>${n + 1}</td><td class="num">${x.reps}</td><td class="num">${x.weight}</td><td class="num">${esc(fmtLoad(repsTimesKg([x])))}</td><td class="num">${x.rest} s</td></tr>`).join('')}
        </tbody></table>
      </div>
    </div>
    <div>
      <div class="eyebrow">${esc(t('app.instructies'))}</div>
      <div class="info-body" data-info></div>
    </div>
    <div class="row gap wrap end">
      <button type="button" class="btn ghost" data-x="avoid">${t('pk.avoid')}</button>
      <button type="button" class="btn ghost" data-x="swap">${t('app.wisselOefening')}</button>
      <button value="close" class="btn accent">${t('app.klaar')}</button>
    </div></form>`;
  dlg.querySelectorAll('input[data-f]').forEach((inp) => inp.addEventListener('change', () => {
    const f = inp.dataset.f, v = +inp.value, tmpl = e.sets[0];
    if (f === 'sets') e.sets = Array.from({ length: Math.max(1, Math.min(6, v)) }, () => ({ ...tmpl }));
    else e.sets.forEach((x) => { x[f] = v; });
    e.note = 'Handmatig aangepast';
    savePlanSoon();
    openExercise(session, i);
  }));
  fillInstructions(dlg.querySelector('[data-info]'), e);
  dlg.onclose = () => {
    dlg.querySelectorAll('video').forEach((v) => v.pause());
    if ($('#planDlg')?.open) openSession(session);
  };
  dlg.querySelector('[data-x=swap]').addEventListener('click', () => { dlg.close(); openSwap(e); });
  dlg.querySelector('[data-x=avoid]').addEventListener('click', async () => {
    if (!await askConfirm(t('app.nietMeerVoorstellen', { title: e.title }))) return;
    dlg.close();
    try { state.plan = (await api('POST', '/api/avoid', { id: e.id })).plan; renderPlan(); } catch (er) { toast(er.message, true); }
  });
  if (!dlg.open) dlg.showModal();
}
// Staande video's houden hun eigen verhouding; het kader volgt breedte en hoogte van het bestand.
document.addEventListener('loadedmetadata', (ev) => {
  const v = ev.target;
  if (!(v instanceof HTMLVideoElement) || !v.closest('.pk-media') || !(v.videoWidth > 0) || !(v.videoHeight > 0)) return;
  v.style.aspectRatio = `${v.videoWidth} / ${v.videoHeight}`;
}, true);

// Instructies van Speediance: tekst, foto's en video, in het oefeningenvenster.
const instructionCache = new Map();
async function fillInstructions(box, ex) {
  if (!box) return;
  if (!ex?.id) { box.innerHTML = `<p class="muted">${t('app.geenInstructies')}</p>`; return; }
  const hit = instructionCache.get(String(ex.id));
  if (hit) { box.innerHTML = instructionHtml(hit); return; }
  box.innerHTML = `<p class="muted">${t('pk.loading')}</p>`;
  try {
    const info = (await api('GET', '/api/exercise/info?id=' + encodeURIComponent(ex.id))).info;
    if (info) instructionCache.set(String(ex.id), info);
    if (box.isConnected) box.innerHTML = info ? instructionHtml(info) : `<p class="muted">${t('app.geenInstructies')}</p>`;
  } catch (e) {
    if (box.isConnected) box.innerHTML = `<div class="note">${esc(e.message || t('app.geenInstructies'))}</div>`;
  }
}
function instructionHtml(info) {
  const kps = (info.keyPoints || []).filter((k) => k.text || k.img);
  const used = new Set([info.img, info.poster, ...kps.map((k) => k.img)].filter(Boolean));
  const extra = (info.images || []).filter((u) => u && !used.has(u));
  const media = info.video
    ? `<video controls preload="metadata" playsinline ${info.poster || info.img ? `poster="${esc(info.poster || info.img)}"` : ''} src="${esc(info.video)}"></video>`
    : (info.img ? `<img src="${esc(info.img)}" alt="">` : '');
  const facts = [
    info.breathing ? `<div><b>${t('pk.breathing')}:</b> ${esc(info.breathing)}</div>` : '',
    info.feeling ? `<div><b>${t('pk.feeling')}:</b> ${esc(info.feeling)}</div>` : '',
    info.mistake ? `<div><b class="warn-text">${t('pk.mistake')}:</b> ${esc(info.mistake)}</div>` : '',
  ].filter(Boolean).join('');
  const steps = info.steps ? `<div class="pk-steps"><div class="eyebrow">${t('pk.steps')}</div><p class="pk-text">${esc(info.steps)}</p></div>` : '';
  const aside = `${facts ? `<div class="pk-facts">${facts}</div>` : ''}${steps}`;
  if (!media && !aside && !kps.length && !extra.length) return `<p class="muted">${t('app.geenInstructies')}</p>`;
  let lang = info.lang || 'en';
  try { lang = new Intl.DisplayNames([localeOf()], { type: 'language' }).of(lang) || lang; } catch { /* code blijft staan */ }
  return `${media || aside ? `<div class="pk-media">${media || '<div></div>'}${aside ? `<div class="pk-aside">${aside}</div>` : '<div></div>'}</div>` : ''}
    ${kps.length ? `<div><div class="eyebrow">${t('pk.keyPoints')}</div><div class="pk-kps">${kps.map((k) => `<figure>${k.img ? `<img src="${esc(k.img)}" alt="" loading="lazy">` : ''}<figcaption class="pk-text">${esc(k.text)}</figcaption></figure>`).join('')}</div></div>` : ''}
    ${extra.length ? `<div class="info-shots">${extra.map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</div>` : ''}
    <div class="muted small">${t('pk.source', { lang })}</div>`;
}

// cooldown-duur: seconden per stretch (× 2 bij "per kant") plus wisseltijd
export const coolMin = (list) => Math.max(1, Math.round((list || []).reduce((t, c) => {
  if (c.sets?.length) return t + c.sets.reduce((a, s) => a + (+s.reps || 0) + (+s.rest || 0), 0);
  const sec = +(/(\d+)\s*s\b/i.exec(c.dose || '') || [0, 30])[1];
  return t + sec * (/per (kant|been|arm)/i.test(c.dose || '') ? 2 : 1) + 10;
}, 0) / 60));
const wcDose = (item, kind) => {
  if (item.sets?.length) {
    const timed = isTimedItem(item, kind);
    const s0 = item.sets[0];
    const same = item.sets.every((s) => s.reps === s0.reps && (timed || s.weight === s0.weight));
    if (timed) return same ? `${item.sets.length} × ${s0.reps} s` : item.sets.map((s) => `${s.reps} s`).join(' · ');
    return same ? `${item.sets.length} × ${s0.reps} @ ${s0.weight} kg` : item.sets.map((s) => `${s.reps} × ${s.weight} kg`).join(' · ');
  }
  return kind === 'cable' || item.weighted ? `2 × ${item.reps} @ ${item.weight} kg` : doseText(item.dose);
};
// Venster met de warming-up of cooldown van een training.
export function openWarmCool(session, which) {
  const dlg = $('#exDlg');
  dlg.classList.remove('ex-wide');
  dlg.onclose = null;
  const bothSides = (dose) => /per (kant|been|arm)/i.test(dose || '');
  const items = which === 'warm'
    ? warmRows(session.warmup).map((r) => ({ t: r.x.title, d: wcDose(r.x, r.kind), dev: r.kind === 'cable' || pushMob(), both: !r.x.sets?.length && bothSides(r.x.dose) }))
    : (session.cooldown || []).map((c) => ({ t: c.title, d: wcDose(c, c.weighted ? 'cable' : 'cool'), dev: pushMob(), both: !c.sets?.length && bothSides(c.dose) }));
  dlg.innerHTML = `<form method="dialog" class="exd">
    <div class="exd-head"><div><div class="eyebrow">${esc(session.name)}</div><h2>${which === 'warm' ? t('app.warmingUp6Min') : t('app.cooldownMin', { a: coolMin(session.cooldown) })}</h2></div><button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button></div>
    <table class="settable"><thead><tr><th>${t('app.oefening')}</th><th>${t('app.dosering')}</th><th>${t('app.opToestel2')}</th></tr></thead><tbody>
      ${items.map((x) => `<tr><td>${esc(x.t)}</td><td>${esc(x.d)}</td><td>${x.dev ? (x.both ? t('app.ja2SetsLinks') : 'ja') : '<span class="muted">' + t('app.alleenDashboard') + '</span>'}</td></tr>`).join('')}
    </tbody></table>
    ${which === 'warm' ? '<p class="muted small">' + t('app.daarnaStartDeEerste') + '</p>' : '<p class="muted small">' + t('app.rustigAdemenNietVerend') + '</p>'}
    <div class="row end"><button value="close" class="btn accent">${t('app.klaar')}</button></div></form>`;
  dlg.showModal();
}

// Foto's en de uitvoering van een oefening, uit de catalogus. Een klik toont dit; de knop Wisselen bevestigt.
function swapDetailHtml(info, name) {
  if (!info) return `<p class="muted">${t('app.geenInstructies')}</p>`;
  const shots = [...new Set([info.img, ...(info.images || [])].filter(Boolean))].slice(0, 4);
  const imgs = shots.map((u) => `<img src="${esc(u)}" alt="${esc(name || info.title || '')}" loading="lazy">`).join('');
  const steps = info.steps ? `<div><div class="eyebrow">${t('pk.steps')}</div><p class="pk-text">${esc(info.steps)}</p></div>` : '';
  if (!imgs && !steps) return `<p class="muted">${t('app.geenInstructies')}</p>`;
  return `${imgs ? `<div class="swap-shots">${imgs}</div>` : ''}${steps}`;
}
async function loadSwapDetail(id, name, token) {
  const box = $('#swapDetail');
  const key = String(id);
  if (!box) return;
  if (instructionCache.has(key)) {
    if (token !== loadSwapDetail.token) return;
    box.innerHTML = swapDetailHtml(instructionCache.get(key), name);
    return;
  }
  box.innerHTML = `<p class="muted">${t('pk.loading')}</p>`;
  try {
    const info = (await api('GET', '/api/exercise/info?id=' + encodeURIComponent(id))).info;
    if (info) instructionCache.set(key, info);
    if (token !== loadSwapDetail.token) return;
    box.innerHTML = swapDetailHtml(info, name);
  } catch (e) {
    if (token !== loadSwapDetail.token) return;
    box.innerHTML = `<p class="muted">${esc(e.message || t('app.geenInstructies'))}</p>`;
  }
}
// Venster om een oefening te wisselen voor een andere voor dezelfde spiergroep.
async function openSwap(ex) {
  const dlg = $('#swapDlg');
  $('#swapTitle').textContent = `${ex.patternLabel}: ${ex.title}`;
  const { items } = await api('GET', '/api/alternatives?muscle=' + encodeURIComponent(ex.muscle || ''));
  const names = new Map(items.map((i) => [String(i.id), i.name]));
  const initial = names.has(String(ex.id)) ? String(ex.id) : (items[0] ? String(items[0].id) : '');
  dlg.dataset.pick = initial;
  const list = $('#swapList');
  list.innerHTML = items.map((i) => `<button type="button" role="option" data-id="${esc(String(i.id))}" aria-selected="${String(i.id) === initial ? 'true' : 'false'}" class="${String(i.id) === initial ? 'on' : ''}">${esc(i.name)}</button>`).join('');
  const mark = (id) => {
    dlg.dataset.pick = id;
    for (const btn of list.querySelectorAll('button')) {
      const on = btn.dataset.id === id;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    }
  };
  const show = (id) => {
    const token = (loadSwapDetail.token = (loadSwapDetail.token || 0) + 1);
    if (!id) { $('#swapDetail').innerHTML = ''; return; }
    loadSwapDetail(id, names.get(String(id)) || '', token);
  };
  list.onclick = (ev) => {
    const btn = ev.target.closest('button[data-id]');
    if (!btn) return;
    mark(btn.dataset.id);
    show(btn.dataset.id);
  };
  list.onpointerover = (ev) => {
    if (ev.pointerType === 'touch') return;
    const btn = ev.target.closest('button[data-id]');
    if (!btn || btn.dataset.id === list.dataset.preview) return;
    list.dataset.preview = btn.dataset.id;
    show(btn.dataset.id);
  };
  list.onpointerleave = () => {
    if (list.dataset.preview && list.dataset.preview !== dlg.dataset.pick) show(dlg.dataset.pick);
    list.dataset.preview = dlg.dataset.pick || '';
  };
  list.dataset.preview = initial;
  show(initial);
  dlg.returnValue = '';
  dlg.showModal();
  list.querySelector('button.on')?.scrollIntoView({ block: 'nearest' });
  dlg.onclose = async () => {
    loadSwapDetail.token = (loadSwapDetail.token || 0) + 1;
    if (dlg.returnValue === 'ok' || dlg.returnValue === 'reset') {
      try {
        const id = dlg.returnValue === 'reset' ? null : dlg.dataset.pick;
        state.plan = (await api('POST', '/api/swap', { pattern: ex.pattern, variant: ex.variant, id })).plan;
        renderPlan(); toast(t('app.planBijgewerkt'));
      } catch (e) { toast(e.message, true); }
    }
  };
}

// ---------- nieuw plan met voorkeuren ----------
function openGenerate() {
  const dlg = $('#genDlg');
  const cur = new Set(state.plan?.focus || []);
  const aiOn = state.settings.ai?.provider && state.settings.ai.provider !== 'none';
  dlg.innerHTML = `<form method="dialog" class="exd" id="genForm">
    <div class="exd-head"><div><div class="eyebrow">${t('app.nieuwWeekplan')}</div><h2>${t('app.hoeZietJeWeek')}</h2></div><button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button></div>
    ${(() => { const l = (state.plan?.sessions || []).filter((x) => x.locked); return l.length ? `<div class="note">${t('app.vastgezetEnBlijftStaan')} <b>${l.map((x) => esc(x.name)).join(', ')}</b>${t('app.gewichtenSchuivenMeeMet')}</div>` : ''; })()}
    <div class="eyebrow" style="margin:0">${t('app.trainingsdagen')}</div>
    <div class="presets row gap wrap">
      <button type="button" class="btn small ghost" data-pre="same">${t('app.alles', { a: esc(DAY_SHORT[state.settings.goal] || 'combinatie') })}</button>
      <button type="button" class="btn small ghost" data-pre="2k1c">${t('app.2Kracht1Cardio')}</button>
      <button type="button" class="btn small ghost" data-pre="2k1b">${t('app.2Kracht1Buiten')}</button>
      <button type="button" class="btn small ghost" data-pre="3k1b">${t('app.3Kracht1Buiten')}</button>
    </div>
    <div id="dayList" class="day-list"></div>
    <p class="muted small" style="margin:.2rem 0 0">${t('app.weekdayHint')}</p>
    <div class="row gap"><button type="button" class="btn small ghost" data-x="addday">${t('app.dag')}</button><span class="muted small" id="dayNote"></span></div>
    <div class="eyebrow" style="margin:.4rem 0 0">${t('app.focusDezeWeek')}</div>
    <div class="focus-chips">${Object.entries(FOCUS_LABELS).map(([k, l]) => `<label class="chip-check"><input type="checkbox" name="focus" value="${k}" ${cur.has(k) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
    <label>${t('app.jeWensInEigen')}
      <textarea name="wish" rows="3" placeholder="${t('app.bijvIkWilKomende')}">${esc(state.plan?.wish || '')}</textarea>
      <span class="muted small">${t('app.herkendeSpiergroepenWordenHierboven')}</span>
    </label>
    ${aiOn ? '<label class="chip-check wide"><input type="checkbox" name="coach" checked><span>' + t('app.laatDeAiCoach2') + '</span></label>' : ''}
    <label class="chip-check wide"><input type="checkbox" name="shorts" checked><span>${t('app.shortsOpt')}</span></label>
    <p class="muted small" style="margin:.2rem 0 0">${t('app.shortsHint')}</p>
    <p class="muted small">${t('app.focusgebiedenKrijgenVoorrangEen')}</p>
    <div class="row gap end">
      <button type="button" class="btn ghost" data-x="clear">${t('app.geenFocus')}</button>
      <button value="ok" class="btn accent">${t('app.maakPlan')}</button>
    </div></form>`;
  const f = dlg.querySelector('#genForm');
  // dagen: start met het vorige plan, anders met de instellingen
  let days = (state.plan?.dayTypes?.length ? [...state.plan.dayTypes] : Array.from({ length: +state.settings.daysPerWeek || 3 }, () => state.settings.goal || 'combinatie'));
  // Zelfde verdeling als lib/weekdays.js: eerste en laatste training zes dagen uit elkaar.
  const spreadDays = (n) => {
    const count = Math.min(6, Math.max(1, n));
    const used = new Set();
    const out = [];
    for (let i = 0; i < count; i++) {
      let d = count === 1 ? 0 : Math.round(i * 6 / (count - 1));
      if (d > 6) d = 6;
      while (used.has(d)) d = (d + 1) % 7;
      used.add(d);
      out.push(d);
    }
    return out.sort((a, b) => a - b);
  };
  const savedDays = Array.isArray(state.plan?.weekdays) ? state.plan.weekdays.map(Number) : [];
  const spread = spreadDays(days.length);
  let weekdays = savedDays.length === days.length
    ? savedDays.map((d, i) => (Number.isInteger(d) && d >= 0 && d <= 6 ? d : spread[i]))
    : spread;
  const savedSlots = Array.isArray(state.plan?.slots) ? state.plan.slots.map(Number) : [];
  let slots = savedSlots.length === days.length
    ? savedSlots.map((s) => (Number.isInteger(s) && s >= 0 && s < DAY_SLOTS.length ? s : 4))
    : Array(days.length).fill(4);
  const sortDays = () => {
    const rows = days.map((type, i) => ({ type, w: weekdays[i], slot: slots[i] }));
    rows.sort((a, b) => a.w - b.w || a.slot - b.slot);
    days = rows.map((r) => r.type);
    weekdays = rows.map((r) => r.w);
    slots = rows.map((r) => r.slot);
  };
  const drawDays = () => {
    const names = weekdaysShort();
    $('#dayList').innerHTML = days.map((type, i) => `<div class="day-row"><span class="day-n">${tx('app.dag2', { a: i + 1 })}</span>
      <select data-d="${i}" aria-label="${tx('app.dayTypeOf', { n: i + 1 })}">${Object.entries(DAY_TYPES).map(([k, l]) => `<option value="${k}" ${k === type ? 'selected' : ''}>${l}</option>`).join('')}</select>
      ${type === 'buiten' ? `<span class="muted small">${esc(tx('ui.stats.dezeWeek'))}</span>` : `<select data-w="${i}" class="day-wd" aria-label="${tx('app.weekdayOf', { n: i + 1 })}">${names.map((name, d) => `<option value="${d}" ${d === weekdays[i] ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select>
      <select data-s="${i}" class="day-slot" aria-label="${tx('app.slotOf', { n: i + 1 })}">${DAY_SLOTS.map((s, n) => `<option value="${n}" ${n === slots[i] ? 'selected' : ''}>${s[0]}\u2013${s[1]}</option>`).join('')}</select>`}
      <button type="button" class="btn small ghost" data-del="${i}" aria-label="${tx('app.dayRemove', { n: i + 1 })}" ${days.length <= 1 ? 'disabled' : ''}>✕</button></div>`).join('');
    const nK = days.filter((type) => !['circuit', 'buiten'].includes(type)).length;
    $('#dayNote').textContent = t('app.kracht', { nK, a: days.length - nK ? t('app.cardio', { a: days.length - nK }) : '', b: nK ? ` → ${nK === 1 ? 'full body' : nK <= 3 ? 'full body A/B' + (nK === 3 ? '/C' : '') : 'upper/lower'}` : '' });
  };
  sortDays();
  drawDays();
  $('#dayList').addEventListener('change', (ev) => {
    const kind = ev.target.closest('[data-d]');
    if (kind) { days[+kind.dataset.d] = kind.value; drawDays(); return; }
    const wd = ev.target.closest('[data-w]');
    if (wd) {
      weekdays[+wd.dataset.w] = +wd.value;
      sortDays();
      drawDays();
      return;
    }
    const sl = ev.target.closest('[data-s]');
    if (!sl) return;
    const i = +sl.dataset.s;
    let v = +sl.value;
    const taken = new Set(slots.filter((_, j) => j !== i && weekdays[j] === weekdays[i]));
    if (taken.has(v)) { const free = DAY_SLOTS.findIndex((_, n) => !taken.has(n)); if (free >= 0) v = free; }
    slots[i] = v;
    sortDays();
    drawDays();
  });
  $('#dayList').addEventListener('click', (ev) => { const b = ev.target.closest('[data-del]'); if (b && days.length > 1) { const i = +b.dataset.del; days.splice(i, 1); weekdays.splice(i, 1); slots.splice(i, 1); drawDays(); } });
  f.querySelector('[data-x=addday]').addEventListener('click', () => {
    if (days.length >= 6) return;
    days.push(days[days.length - 1] || 'combinatie');
    const used = new Set(weekdays);
    let free = 0;
    while (used.has(free) && free < 7) free++;
    weekdays.push(free < 7 ? free : weekdays[weekdays.length - 1]);
    slots.push(4);
    sortDays();
    drawDays();
  });
  f.querySelector('.presets').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-pre]'); if (!b) return;
    const k = ['spieropbouw', 'afvallen'].includes(state.settings.goal) ? state.settings.goal : 'combinatie';
    days = { same: Array.from({ length: +state.settings.daysPerWeek || 3 }, () => state.settings.goal || 'combinatie'), '2k1c': [k, 'circuit', k], '2k1b': [k, 'buiten', k], '3k1b': [k, k, 'buiten', k] }[b.dataset.pre];
    weekdays = spreadDays(days.length);
    slots = Array(days.length).fill(4);
    drawDays();
  });
  f.wish.addEventListener('input', () => {
    const t = f.wish.value.toLowerCase();
    for (const [k, words] of Object.entries(FOCUS_WORDS)) if (words.some((w) => t.includes(w))) f.querySelector(`input[value="${k}"]`).checked = true;
  });
  dlg.querySelector('[data-x=clear]').addEventListener('click', () => { f.querySelectorAll('input[name=focus]').forEach((c) => { c.checked = false; }); f.wish.value = ''; });
  dlg.returnValue = '';
  dlg.onclose = async () => {
    if (dlg.returnValue !== 'ok') return;
    const focus = [...f.querySelectorAll('input[name=focus]:checked')].map((c) => c.value);
    const btn = $('#genBtn'); btn.disabled = true;
    try {
      state.plan = (await api('POST', '/api/plan/generate', { focus, wish: f.wish.value.trim(), dayTypes: days, weekdays, slots, shorts: !!f.shorts?.checked })).plan;
      if (state.meta) state.meta.coach = null; renderCoach(null);
      renderPlan(); toast(focus.length ? t('app.planGemaaktMetFocus', { a: focus.map((x) => FOCUS_LABELS[x]).join(', ') }) : t('app.nieuwEvenwichtigPlanGemaakt'));
      if (aiOn && f.coach?.checked) $('#coachBtn').click();
    } catch (e) { toast(e.message, true); } finally { btn.disabled = false; }
  };
  dlg.showModal();
}
$('#genBtn').addEventListener('click', async () => {
  if (state.plan?.source?.includes('AI') && !await askConfirm(t('app.huidigPlanMetAi'))) return;
  openGenerate();
});
