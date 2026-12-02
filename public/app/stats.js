// GymCoach — Tabblad Voortgang: statistieken, jaaroverzicht, trainingen, kracht, spiergroepen, cardio en de extra grafieken.
// Deel van de app in de browser; public/app.js start alles.
import { t, t as tx, tmap, localeOf } from '../i18n.js';
import { askConfirm } from '../dialogs.js';
import { rememberPeriod, rememberedPeriod } from '../periodpref.js';
import { $, actColor, actLabel, api, busy, esc, fmtDate, state, toast } from './core.js';
import { barChart, comboChart, legendHtml, lineChart } from './charts.js';
import { PACE_KEY, fmt } from './overview.js';
import { PALETTE, drawExercise, loadWorkouts, n1nl } from './workouts.js';
import { bodyCompRange, bodySegRange, runningMax, setBodyCompRange, setBodySegRange } from './body.js';
import { goalNum, goalView } from './goal.js';
import { loadAnalysis, renderAnalysis, renderBigCal } from './review.js';

// ---------- statistieken ----------
export let stats = null, statDays = '84', statMetric = 'volume';
const statSort = { muscleTable: { k: 'volume', d: -1 }, exTable: { k: 'volume', d: -1 } };
const kg = (v) => (v >= 10000 ? `${(v / 1000).toLocaleString(localeOf(), { maximumFractionDigits: 1 })} t` : `${fmt(v)} kg`);

// begin van de lopende kalenderperiode (lokale tijd) als JJJJ-MM-DD
export function periodStart(kind) {
  const d = new Date(); d.setHours(12, 0, 0, 0);
  if (kind === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // maandag
  else if (kind === 'month') d.setDate(1);
  else if (kind === 'year') { d.setMonth(0); d.setDate(1); }
  else return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function periodOf(screen) {
  try { return rememberedPeriod(localStorage, state?.me?.id, screen); }
  catch { return rememberedPeriod({ getItem: () => null, setItem() {} }, '', screen); }
}
export function savePeriod(screen, value) {
  try { rememberPeriod(localStorage, state?.me?.id, screen, value); } catch {}
}
// Zet de bewaarde periode terug op elk scherm, zodra bekend is wie er ingelogd is.
export function applySavedPeriods() {
  statDays = periodOf('stats');
  const sel = $('#statRange');
  if (sel) {
    sel.value = String(statDays);
    if (!sel.value) { statDays = '84'; sel.value = '84'; }
  }
  setBodyCompRange(periodOf('bodyComp'));
  setBodySegRange(periodOf('bodySeg'));
}
// Haalt de statistieken voor de gekozen periode op.
export async function loadStats() {
  const from = periodStart(statDays);
  const q = from ? `from=${from}` : `days=${statDays}`;
  try { stats = await api('GET', '/api/stats?' + q); renderStats(); } catch (e) { toast(e.message, true); }
}
$('#statRange').addEventListener('change', (ev) => {
  statDays = ev.target.value;
  savePeriod('stats', statDays);
  loadStats();
  loadAnalysis();
});
$('#muscleMetric').addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  statMetric = b.dataset.m;
  $('#muscleMetric').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  renderMuscleBars();
});

