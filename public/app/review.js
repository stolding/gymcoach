// GymCoach — Tabblad Voortgang (patronen): analyse, panelen, de grote kalender en de dagtips.
// Deel van de app in de browser; public/app.js start alles.
import { t, tmap, localeOf } from '../i18n.js';
import { $, actColor, actLine, actName, api, esc, fmtDate, state, toast } from './core.js';
import { comboChart } from './charts.js';
import { SIG_STATE, fmt, sigLine } from './overview.js';
import { periodStart, statDays } from './stats.js';
import { n1nl, openDay } from './workouts.js';
import { renderGuidePane } from './about.js';
import { load } from './start.js';

// ---------- analyse ----------
let analysisData = null;
$('#heatActs').addEventListener('change', () => analysisData && renderAnalysis());
// Patronen op Terugkijken, dezelfde periode als de cijfers.
export async function loadAnalysis() {
  const from = periodStart(statDays);
  try { analysisData = await api('GET', '/api/analysis?' + (from ? `from=${from}` : `days=${statDays}`)); renderAnalysis(); } catch (e) { toast(e.message, true); }
}
// Tabblad Analyse: kalender, wanneer je traint, records, energie en herstel.
export function renderAnalysis() {
  const a = analysisData;
  if (!a) return;
  // 6. heatmap weekdag × dagdeel
  const withActs = $('#heatActs').checked;
  const val = (c) => c.gym + (withActs ? c.act : 0);
  const max = Math.max(1, ...a.heat.grid.flat().map(val));
  const cols = a.heat.blocks.map((b, i) => (a.heat.grid.some((r) => val(r[i]) > 0) || i < a.heat.blocks.length - 1 ? i : null)).filter((i) => i != null);
  $('#heatmap').innerHTML = `<div class="heat" style="grid-template-columns:2.2rem repeat(${cols.length},1fr)"><span></span>${cols.map((i) => `<span class="hh">${a.heat.blocks[i]}</span>`).join('')}
    ${a.heat.days.map((d, r) => `<span class="hd">${d}</span>${cols.map((i) => { const c = a.heat.grid[r][i], v = val(c); return `<span class="hc" style="--o:${v ? 0.18 + 0.82 * (v / max) : 0}" title="${d} ${a.heat.blocks[i]}: ${c.gym} Gym Monster${withActs ? `, ${t('app.heatActs', { n: c.act })}` : ''}">${v || ''}</span>`; }).join('')}`).join('')}</div>`;
  const tot = a.heat.grid.flat().reduce((t, c) => t + val(c), 0);
  const best = (() => { let b = null; a.heat.grid.forEach((row, r) => row.forEach((c, i) => { if (!b || val(c) > b.v) b = { v: val(c), d: a.heat.days[r], t: a.heat.blocks[i] }; })); return b; })();
  $('#heatNote').innerHTML = tot ? `${t('app.meestalOp')} <b>${best.d} ${best.t}</b> ${t('app.uur', { a: a.heat.gymUntimed ? t('app.trainingZonderBekendTijdstip', { n: a.heat.gymUntimed }) : '' })}` : t('app.nogGeenTrainingenMet2');

  // 7. records
  const byMonth = {};
  for (const r of a.records) byMonth[r.date.slice(0, 7)] = (byMonth[r.date.slice(0, 7)] || 0) + 1;
  const months = Object.keys(byMonth).sort();
  const allM = [];
  if (months.length) for (let d = new Date(months[0] + '-01T12:00:00'); d <= new Date(); d.setMonth(d.getMonth() + 1)) allM.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`);
  comboChart($('#chartRecords'), { x: allM, stacks: [{ label: t('ui.analysis.records'), color: 'var(--ok)', values: allM.map((m) => byMonth[m.slice(0, 7)] || 0) }], label: t('app.recordsPerMaand'), xLabel: (m) => `${['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'][+m.slice(5, 7) - 1]}${m.slice(5, 7) === '01' || allM.length <= 7 ? '' : ''}` });
  const MND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  let lastM = '';
  $('#recordList').innerHTML = a.records.length ? a.records.slice(0, 60).map((r) => {
    const m = r.date.slice(0, 7), head = m !== lastM ? `<div class="rec-m">${MND[+m.slice(5) - 1]} ${m.slice(0, 4)}</div>` : ''; lastM = m;
    return `${head}<div class="rec"><span class="rec-d">${+r.date.slice(8)}</span><div><b>${esc(r.name)}</b><div class="muted small">${t('app.geschat1rmKg', { a: esc(r.set), b: n1nl(r.e1rm), c: r.muscle ? ` · ${esc(r.muscle)}` : '' })}</div></div><span class="up">+${n1nl(r.pct)}%</span></div>`;
  }).join('') + (a.recordCount > 60 ? `<p class="muted small">${t('app.enNogEerdereRecords', { a: a.recordCount - 60 })}</p>` : '') : '<div class="empty">' + t('app.nogGeenRecordsIn') + '</div>';
}

// ---------- instellingen: onderdelen ----------
export let setPane = 'account';
try { setPane = localStorage.getItem('gc-set-pane') || 'account'; } catch {}
// Toont één onderdeel van Instellingen (en onthoudt het).
export function showSetPane(key, remember = true) {
  const btn = $(`#setNav button[data-pane="${key}"]`);
  if (!btn || getComputedStyle(btn).display === 'none') key = 'account';
  else if (remember) { setPane = key; try { localStorage.setItem('gc-set-pane', key); } catch {} }
  if (key === 'guide') renderGuidePane();
  document.querySelectorAll('#setNav button').forEach((b) => b.classList.toggle('on', b.dataset.pane === key));
  document.querySelectorAll('#tab-settings .set-pane').forEach((p) => p.classList.toggle('on', p.dataset.pane === key));
}
$('#setNav').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) { showSetPane(b.dataset.pane); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } });
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { if (b.dataset.tab === 'settings') showSetPane(setPane, false); }));
showSetPane(setPane, false);
$('#settingsForm')['ai.provider'].addEventListener('change', (ev) => {
  const f = $('#settingsForm'), v = ev.target.value;
  document.querySelector('.ai-local').classList.toggle('hidden', v !== 'openai');
  if (v === 'anthropic' && !/^claude-/.test(f['ai.model'].value)) f['ai.model'].value = 'claude-sonnet-5-5';
  if (v === 'openai' && /^claude-/.test(f['ai.model'].value)) f['ai.model'].value = '';
});

