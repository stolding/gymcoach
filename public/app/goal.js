// GymCoach — Tabblad Doel: streefinname, haalbaar doel, activiteitsdoelen en de grafieken.
// Deel van de app in de browser; public/app.js start alles.
import { t, localeOf } from '../i18n.js';
import { askConfirm } from '../dialogs.js';
import { $, ACT_GOAL_EASY, ACT_GOAL_IDS, ACT_GOAL_KM, GOAL, api, busy, esc, fmtDate, state, toast } from './core.js';
import { lineChart } from './charts.js';
import { actGoalName, actGoalText, fixedActId, goalsForCard, openSession, renderPlan } from './plan.js';
import { intakeTip, renderGoalTile, renderHome } from './overview.js';
import { runningMax } from './body.js';
import { goSettings } from './about.js';

// Tabblad Doel: streefinname, haalbaar doel, en de dagen daarna.
export let goalView = null;
let goalShowAll = false;
export const goalNum = (v, d = 1) => (v == null || v === '' || Number.isNaN(+v) ? '—' : (+v).toLocaleString(localeOf(), { maximumFractionDigits: d }));
export const goalInt = (v) => (v == null || v === '' || Number.isNaN(+v) ? '—' : Math.round(+v).toLocaleString(localeOf()));
export const goalSigned = (v) => { const n = Math.round(+v); return (n > 0 ? '+' : '') + n.toLocaleString(localeOf()); };

export async function loadGoal() {
  try { goalView = await api('GET', '/api/goal'); renderGoal(); }
  catch (e) { toast(e.message, true); }
}

function goalFormBody() {
  const f = $('#goalForm');
  const num = (el) => {
    const s = String(el.value || '').trim().replace(',', '.');
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  };
  const weight = num(f.weight), muscle = num(f.muscle), weeks = num(f.weeks);
  if ([weight, muscle, weeks].some((n) => Number.isNaN(n))) throw new Error(t('goal.badInput'));
  const composition = (weight != null || muscle != null || weeks != null) ? { weightDeltaKg: weight, musclePct: muscle, weeks } : null;
  if (composition && (weight == null || weeks == null)) throw new Error(t('goal.badInput'));
  const strengths = [...f.querySelectorAll('.goal-str')].map((row) => {
    const muscleKey = row.querySelector('[data-muscle]')?.value || '';
    if (!muscleKey) return null;
    const pct = num(row.querySelector('[data-pct]'));
    const months = num(row.querySelector('[data-months]'));
    if (Number.isNaN(pct) || Number.isNaN(months) || pct == null || months == null) throw new Error(t('goal.badInput'));
    return { muscle: muscleKey, pct, months };
  }).filter(Boolean);
  const steps = num(f.steps);
  if (Number.isNaN(steps)) throw new Error(t('goal.badInput'));
  const stepGoal = steps == null ? 8000 : steps;
  const activityGoals = readActivityGoals(f);
  if (!composition && !strengths.length) return { stepsOnly: true, stepGoal, activityGoals };
  return { composition, strengths: strengths.length ? strengths : null, stepGoal, activityGoals };
}

function takeGoal(v) {
  goalView = v;
  if (state?.settings) {
    if (v.alignPlan != null) state.settings.alignPlan = !!v.alignPlan;
    if (v.stepGoal != null) state.settings.stepGoal = v.stepGoal;
    if (v.activityGoals) state.settings.activityGoals = v.activityGoals;
    if (v.saved && v.outcome && v.alignPlan && v.style?.goal) {
      state.settings.goal = v.style.goal;
      const sel = $('#settingsForm')?.elements?.goal;
      if (sel) sel.value = v.style.goal;
    }
  }
  if (v.plan && state) state.plan = v.plan;
}

async function saveGoal(accept, clear) {
  const alignPlan = !!$('#goalAlign')?.checked;
  const body = clear ? { composition: null, strengths: null, accept: false, alignPlan } : { ...goalFormBody(), accept: !!accept, alignPlan };
  takeGoal(await api('PUT', '/api/goal', body));
  renderGoal();
  if (goalView.plan) renderPlan();
  if (state?.overview) renderHome();
  if (goalView.saved) toast(clear ? t('goal.cleared') : t('goal.saved'));
  if (goalView.saved && goalView.outcome && goalView.alignPlan) await offerAlignedPlan();
}