// Maand en jaar, zonder dag. "1 augustus" hoort hier niet: de balk is de hele maand.
function monthName(x) {
  const d = new Date(String(x).slice(0, 7) + '-01T12:00:00');
  if (isNaN(d)) return String(x);
  const s = d.toLocaleDateString(localeOf(), { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
const YEAR_BAR = { minutes: ['years.minutes', 'min'], sessions: ['years.sessions', ''], volume: ['years.volume', 'kg'] };
const YEAR_LINE = { kg: ['years.weight', 'kg'], muscle: ['years.muscle', 'kg'], fat: ['years.fat', '%'] };
let yearsBar = 'minutes';
let yearsLine = 'kg';
try {
  const b = localStorage.getItem('gc-years-bar'), l = localStorage.getItem('gc-years-line');
  if (b in YEAR_BAR) yearsBar = b;
  if (l in YEAR_LINE) yearsLine = l;
} catch {}
// Gewicht of een andere lichaamslijn, en minuten, trainingen of volume als balk, over alle jaren.
function renderYears() {
  const card = $('#yearsCard');
  const months = stats.years?.months || [];
  if (!card || months.length < 2) { card?.classList.add('hidden'); return; }
  card.classList.remove('hidden');
  const bars = $('#yearsBars'), line = $('#yearsLine');
  bars?.querySelector('[data-y="volume"]')?.classList.toggle('hidden', !months.some((m) => m.volume > 0));
  for (const key of Object.keys(YEAR_LINE)) {
    const n = months.filter((m) => m[key] != null).length;
    line?.querySelector(`[data-y="${key}"]`)?.classList.toggle('hidden', n < 2);
  }
  if (bars?.querySelector(`[data-y="${yearsBar}"]`)?.classList.contains('hidden')) yearsBar = 'minutes';
  if (line?.querySelector(`[data-y="${yearsLine}"]`)?.classList.contains('hidden')) {
    yearsLine = [...(line?.querySelectorAll('button') || [])].find((b) => !b.classList.contains('hidden'))?.dataset.y || 'kg';
  }
  bars?.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.y === yearsBar));
  line?.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.y === yearsLine));
  const [barKey, barUnit] = YEAR_BAR[yearsBar] || YEAR_BAR.minutes;
  const [lineKey, lineUnit] = YEAR_LINE[yearsLine] || YEAR_LINE.kg;
  const series = months.filter((m) => m[yearsLine] != null);
  const delta = $('#yearsDelta');
  if (series.length >= 2) {
    const a = series[0], b = series[series.length - 1];
    const d = Math.round((b[yearsLine] - a[yearsLine]) * 10) / 10;
    delta.textContent = t('years.delta', { from: a[yearsLine], start: monthName(a.key), to: b[yearsLine], end: monthName(b.key), delta: (d > 0 ? '+' : '') + d, unit: lineUnit });
  } else delta.textContent = '';
  const x = months.map((m) => m.key + '-01');
  const maxM = Math.max(1, ...months.map((m) => Number(m[yearsBar]) || 0));
  comboChart($('#chartYears'), {
    x,
    stacks: [{ label: t(barKey), color: 'var(--data)', values: months.map((m) => Number(m[yearsBar]) || 0) }],
    barUnit,
    colorOf: (v) => `color-mix(in oklab, var(--data) ${Math.max(12, Math.round((v / maxM) * 100))}%, var(--surface-3))`,
    line: series.length ? { label: t(lineKey), unit: lineUnit, color: 'var(--ink)', points: series.map((m) => ({ x: m.key + '-01', y: m[yearsLine] })) } : null,
    label: t('years.title'),
    xLabel: (xx) => (xx.slice(5, 7) === '01' || xx === x[0] ? xx.slice(0, 4) : ''),
    yearMarks: true,
    tipLabel: monthName,
  });
  $('#yearsLegend').innerHTML = legendHtml([['var(--data)', t(barKey)], ['var(--ink)', t(lineKey), true]]);
}
function bindYearsPick(id, set) {
  $('#' + id)?.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b || b.classList.contains('hidden')) return;
    set(b.dataset.y);
    try { localStorage.setItem(id === 'yearsBars' ? 'gc-years-bar' : 'gc-years-line', b.dataset.y); } catch {}
    renderYears();
  });
}
bindYearsPick('yearsBars', (v) => { yearsBar = v; });
bindYearsPick('yearsLine', (v) => { yearsLine = v; });

// ---------- onderdelen van Voortgang ----------
// Eén onderdeel tegelijk zichtbaar; de keuze blijft bewaard. Grafieken meten hun breedte bij het tekenen,
// dus een onderdeel dat zichtbaar wordt, wordt opnieuw getekend uit de gegevens die er al zijn.
const SECS = ['sum', 'tr', 'kr', 'sp', 'ac'];
export let progSec = 'sum';
try { const v = localStorage.getItem('gc-prog-sec'); if (SECS.includes(v)) progSec = v; } catch {}
export function showProgSec(sec, redraw = true) {
  progSec = SECS.includes(sec) ? sec : 'sum';
  try { localStorage.setItem('gc-prog-sec', progSec); } catch {}
  document.querySelectorAll('#progSeg [data-sec]').forEach((b) => {
    const on = b.dataset.sec === progSec;
    b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
  });
  document.querySelectorAll('#tab-stats .psec').forEach((p) => { p.hidden = p.dataset.sec !== progSec; });
  if (redraw) redrawProgress();
}
// Alles op Voortgang opnieuw tekenen zonder iets op te halen (wisselen, venstergrootte, thema).
export function redrawProgress() {
  if (!state) return;
  if (stats) renderStats();
  renderAnalysis(); renderBigCal(); renderProgressCharts();
}
$('#progSeg')?.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-sec]'); if (b) showProgSec(b.dataset.sec);
});
$('#progSeg')?.addEventListener('keydown', (ev) => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) return;
  ev.preventDefault();
  const i = SECS.indexOf(progSec);
  const next = ev.key === 'Home' ? 0 : ev.key === 'End' ? SECS.length - 1 : (i + (ev.key === 'ArrowRight' ? 1 : SECS.length - 1)) % SECS.length;
  showProgSec(SECS[next]);
  $(`#progSeg [data-sec="${SECS[next]}"]`)?.focus();
});
showProgSec(progSec, false);

// Klik op een oefening in de tabel: die oefening in de grafiek erboven.
function pickExercise(tr) {
  const name = tr?.dataset.name; if (!name || !state) return;
  const i = (state.progress || []).findIndex((p) => p.name === name);
  if (i < 0) { toast(t('prog.exNoChart')); return; }
  $('#exSelect').value = String(i);
  drawExercise();
  $('#exTable').querySelectorAll('tr.sel').forEach((x) => x.classList.remove('sel'));
  tr.classList.add('sel');
  $('#exChartCard')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
}
$('#exTable').addEventListener('click', (ev) => { const tr = ev.target.closest('tbody tr[data-name]'); if (tr) pickExercise(tr); });
$('#exTable').addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' && ev.key !== ' ') return;
  const tr = ev.target.closest('tbody tr[data-name]'); if (!tr) return;
  ev.preventDefault(); pickExercise(tr);
});

