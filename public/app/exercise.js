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

// Datum als "za 28 nov", met het jaar erbij als het niet dit jaar is.
function exDay(iso) {
  const s = String(iso || '').slice(0, 10);
  const d = new Date(s + 'T12:00:00');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(d.getTime())) return s;
  const opts = { weekday: 'short', day: 'numeric', month: 'short' };
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString(localeOf(), opts).replace(/\./g, '');
}
const exNum = (n, digits = 1) => (Number(n) || 0).toLocaleString(localeOf(), { maximumFractionDigits: digits });
const repsDots = (reps) => String(reps || '').split('/').join(' · ');

// Verschil met de vorige keer van hetzelfde soort training: circuit met circuit, kracht met kracht.
export function withDelta(rows) {
  return (rows || []).map((r, i) => {
    const prev = rows.slice(i + 1).find((x) => !!x.circuit === !!r.circuit);
    return { ...r, delta: prev && prev.total > 0 ? Math.round(((r.total - prev.total) / prev.total) * 100) : null };
  });
}

function feelHtml(n) {
  if (!(n >= 1 && n <= 5)) return '<span class="muted">—</span>';
  const kind = n <= 2 ? 'easy' : n === 3 ? 'mid' : 'hard';
  return `<span class="exd-feel ${kind}"><i></i>${n} · ${esc(t('rate.' + kind))}</span>`;
}