async function offerAlignedPlan() {
  const style = goalView?.style?.goal;
  if (!style) return;
  const pushed = (state.plan?.sessions || []).some((s) => s.pushedAt);
  const ok = await askConfirm(t(pushed ? 'goal.align.confirmDevice' : 'goal.align.confirm', { goal: GOAL[style] || style }), { okText: t('goal.align.rebuild') });
  if (!ok) return;
  const prev = state.plan?.dayTypes || [];
  const body = { focus: state.plan?.focus || [], wish: state.plan?.wish || '' };
  if (prev.length) body.dayTypes = prev.map((d) => (d === 'circuit' || d === 'buiten' ? d : style));
  if (Array.isArray(state.plan?.weekdays) && state.plan.weekdays.length === body.dayTypes?.length) body.weekdays = state.plan.weekdays;
  if (Array.isArray(state.plan?.slots) && state.plan.slots.length === body.dayTypes?.length) body.slots = state.plan.slots;
  state.plan = (await api('POST', '/api/plan/generate', body)).plan;
  renderPlan();
  if ($('#tab-home').classList.contains('active')) renderHome();
  toast(t('goal.align.done'));
}

function strengthRow(g, muscles) {
  const opts = [`<option value="">${esc(t('goal.form.pickMuscle'))}</option>`]
    .concat((muscles || []).map((m) => `<option value="${esc(m.key)}"${m.key === g?.muscle ? ' selected' : ''}>${esc(m.label)}</option>`));
  if (g?.muscle && !(muscles || []).some((m) => m.key === g.muscle)) opts.push(`<option value="${esc(g.muscle)}" selected>${esc(g.label || g.muscle)}</option>`);
  const hint = g?.muscle ? muscleHint(g.muscle, muscles) : '';
  return `<div class="goal-str">
      <label><span>${esc(t('goal.form.muscleGroup'))}</span><select data-muscle>${opts.join('')}</select></label>
      <label><span>${esc(t('goal.form.pct'))}</span><input data-pct type="number" step="1" min="1" max="100" inputmode="decimal" value="${g?.pct ?? ''}"></label>
      <label><span>${esc(t('goal.form.months'))}</span><input data-months type="number" step="any" min="1" max="60" inputmode="decimal" value="${g?.months ?? ''}"></label>
      <button type="button" class="btn ghost small" data-x="rm">${esc(t('goal.form.remove'))}</button>
      <p class="muted small now" data-now>${esc(hint)}</p>
    </div>`;
}

function proposalHtml(id) {
  const p = id ? goalView?.activityProposals?.[id] : null;
  if (!p) return '';
  const recent = p.recent
    ? t('goal.form.recent', { times: p.recent.times, min: p.recent.minutes, km: p.recent.km ? t('goal.form.proposalKm', { km: Number(p.recent.km).toLocaleString(localeOf()) }) : '' })
    : t('goal.form.recentNone');
  return `<b>${esc(t('goal.form.proposal'))}:</b> ${esc(actGoalText(p))} <button type="button" class="btn small ghost" data-x="use">${esc(t('goal.form.useProposal'))}</button> <span class="muted">${esc(recent)}</span>`;
}

function activityOptions(id, ids) {
  const list = ids || ACT_GOAL_IDS;
  return [`<option value="">${esc(t('goal.form.actPick'))}</option>`]
    .concat(list.map((k) => `<option value="${k}"${k === id ? ' selected' : ''}>${esc(actGoalName(k))}</option>`)).join('');
}

function activityRow(g, ids, lock) {
  const id = g?.id || '';
  const kmOn = ACT_GOAL_KM.has(id);
  return `<div class="goal-act">
      <label><span>${esc(t('goal.form.actKind'))}</span><select data-act${lock ? ' disabled' : ''}>${activityOptions(id, ids)}</select></label>
      <label><span>${esc(t('goal.form.actTimes'))}</span><input data-times type="number" min="1" max="14" step="1" inputmode="numeric" value="${g?.times ?? ''}"></label>
      <label><span>${esc(t('goal.form.actMin'))}</span><input data-min type="number" min="10" max="180" step="5" inputmode="numeric" value="${g?.minutes ?? ''}"></label>
      <label><span>${esc(t('goal.form.actKm'))}</span><input data-km type="number" min="0.1" max="500" step="0.1" inputmode="decimal" value="${g?.km ?? ''}"${kmOn ? '' : ' disabled'}></label>
      <button type="button" class="btn ghost small" data-x="rm-act">${esc(t('goal.form.remove'))}</button>
      <p class="proposal small">${proposalHtml(id)}</p>
    </div>`;
}