// ---------- volledige trainingskalender (analyse) ----------
// korte dagnamen maandag t/m zondag in de taal van de gebruiker (ma di wo … / Mon Tue …)
export const weekdaysShort = () => [5, 6, 7, 8, 9, 10, 11].map((d) => new Date(2026, 0, d).toLocaleDateString(localeOf(), { weekday: 'short' }).replace('.', ''));
// maandnamen in de taal van de gebruiker (Intl): MAANDEN[0] = januari / January …
const MAANDEN = new Proxy([], { get: (o, k) => (/^\d+$/.test(String(k)) ? new Date(2026, Number(k), 1).toLocaleDateString(localeOf(), { month: 'long' }) : Reflect.get(o, k)) });
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
let calView = 'month', calCursor = null;
try { calView = localStorage.getItem('gc-cal-view') || 'month'; } catch {}
// Trainingen en activiteiten per dag, voor de kalenders.
function calData() {
  const days = {};
  for (const w of state.trainingDays || []) (days[w.date] ||= { gym: [], acts: [] }).gym.push(w);
  for (const a of state.activities || []) (days[a.date] ||= { gym: [], acts: [] }).acts.push(a);
  return days;
}
// Herstel: rusthartslag tegen trainingsminuten, met de herstelscore (op Lichaam, vaste periode van 8 weken).
export function drawRecovery(a) {
  if (!a?.recovery || !$('#chartRecovery')) return;
  const rc = a.recovery;
  comboChart($('#chartRecovery'), { x: rc.load.map((p) => p.x), stacks: [{ label: t('ui.settings.training'), color: 'var(--a)', values: rc.load.map((p) => p.y) }], barUnit: 'min', line: rc.rest.length ? { label: t('app.rusthartslag'), unit: 'bpm', color: 'var(--warn)', points: rc.rest } : null, label: t('app.trainingsbelastingEnHartslagIn') });
  const sig = tmap({ normaal: ['up', '§app.sig.normaal'], 'let op': ['', '§app.sig.let_op'], hoog: ['down', '§app.sig.hoog'] });
  $('#recoveryNote').innerHTML = rc.source
    ? `<p class="small" style="margin:.4rem 0 0">${t('app.rusthartslagLaatste7Dagen')} <b>${n1nl(rc.recent ?? 0)}</b> ${t('app.bpmDe4Weken')} <b>${n1nl(rc.base ?? 0)}</b>.${rc.signal ? ` <span class="${sig[rc.signal][0]}">${sig[rc.signal][1]}</span>` : ''}</p><p class="muted small" style="margin:.2rem 0 0">${t('app.bronEenStijgingVan', { a: esc(rc.source) })}</p>`
    : '<p class="muted small">' + t('app.nogGeenHartslagIn') + '</p>';
  // herstelscore (alle signalen samen) en cardio vlak voor krachttraining in deze periode
  const rs = a.recoveryScore, cb = a.cardioBefore;
  $('#recoveryNote').insertAdjacentHTML('beforeend', (rs ? `<p class="small" style="margin:.5rem 0 0"><b>${t('sig.title')}: ${esc(SIG_STATE[rs.state])}</b></p><ul class="sig-list small">${rs.signals.map(sigLine).join('')}</ul>` : '')
    + (cb?.count ? `<p class="small" style="margin:.3rem 0 0">${t('sig.cardioStats', { n: cb.count, total: cb.total })}${cb.doneWithout != null ? ' ' + t('sig.cardioDone', { a: cb.doneWith, b: cb.doneWithout }) : ''} <a href="#" data-explain="signalen">${t('sig.why')}</a></p>` : ''));
}