// Balken: totaal (herhalingen × kg) per keer; lijn: gewicht per set. Oudste links, nieuwste rechts en lichter.
function historyChart(rows) {
  const pts = rows.slice(0, 8).reverse();
  if (pts.length < 2) return '';
  const W = 480, H = 92, pad = 30, top = 14;
  const bw = (W - pad) / pts.length;
  const maxT = Math.max(...pts.map((r) => r.total)) || 1;
  const maxK = Math.max(...pts.map((r) => r.kg)) || 1;
  const step = maxT > 400 ? Math.ceil(maxT / 2 / 100) * 100 : Math.ceil(maxT / 2 / 10) * 10;
  const yT = (v) => top + H - (v / (step * 2)) * H;
  const yK = (v) => top + H - (v / maxK) * (H * 0.82);
  const grid = [0, step, step * 2].map((v) => `<line x1="${pad}" x2="${W}" y1="${yT(v).toFixed(1)}" y2="${yT(v).toFixed(1)}" class="g"/><text x="${pad - 5}" y="${(yT(v) + 3).toFixed(1)}" text-anchor="end">${v}</text>`).join('');
  const bars = pts.map((r, i) => {
    const x = pad + i * bw + 4, w = Math.max(6, bw - 8), y = yT(r.total);
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${(top + H - y).toFixed(1)}" rx="3" class="${i === pts.length - 1 ? 'b now' : 'b'}"><title>${esc(exDay(r.date))}: ${exNum(r.total)} kg</title></rect>`
      + `<text x="${(x + w / 2).toFixed(1)}" y="${top + H + 14}" text-anchor="middle">${esc(exDay(r.date).replace(/^\S+\s/, ''))}</text>`;
  }).join('');
  const line = pts.map((r, i) => `${(pad + i * bw + bw / 2).toFixed(1)},${yK(r.kg).toFixed(1)}`).join(' ');
  const dots = pts.map((r, i) => {
    const x = pad + i * bw + bw / 2, y = yK(r.kg);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" class="k"/><text x="${x.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" class="kt">${exNum(r.kg)}</text>`;
  }).join('');
  return `<svg class="exd-chart" viewBox="0 0 ${W} ${top + H + 20}" role="img" aria-label="${esc(t('ex.chartAria', { n: pts.length }))}">${grid}${bars}<polyline points="${line}" class="kl"/>${dots}</svg>
    <div class="exd-legend"><span><i class="b"></i>${esc(t('ex.legendTotal'))}</span><span><i class="k"></i>${esc(t('ex.legendKg'))}</span></div>`;
}

function historyTable(rows, all) {
  const list = all ? rows : rows.slice(0, 6);
  const showRest = rows.some((r) => r.rest > 0);
  return `<table class="settable exd-hist-table"><thead><tr><th>${t('app.datum')}</th><th>${esc(t('ex.repsPerSet'))}</th><th class="num">kg</th><th class="num">${esc(t('ed.total'))}</th>
    <th class="num" title="${esc(t('ex.deltaTitle'))}">±</th><th class="num" title="${esc(t('ex.e1rmTitle'))}">${esc(t('ex.e1rm'))}</th>${showRest ? `<th class="num">${t('app.rust')}</th>` : ''}<th>${esc(t('ex.feel'))}</th></tr></thead><tbody>
    ${list.map((r) => `<tr><td>${esc(exDay(r.date))}${r.src ? `<div class="exd-src">${esc(r.src)}</div>` : ''}</td><td>${esc(repsDots(r.reps))}</td><td class="num">${exNum(r.kg)}</td><td class="num">${exNum(r.total)}</td>
      <td class="num">${r.delta == null ? '' : `<span class="${r.delta > 0 ? 'up' : r.delta < 0 ? 'down' : 'muted'}">${r.delta > 0 ? '+' : ''}${r.delta}%</span>`}</td>
      <td class="num">${r.e1rm ? exNum(r.e1rm) : ''}</td>${showRest ? `<td class="num muted">${r.rest > 0 ? esc(String(r.rest)) + ' s' : ''}</td>` : ''}<td>${feelHtml(r.rating)}</td></tr>`).join('')}
    </tbody></table>`;
}

function historyCard(id) {
  const rows = withDelta(state?.exerciseRecent?.[String(id)] || []);
  if (!rows.length) return `<section class="exd-card exd-history"><div class="exd-ct"><b>${esc(t('ex.history'))}</b></div><p class="muted small">${t('ed.noHistory')}</p></section>`;
  const more = rows.length > 6;
  return `<section class="exd-card exd-history"><div class="exd-ct"><b>${esc(t('ex.history'))}</b><span>${esc(t('ex.timesSince', { n: rows.length, date: exDay(rows[rows.length - 1].date) }))}${more ? ` · <button type="button" class="linkbtn" data-x="all">${esc(t('ex.showAll'))}</button>` : ''}</span></div>
    ${historyChart(rows)}<div data-hist>${historyTable(rows, false)}</div></section>`;
}

const MAX_SETS = 8;
const MODES = [1, 2, 3, 4, 5];
// Zelfde grenzen als de trainingseditor: herhalingen 1–30, gewicht in halve kilo's vanaf 0,5, rust 10–300 s, modus 1–5.
function cleanSet(f, v, old) {
  if (!Number.isFinite(v)) return old;
  if (f === 'reps') return Math.min(30, Math.max(1, Math.round(v)));
  if (f === 'weight') return Math.max(0.5, Math.round(v * 2) / 2);
  if (f === 'rest') return Math.min(300, Math.max(10, Math.round(v / 5) * 5));
  if (f === 'mode') return MODES.includes(Math.round(v)) ? Math.round(v) : 1;
  return old;
}
const modeOptions = (cur) => MODES.map((m) => `<option value="${m}" ${(cur || 1) === m ? 'selected' : ''}>${t('ed.mode' + m)}</option>`).join('');
const rampOf = (e) => (e.rampUp ? Math.max(0.5, Math.round(e.sets[0]?.weight || 0) / 2) : null);

function sumLine(e) {
  const ramp = rampOf(e);
  const s0 = e.sets[0] || {};
  const same = e.sets.every((x) => x.reps === s0.reps && x.weight === s0.weight && x.rest === s0.rest && (x.mode || 1) === (s0.mode || 1));
  const total = repsTimesKg([...(ramp ? [{ reps: 8, weight: ramp }] : []), ...e.sets]);
  const modes = [...new Set(e.sets.map((x) => x.mode || 1))];
  const label = same ? t('ex.summary', { sets: e.sets.length, reps: s0.reps, kg: exNum(s0.weight), rest: s0.rest }) : t('ex.setsDiffer', { n: e.sets.length });
  const mode = modes.length === 1 && modes[0] === 1 ? '' : ' · ' + modes.map((m) => t('ed.mode' + m)).join('/');
  return `<div class="exd-sumline" data-sum><span>${esc(label + mode)}</span><b>${esc(fmtLoad(total))} kg</b></div>`;
}

// Alle sets tegelijk (bovenste rij) en per set: herhalingen, kg, rust en de modus van de Gym Monster.
function setsBlock(e) {
  const ramp = rampOf(e);
  const s0 = e.sets[0] || {};
  const allMode = e.sets.every((x) => (x.mode || 1) === (s0.mode || 1)) ? (s0.mode || 1) : 0;
  return `<div class="rx exd-rx">
      <label>${t('ed.sets')}<input type="number" min="1" max="${MAX_SETS}" data-q="sets" value="${e.sets.length}"></label>
      <label>${t('ed.reps')}<input type="number" min="1" max="30" data-q="reps" value="${s0.reps}"></label>
      <label>kg<input type="number" min="0.5" step="0.5" data-q="weight" value="${s0.weight}"></label>
      <label>${t('app.rustS')}<input type="number" min="10" max="300" step="5" data-q="rest" value="${s0.rest}"></label>
      <label>${t('ed.mode')}<select data-q="mode">${allMode ? '' : `<option value="" selected>${esc(t('ex.modeMixed'))}</option>`}${modeOptions(allMode)}</select></label>
    </div>
    <div class="muted small exd-allhint">${esc(t('ex.allSetsHint'))}</div>
    ${sumLine(e)}
    ${ramp ? `<div class="small">${t('app.begintMetEenOpwarmset', { ramp })}</div>` : ''}
    <table class="settable exd-settable"><thead><tr><th>${t('ed.set')}</th><th>${t('ed.reps')}</th><th>kg</th><th>${t('app.rustS')}</th><th>${t('ed.mode')}</th><th class="num">${t('ed.total')}</th><th></th></tr></thead><tbody>
      ${ramp ? `<tr class="muted"><td>${t('ed.warmSet')}</td><td>8</td><td>${exNum(ramp)}</td><td>45</td><td>${t('ed.mode1')}</td><td class="num">${esc(fmtLoad(repsTimesKg([{ reps: 8, weight: ramp }])))}</td><td></td></tr>` : ''}
      ${e.sets.map((x, j) => `<tr><td>${j + 1}</td>
        <td><input type="number" min="1" max="30" value="${x.reps}" data-j="${j}" data-f="reps" aria-label="${t('ed.reps')} ${j + 1}"></td>
        <td><input type="number" min="0.5" step="0.5" value="${x.weight}" data-j="${j}" data-f="weight" aria-label="kg ${j + 1}"></td>
        <td><input type="number" min="10" max="300" step="5" value="${x.rest}" data-j="${j}" data-f="rest" aria-label="${t('app.rustS')} ${j + 1}"></td>
        <td><select data-j="${j}" data-f="mode" class="${(x.mode || 1) !== 1 ? 'alt' : ''}" aria-label="${t('ed.mode')} ${j + 1}">${modeOptions(x.mode)}</select></td>
        <td class="num" data-tot="${j}">${esc(fmtLoad(repsTimesKg([x])))}</td>
        <td>${e.sets.length > 1 ? `<button type="button" class="ed-x" data-s="del" data-j="${j}" aria-label="${t('ed.removeSet')} ${j + 1}">×</button>` : ''}</td></tr>`).join('')}
    </tbody></table>
    <div class="exd-setbtns">${e.sets.length < MAX_SETS ? `<button type="button" class="chip" data-s="add">${t('ed.addSet')}</button>` : ''}<button type="button" class="chip" data-s="equal">${t('ed.allEqual')}</button></div>`;
}

// ---------- detailpopup per oefening ----------
export function openExercise(session, i) {
  const e = session.exercises[i];
  const dlg = $('#exDlg');
  dlg.classList.remove('ex-wide');
  dlg.classList.add('exd-dlg');
  const muscles = Object.entries(e.muscles || {}).length ? e.muscles : null;
  const sc = {};
  // spiergroepen van deze oefening (zelfde logica als de server)
  const PM = { squat: { quads: 1, glutes: .5, adductors: .5 }, hinge: { hamstrings: 1, glutes: 1, lowerBack: .5 }, hpush: { pecs: 1, frontDelts: .5, triceps: .5 }, hpull: { lats: 1, traps: .5, rearDelts: .5, biceps: .5 }, vpull: { lats: 1, biceps: .5 }, vpush: { frontDelts: 1, sideDelts: .5, triceps: .5 }, lunge: { quads: 1, glutes: 1, adductors: .5 }, glute: { glutes: 1, hamstrings: .5 }, lat: { sideDelts: 1 }, rear: { rearDelts: 1, traps: .5 }, curl: { biceps: 1, forearms: .5 }, tri: { triceps: 1 }, core: { abs: 1 }, calf: { calves: 1 } };
  Object.assign(sc, muscles || PM[e.pattern] || {});
  const rows = state?.exerciseRecent?.[String(e.id)] || [];
  const best = state?.exerciseBest?.[String(e.id)] || null;
  const chips = Object.entries(sc).sort((a, b) => b[1] - a[1]).map(([k, w]) => `<span class="exd-chip${w >= 1 ? ' main' : ''}">${esc(MUSCLE_LABELS[k] || k)}</span>`).join('');
  const last = rows[0];
  const facts = [
    last ? t('ex.last', { date: exDay(last.date), sets: repsDots(last.reps), kg: exNum(last.kg), total: exNum(last.total) }) : (e.basis ? t('app.vorigeKeer', { a: esc(e.basis) }) : ''),
    best ? t('ex.heaviest', { reps: best.reps, kg: exNum(best.kg), date: exDay(best.date) }) : '',
    best?.e1rm ? t('ex.e1rmNow', { now: exNum(last?.e1rm ?? best.e1rm), best: exNum(best.e1rm), date: exDay(best.e1rmDate) }) : '',
  ].filter(Boolean);
  dlg.innerHTML = `<form method="dialog" class="exd">
    <div class="exd-head">
      <div class="exd-mini" aria-hidden="true">${bodyMap(sc, { height: 70, labels: false, title: '' })}</div>
      <div class="exd-title"><div class="eyebrow">${esc(session.name)} · ${esc(e.patternLabel)}${e.focus ? ' · <span class="accent-text">' + t('app.focus') + '</span>' : ''}</div><h2>${esc(e.title)}</h2>
        <div class="muted small">${t('app.doelHerhalingen', { a: esc(e.muscle || ''), b: e.type === 'compound' ? t('app.samengesteldeOefening') : 'isolatieoefening', c: e.repRange[0], d: e.repRange[1] })}</div>
        ${chips ? `<div class="exd-chips">${chips}</div>` : ''}</div>
      <button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button>
    </div>
    <div class="exd-body">
      <section class="exd-card exd-now">
        <div class="exd-ct"><b>${esc(t('ex.thisTime'))}</b><span>${esc(session.name)}</span></div>
        <div class="note ${noteClass(e.note)}"><b>${t('ed.advice')}</b> ${esc(e.note || '—')}</div>
        <div data-sets>${setsBlock(e)}</div>
        ${facts.length ? `<div class="exd-facts">${facts.map((f) => `<div>${f}</div>`).join('')}</div>` : ''}
        ${e.volumeNote ? `<div class="muted small">${esc(e.volumeNote)}</div>` : ''}
      </section>
      ${historyCard(e.id)}
    </div>
    <div class="exd-tabs" role="tablist" data-tabs>
      <button type="button" role="tab" class="exd-tab on" data-tab="how" aria-selected="true">${esc(t('ex.tab.how'))}</button>
      <button type="button" role="tab" class="exd-tab" data-tab="points" aria-selected="false" hidden>${esc(t('ex.tab.points', { n: 0 }))}</button>
      <button type="button" role="tab" class="exd-tab" data-tab="about" aria-selected="false">${esc(t('ex.tab.about'))}</button>
    </div>
    <div class="exd-panel" data-panel="how"><div class="info-body" data-info></div></div>
    <div class="exd-panel" data-panel="points" hidden></div>
    <div class="exd-panel" data-panel="about" hidden>
      <div class="exd-about"><div>${bodyMap(sc, { height: 170, title: t('app.spierenInDezeOefening') })}</div>
        <div class="small"><p>${Object.keys(sc).map((k) => esc(MUSCLE_LABELS[k] || k)).join(' · ')}</p>${e.restNote ? `<p class="muted">${esc(e.restNote)}</p>` : ''}<div data-source class="muted"></div></div></div>
    </div>
    <div class="exd-foot">
      <button type="button" class="btn ghost" data-x="avoid">${t('pk.avoid')}</button>
      <button type="button" class="btn" data-x="swap">${t('app.wisselOefening')}</button>
      <button value="close" class="btn accent">${t('app.klaar')}</button>
    </div></form>`;
  const setsBox = dlg.querySelector('[data-sets]');
  const changed = (full) => {
    e.note = 'Handmatig aangepast';
    savePlanSoon();
    if (full) { setsBox.innerHTML = setsBlock(e); return; }
    setsBox.querySelector('[data-sum]').outerHTML = sumLine(e);
    // bovenste rij bijwerken zonder de velden te vervangen (de cursor blijft staan)
    const s0 = e.sets[0];
    for (const f of ['reps', 'weight', 'rest']) { const q = setsBox.querySelector(`[data-q="${f}"]`); if (q) q.value = s0[f]; }
    const qm = setsBox.querySelector('[data-q="mode"]');
    if (qm) {
      const mixed = !e.sets.every((x) => (x.mode || 1) === (s0.mode || 1));
      let opt = qm.querySelector('option[value=""]');
      if (mixed && !opt) { opt = new Option(t('ex.modeMixed'), ''); qm.prepend(opt); }
      if (!mixed && opt) opt.remove();
      qm.value = mixed ? '' : String(s0.mode || 1);
    }
  };
  setsBox.addEventListener('change', (ev) => {
    const el = ev.target;
    const q = el.dataset.q;
    if (q) {
      const v = Number(el.value);
      if (q === 'sets') {
        const n = Math.max(1, Math.min(MAX_SETS, Math.round(v) || 1));
        while (e.sets.length < n) e.sets.push({ ...e.sets[e.sets.length - 1] });
        e.sets.length = n;
      } else e.sets.forEach((x) => { x[q] = cleanSet(q, v, x[q]); });
      changed(true);
      return;
    }
    if (el.dataset.j == null) return;
    const x = e.sets[Number(el.dataset.j)];
    if (!x) return;
    x[el.dataset.f] = cleanSet(el.dataset.f, Number(el.value), x[el.dataset.f]);
    el.value = x[el.dataset.f];
    if (el.dataset.f === 'mode') el.classList.toggle('alt', x.mode !== 1);
    const cell = setsBox.querySelector(`[data-tot="${el.dataset.j}"]`);
    if (cell) cell.textContent = fmtLoad(repsTimesKg([x]));
    changed(e.rampUp && el.dataset.j === '0' && el.dataset.f === 'weight');
  });
  setsBox.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-s]');
    if (!b) return;
    if (b.dataset.s === 'add' && e.sets.length < MAX_SETS) e.sets.push({ ...e.sets[e.sets.length - 1] });
    if (b.dataset.s === 'del' && e.sets.length > 1) e.sets.splice(Number(b.dataset.j), 1);
    if (b.dataset.s === 'equal') { const f = e.sets[0]; e.sets = e.sets.map(() => ({ ...f })); }
    changed(true);
  });
  dlg.querySelector('[data-x=all]')?.addEventListener('click', (ev) => {
    const box = dlg.querySelector('[data-hist]');
    const open = ev.currentTarget.dataset.open !== '1';
    box.innerHTML = historyTable(withDelta(rows), open);
    ev.currentTarget.dataset.open = open ? '1' : '';
    ev.currentTarget.textContent = t(open ? 'ex.showLess' : 'ex.showAll');
  });
  dlg.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    dlg.querySelectorAll('[data-tab]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
    dlg.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== b.dataset.tab; });
    if (b.dataset.tab !== 'how') dlg.querySelectorAll('video').forEach((v) => v.pause());
  }));
  fillInstructions(dlg, e);
  dlg.onclose = () => {
    dlg.querySelectorAll('video').forEach((v) => v.pause());
    dlg.classList.remove('exd-dlg');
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

// Instructies van Speediance: tekst, foto's en video, verdeeld over de tabbladen van het oefeningenvenster.
const instructionCache = new Map();
async function fillInstructions(dlg, ex) {
  const box = dlg?.querySelector('[data-info]');
  if (!box) return;
  if (!ex?.id) { box.innerHTML = `<p class="muted">${t('app.geenInstructies')}</p>`; return; }
  const hit = instructionCache.get(String(ex.id));
  if (hit) { placeInstructions(dlg, hit); return; }
  box.innerHTML = `<p class="muted">${t('pk.loading')}</p>`;
  try {
    const info = (await api('GET', '/api/exercise/info?id=' + encodeURIComponent(ex.id))).info;
    if (info) instructionCache.set(String(ex.id), info);
    if (box.isConnected) {
      if (info) placeInstructions(dlg, info);
      else box.innerHTML = `<p class="muted">${t('app.geenInstructies')}</p>`;
    }
  } catch (e) {
    if (box.isConnected) box.innerHTML = `<div class="note">${esc(e.message || t('app.geenInstructies'))}</div>`;
  }
}
function placeInstructions(dlg, info) {
  const parts = instructionParts(info);
  dlg.querySelector('[data-info]').innerHTML = parts.how || `<p class="muted">${t('app.geenInstructies')}</p>`;
  const tab = dlg.querySelector('[data-tab=points]');
  const panel = dlg.querySelector('[data-panel=points]');
  if (parts.points && tab && panel) {
    panel.innerHTML = parts.points;
    tab.textContent = t('ex.tab.points', { n: parts.count });
    tab.hidden = false;
  }
  const src = dlg.querySelector('[data-source]');
  if (src) src.innerHTML = parts.source;
}
function instructionParts(info) {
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
  let lang = info.lang || 'en';
  try { lang = new Intl.DisplayNames([localeOf()], { type: 'language' }).of(lang) || lang; } catch { /* code blijft staan */ }
  const how = media || aside ? `<div class="pk-media exd-how">${media || '<div></div>'}${aside ? `<div class="pk-aside">${aside}</div>` : '<div></div>'}</div>` : '';
  const points = kps.length || extra.length
    ? `${kps.length ? `<div class="pk-kps exd-kps">${kps.map((k) => `<figure>${k.img ? `<img src="${esc(k.img)}" alt="" loading="lazy">` : ''}<figcaption class="pk-text">${esc(k.text)}</figcaption></figure>`).join('')}</div>` : ''}
       ${extra.length ? `<div class="info-shots">${extra.map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</div>` : ''}`
    : '';
  return { how, points, count: kps.length + extra.length, source: t('pk.source', { lang }) };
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
  dlg.classList.remove('ex-wide', 'exd-dlg');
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