function syncActRow(row) {
  const id = row.querySelector('[data-act]')?.value || '';
  const km = row.querySelector('[data-km]');
  if (km) {
    const on = ACT_GOAL_KM.has(id);
    km.disabled = !on;
    if (!on) km.value = '';
  }
  const p = row.querySelector('.proposal');
  if (p) p.innerHTML = proposalHtml(id);
}

function readActivityGoals(root) {
  const rows = [...root.querySelectorAll('.goal-act')];
  if (!rows.length) return goalView?.activityGoals || [];
  const goals = [];
  for (const row of rows) {
    const id = row.querySelector('[data-act]')?.value || '';
    const times = row.querySelector('[data-times]')?.value ?? '';
    const minutes = row.querySelector('[data-min]')?.value ?? '';
    const kmEl = row.querySelector('[data-km]');
    const km = kmEl && !kmEl.disabled ? kmEl.value : '';
    if (!id && !String(times).trim() && !String(minutes).trim() && !String(km).trim()) continue;
    if (!id || !String(times).trim() || !String(minutes).trim()) throw new Error(t('goal.form.actNeed'));
    goals.push({ id, times, minutes, km });
  }
  return goals;
}

export function activityEditor(session) {
  const fixed = fixedActId(session);
  const ids = fixed ? [fixed] : ACT_GOAL_EASY;
  const known = goalsForCard(session);
  const g = (fixed && known[0]) || (!fixed && known.length === 1 ? known[0] : null);
  return `<div class="act-goal"><p class="eyebrow">${esc(t('goal.form.actHead'))}</p><p class="muted small">${esc(t('goal.form.actLead'))}</p>${activityRow(g || (fixed ? { id: fixed } : null), ids, !!fixed)}<p class="row"><button type="button" class="btn small" data-x="save-act">${esc(t('goal.form.save'))}</button></p></div>`;
}

export function bindActivityEditor(dlg, session) {
  const box = dlg.querySelector('.act-goal');
  if (!box) return;
  box.addEventListener('change', (ev) => {
    const sel = ev.target.closest('[data-act]');
    if (!sel) return;
    syncActRow(sel.closest('.goal-act'));
  });
  box.addEventListener('click', (ev) => {
    const use = ev.target.closest('[data-x=use]');
    if (!use) return;
    const row = use.closest('.goal-act');
    const p = goalView?.activityProposals?.[row.querySelector('[data-act]')?.value];
    if (!p) return;
    row.querySelector('[data-times]').value = p.times;
    row.querySelector('[data-min]').value = p.minutes;
    const km = row.querySelector('[data-km]');
    if (km && !km.disabled) km.value = p.km ?? '';
  });
  box.querySelector('[data-x=save-act]')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
    const row = box.querySelector('.goal-act');
    const id = row.querySelector('[data-act]')?.value || '';
    const times = String(row.querySelector('[data-times]')?.value || '').trim();
    const minutes = String(row.querySelector('[data-min]')?.value || '').trim();
    const kmEl = row.querySelector('[data-km]');
    const km = kmEl && !kmEl.disabled ? String(kmEl.value || '').trim() : '';
    if ((times || minutes) && (!id || !times || !minutes)) { toast(t('goal.form.actNeed'), true); return; }
    if (!id && km) { toast(t('goal.form.actNeed'), true); return; }
    const next = (goalView?.activityGoals || []).filter((g) => g.id !== id);
    if (id && times && minutes) next.push({ id, times, minutes, km });
    try {
      takeGoal(await api('PUT', '/api/goal', { activityOnly: true, activityGoals: next }));
      renderGoal();
      if (goalView.plan) renderPlan();
      const fresh = state.plan?.sessions?.find((s) => s.key === session.key) || session;
      openSession(fresh);
      toast(t('goal.saved'));
    } catch (e) { toast(e.message, true); }
  }));
}

function muscleHint(key, muscles) {
  if (!key) return '';
  const m = (muscles || goalView?.muscles || []).find((x) => x.key === key);
  if (!m?.best) return t('goal.form.muscleEmpty');
  return t(m.count === 1 ? 'goal.form.muscleNowOne' : 'goal.form.muscleNow', { n: m.count, kg: goalNum(m.best.e1rm), name: m.best.name });
}