// Calorieën en gewicht (op Doel, met een eigen vaste periode van 12 weken).
export function drawEnergy(en) {
  if (!en || !$('#chartEnergy')) return;
  comboChart($('#chartEnergy'), { x: en.kcal.map((p) => p.x), stacks: [{ label: t('app.actieveEnergie'), color: 'var(--a)', values: en.kcal.map((p) => p.y) }], barUnit: 'kcal', line: en.kg.length ? { label: t('app.gewicht'), unit: 'kg', color: 'var(--b)', points: en.kg } : null, label: t('app.actieveEnergiePerWeek') });
  const kc = en.kcal.filter((p) => p.y > 0);
  $('#energyNote').textContent = `${kc.length ? t('app.energyAvg', { kcal: fmt(Math.round(kc.reduce((s2, p) => s2 + p.y, 0) / kc.length)) }) : t('app.energyNone')}${en.kg.length >= 2 ? t('app.energyWeight', { d: `${en.kg[en.kg.length - 1].y - en.kg[0].y >= 0 ? '+' : ''}${n1nl(en.kg[en.kg.length - 1].y - en.kg[0].y)}` }) : ''}. ${en.fromHealth ? t('app.energySrcHealth') : t('app.energySrcGym')}`;
}

// Grote kalender (maand of jaar) met de volledige historie.
export function renderBigCal() {
  const el = $('#bigCal'); if (!el) return;
  const days = calData();
  const all = Object.keys(days).sort();
  const today = new Date(); today.setHours(12, 0, 0, 0);
  if (!calCursor) calCursor = new Date(today.getFullYear(), today.getMonth(), 1, 12);
  const first = all[0] ? new Date(all[0] + 'T12:00:00') : today;
  const minM = new Date(first.getFullYear(), first.getMonth(), 1, 12);
  const maxM = new Date(today.getFullYear(), today.getMonth(), 1, 12);
  if (calCursor < minM) calCursor = new Date(minM); if (calCursor > maxM) calCursor = new Date(maxM);
  const target = state.settings?.daysPerWeek || 3;
  const gymMin = (d) => (d?.gym || []).reduce((t, w) => t + (w.min || 0), 0);
  const shownMin = (d) => Math.round(gymMin(d) + (d?.acts || []).reduce((t, a) => t + (Number(a.minutes) > 0 ? Number(a.minutes) : 0), 0));
  const lvl = (d) => { const m = shownMin(d); if (!m) return ''; return m < 25 ? 'l1' : m < 45 ? 'l2' : 'l3'; };
  const dots = (d) => (d?.acts.length ? `<span class="bc-acts">${d.acts.slice(0, 4).map((a) => `<i style="background:${actColor(a.type)}" title="${esc(actLine(a))}"></i>`).join('')}</span>` : '');
  const totalGym = (state.trainingDays || []).length, gymDays = Object.values(days).filter((d) => d.gym.length).length;

  let body = '';
  if (calView === 'month') {
    const y = calCursor.getFullYear(), m = calCursor.getMonth();
    const start = new Date(y, m, 1, 12); start.setDate(1 - ((start.getDay() + 6) % 7));
    const end = new Date(y, m + 1, 0, 12); end.setDate(end.getDate() + (6 - ((end.getDay() + 6) % 7)));
    let rows = '', mGym = 0, mMin = 0, mActs = 0;
    for (let ws = new Date(start); ws <= end; ws.setDate(ws.getDate() + 7)) {
      let cells = '', wkCount = 0;
      for (let i = 0; i < 7; i++) {
        const dt = new Date(ws); dt.setDate(ws.getDate() + i);
        const k = ymd(dt), d = days[k], inM = dt.getMonth() === m, fut = dt > today;
        if (d) { wkCount += d.gym.length; if (inM) { mGym += d.gym.length; mMin += shownMin(d); mActs += d.acts.length; } }
        const titles = (d?.gym || []).map((w) => w.title.replace(/^GC\s+W\d+\s+/i, '')).join(' + ');
        const mins = d ? shownMin(d) : 0;
        const tip = `${dt.toLocaleDateString(localeOf(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${mins ? ` — ${t('fmt.minutes', { m: mins })}` : ''}${d?.gym.length ? ' — ' + d.gym.map((w) => `${w.title}${w.min ? ` (${w.min} min)` : ''}`).join(', ') : ''}${d?.acts.length ? ' — ' + d.acts.map(actLine).join(', ') : ''}`;
        cells += `<div class="bc-d ${lvl(d)}${inM ? '' : ' out'}${fut ? ' fut' : ''}${k === ymd(today) ? ' today' : ''}${d ? ' click' : ''}" data-day="${k}" ${d ? `data-date="${k}" tabindex="0" role="button"` : ''}>
          <span class="bc-n">${dt.getDate()}</span>${d?.gym.length ? `<span class="bc-t">${esc(titles)}</span>` : ''}${mins ? `<span class="bc-m">${mins}′</span>` : ''}${dots(d)}</div>`;
      }
      const thisWeek = ws <= today;
      rows += `${cells}<div class="bc-w ${wkCount >= target ? 'hit' : ''}">${thisWeek ? `${wkCount}/${target}` : ''}</div>`;
    }
    body = `<div class="bc-grid">${weekdaysShort().map((d) => `<div class="bc-h">${d}</div>`).join('')}<div class="bc-h">${t('app.week')}</div>${rows}</div>
      <div class="bc-sum">${MAANDEN[m]} ${y}: <b>${mGym}</b> ${mGym === 1 ? t('app.training') : t('app.trainingen2')}${mMin ? ` · <b>${Math.floor(mMin / 60)}${t('app.hUnit')} ${mMin % 60}m</b>` : ''}${mActs ? ` · <b>${mActs}</b> ${t('app.wandelFietsactiviteiten')}` : ''}</div>`;
  } else {
    const y = calCursor.getFullYear();
    let months = '';
    for (let m = 0; m < 12; m++) {
      const first = new Date(y, m, 1, 12), off = (first.getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
      let cells = '<span></span>'.repeat(off), cnt = 0;
      for (let dd = 1; dd <= n; dd++) {
        const dt = new Date(y, m, dd, 12), k = ymd(dt), d = days[k];
        if (d?.gym.length) cnt += d.gym.length;
        cells += `<span class="ym-d ${lvl(d)}${d?.acts.length && !d.gym.length ? ' act' : ''}${k === ymd(today) ? ' today' : ''}${dt > today ? ' fut' : ''}" data-day="${k}" ${d ? `data-date="${k}"` : ''} title="${esc(dt.toLocaleDateString(localeOf(), { day: 'numeric', month: 'long' }) + (d?.gym.length ? ' — ' + d.gym.map((w) => w.title).join(', ') : '') + (d?.acts.length ? ' — ' + d.acts.map(actLine).join(', ') : ''))}">${dd}</span>`;
      }
      months += `<div class="ym"><button type="button" class="ym-h" data-m="${m}">${MAANDEN[m]} <span class="muted">${cnt || ''}</span></button><div class="ym-g">${[5, 6, 7, 8, 9, 10, 11].map((d) => new Date(2026, 0, d).toLocaleDateString(localeOf(), { weekday: 'narrow' }).toLowerCase()).map((x) => `<span class="ym-l">${x}</span>`).join('')}${cells}</div></div>`;
    }
    const yGym = (state.trainingDays || []).filter((w) => w.date.startsWith(String(y))).length;
    body = `<div class="ym-wrap">${months}</div><div class="bc-sum">${y}: <b>${yGym}</b> ${t('app.trainingenKlikOpEen')}</div>`;
  }
  const title = calView === 'month' ? `${MAANDEN[calCursor.getMonth()]} ${calCursor.getFullYear()}` : String(calCursor.getFullYear());
  const prevOk = calView === 'month' ? calCursor > minM : calCursor.getFullYear() > minM.getFullYear();
  const nextOk = calView === 'month' ? calCursor < maxM : calCursor.getFullYear() < maxM.getFullYear();
  el.innerHTML = `<div class="row between wrap gap">
      <div><h2 style="margin:0">${t('app.trainingskalender')}</h2><div class="muted small">${t('app.trainingenOpDagenSinds', { totalGym, gymDays, a: esc(fmtDate(minM.toISOString().slice(0, 10)).replace(/^\w+ \d+ /, '')) })}</div></div>
      <div class="row gap bc-nav">
        <div class="chips small"><button data-v="month" class="${calView === 'month' ? 'on' : ''}">${t('app.maand')}</button><button data-v="year" class="${calView === 'year' ? 'on' : ''}">${t('app.jaar')}</button></div>
        <button class="btn small ghost" data-step="-1" ${prevOk ? '' : 'disabled'} aria-label="${t('app.vorige')}">‹</button>
        <span class="bc-title">${title}</span>
        <button class="btn small ghost" data-step="1" ${nextOk ? '' : 'disabled'} aria-label="${t('app.volgende')}">›</button>
        <button class="btn small ghost" data-step="0">${t('app.vandaag')}</button>
      </div></div>
    ${body}
    <div class="legend small">${t('app.gekleurdGymMonster')} <span class="sq l1"></span>&lt;25 <span class="sq l2"></span>25–45 <span class="sq l3"></span>${t('app.gt45MinKlik', { a: calView === 'month' ? t('app.stipjesWandelenFietsenEnz', { target }) : t('app.blauwStreepjeAlleenWandelen') })}</div>`;
  el.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => { calView = b.dataset.v; try { localStorage.setItem('gc-cal-view', calView); } catch {} renderBigCal(); }));
  el.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
    const st = +b.dataset.step;
    if (!st) calCursor = new Date(today.getFullYear(), today.getMonth(), 1, 12);
    else if (calView === 'month') calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() + st, 1, 12);
    else calCursor = new Date(calCursor.getFullYear() + st, calCursor.getMonth(), 1, 12);
    renderBigCal();
  }));
  el.querySelectorAll('.ym-h').forEach((b) => b.addEventListener('click', () => { calCursor = new Date(calCursor.getFullYear(), +b.dataset.m, 1, 12); calView = 'month'; renderBigCal(); }));
  el.querySelectorAll('[data-date]').forEach((c) => {
    const go = () => openDay(c.dataset.date);
    c.addEventListener('click', go);
    c.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } });
  });
}