// Cijfers en tabellen voor de gekozen periode.
function renderStats() {
  renderYears();
  const t = stats.totals;
  const tile = (label, val, sub = '') => `<div class="card tile"><div class="eyebrow">${label}</div><div class="big">${val}</div><div class="muted small">${sub}</div></div>`;
  const x = stats.extra || {};
  const n1 = (v) => (Math.round(v * 10) / 10).toLocaleString(localeOf());
  const KIND_NL = tmap({ program: '§app.kind.program', course: '§app.kind.course', free: '§app.kind.free', custom: '§app.kind.custom', overig: '§app.kind.overig' });
  const kindTxt = Object.entries(x.kinds || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${v} ${KIND_NL[k] || k}`).join(' · ');
  const vol = t.volume || x.summaryVolume || 0;
  $('#statTotals').innerHTML =
    // activiteit
    tile(tx('tp.title'), t.workouts, kindTxt || tx('app.metSetdata', { programSessions: t.programSessions })) +
    tile(tx('app.perWeek2'), n1(x.perWeek || 0), x.firstDate ? tx('app.sinds', { a: esc(fmtDate(x.firstDate)) }) : '') +
    tile(tx('app.trainingstijd'), `${Math.floor(t.minutes / 60)}<small>${tx('app.hUnit')}</small> ${t.minutes % 60}<small>m</small>`, tx('app.gemMinPerTraining', { a: x.avgMinutes || 0 })) +
    tile(tx('sum.calories'), fmt(t.calories), tx('app.gemKcalPerTraining', { a: fmt(x.avgKcal || 0) })) +
    tile(tx('app.weekreeks'), `${x.streak || 0}<small> ${tx('app.wk')}</small>`, tx('app.langsteWeken', { a: x.longestStreak || 0 })) +
    tile(tx('app.favorieteDag'), x.favDay ? esc(x.favDay.day.charAt(0).toUpperCase() + x.favDay.day.slice(1)) : '—', x.favDay ? tx('app.actieveDagen', { n: x.favDay.n, activeDays: x.activeDays }) : '') +
    // kracht en volume
    tile(tx('app.totaalVolume'), kg(vol), t.volume ? tx('app.gemPerTraining', { a: kg(t.avgVolume) }) : vol ? tx('app.volgensSpeediance') : '') +
    tile(tx('ed.sets'), fmt(t.sets), t.sets ? tx('app.perTrainingHerh', { a: n1(x.setsPerWorkout), b: fmt(t.reps) }) : `${fmt(t.reps)} herhalingen`) +
    tile(tx('app.herhalingenPerSet'), t.sets ? n1(x.repsPerSet) : '—', t.reps ? tx('app.gemKgPerHerhaling', { a: n1(x.avgLoad) }) : '') +
    tile(tx('ui.leg.heaviest'), t.heaviest ? `${t.heaviest.weight}<small> kg</small>` : '—', t.heaviest ? `${esc(t.heaviest.name)} · ${t.heaviest.reps}×` : '') +
    tile(tx('ui.analysis.records'), fmt(x.prs || 0), x.bestProgress ? tx('app.besteGroei', { a: esc(x.bestProgress.name), b: x.bestProgress.pct > 0 ? '+' : '', c: n1(x.bestProgress.pct) }) : tx('app.nieuwGeschat1rm')) +
    tile(tx('app.spiergroepen'), stats.muscles.filter((m) => m.sets).length, tx('app.oefeningen', { count: stats.exercises.length }));
  renderCardio();
  renderStatsExtra();
  $('#statNote').innerHTML = x.missingDetails ? `<div class="note">${tx('app.vanTrainingInDeze', { n: x.missingDetails })}</div>` : '';
  renderMuscleBars();

  // weekmatrix
  const wk = stats.weekKeys;
  $('#weekMatrix').innerHTML = stats.muscles.length ? `<thead><tr><th>${tx('pk.muscle')}</th>${wk.map((w) => `<th class="num">${tx('app.wk2', { a: +w.slice(-2) })}</th>`).join('')}</tr></thead><tbody>${stats.muscles.map((m) => `<tr><td>${esc(m.label)}</td>${wk.map((w) => {
    const v = m.weekly[w] || 0, c = v === 0 ? 'z' : v < 6 ? 'lo' : v <= 12 ? 'ok' : 'hi';
    return `<td class="num mx ${c}">${v || '·'}</td>`;
  }).join('')}</tr>`).join('')}</tbody>` : '<tbody><tr><td class="empty">' + tx('app.nogGeenData') + '</td></tr></tbody>';

  renderSortable('muscleTable', stats.muscles, [
    ['label', tx('pk.muscle')], ['sessions', tx('tp.title'), 'n'], ['exercises', tx('ed.exercises'), 'n'], ['sets', tx('ed.sets'), 'n'], ['setsPerWeek', tx('app.col.setsWeek'), 'n'],
    ['reps', tx('ed.reps'), 'n'], ['volume', tx('ed.volume'), 'kg'], ['maxWeight', tx('sum.col.heaviest'), 'w'], ['bestE1rm', tx('app.col.best1rm'), 'w'], ['lastDate', tx('app.col.last')],
  ]);
  renderSortable('exTable', stats.exercises, [
    ['name', tx('app.oefening')], ['muscle', tx('pk.muscle')], ['sessions', tx('app.keer'), 'n'], ['sets', tx('ed.sets'), 'n'], ['reps', tx('ed.reps'), 'n'],
    ['volume', tx('ed.volume'), 'kg'], ['maxWeight', tx('sum.col.heaviest'), 'w'], ['bestE1rm', tx('app.col.best1rm'), 'w'], ['progressPct', tx('app.col.progress'), 'pct'], ['lastDate', tx('app.col.last')],
  ]);
}

// Balken met sets per spiergroep (klik voor details).
function renderMuscleBars() {
  const list = [...stats.muscles].filter((m) => m[statMetric] > 0).sort((a, b) => b[statMetric] - a[statMetric]);
  const max = Math.max(1, ...list.map((m) => m[statMetric]));
  const total = list.reduce((a, m) => a + m[statMetric], 0) || 1;
  $('#muscleBars').innerHTML = list.length ? list.map((m) => `
    <div class="hbar"><div class="hl">${esc(m.label)}</div>
      <div class="ht"><div class="hf" style="width:${(m[statMetric] / max) * 100}%"></div></div>
      <div class="hv">${statMetric === 'volume' ? kg(m.volume) : fmt(m[statMetric])}<span class="muted"> · ${Math.round((m[statMetric] / total) * 100)}%</span></div></div>`).join('')
    : '<div class="empty">' + t('app.nogGeenTrainingenMet') + '</div>';
}

// Sorteerbare tabel.
function renderSortable(id, rows, cols) {
  const st = statSort[id];
  const sorted = [...rows].sort((a, b) => {
    const x = a[st.k], y = b[st.k];
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''))) * st.d;
  });
  const cell = (r, [k, , t]) => {
    const v = r[k];
    if (t === 'kg') return `<td class="num">${kg(v)}</td>`;
    if (t === 'w') return `<td class="num">${v || '—'}${v ? ' kg' : ''}</td>`;
    if (t === 'pct') return `<td class="num ${v > 0 ? 'up' : v < 0 ? 'down' : ''}">${v > 0 ? '+' : ''}${v}%</td>`;
    if (t === 'n') return `<td class="num">${fmt(v)}</td>`;
    return `<td>${esc(v ?? '—')}</td>`;
  };
  $('#' + id).innerHTML = `<thead><tr>${cols.map(([k, l, t]) => `<th data-k="${k}" class="${t ? 'num' : ''} ${st.k === k ? 'sorted' : ''}">${l}${st.k === k ? (st.d < 0 ? ' ▾' : ' ▴') : ''}</th>`).join('')}</tr></thead>
    <tbody>${sorted.length ? sorted.map((r) => `<tr${id === 'exTable' ? ` class="click" tabindex="0" data-name="${esc(r.name)}"` : ''}>${cols.map((c) => cell(r, c)).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length}" class="empty">${t('app.nogGeenData')}</td></tr>`}</tbody>`;
  $('#' + id).querySelector('thead').onclick = (ev) => {
    const k = ev.target.closest('th')?.dataset.k; if (!k) return;
    st.d = st.k === k ? -st.d : -1; st.k = k;
    renderSortable(id, rows, cols);
  };
}

// ---------- voortgang ----------
function trackNum(v, unit) {
  if (!(v > 0)) return '—';
  const digits = unit === 'kg' || Math.abs(v - Math.round(v)) >= 0.05 ? 1 : 0;
  const body = goalNum(v, digits);
  return unit === 'kg' ? `${body} kg` : body;
}
function trackPlace(row) {
  const bits = [];
  if (row.week > 0 && row.weeks > 0) bits.push(t('ui.progress.weekOf', { week: row.week, weeks: row.weeks }));
  if (row.pct != null) bits.push(t('ui.progress.pctOf', { pct: goalNum(row.pct, 1) }));
  if (row.startDate && row.endDate) bits.push(t('ui.progress.span', { from: fmtDate(row.startDate), to: fmtDate(row.endDate) }));
  return bits.join(' · ');
}
function renderProgressGoals() {
  const box = $('#progressGoals');
  if (!box) return;
  const rows = (goalView?.tracks || []).filter((row) => row.kind === 'weight' || row.kind === 'muscle' || row.name);
  if (!rows.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="progress-goals">${rows.map((row, i) => {
    const name = row.kind === 'weight' ? t('goal.legend.weight') : row.kind === 'muscle' ? t('goal.legend.muscle') : (row.name || '');
    if (!name) return '';
    const paceCls = row.state === 'behind' ? 'down' : row.state === 'on' || row.state === 'ahead' ? 'up' : 'muted';
    const place = trackPlace(row);
    const cell = (key, v) => `<div><div class="eyebrow">${esc(t(key))}</div><div class="mid">${esc(trackNum(v, row.unit))}</div></div>`;
    const chart = row.line?.length === 2;
    const index = row.kind === 'strength' && row.unit !== 'kg';
    return `<article class="card goal-track">
      <div class="row between wrap gap"><h2>${esc(name)}</h2><div class="track-status ${paceCls}">${esc(t(PACE_KEY[row.state] || 'goal.tile.paceWait'))}</div></div>
      ${place ? `<p class="muted small" style="margin:.35rem 0 0">${esc(place)}</p>` : ''}
      <div class="track-nums">${cell('ui.progress.start', row.start)}${cell(index ? 'goal.legend.best' : 'ui.progress.now', row.now)}${cell('ui.progress.target', row.target)}</div>
      ${index ? `<p class="muted small" style="margin:.45rem 0 0">${esc(t('goal.legend.index'))}</p>` : ''}
      ${chart ? `<div class="chart" id="goalChart${i}"></div><div class="legend">${index ? `<span class="dot a"></span>${esc(t('goal.legend.index'))} <span class="legend-line"></span>${esc(t('goal.legend.best'))} ` : `<span class="dot a"></span>${esc(name)} `}<span class="dot b"></span>${esc(t('ui.progress.goalLine'))}</div>` : ''}
    </article>`;
  }).join('')}</div>`;
  rows.forEach((row, i) => {
    const el = document.getElementById('goalChart' + i);
    if (!el || row.line?.length !== 2) return;
    const name = row.kind === 'weight' ? t('goal.legend.weight') : row.kind === 'muscle' ? t('goal.legend.muscle') : (row.name || '');
    const unit = row.unit === 'kg' ? 'kg' : '';
    const index = row.kind === 'strength' && row.unit !== 'kg';
    const measured = row.points || [];
    const series = [{ cls: 'lb', label: t('ui.progress.goalLine'), unit, noDots: true, points: row.line }];
    if (index && measured.length) {
      series.push({ cls: 'la', label: t('goal.legend.best'), unit, noDots: true, points: runningMax(measured) });
      series.push({ cls: 'la', label: t('goal.legend.index'), unit, dotsOnly: true, points: measured });
    } else if (measured.length) series.push({ cls: 'la', label: name, unit, points: measured });
    lineChart(el, series, { yLabel: name, yUnit: unit, spanDates: true, ySpan: index ? [row.line[0].y, row.line[1].y] : undefined });
  });
}
// Weekgrafieken en de grafiek per oefening (zonder iets op te halen).
function renderProgressCharts() {
  if (!state) return;
  const weeks = state.weekly || [];
  barChart($('#chartSessions'), weeks.map((w) => ({ x: w.week, y: w.sessions })), { unit: '×' });
  barChart($('#chartVolume'), weeks.map((w) => ({ x: w.week, y: Math.round(w.volume) })), { unit: 'kg' });
  barChart($('#chartMinutes'), weeks.map((w) => ({ x: w.week, y: Math.round(w.minutes || 0) })), { unit: 'min' });
  const sel = $('#exSelect');
  if (!sel.options.length || sel.dataset.n !== String(state.progress.length)) {
    sel.innerHTML = state.progress.length ? state.progress.map((p, i) => `<option value="${i}">${esc(p.name)} (${p.points.length}×)</option>`).join('') : '<option>' + t('app.nogGeenOefeningen') + '</option>';
    sel.dataset.n = state.progress.length;
  }
  drawExercise();
}
export function renderProgress() {
  renderProgressCharts();
  loadWorkouts();
}

// ---------- cardio en activiteit (Apple Health) ----------
function renderCardio() {
  const c = stats.cardio, box = $('#cardioCard');
  if (!c || (!c.count && !c.avgSteps)) {
    box.classList.toggle('hidden', !!(state.activities || []).length);
    box.innerHTML = '<h2>' + tx('app.cardioEnActiviteit') + '</h2><div class="empty">' + tx('app.geenActiviteitenUitApple') + '</div>';
    return;
  }
  box.classList.remove('hidden');
  const n1 = (v) => (Math.round(v * 10) / 10).toLocaleString(localeOf());
  const ct = (l, v, sub = '') => `<div class="ctile static"><div class="eyebrow">${l}</div><div class="mid">${v}</div><div class="small muted">${sub}</div></div>`;
  box.innerHTML = `<div class="row between wrap gap"><h2>${tx('app.cardioEnActiviteit')}</h2><span class="muted small">${tx('app.uitAppleHealthGym')}</span></div>
    <div class="ctiles">
      ${ct(tx('app.c.acts'), c.count, tx('app.c.actsSub', { h: Math.floor(c.minutes / 60), m: c.minutes % 60 }))}
      ${ct(tx('app.c.activeWeek'), `${c.minutesPerWeek}<small> min</small>`, tx('app.c.activeWeekSub'))}
      ${ct(tx('app.afstand'), `${n1(c.km)}<small> km</small>`, tx('app.c.distSub'))}
      ${ct(tx('sum.calories'), fmt(c.kcal), tx('app.c.kcalSub'))}
      ${c.avgSteps != null ? ct(tx('app.c.steps'), fmt(c.avgSteps), tx('app.c.stepsSub', { n: c.stepDays })) : ''}
    </div>
    <div class="tablewrap" style="margin-top:.8rem"><table><thead><tr><th>${tx('app.soort')}</th><th class="num">${tx('app.keer')}</th><th class="num">${tx('app.tijd')}</th><th class="num">${tx('app.afstand')}</th><th class="num">${tx('app.langste')}</th><th class="num">kcal</th><th class="num">${tx('app.gemHartslag')}</th></tr></thead><tbody>
      ${c.types.map((x) => `<tr><td><span class="segdot" style="background:${actColor(x.type)}"></span>${esc(actLabel(x.type))}</td><td class="num">${x.count}</td><td class="num">${Math.floor(x.minutes / 60)}${tx('app.hUnit')} ${x.minutes % 60}m</td><td class="num">${x.km ? n1(x.km) + ' km' : '—'}</td><td class="num">${x.longestKm ? n1(x.longestKm) + ' km' : '—'}</td><td class="num">${x.kcal ? fmt(x.kcal) : '—'}</td><td class="num">${x.hrAvg ? x.hrAvg + ' bpm' : '—'}</td></tr>`).join('')}
    </tbody></table></div>`;
}

// ---------- Apple Health koppelen (instellingen) ----------
export async function loadHealth(newLink) {
  const box = $('#healthCard');
  let st;
  try { st = await api('GET', '/api/health/status'); } catch (e) { box.innerHTML = `<h2>${t('ui.settings.appleHealth')}</h2><div class="empty">${esc(e.message)}</div>`; return; }
  const when = (x) => x ? new Date(x).toLocaleString(localeOf(), { dateStyle: 'medium', timeStyle: 'short' }) : '—';
  box.innerHTML = `<h2>${t('ui.settings.appleHealth')} <span class="muted small">${t('app.viaDeAppGymcoach')}</span></h2>
    <p class="muted small" style="margin-top:-.3rem">${t('app.wandelenFietsenEnAndere')}</p>
    <div class="row between wrap gap"><div>${st.linked ? `<span class="badge ok">${t('app.gekoppeld')}</span> <span class="muted small">${t('app.sleutelLaatsteZendingActiviteiten', { a: esc(st.tokenHint || ''), b: esc(when(st.lastPush)), c: st.lastCounts ? t('app.activiteitenDagen', { activities: st.lastCounts.activities, days: st.lastCounts.days }) : '', activities: st.activities })}</span>` : '<span class="muted small">' + t('app.nogNietGekoppeld') + '</span>'}</div>
      <div class="row gap">${st.linked ? '<button class="btn small ghost" id="hNew">' + t('app.nieuweSleutel') + '</button><button class="btn small ghost" id="hOff">' + t('app.ontkoppelen') + '</button>' : '<button class="btn small accent" id="hNew">' + t('app.koppelsleutelMaken') + '</button>'}</div></div>
    ${newLink ? `<div class="note" style="border-left-color:var(--ok)"><b>${t('app.bewaarDitNu')}</b> ${t('app.deSleutelWordtMaar')}
      <div class="kv"><span>${t('app.url')}</span><code id="hUrl">${esc(newLink.url)}</code><button class="btn small ghost" data-copy="hUrl">${t('ui.setWithings.kopieer')}</button></div>
      <div class="kv"><span>${t('app.header')}</span><code id="hHdr">${t('app.authorizationBearer', { a: esc(newLink.token) })}</code><button class="btn small ghost" data-copy="hTok">${t('app.kopieerSleutel')}</button><code id="hTok" class="hidden">${t('app.bearer', { a: esc(newLink.token) })}</code></div></div>` : ''}
    <details class="howto"><summary>${t('app.zoStelJeDe')}</summary><ol class="small">
      <li>${t('app.installeer')} <b>${t('app.gymcoachSync')}</b> ${t('app.viaTestflightEnOpen')}</li>
      <li>${t('app.vulHetAdresIn')} <code>${t('app.http1921681')}</code>${t('app.enDeKoppelsleutelHierboven')}</li>
      <li>${t('app.tikOp')} <b>${t('app.testVerbinding')}</b>${t('app.staDeToegangTot')} <b>${t('app.volledigeHistorieVersturen')}</b>.</li>
      <li>${t('app.daarnaGaanNieuweWorkouts')}</li>
    </ol></details>
    <details class="howto"><summary>${t('app.ofHealthAutoExport')}</summary><ol class="small">
      <li>${t('app.installeer')} <b>${t('app.healthAutoExportJson')}</b> ${t('app.opJeIphoneVoor')}</li>
      <li>${t('app.gaNaar')} <b>${t('app.automationsNieuweAutomatiseringRest')}</b>.</li>
      <li><b>${t('app.url')}</b>${t('app.deUrlHierbovenVoeg')} <b>${t('app.headers')}</b> ${t('app.toeSleutel')} <code>${t('app.authorization')}</code>${t('app.waarde')} <code>${t('app.bearer2')}</code> ${t('app.jeSleutel')}</li>
      <li><b>${t('app.dataType')}</b>${t('app.workoutsMaakEventueelEen')} <i>${t('app.stepCount')}</i>, <i>${t('app.activeEnergy')}</i>, <i>${t('app.walkingRunningDistance')}</i>, <i>Resting Heart Rate</i>, <i>Heart Rate Variability</i> ${t('app.en')} <i>VO2 Max</i>, <i>${t('app.dietaryEnergy')}</i>, <i>${t('app.dietaryProtein')}</i>, <i>${t('app.dietaryCarbs')}</i>, <i>${t('app.dietaryFat')}</i> ${t('app.en')} <i>${t('app.dietaryFiber')}</i>.</li>
      <li><b>${t('app.exportFormat')}</b>${t('app.json')} <b>${t('app.dateRange')}</b>${t('app.laatste7Dagen')} <b>${t('app.aggregation')}</b> ${t('app.bijMetricsPerDag')}</li>
      <li>${t('app.kiesEenIntervalBijv')} <b>${t('app.manualExport')}</b> ${t('app.omHetMeteenTe')}</li>
      <li>${t('app.jeOudeHistorieDoe')}</li>
    </ol><p class="muted small">${t('app.jeIphoneMoetDe')}</p></details>`;
  $('#hNew').addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
    if (st.linked && !await askConfirm(t('app.eenNieuweSleutelMaken'))) return;
    loadHealth(await api('POST', '/api/health/token'));
  }));
  $('#hOff')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
    if (!await askConfirm(t('app.appleHealthOntkoppelenOpgeslagen'))) return;
    await api('DELETE', '/api/health/token'); loadHealth();
  }));
  box.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    const txt = $('#' + b.dataset.copy).textContent;
    try { await navigator.clipboard.writeText(txt); toast(t('app.gekopieerd')); } catch { toast(txt); }
  }));
}