function fillGoalForm(v) {
  const f = $('#goalForm');
  if (!f || v.blocked || f.contains(document.activeElement)) return;
  const comp = v.outcome?.composition;
  const goals = v.strengths?.length ? v.strengths : [{}];
  f.weight.value = comp ? comp.weightDeltaKg : '';
  f.muscle.value = comp?.musclePct ?? '';
  f.weeks.value = comp ? comp.weeks : '';
  const box = $('#goalStrengthRows');
  if (box) box.innerHTML = goals.map((g) => strengthRow(g.muscle ? g : null, v.muscles)).join('');
  const align = $('#goalAlign');
  if (align) align.checked = !!v.alignPlan;
  if (f.steps) f.steps.value = v.stepGoal ?? '';
  const acts = $('#goalActRows');
  if (acts) acts.innerHTML = (v.activityGoals?.length ? v.activityGoals : [{}]).map((g) => activityRow(g.id ? g : null)).join('');
}

function showGoalNow(v) {
  const el = $('#goalNow');
  if (!el) return;
  const n = v?.now || {};
  if (!(n.kg > 0)) { el.textContent = t('goal.form.nowNone'); return; }
  if (!(n.muscle > 0)) { el.textContent = t('goal.form.nowWeight', { kg: goalNum(n.kg), date: fmtDate(n.kgDate) }); return; }
  if (n.kgDate && n.kgDate === n.muscleDate) el.textContent = t('goal.form.nowSame', { kg: goalNum(n.kg), muscle: goalNum(n.muscle), date: fmtDate(n.kgDate) });
  else el.textContent = t('goal.form.nowSplit', { kg: goalNum(n.kg), kgDate: fmtDate(n.kgDate), muscle: goalNum(n.muscle), muscleDate: fmtDate(n.muscleDate) });
}


export function renderGoal() {
  const v = goalView;
  const box = $('#goalFormula');
  if (!v || !box) return;
  const c = v.calc || {};
  let html = `<h2>${esc(t('goal.formula'))}</h2>`;
  if (!c.ok) {
    html += `<p>${esc(t('goal.missing', { what: (c.missing || []).map((k) => t('goal.miss.' + k)).join(', ') }))}</p>`;
    if ((c.missing || []).some((k) => k !== 'weight')) html += `<button type="button" class="btn small ghost" id="goalSettings">${esc(t('goal.toSettings'))}</button>`;
  } else {
    html += '<table class="cmp">' + c.lines.map((line) => {
      const extra = line.key === 'active' && line.missing ? ` <span class="muted">(${esc(t('goal.activeMissing'))})</span>` : (line.floored ? ` <span class="muted">${esc(t('goal.floor'))}</span>` : '');
      const val = line.key === 'adjust' ? goalSigned(line.kcal) : goalInt(line.kcal);
      return `<tr><td>${esc(t('goal.line.' + line.key))}${extra}</td><td class="num">${val} kcal</td></tr>`;
    }).join('') + `<tr><td>${esc(t('goal.line.protein'))}</td><td class="num">${esc(t('goal.proteinLine', { g: goalInt(c.protein), per: goalNum(c.proteinPerKg), lo: goalNum(c.proteinBand[0]), hi: goalNum(c.proteinBand[1]) }))}</td></tr></table>`;
    html += `<p class="muted small">${esc(t('goal.note'))}</p>`;
    if (v.intake) {
      html += `<p>${esc(v.intake.protein != null ? t('goal.avg', { n: v.intake.days, kcal: goalInt(v.intake.kcal), protein: goalInt(v.intake.protein) }) : t('goal.avgKcal', { n: v.intake.days, kcal: goalInt(v.intake.kcal) }))}</p>`;
      if (v.intake.source) html += `<p class="muted small">${esc(t('goal.source', { name: v.intake.source }))}</p>`;
    } else html += `<p class="muted">${esc(t('goal.noIntake'))}</p>`;
  }
  box.innerHTML = html;
  $('#goalSettings')?.addEventListener('click', () => goSettings('body'));
  fillGoalForm(v);
  showGoalNow(v);
  const b = v.blocked;
  let status = '';
  if (b?.composition?.limiter === 'muscle') status += `<p class="warn-text">${esc(t('goal.blockedMuscle', { weeks: goalNum(b.composition.requestedWeeks, 0), muscle: goalNum(b.composition.maxMuscleKg), ceiling: goalNum(b.composition.ceilingKgMonth, 2), date: fmtDate(b.composition.earliest) }))}</p>`;
  else if (b?.composition) status += `<p class="warn-text">${esc(t('goal.blockedFat', { fatWeek: goalNum(b.composition.fatPerWeek, 2), date: fmtDate(b.composition.earliest) }))}</p>`;
  for (const s of (Array.isArray(b?.strength) ? b.strength : (b?.strength ? [b.strength] : []))) {
    status += `<p class="warn-text">${esc(t('goal.blockedStrength', { name: s.name || '', pct: goalNum(s.pct, 0), months: goalNum(s.requestedMonths, 0), per: s.perMonth, minMonths: goalNum(s.minMonths) }))}</p>`;
  }
  if (b?.composition?.reason === 'deadline' || (Array.isArray(b?.strength) ? b.strength.some((s) => s.reason === 'deadline') : b?.strength?.reason === 'deadline')) status += `<p><button type="button" class="btn small" data-accept="1">${esc(t('goal.useEarliest'))}</button></p>`;
  const comp = v.outcome?.composition, goals = v.strengths || [];
  if (comp) status += `<p>${esc(t('goal.summary', { weight: goalSigned(comp.weightDeltaKg), date: fmtDate(comp.endDate), muscle: goalNum(comp.muscleDeltaKg), fat: goalNum(comp.fatLossKg), adjust: goalSigned((comp.surplus || 0) - (comp.deficit || 0)) }))}</p>`;
  for (const g of goals) {
    if (g.startIndex) status += `<p>${esc(t('goal.summaryStrength', { name: g.label || g.name, from: goalNum(g.startIndex, 0), to: goalNum(g.targetIndex, 0), pct: goalNum(g.pct, 0), months: goalNum(g.months) }))}</p>`;
    else if (g.startE1rm) status += `<p>${esc(t('goal.summaryStrengthKg', { name: g.name, from: goalNum(g.startE1rm), to: goalNum(g.targetE1rm), pct: goalNum(g.pct, 0), months: goalNum(g.months) }))}</p>`;
  }
  $('#goalStatus').innerHTML = status;
  const show = !!(comp || (v.strengths || []).length);
  $('#goalCharts').classList.toggle('hidden', !show);
  if (show) { drawGoalCharts(); renderGoalTable(); }
  renderGoalTile();
}