// ---------- popup bij een dag in de kalenders ----------
const dayTipEl = document.createElement('div');
dayTipEl.className = 'daytip hidden'; dayTipEl.setAttribute('role', 'tooltip');
document.body.appendChild(dayTipEl);
// Inhoud van de popup bij een dag in de kalender.
function dayTipHtml(date) {
  const gym = (state.trainingDays || []).filter((w) => w.date === date);
  const acts = (state.activities || []).filter((a) => a.date === date);
  const d = new Date(date + 'T12:00:00'), today = new Date(); today.setHours(23, 59, 59);
  const head = d.toLocaleDateString(localeOf(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const totalMin = Math.round(gym.reduce((s, w) => s + (Number(w.min) > 0 ? Number(w.min) : 0), 0) + acts.reduce((s, a) => s + (Number(a.minutes) > 0 ? Number(a.minutes) : 0), 0));
  const totalKcal = Math.round(gym.reduce((s, w) => s + (Number(w.kcal) > 0 ? Number(w.kcal) : 0), 0) + acts.reduce((s, a) => s + (Number(a.kcal) > 0 ? Number(a.kcal) : 0), 0));
  const totalBits = [t('app.dayTotal')];
  if (totalMin) totalBits.push(t('fmt.minutes', { m: totalMin }));
  if (totalKcal) totalBits.push(`${totalKcal.toLocaleString(localeOf())} kcal`);
  const totalHtml = gym.length && acts.length && totalBits.length > 1 ? `<div class="dt-total">${esc(totalBits.join(' · '))}</div>` : '';
  const gymHtml = gym.map((w) => `<div class="dt-row"><span class="dt-dot" style="background:var(--data)"></span><div><b>${esc(w.title)}</b>
    <div class="dt-meta">${[w.min ? `${w.min} min` : null, w.ex ? t('app.oefeningen', { count: w.ex }) : null, w.vol ? `${w.vol.toLocaleString(localeOf())} kg` : null, w.kcal ? `${w.kcal} kcal` : null, w.hr ? `♥ ${w.hr} bpm` : null].filter(Boolean).join(' · ')}</div></div></div>`).join('');
  const actHtml = acts.map((a) => `<div class="dt-row"><span class="dt-dot" style="background:${actColor(a.type)}"></span><div><b>${esc(actName(a))}</b>
    <div class="dt-meta">${[a.km ? `${n1nl(a.km)} km` : null, a.minutes ? `${a.minutes} min` : null, a.kcal ? `${Math.round(a.kcal)} kcal` : null, a.hrAvg ? `♥ ${a.hrAvg} bpm` : null].filter(Boolean).join(' · ')}</div></div></div>`).join('');
  const empty = d > today ? t('app.notYet') : t('app.restDay');
  return `<div class="dt-head">${esc(head.charAt(0).toUpperCase() + head.slice(1))}</div>${totalHtml}${gymHtml + actHtml || `<div class="dt-meta">${empty}</div>`}${gym.length || acts.length ? '<div class="dt-foot">' + t('app.klikVoorDetails') + '</div>' : ''}`;
}
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// Samenvatting van een kalenderweek: totalen en een regel per dag met training of activiteit.
function weekTipHtml(from, to, n, goal) {
  const start = new Date(from + 'T12:00:00');
  const days = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(start); dt.setDate(start.getDate() + i);
    const k = isoDay(dt);
    const gym = (state.trainingDays || []).filter((w) => w.date === k);
    const acts = (state.activities || []).filter((a) => a.date === k);
    if (gym.length || acts.length) days.push({ dt, gym, acts });
  }
  const allGym = days.flatMap((d) => d.gym), allActs = days.flatMap((d) => d.acts);
  const totalMin = Math.round(allGym.reduce((s, w) => s + (Number(w.min) > 0 ? Number(w.min) : 0), 0) + allActs.reduce((s, a) => s + (Number(a.minutes) > 0 ? Number(a.minutes) : 0), 0));
  const totalKcal = Math.round(allGym.reduce((s, w) => s + (Number(w.kcal) > 0 ? Number(w.kcal) : 0), 0) + allActs.reduce((s, a) => s + (Number(a.kcal) > 0 ? Number(a.kcal) : 0), 0));
  const head = start.toLocaleDateString(localeOf(), { day: 'numeric', month: 'short' }).replace('.', '') + ' – ' + new Date(to + 'T12:00:00').toLocaleDateString(localeOf(), { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');
  const bits = [];
  if (Number(goal) > 0) bits.push(`${n}/${goal}`);
  if (allGym.length) bits.push(`${allGym.length} ${allGym.length === 1 ? t('app.training') : t('app.trainingen2')}`);
  if (allActs.length) bits.push(`${allActs.length} ${t('app.activiteiten').toLocaleLowerCase(localeOf())}`);
  if (totalMin) bits.push(t('fmt.minutes', { m: totalMin }));
  if (totalKcal) bits.push(`${totalKcal.toLocaleString(localeOf())} kcal`);
  const rows = days.map(({ dt, gym, acts }) => {
    const min = Math.round(gym.reduce((s, w) => s + (Number(w.min) > 0 ? Number(w.min) : 0), 0) + acts.reduce((s, a) => s + (Number(a.minutes) > 0 ? Number(a.minutes) : 0), 0));
    const kcal = Math.round(gym.reduce((s, w) => s + (Number(w.kcal) > 0 ? Number(w.kcal) : 0), 0) + acts.reduce((s, a) => s + (Number(a.kcal) > 0 ? Number(a.kcal) : 0), 0));
    const who = [...gym.map((w) => w.title), ...acts.map((a) => actName(a))].filter(Boolean).join(', ');
    const meta = [min ? t('fmt.minutes', { m: min }) : null, kcal ? `${kcal.toLocaleString(localeOf())} kcal` : null].filter(Boolean).join(' · ');
    const when = dt.toLocaleDateString(localeOf(), { weekday: 'short', day: 'numeric' });
    const color = gym.length ? 'var(--data)' : actColor(acts[0]?.type);
    return `<div class="dt-row"><span class="dt-dot" style="background:${color}"></span><div><b>${esc(when)}</b> ${esc(who)}${meta ? `<div class="dt-meta">${esc(meta)}</div>` : ''}</div></div>`;
  }).join('');
  return `<div class="dt-head">${esc(head)}</div>${bits.length ? `<div class="dt-total">${esc(bits.join(' · '))}</div>` : ''}${rows || `<div class="dt-meta">${t('app.weekEmpty')}</div>`}`;
}
// Plaatst de popup naast de dag, binnen het scherm.
function placeDayTip(target) {
  const r = target.getBoundingClientRect(), w = dayTipEl.offsetWidth, h = dayTipEl.offsetHeight;
  let x = r.left + r.width / 2 - w / 2, y = r.top - h - 8;
  if (y < 8) y = r.bottom + 8;
  x = Math.max(8, Math.min(x, window.innerWidth - w - 8));
  dayTipEl.style.left = x + 'px'; dayTipEl.style.top = y + 'px';
}
let dayTipFor = null;
document.addEventListener('mouseover', (ev) => {
  const c = ev.target.closest('#heat .cw[data-from], #heat .cd[data-day], #bigCal .bc-d[data-day], #bigCal .ym-d[data-day]');
  if (!c) { if (dayTipFor) { dayTipEl.classList.add('hidden'); dayTipFor = null; } return; }
  const date = c.dataset.day;
  if (!date && !c.dataset.from) return;
  if (c.title) { c.dataset.t = c.title; c.removeAttribute('title'); }
  if (dayTipFor === c) return;
  dayTipFor = c;
  dayTipEl.innerHTML = c.dataset.from ? weekTipHtml(c.dataset.from, c.dataset.to, c.dataset.n, c.dataset.goal) : dayTipHtml(date);
  dayTipEl.classList.remove('hidden');
  placeDayTip(c);
});
window.addEventListener('scroll', () => { if (dayTipFor) { dayTipEl.classList.add('hidden'); dayTipFor = null; } }, { passive: true });

// menubalk onder de kop houden
function setTopH() { document.documentElement.style.setProperty('--topH', ($('.top')?.offsetHeight || 58) + 'px'); }
setTopH(); window.addEventListener('resize', setTopH);

// Withings koppelen gebeurt in een eigen tabblad; dat tabblad meldt het resultaat hier terug
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('#wConnect'); if (!a) return;
  const w = window.open('/api/withings/connect', 'gymcoach-withings');
  if (w) { ev.preventDefault(); toast(t('app.logInBijWithings')); }
});
try {
  new BroadcastChannel('gymcoach').addEventListener('message', async (ev) => {
    if (ev.data?.type !== 'withings') return;
    if (ev.data.ok) { toast(t('app.withingsGekoppeldMetingenOpgehaald', { added: ev.data.added })); await load(); }
    else toast(t('app.withingsKoppelenMislukt', { a: ev.data.error || '' }), true);
  });
} catch {}