// ---------- statistieken: balans, kracht, spiermassa, cardio ----------
let strengthOn = null;
// Extra statistieken: krachtindex, balans, spiermassa tegen volume, cardio en stappen.
function renderStatsExtra() {
  const s = stats;
  // balans
  const b = s.balance || {};
  const balRow = (l1, v1, l2, v2, ideal) => {
    const t = v1 + v2; if (!t) return '';
    const p = Math.round((v1 / t) * 100), ratio = v2 ? v1 / v2 : null;
    return `<div class="bal"><div class="row between small"><span><b>${l1}</b> ${tx('app.sets2', { a: fmt(v1) })}</span><span>${ratio ? `${tx('app.verhouding')} <b>1 : ${n1nl(v2 / v1)}</b>` : ''}</span><span>${tx('app.sets2', { a: fmt(v2) })} <b>${l2}</b></span></div>
      <div class="balbar"><span style="width:${p}%"></span><i style="left:${ideal}%"></i></div></div>`;
  };
  const bp = b.push + b.pull ? b.pull / Math.max(1, b.push) : null, bu = b.upper + b.lower ? b.upper / Math.max(1, b.lower) : null;
  const tips = [];
  if (bp != null && b.push && bp > 1.6) tips.push(t('app.jeDoetVeelMeer'));
  if (bp != null && bp < 0.8) tips.push(t('app.jeDuwtMeerDan'));
  if (bu != null && bu > 2.2) tips.push(t('app.jeBenenKrijgenRelatief'));
  if (bu != null && bu < 0.6) tips.push(t('app.jeBovenlichaamKrijgtRelatief'));
  $('#balanceCard').innerHTML = `<h2>${t('app.balans2')}</h2><p class="muted" style="margin-top:-.4rem">${t('app.werksetsInDeGekozen')}</p>
    ${balRow(t('app.duwen'), b.push || 0, t('app.trekken'), b.pull || 0, 45) || '<div class="empty">' + t('app.nogGeenData') + '</div>'}${balRow(t('app.boven'), b.upper || 0, t('app.onder'), b.lower || 0, 50)}
    ${tips.length ? `<div class="note small">${tips.map(esc).join('<br>')}</div>` : (b.push || b.upper ? '<p class="small up" style="margin:.4rem 0 0">' + t('app.mooiInBalans') + '</p>' : '')}`;

  // krachtindex per spiergroep
  const ser = s.strength || [];
  if (!strengthOn || !ser.some((x) => strengthOn.has(x.key))) strengthOn = new Set(ser.slice(0, 4).map((x) => x.key));
  const col = (k) => PALETTE[ser.findIndex((x) => x.key === k) % PALETTE.length];
  $('#strengthChips').innerHTML = ser.map((x) => `<button data-k="${esc(x.key)}" class="${strengthOn.has(x.key) ? 'on' : ''}"><i style="background:${col(x.key)}"></i>${esc(x.label)} <span class="${x.change > 0 ? 'up' : x.change < 0 ? 'down' : 'muted'}">${x.change > 0 ? '+' : ''}${n1nl(x.change)}%</span></button>`).join('');
  lineChart($('#chartStrength'), ser.filter((x) => strengthOn.has(x.key)).map((x) => ({ label: x.label, unit: '', color: col(x.key), points: x.points })), { yLabel: 'Krachtindex', yUnit: '' });
  $('#strengthChips').onclick = (ev) => { const bt = ev.target.closest('button'); if (!bt) return; strengthOn.has(bt.dataset.k) ? strengthOn.delete(bt.dataset.k) : strengthOn.add(bt.dataset.k); renderStatsExtra(); };

  // spiermassa tegen volume
  const vm = s.volumeVsMass || { volume: [], mass: [] };
  comboChart($('#chartVolMass'), { x: vm.volume.map((p) => p.x), stacks: [{ label: t('ed.volume'), color: 'var(--a)', values: vm.volume.map((p) => p.y) }], barUnit: 'kg', line: vm.mass.length ? { label: t('app.spiermassa'), unit: 'kg', color: 'var(--b)', points: vm.mass } : null, label: t('app.trainingsvolumeEnSpiermassaPer') });
  $('#volMassNote').innerHTML = vm.mass.length >= 2
    ? (() => { const d = vm.mass[vm.mass.length - 1].y - vm.mass[0].y; return tx('app.massVsVolume', { d: `${d >= 0 ? '+' : ''}${n1nl(d)}`, vol: kg(Math.round(vm.volume.reduce((s2, p) => s2 + p.y, 0) / Math.max(1, vm.volume.filter((p) => p.y).length))) }); })()
    : t('app.spiermassaKomtVanDe');

  // cardio
  const cw = s.cardioWeeks || [];
  const types = ['wandelen', 'fietsen', 'hardlopen', 'overig'].map((k) => [k, actLabel(k)]).filter(([k]) => cw.some((w) => w[k] > 0));
  $('#cardioKmCard').classList.toggle('hidden', !cw.length && !(s.steps || []).length);
  comboChart($('#chartKm'), { x: cw.map((w) => w.x), stacks: types.map(([k, l]) => ({ label: l, color: actColor(k), values: cw.map((w) => w[k]) })), barUnit: 'km', label: t('ui.stats.kilometersPerWeek') });
  $('#kmLegend').innerHTML = legendHtml(types.map(([k, l]) => [actColor(k), l]));
  const st = (s.steps || []).slice(-120);
  comboChart($('#chartSteps'), { x: st.map((p) => p.x), stacks: [{ label: t('app.stappen'), color: 'var(--b)', values: st.map((p) => p.y) }], goal: { value: s.stepGoal, label: t('app.doel2', { a: fmt(s.stepGoal) }) }, colorOf: (v) => (v >= s.stepGoal ? 'var(--ok)' : 'var(--b)'), label: t('ui.stats.stappenPerDag') });
  $('#stepsNote').textContent = st.length ? t('app.doelGehaaldOpVan', { stepHit: s.stepHit, n: s.steps.length, a: Math.round((s.stepHit / s.steps.length) * 100), b: s.steps.length > st.length ? t('app.deGrafiekToontDe') : '' }) : t('app.nogGeenStappenUit');
}
function reviewQuery() {
  const from = periodStart(statDays);
  return new URLSearchParams(from ? { from } : { days: String(statDays) }).toString();
}
$('#reviewPrint')?.addEventListener('click', () => {
  // afdrukken toont alle onderdelen; daarna weer alleen het gekozen onderdeel
  document.body.classList.add('print-review');
  document.querySelectorAll('#tab-stats .psec').forEach((p) => { p.hidden = false; });
  redrawProgress();
  const done = () => { document.body.classList.remove('print-review'); showProgSec(progSec); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
});
// Links en knoppen met data-go-tab openen dat tabblad (zonder inline onclick, vanwege de CSP).
document.addEventListener('click', (ev) => {
  const go = ev.target.closest?.('[data-go-tab]'); if (!go) return;
  ev.preventDefault();
  document.querySelector(`.tab[data-tab="${CSS.escape(go.dataset.goTab)}"]`)?.click();
});
$('#reviewPdf')?.addEventListener('click', () => { window.open('/api/stats/review.pdf?' + reviewQuery(), '_blank', 'noopener'); });
$('#yearPdf')?.addEventListener('click', () => { window.open('/api/stats/year.pdf', '_blank', 'noopener'); });