export function drawGoalCharts() {
  const v = goalView;
  if (!v?.outcome || !$('#tab-goal').classList.contains('active')) return;
  const comp = v.outcome.composition, goals = v.strengths || [], days = v.days || [];
  $('#goalWeightCard').classList.toggle('hidden', !comp);
  $('#goalIntakeCard').classList.toggle('hidden', !comp);
  $('#goalTableCard').classList.toggle('hidden', !comp);
  if (comp) {
    const pts = days.filter((d) => d.kg != null).map((d) => ({ x: d.date, y: d.kg }));
    const series = [];
    if (pts.length) series.push({ cls: 'la', label: t('goal.legend.weight'), unit: 'kg', points: pts });
    series.push({ cls: 'lb', label: t('goal.legend.goal'), unit: 'kg', points: [{ x: comp.startDate, y: comp.startWeight }, { x: comp.endDate, y: Math.round((comp.startWeight + comp.weightDeltaKg) * 10) / 10 }] });
    lineChart($('#goalWeight'), series, { yLabel: t('goal.chart.weight') });
    const muscleGoal = !!(comp.musclePct && comp.startMuscle > 0);
    $('#goalMuscleCard').classList.toggle('hidden', !muscleGoal);
    if (muscleGoal) {
      const mp = days.filter((d) => d.muscle != null).map((d) => ({ x: d.date, y: d.muscle }));
      const ms = [];
      if (mp.length) ms.push({ cls: 'la', label: t('goal.legend.muscle'), unit: 'kg', points: mp });
      ms.push({ cls: 'lb', label: t('goal.legend.goal'), unit: 'kg', points: [{ x: comp.startDate, y: comp.startMuscle }, { x: comp.endDate, y: Math.round((comp.startMuscle + comp.muscleDeltaKg) * 10) / 10 }] });
      lineChart($('#goalMuscle'), ms, { yLabel: t('goal.chart.muscle') });
    }
    const ip = days.filter((d) => d.intake != null).map((d) => ({ x: d.date, y: d.intake }));
    const tp = days.filter((d) => d.target != null).map((d) => ({ x: d.date, y: d.target }));
    const mp = days.filter((d) => d.maintenance != null).map((d) => ({ x: d.date, y: d.maintenance }));
    const rp = days.filter((d) => d.rmr != null).map((d) => ({ x: d.date, y: d.rmr }));
    const shades = days.filter((d) => d.intake != null && d.maintenance != null)
      .map((d) => ({ x: d.date, y0: d.intake, y1: d.maintenance, cls: d.tone || null }));
    const byDate = new Map(days.map((d) => [d.date, d]));
    const is = [];
    if (rp.length) is.push({ cls: 'ld', label: t('goal.legend.bmr'), unit: 'kcal', noDots: true, points: rp });
    if (mp.length) is.push({ cls: 'lc', label: t('goal.legend.maintenance'), unit: 'kcal', noDots: true, points: mp });
    if (tp.length) is.push({ cls: 'lb', label: t('goal.legend.target'), unit: 'kcal', points: tp });
    if (ip.length) is.push({ cls: 'la', label: t('goal.legend.intake'), unit: 'kcal', points: ip });
    if (is.length) lineChart($('#goalIntake'), is, { yLabel: t('goal.chart.intake'), shades, tipNote: (x) => intakeTip(byDate.get(x)) });
    else $('#goalIntake').innerHTML = '<div class="empty">' + t('goal.noIntake') + '</div>';
  }
  const charts = $('#goalStrengthCharts');
  if (charts) {
    charts.classList.toggle('hidden', !goals.length);
    charts.innerHTML = goals.map((g, i) => `<div class="card"><h2>${esc(g.label || g.name || t('goal.chart.strength'))}</h2><div class="chart tall" id="goalStr${i}"></div><div class="legend"><span class="dot a"></span>${esc(t('goal.legend.index'))} <span class="legend-line"></span>${esc(t('goal.legend.best'))} <span class="dot b"></span>${esc(t('goal.legend.goal'))}</div></div>`).join('');
    goals.forEach((g, i) => {
      const from = g.startIndex || g.startE1rm, to = g.targetIndex || g.targetE1rm;
      const ss = [];
      if (g.startDate && from > 0 && to > 0) ss.push({ cls: 'lb', label: t('goal.legend.goal'), noDots: true, points: [{ x: g.startDate, y: from }, { x: g.endDate, y: to }] });
      if (g.series?.length) {
        ss.push({ cls: 'la', label: t('goal.legend.best'), noDots: true, points: runningMax(g.series) });
        ss.push({ cls: 'la', label: t('goal.legend.index'), dotsOnly: true, points: g.series });
      }
      if (ss.length) lineChart($('#goalStr' + i), ss, { yLabel: g.label || g.name || '', ySpan: from > 0 && to > 0 ? [from, to] : undefined });
    });
  }
}

function renderGoalTable() {
  const card = $('#goalTableCard');
  const days = goalView?.days || [];
  if (!days.length) { card.innerHTML = `<h2>${esc(t('goal.table'))}</h2><p class="muted">${esc(t('goal.emptyDays'))}</p>`; return; }
  const shown = goalShowAll ? days : days.slice(-14);
  const rows = shown.map((d) => `<tr>
    <td>${esc(fmtDate(d.date))}${d.open ? ` <span class="muted">(${esc(t('goal.open'))})</span>` : ''}</td>
    <td class="num">${goalNum(d.kg)}</td><td class="num">${goalNum(d.muscle)}</td>
    <td class="num">${goalInt(d.intake)}</td><td class="num">${goalInt(d.target)}</td><td class="num">${d.diff == null ? '—' : goalSigned(d.diff)}</td>
    <td class="num">${d.protein == null ? '—' : `${goalInt(d.protein)} g${d.proteinPerKg != null ? ' · ' + goalNum(d.proteinPerKg) + '/kg' : ''}`}</td>
    <td class="num">${goalInt(d.active)}</td></tr>`).join('');
  const more = days.length > 14 ? `<button type="button" class="btn small ghost" data-goal-more="1">${esc(goalShowAll ? t('goal.showLess') : t('goal.showAll'))}</button>` : '';
  const fiber = [...days].reverse().find((d) => d.fiber != null);
  card.innerHTML = `<div class="row between wrap gap"><h2>${esc(t('goal.table'))}</h2>${more}</div>
    <div style="overflow:auto"><table class="cmp goal-days"><thead><tr>
      <th>${esc(t('goal.col.date'))}</th><th class="num">${esc(t('goal.col.weight'))}</th><th class="num">${esc(t('goal.col.muscle'))}</th>
      <th class="num">${esc(t('goal.col.intake'))}</th><th class="num">${esc(t('goal.col.target'))}</th><th class="num">${esc(t('goal.col.diff'))}</th>
      <th class="num">${esc(t('goal.col.protein'))}</th><th class="num">${esc(t('goal.col.active'))}</th>
    </tr></thead><tbody>${rows}</tbody></table></div>` + (fiber ? `<p class="muted small">${esc(t('goal.fiber', { g: goalNum(fiber.fiber) }))}</p>` : '');
}

$('#goalForm').addEventListener('submit', (ev) => { ev.preventDefault(); busy(ev.submitter || $('#goalClear'), () => saveGoal(false)); });
$('#goalStrengthRows')?.addEventListener('click', (ev) => {
  const rm = ev.target.closest('[data-x=rm]');
  if (!rm) return;
  const box = $('#goalStrengthRows');
  if (box.querySelectorAll('.goal-str').length <= 1) {
    const row = rm.closest('.goal-str');
    row.querySelector('[data-muscle]').value = '';
    row.querySelector('[data-pct]').value = '';
    row.querySelector('[data-months]').value = '';
    row.querySelector('[data-now]').textContent = '';
    return;
  }
  rm.closest('.goal-str').remove();
});
$('#goalStrengthRows')?.addEventListener('change', (ev) => {
  const sel = ev.target.closest('[data-muscle]');
  if (!sel) return;
  const p = sel.closest('.goal-str')?.querySelector('[data-now]');
  if (p) p.textContent = muscleHint(sel.value);
});
$('#goalStrengthAdd')?.addEventListener('click', () => {
  $('#goalStrengthRows')?.insertAdjacentHTML('beforeend', strengthRow(null, goalView?.muscles || []));
});
$('#goalActRows')?.addEventListener('click', (ev) => {
  const use = ev.target.closest('[data-x=use]');
  if (use) {
    const row = use.closest('.goal-act');
    const p = goalView?.activityProposals?.[row.querySelector('[data-act]')?.value];
    if (!p) return;
    row.querySelector('[data-times]').value = p.times;
    row.querySelector('[data-min]').value = p.minutes;
    const km = row.querySelector('[data-km]');
    if (km && !km.disabled) km.value = p.km ?? '';
    return;
  }
  const rm = ev.target.closest('[data-x=rm-act]');
  if (!rm) return;
  const box = $('#goalActRows');
  if (box.querySelectorAll('.goal-act').length <= 1) {
    const row = rm.closest('.goal-act');
    row.querySelector('[data-act]').value = '';
    row.querySelector('[data-times]').value = '';
    row.querySelector('[data-min]').value = '';
    const km = row.querySelector('[data-km]');
    if (km) km.value = '';
    syncActRow(row);
    return;
  }
  rm.closest('.goal-act').remove();
});
$('#goalActRows')?.addEventListener('change', (ev) => {
  const sel = ev.target.closest('[data-act]');
  if (!sel) return;
  const id = sel.value;
  const dup = id && [...$('#goalActRows').querySelectorAll('[data-act]')].some((s) => s !== sel && s.value === id);
  if (dup) { sel.value = ''; toast(t('goal.form.actDup'), true); }
  syncActRow(sel.closest('.goal-act'));
});
$('#goalActAdd')?.addEventListener('click', () => {
  const box = $('#goalActRows');
  if (!box || box.querySelectorAll('.goal-act').length >= 8) return;
  box.insertAdjacentHTML('beforeend', activityRow(null));
});
$('#goalClear').addEventListener('click', () => busy($('#goalClear'), () => saveGoal(false, true)));
$('#goalStatus').addEventListener('click', (ev) => { const b = ev.target.closest('[data-accept]'); if (b) busy(b, () => saveGoal(true)); });
$('#goalTableCard').addEventListener('click', (ev) => { if (!ev.target.closest('[data-goal-more]')) return; goalShowAll = !goalShowAll; renderGoalTable(); });
// Zet goalView vanuit een andere module (een import is alleen-lezen).
export function setGoalView(v) { goalView = v; }
