// GymCoach — Trainingen: lijst, trainingsrapport per dag, hartslagzones en inzichten.
// Deel van de app in de browser; public/app.js start alles.
import { bodyMap, MUSCLE_LABELS } from '../bodymap.js';
import { t, t as tx, localeOf, fmtNum } from '../i18n.js';
import { $, actColor, actLabel, actName, api, busy, esc, fmtDate, state, toast } from './core.js';
import { lineChart } from './charts.js';
import { pastWeek, renderPlan } from './plan.js';
import { renderHome } from './overview.js';
import { renderProgress } from './stats.js';
import { hrTile, zoneStyle } from './body.js';

// ---------- trainingen: lijst en details ----------
let woList = null, woShown = 25;
// Haalt de trainingslijst op.
export async function loadWorkouts() {
  try { woList = (await api('GET', '/api/workouts')).workouts; } catch (e) { $('#recent').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  renderWorkouts();
}
// Lijst met trainingen en activiteiten.
function renderWorkouts() {
  const q = ($('#woSearch').value || '').trim().toLowerCase();
  const list = (woList || []).filter((w) => !q || w.title.toLowerCase().includes(q) || w.date.includes(q) || fmtDate(w.date).toLowerCase().includes(q));
  if (!list.length) { $('#recent').innerHTML = `<div class="empty">${woList?.length ? t('app.geenTrainingenGevonden') : t('app.nogGeenTrainingenGesynct')}</div>`; return; }
  const nf = (v) => Math.round(v).toLocaleString(localeOf());
  $('#recent').innerHTML = `<div class="tablewrap"><table class="wotable"><thead><tr><th>${t('app.datum')}</th><th>${t('ui.settings.training')}</th><th class="num">${t('app.oef2')}</th><th class="num">Min</th><th class="num">kcal</th><th class="num">${t('app.gem')}</th><th class="num">${t('ed.volume')}</th><th></th></tr></thead><tbody>
    ${list.slice(0, woShown).map((w) => `<tr class="click" data-id="${esc(w.id)}" tabindex="0"><td>${esc(fmtDate(w.date))}</td><td>${esc(w.title)}${w.kind && w.kind !== 'program' ? ` <span class="muted small">${esc(w.kind)}</span>` : ''}</td><td class="num">${w.exercises ?? '—'}</td><td class="num">${w.minutes ?? '—'}</td><td class="num">${w.calories ?? '—'}</td><td class="num">${w.hrAvg ?? '—'}</td><td class="num">${w.volume ? nf(w.volume) + ' kg' : '—'}</td><td class="num muted">›</td></tr>`).join('')}
    </tbody></table></div>
    ${list.length > woShown ? `<div class="row center" style="margin-top:.6rem"><button class="btn ghost small" id="woMore">${t('app.meerTonenOver', { a: list.length - woShown })}</button></div>` : `<p class="muted small" style="margin:.5rem 0 0">${t('app.trainingen', { n: list.length })}</p>`}`;
  $('#woMore')?.addEventListener('click', () => { woShown += 50; renderWorkouts(); });
}
$('#woSearch').addEventListener('input', () => { woShown = 25; renderWorkouts(); });
$('#recent').addEventListener('click', (ev) => { const tr = ev.target.closest('tr[data-id]'); if (tr) openWorkouts([tr.dataset.id]); });
$('#recent').addEventListener('keydown', (ev) => { const tr = ev.target.closest('tr[data-id]'); if (tr && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); openWorkouts([tr.dataset.id]); } });

const nl1 = (v) => (Math.round(v * 10) / 10).toLocaleString(localeOf());
// Korte samenvatting van gedane sets, bijv. "3 × 10 @ 20 kg".
function doneSetsSummary(sets) {
  if (!sets?.length) return '—';
  const same = sets.every((x) => x.reps === sets[0].reps && x.weight === sets[0].weight);
  return same ? `${sets.length} × ${sets[0].reps} @ ${nl1(sets[0].weight)} kg` : sets.map((x) => `${x.reps}×${nl1(x.weight)}`).join(', ') + ' kg';
}
// Kerncijfers van een training (duur, oefeningen, volume, kcal, hartslag).
function woTiles(d) {
  const tiles = [[t('app.c.duur'), d.minutes != null ? `${d.minutes} min` : '—'], [t('app.oefeningenTile'), d.exercises.length || '—'], [t('app.volumeTile'), d.volume ? `${d.volume.toLocaleString(localeOf())} kg` : '—'], ['kcal', d.calories ?? '—']];
  if (d.calories == null && d.healthKcal != null) tiles[3] = ['kcal', d.healthKcal];
  if (d.hrAvg || d.hrMax) tiles.push(hrTile(d.hrAvg, d.hrMax));
  if (d.completion != null) tiles.push(['Voltooid', `${d.completion}%`]);
  return `<div class="wo-tiles">${tiles.map(([l, v, zc]) => `<div class="zoned"${zoneStyle(zc)}><div class="eyebrow">${l}</div><div class="mid">${esc(String(v))}</div></div>`).join('')}</div>`;
}
// 1 eenvoudig, 3 gemiddeld, 5 zwaar. 2 en 4 horen bij de dichtstbijzijnde kant.
function rateWord(n) { return n <= 2 ? t('rate.easy') : n === 3 ? t('rate.mid') : n >= 4 ? t('rate.hard') : ''; }
function rateHtml(d, e) {
  if (!d?.id || !e?.key) return '';
  return `<div class="rate" role="group" aria-label="${esc(t('rate.group', { name: e.name }))}"><span class="rate-btns">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="rate-btn${e.rating === n ? ' on' : ''}" data-rate="${n}" data-wo="${esc(d.id)}" data-ex="${esc(e.key)}" aria-pressed="${e.rating === n ? 'true' : 'false'}" title="${esc(n <= 2 ? t('rate.easy') : n === 3 ? t('rate.mid') : t('rate.hard'))}">${n}</button>`).join('')}</span><span class="rate-scale">${esc(t('rate.scale'))}</span></div>`;
}
// Trainingsrapport in de app: oefeningen, vergelijking, hartslag, tijd en spierkaart.
function workoutHtml(d) {
  const exs = d.exercises.map((e, i) => {
    const delta = e.prev ? (e.prev.topDelta > 0 ? `<span class="up">${t('app.kg', { a: nl1(e.prev.topDelta) })}</span>` : e.prev.topDelta < 0 ? `<span class="down">${nl1(e.prev.topDelta)} kg</span>` : '<span class="muted">' + t('app.gelijk') + '</span>') : '<span class="muted">' + t('app.eersteKeer') + '</span>';
    if (!e.top) {
      // zonder gewicht (warming-up, mobiliteit, stretches): één compacte regel
      const reps = e.sets.reduce((t, x) => t + (x.reps || 0), 0);
      return `<div class="wo-ex light"><div class="row between wrap gap"><div><b>${i + 1}. ${esc(e.name)}</b>${e.muscle ? ` <span class="muted small">${esc(e.muscle)}</span>` : ''}</div><div class="small muted">${t('app.zonderGewicht', { a: e.sets.length ? ` · ${t('app.setsN', { n: e.sets.length })}${reps ? ` · ${t('app.repsTotal', { reps })}` : ''}` : '' })}</div></div>${rateHtml(d, e)}</div>`;
    }
    // verval: vermogen als Speediance dat per herhaling stuurt, anders de uitslag, anders de tijd
    const fadeKind = e.sets.some((x) => x.wattFade != null) ? 'watt' : e.sets.some((x) => x.ampFade != null) ? 'amp' : e.sets.some((x) => x.slow != null) ? 'time' : null;
    const fadeVal = (x) => fadeKind === 'watt' ? x.wattFade : fadeKind === 'amp' ? x.ampFade : x.slow;
    const fadeHead = fadeKind === 'watt' ? t('app.set.powerCol') : fadeKind === 'amp' ? t('app.set.romCol') : t('sig.slowCol');
    const fadeCell = (p) => (p == null ? '<td class="num muted">—</td>' : `<td class="num ${p >= 40 ? 'down' : p >= 25 ? 'balwarn' : 'up'}">${p}%</td>`);
    const cols = 4 + (fadeKind ? 1 : 0);
    const bars = (vals, cls, scale) => { const max = scale || Math.max(...vals.filter((v) => v > 0), 0.001); return `<span class="repbars ${cls}">${vals.map((v) => v > 0 ? `<i style="height:${Math.max(12, Math.round((v / max) * 100))}%"></i>` : '<i class="gap"></i>').join('')}</span>`; };
    const cm = (v) => `${Math.round(v * (v < 3 ? 100 : 1))} cm`;
    const spanText = (vals, unit) => { const nums = vals.filter((v) => v > 0); return unit === 'cm' ? `${cm(nums[0])}–${cm(nums[nums.length - 1])}` : `${nl1(nums[0])}–${nl1(nums[nums.length - 1])} ${unit}`; };
    const sideRows = (L, R, fL, fR, unit, cls) => {
      const scale = Math.max(...[...(L || []), ...(R || [])].filter((v) => v > 0), 0.001);
      const row = (label, vals, fade, extra) => vals ? `<div class="set-side"><span class="k">${esc(label)}${fade != null ? ` · ${fade}%` : ''}</span><div class="set-line">${bars(vals, cls + (extra || ''), scale)} <span class="muted">${spanText(vals, unit)}</span></div></div>` : '';
      return `<div class="set-sides">${row(t('app.set.left'), L, fL, '')}${row(t('app.set.right'), R, fR, ' right')}</div>`;
    };
    const scores = e.scores ? [['app.set.force', e.scores.force], ['app.set.balance', e.scores.balance], ['app.set.romScore', e.scores.rom], ['app.set.done', e.scores.done], ['app.set.total', e.scores.total]].filter(([, v]) => v != null) : [];
    return `<div class="wo-ex">
      <div class="row between wrap gap"><div><b>${i + 1}. ${esc(e.name)}</b>${e.muscle ? ` <span class="muted small">${esc(e.muscle)}</span>` : ''}</div><div class="small">${t('app.zwaarsteSetKg', { a: nl1(e.top), delta })}</div></div>
      ${scores.length ? `<div class="small muted">${esc(t('app.set.fromDevice'))}: ${scores.map(([k, v]) => `${esc(t(k))} ${esc(String(v))}`).join(' · ')}</div>` : ''}
      <table class="wo-sets"><thead><tr><th>${t('ed.set')}</th><th class="num">${t('ui.stats.herhalingen')}</th><th class="num">${t('ui.setTraining.doel')}</th><th class="num">${t('app.gewicht')}</th>${fadeKind ? `<th class="num" title="${esc(t(fadeKind === 'time' ? 'sig.slowHint' : 'app.set.fadeHint'))}">${esc(fadeHead)}</th>` : ''}</tr></thead><tbody>
        ${e.sets.map((x, j) => {
          const open = !!(x.watts || x.wattsL || x.wattsR || x.amp || x.ampL || x.ampR || x.hr);
          const bits = [];
          if (x.wattsL || x.wattsR) bits.push(`<div><div class="eyebrow">${esc(t('app.set.power'))}</div>${sideRows(x.wattsL, x.wattsR, x.wattFadeL, x.wattFadeR, 'W', 'watt')}</div>`);
          else if (x.watts) bits.push(`<div><div class="eyebrow">${esc(t('app.set.power'))}${x.wattFade != null ? ` · ${x.wattFade}%` : ''}</div><div class="set-line">${bars(x.watts, 'watt')} <span class="muted">${spanText(x.watts, 'W')}</span></div></div>`);
          if (x.ampL || x.ampR) bits.push(`<div><div class="eyebrow">${esc(t('app.set.rom'))}</div>${sideRows(x.ampL, x.ampR, x.ampFadeL, x.ampFadeR, 'cm', 'rom')}</div>`);
          else if (x.amp) bits.push(`<div><div class="eyebrow">${esc(t('app.set.rom'))}${x.ampFade != null ? ` · ${x.ampFade}%` : ''}</div><div class="set-line">${bars(x.amp, 'rom')} <span class="muted">${spanText(x.amp, 'cm')}</span></div></div>`);
          if (x.slow != null) bits.push(`<div><div class="eyebrow">${esc(t('sig.slowCol'))}</div><div>${x.slow}%</div></div>`);
          if (x.hr) bits.push(`<div><div class="eyebrow">${esc(t('app.set.hrSet'))}</div><div>${x.hr}</div></div>`);
          return `<tr class="${open ? 'click' : ''}" ${open ? `data-set="1" tabindex="0" aria-expanded="false"` : ''}><td>${j + 1}</td><td class="num ${x.target && x.reps < x.target ? 'down' : x.target && x.reps >= x.target ? 'up' : ''}">${x.reps}</td><td class="num muted">${x.target ?? '—'}</td><td class="num">${nl1(x.weight)} kg${x.min != null && x.max !== x.min ? ` <span class="muted small">(${nl1(x.min)}–${nl1(x.max)})</span>` : ''}</td>${fadeKind ? fadeCell(fadeVal(x)) : ''}</tr>${open ? `<tr class="set-detail hidden"><td colspan="${cols}">${bits.join('')}</td></tr>` : ''}`;
        }).join('')}
      </tbody></table>
      <div class="small muted">${t('app.volumeKgGeschat1rm', { a: e.volume.toLocaleString(localeOf()), b: nl1(e.e1rm), c: e.prev ? t('app.vorigeKeer2', { a: esc(fmtDate(e.prev.date)), b: esc(doneSetsSummary(e.prev.sets)) }) : '' })}</div>
      ${rateHtml(d, e)}
    </div>`;
  }).join('');
  return `${d.hrSource ? `<p class="muted small" style="margin:0">${t('app.hartslagGemiddeldMaximaalUit', { a: esc(d.hrSource) })}</p>` : ''}
    ${d.cardioBefore ? `<div class="sig-note small">${t('sig.cardioBefore', { what: actLabel(d.cardioBefore.type), gap: d.cardioBefore.gapMin })} <a href="#" data-explain="signalen">${t('sig.why')}</a></div>` : ''}
    ${Object.keys(d.muscles || {}).length ? `<div class="wo-map"><div>${bodyMap(d.muscles, { height: 170, title: t('app.getraindeSpiergroepen') })}</div><div class="mbars">${Object.entries(d.muscles).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v], i, arr) => `<div class="mbar static"><span>${esc(MUSCLE_LABELS[k] || k)}</span><div class="ht"><div class="hf" style="width:${(v / arr[0][1]) * 100}%"></div></div><b>${fmtNum(v)}</b></div>`).join('')}</div></div>` : ''}
    ${insightsHtml(d)}
    ${d.hasDetail ? exs : '<div class="empty">' + t('app.geenDetailsVoorDeze') + '</div>'}`;
}
// alles van één dag: Gym Monster-trainingen én activiteiten uit Apple Health
export async function openDay(date) {
  const ids = idsOnDate(date);
  let acts = [];
  try { acts = (await api('GET', '/api/activities?date=' + encodeURIComponent(date))).activities; } catch {}
  if (ids.length || acts.length) openWorkouts(ids, acts, date);
}
// Een activiteit uit Apple Health (soort, duur, afstand, tempo, hartslag).
function activityHtml(a, first) {
  const n1 = (v) => (Math.round(v * 10) / 10).toLocaleString(localeOf());
  const start = a.start ? new Date(a.start).toLocaleTimeString(localeOf(), { hour: '2-digit', minute: '2-digit' }) : null;
  const mmss = (m) => `${Math.floor(m)}:${String(Math.round((m % 1) * 60)).padStart(2, '0')}`;
  // tempo zoals gebruikelijk per sport: fietsen in km/u, zwemmen per 100 m, lopen per km; balsporten zonder tempo
  const pace = !(a.km && a.minutes) ? null : a.type === 'fietsen' ? `${n1(a.km / (a.minutes / 60))} km/u`
    : a.type === 'zwemmen' ? `${mmss(a.minutes / (a.km * 10))} /100 m`
    : ['wandelen', 'hardlopen', 'roeien'].includes(a.type) ? `${mmss(a.minutes / a.km)} /km` : null;
  const tiles = [[t('app.c.duur'), a.minutes != null ? `${a.minutes} min` : '—']];
  if (a.km) tiles.push([t('app.afstand'), a.type === 'zwemmen' && a.km < 10 ? `${Math.round(a.km * 1000).toLocaleString(localeOf())} m` : `${n1(a.km)} km`]);
  if (pace) tiles.push([a.type === 'fietsen' ? t('app.c.speed') : t('app.c.pace'), pace]);
  tiles.push(['kcal', a.kcal ?? '—']);
  if (a.hrAvg || a.hrMax) tiles.push(hrTile(a.hrAvg, a.hrMax));
  return `<div class="wo-sticky"><div class="exd-head"><div><div class="eyebrow">${esc(new Date(a.date + 'T12:00:00').toLocaleDateString(localeOf(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}${start ? ` · ${start}` : ''}</div>
      <h2><span class="segdot" style="background:${actColor(a.type)}"></span>${esc(actName(a))}</h2>${actName(a) !== actLabel(a.type) ? `<div class="muted small">${esc(actLabel(a.type))}</div>` : ''}</div>${first ? '<button value="close" class="btn ghost small" aria-label="' + t('pk.close') + '">✕</button>' : ''}</div>
    <div class="wo-tiles">${tiles.map(([l, v, zc]) => `<div class="zoned"${zoneStyle(zc)}><div class="eyebrow">${l}</div><div class="mid">${esc(String(v))}</div></div>`).join('')}</div></div>
    ${Array.isArray(a.hrSeries) && a.hrSeries.length >= 3 ? (() => { const ref = hrRefClient(); return heartHtml({ source: 'Apple Health', series: a.hrSeries, ref, zones: zonesFor(a.hrSeries, ref) }); })() : ''}
    <p class="muted small" style="margin:0">${t('app.uitAppleHealth', { a: a.name && a.name !== actName(a) && !/^other/i.test(a.name) ? ` · ${esc(a.name)}` : '', b: a.source ? t('app.bron2', { a: esc(a.source) }) : '' })}</p>`;
}
// Totaal van wat er in dit venster staat, alleen als er meer dan één training met een duur is.
function dayTotalHtml(workouts, acts) {
  const pos = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
  const parts = [
    ...workouts.map((d) => ({ minutes: d.minutes, calories: d.calories ?? d.healthKcal, hrAvg: d.hrAvg, hrMax: d.hrMax })),
    ...acts.map((a) => ({ minutes: a.minutes, calories: a.kcal, hrAvg: a.hrAvg, hrMax: a.hrMax })),
  ];
  if (parts.filter((p) => pos(p.minutes)).length < 2) return '';
  const summed = () => {
    const hrParts = parts.filter((p) => pos(p.hrAvg)).map((p) => ({ hr: Number(p.hrAvg), w: pos(p.minutes) }));
    const w = hrParts.reduce((s, p) => s + p.w, 0);
    const hrAvg = hrParts.length ? (w > 0 && hrParts.every((p) => p.w > 0) ? hrParts.reduce((s, p) => s + p.hr * p.w, 0) / w : hrParts.reduce((s, p) => s + p.hr, 0) / hrParts.length) : null;
    const maxes = parts.map((p) => Number(p.hrMax)).filter((v) => v > 0);
    return {
      minutes: Math.round(parts.reduce((s, p) => s + pos(p.minutes), 0)) || null,
      calories: Math.round(parts.reduce((s, p) => s + pos(p.calories), 0)) || null,
      hrAvg: hrAvg != null ? Math.round(hrAvg) : null,
      hrMax: maxes.length ? Math.max(...maxes) : null,
    };
  };
  const day = workouts.length === 1 && workouts[0].day ? workouts[0].day : summed();
  const tiles = [];
  if (day.minutes != null) tiles.push([t('app.c.duur'), `${Math.round(day.minutes)} min`]);
  if (day.calories != null) tiles.push(['kcal', Math.round(day.calories)]);
  if (day.hrAvg || day.hrMax) tiles.push(hrTile(day.hrAvg, day.hrMax));
  if (!tiles.length) return '';
  const date = String(workouts[0]?.date || acts[0]?.date || '').slice(0, 10);
  const head = date ? new Date(date + 'T12:00:00').toLocaleDateString(localeOf(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
  return `<div class="wo-sticky wo-day"><div class="exd-head"><div><div class="eyebrow">${esc(head)}</div><h2>${esc(t('app.dayTotal'))}</h2></div><button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button></div>
    <div class="wo-tiles">${tiles.map(([l, v, zc]) => `<div class="zoned"${zoneStyle(zc)}><div class="eyebrow">${esc(String(l))}</div><div class="mid">${esc(String(v))}</div></div>`).join('')}</div>
    <p class="muted small" style="margin:0">${t('app.dayTotalNote')}</p></div>`;
}
// Venster met de trainingen en activiteiten van een dag.
export async function openWorkouts(ids, acts = [], date = null) {
  const dlg = $('#woDlg');
  dlg.innerHTML = '<div class="exd"><div class="empty">' + t('app.laden') + '</div></div>';
  if (!dlg.open) dlg.showModal();
  try {
    const all = await Promise.all(ids.map((id) => api('GET', '/api/workout?id=' + encodeURIComponent(id))));
    const head = dayTotalHtml(all, acts);
    const actHtml = acts.map((a, i) => activityHtml(a, !head && !all.length && i === 0)).join('<hr class="wo-sep">');
    dlg.innerHTML = `<form method="dialog" class="exd">${head}${head ? '<hr class="wo-sep">' : ''}${actHtml && !all.length ? actHtml : ''}${all.map((d, i) => `
      <div class="wo-sticky"><div class="exd-head"><div><div class="eyebrow">${esc(new Date(d.date + 'T12:00:00').toLocaleDateString(localeOf(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</div><h2>${esc(d.title)}</h2></div><button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button></div>
      ${woTiles(d)}
      <div class="row gap"><a class="btn small ghost" href="/api/workout/pdf?id=${encodeURIComponent(d.id)}" target="_blank" rel="noopener">PDF</a><button type="button" class="btn small ghost" data-mail="${esc(d.id)}">${t('app.mailNaarMij')}</button></div></div>
      ${workoutHtml(d)}`).join('<hr class="wo-sep">')}${actHtml && all.length ? '<hr class="wo-sep">' + actHtml : ''}</form>`;
    dlg.querySelectorAll('tr[data-set]').forEach((tr) => {
      const toggle = () => {
        const row = tr.nextElementSibling;
        if (!row?.classList.contains('set-detail')) return;
        const closed = row.classList.toggle('hidden');
        tr.setAttribute('aria-expanded', closed ? 'false' : 'true');
      };
      tr.addEventListener('click', toggle);
      tr.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(); } });
    });
    dlg.querySelectorAll('[data-rate]').forEach((b) => b.addEventListener('click', () => busy(b, async () => {
      const rating = Number(b.dataset.rate);
      const r = await api('POST', '/api/workout/rating', { id: b.dataset.wo, exercise: b.dataset.ex, rating });
      if (r.plan) { state.plan = r.plan; if (!pastWeek) renderPlan(); if ($('#tab-home')?.classList.contains('active')) renderHome(); }
      const group = b.closest('.rate');
      group.querySelectorAll('[data-rate]').forEach((x) => {
        const on = Number(x.dataset.rate) === rating;
        x.classList.toggle('on', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      const word = group.querySelector('[data-rate-word]');
      if (word) word.textContent = rateWord(rating);
    })));
    dlg.querySelectorAll('[data-mail]').forEach((b) => b.addEventListener('click', () => busy(b, async () => {
      if (!state.settings.email) { toast(t('app.vulEerstJeE'), true); return; }
      try { const r = await api('POST', '/api/workout/mail', { id: b.dataset.mail }); toast(t('app.samenvattingGemaildNaar', { to: r.to })); } catch (er) { toast(er.message, true); }
    })));
  } catch (e) { dlg.innerHTML = `<form method="dialog" class="exd"><div class="exd-head"><h2>${t('ui.settings.training')}</h2><button value="close" class="btn ghost small">✕</button></div><div class="empty">${esc(e.message)}</div></form>`; }
}
const idsOnDate = (date) => (state.trainingDays || []).filter((w) => w.date === date).map((w) => w.id);
// Grafiek van de gekozen oefening in Voortgang (geschat 1RM en topgewicht).
export function drawExercise() {
  const p = state.progress[+$('#exSelect').value];
  if (!p) { lineChart($('#chartExercise'), []); return; }
  lineChart($('#chartExercise'), [
    { cls: 'la', label: t('app.geschat1rm'), unit: 'kg', points: p.points.map((q) => ({ x: String(q.date).slice(0, 10), y: q.e1rm })) },
    { cls: 'lb', label: t('app.zwaarsteSet'), unit: 'kg', points: p.points.map((q) => ({ x: String(q.date).slice(0, 10), y: q.topWeight })) },
  ], { yLabel: 'kg' });
}
$('#exSelect').addEventListener('change', drawExercise);
$('#progressSeries')?.addEventListener('toggle', () => {
  if (!$('#progressSeries').open || !state) return;
  requestAnimationFrame(() => { if ($('#tab-progress').classList.contains('active')) renderProgress(); });
});

// ---------- extra grafieken ----------
export const ZONE_COLORS = ['#7aa2c9', '#5bb98b', '#e0c050', '#f08c3a', '#e05555'];
export const PALETTE = ['#7aa2ff', '#e0b47a', '#4cc26a', '#e5b84b', '#c77dff', '#ff6b9a', '#4cc9e5', '#9a9ca1'];
export const n1nl = (v) => (Math.round(v * 10) / 10).toLocaleString(localeOf());

// maximale hartslag (zelfde regel als de server) voor zones bij activiteiten
export function hrRefClient() {
  const s = state.settings || {};
  if (+s.hrMax > 100) return { max: +s.hrMax, how: t('app.ingesteld') };
  if (+s.birthYear > 1900) {
    const age = new Date().getFullYear() - s.birthYear, sex = ['m', 'v'].includes(s.sex) ? s.sex : s.bandSex;
    if (sex === 'v') return { max: Math.round(206 - 0.88 * age), how: t('app.geschat206088', { age }) };
    return { max: Math.round(208 - 0.7 * age), how: t('app.geschat20807', { age }) };
  }
  return null;
}
// Tijd per hartslagzone uit een hartslagreeks.
function zonesFor(series, ref) {
  if (!ref) return null;
  const Z = [[1, 'Herstel', 0.5, 0.6], [2, 'Basis', 0.6, 0.7], [3, 'Aeroob', 0.7, 0.8], [4, 'Drempel', 0.8, 0.9], [5, 'Maximaal', 0.9, 1.01]]
    .map(([z, label, from, to]) => ({ z, label, from, to, bpmFrom: Math.round(from * ref.max), bpmTo: Math.round(Math.min(1, to) * ref.max), min: 0 }));
  const gaps = series.slice(1).map((p, i) => p[0] - series[i][0]).sort((a, b) => a - b), typ = gaps[Math.floor(gaps.length / 2)] || 60;
  series.forEach((p, i) => { const dt = Math.min(typ * 2, (series[i + 1]?.[0] ?? p[0] + typ) - p[0]) / 60; const f = p[1] / ref.max; const z = Z.find((x) => f >= x.from && f < x.to) || (f >= 1 ? Z[4] : null); if (z) z.min += dt; });
  Z.forEach((z) => { z.min = Math.round(z.min * 10) / 10; });
  return Z;
}

// Kleur van de hartslagzone waar bpm in valt (uit de zones van het rapport), of null.
function zoneColorIn(zones, bpm) {
  const i = (zones || []).findIndex((z) => bpm >= z.bpmFrom && bpm < (z.z === 5 ? Infinity : z.bpmTo));
  return i >= 0 ? ZONE_COLORS[i] : null;
}
// hartslagverloop: lijn over de tijd met de zones als achtergrond; of per set (Gym Monster)
function hrChartSvg(h, { W = 640, H = 170 } = {}) {
  const L = 38, R = 10, T = 8, B = 22;
  const zones = h.zones || [];
  const zAttr = (bpm) => { const c = zoneColorIn(zones, bpm); return c ? ` data-zc="${c}"` : ''; };
  if (h.series) {
    const s = h.series, t1 = Math.max(60, s[s.length - 1][0]);
    const vals = s.flatMap((p) => [p[1], p[2] ?? p[1]]);
    let lo = Math.min(...vals) - 8, hi = Math.max(...vals) + 6;
    if (h.ref) { lo = Math.min(lo, h.ref.max * 0.5); hi = Math.max(hi, Math.min(h.ref.max, hi + 4)); }
    const X = (t) => L + (t / t1) * (W - L - R), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
    let g = '';
    zones.forEach((z, i) => { const top = Math.min(hi, z.bpmTo), bot = Math.max(lo, z.bpmFrom); if (top > bot) g += `<rect x="${L}" width="${W - L - R}" y="${Y(top)}" height="${Y(bot) - Y(top)}" fill="${ZONE_COLORS[i]}" opacity=".13"/><text x="${W - R - 4}" y="${Y(top) + 11}" text-anchor="end" style="fill:${ZONE_COLORS[i]};font-size:10px">Z${z.z}</text>`; });
    for (let i = 0; i <= 3; i++) { const v = lo + ((hi - lo) * i) / 3; g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 5}" y="${Y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`; }
    const step = t1 > 3600 ? 900 : t1 > 1800 ? 600 : 300;
    for (let t = 0; t <= t1; t += step) g += `<text x="${X(t)}" y="${H - 5}" text-anchor="middle">${Math.round(t / 60)}′</text>`;
    if (s.some((p) => p[2] != null)) g += `<polyline points="${s.map((p) => `${X(p[0])},${Y(p[2] ?? p[1])}`).join(' ')}" fill="none" stroke="var(--warn)" stroke-width="1" opacity=".45"/>`;
    g += `<polyline points="${s.map((p) => `${X(p[0])},${Y(p[1])}`).join(' ')}" fill="none" stroke="var(--a)" stroke-width="2"/>`;
    // onzichtbare kolommen per meetpunt voor de popup
    s.forEach((p, i) => {
      const x0 = i ? (X(s[i - 1][0]) + X(p[0])) / 2 : L, x1 = i < s.length - 1 ? (X(p[0]) + X(s[i + 1][0])) / 2 : W - R;
      const zi = zones.findIndex((z) => p[1] >= z.bpmFrom && p[1] < (z.z === 5 ? Infinity : z.bpmTo));
      const tipTxt = `${Math.floor(p[0] / 60)}′${String(Math.round(p[0] % 60)).padStart(2, '0')}″\nGemiddeld: ${Math.round(p[1])} bpm${p[2] != null ? `\nMaximaal: ${Math.round(p[2])} bpm` : ''}${zi >= 0 ? `\nZone ${zones[zi].z} · ${zones[zi].label}` : ''}`;
      g += `<rect x="${x0}" y="${T}" width="${Math.max(0.5, x1 - x0)}" height="${H - T - B}" fill="transparent" data-tip="${esc(tipTxt)}"${zAttr(p[1])}/>`;
    });
    return `<svg viewBox="0 0 ${W} ${H}" class="hrsvg" role="img" aria-label="${t('app.hartslagverloopTijdensDeTraining')}">${g}</svg>`;
  }
  // per set (Gym Monster): staafjes, met een stippellijn waar een nieuwe oefening begint
  const ps = h.perSet, hi = Math.max(...ps.map((p) => p.hr)) + 8, lo = Math.min(...ps.map((p) => p.hr), h.ref ? h.ref.max * 0.5 : 999) - 8;
  const bw = (W - L - R) / ps.length, Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let g = '';
  zones.forEach((z, i) => { const top = Math.min(hi, z.bpmTo), bot = Math.max(lo, z.bpmFrom); if (top > bot) g += `<rect x="${L}" width="${W - L - R}" y="${Y(top)}" height="${Y(bot) - Y(top)}" fill="${ZONE_COLORS[i]}" opacity=".13"/>`; });
  for (let i = 0; i <= 3; i++) { const v = lo + ((hi - lo) * i) / 3; g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 5}" y="${Y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`; }
  ps.forEach((p, i) => {
    if (i && p.ex !== ps[i - 1].ex) g += `<line x1="${L + i * bw}" x2="${L + i * bw}" y1="${T}" y2="${H - B}" stroke="var(--muted)" stroke-dasharray="2 3" opacity=".5"/>`;
    const zi = zones.findIndex((z) => p.hr >= z.bpmFrom && p.hr < (z.z === 5 ? Infinity : z.bpmTo));
    g += `<rect x="${L + i * bw + bw * 0.2}" y="${Y(p.hr)}" width="${bw * 0.6}" height="${H - B - Y(p.hr)}" rx="2" fill="var(--a)" opacity=".85" data-tip="${esc(`${p.ex}\nSet ${p.set}: ${p.hr} bpm${zi >= 0 ? `\nZone ${zones[zi].z} · ${zones[zi].label}` : ''}`)}"${zAttr(p.hr)}/>`;
  });
  g += `<text x="${L}" y="${H - 5}">${t('app.set1')}</text><text x="${W - R}" y="${H - 5}" text-anchor="end">${t('app.set', { n: ps.length })}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="hrsvg" role="img" aria-label="${t('app.maximaleHartslagPerSet')}">${g}</svg>`;
}
// Balk met de tijd per hartslagzone.
function zoneBars(zones) {
  const tot = zones.reduce((t, z) => t + (z.min || 0), 0);
  if (!tot) return '';
  return `<div class="zbar">${zones.map((z, i) => (z.min ? `<span style="flex:${z.min};background:${ZONE_COLORS[i]}" title="Z${z.z} ${z.label}: ${n1nl(z.min)} min"></span>` : '')).join('')}</div>
    <div class="zleg">${zones.map((z, i) => `<span><i style="background:${ZONE_COLORS[i]}"></i>Z${z.z} ${z.label} <b>${Math.round(z.min)}′</b> <span class="muted">${z.bpmFrom}–${z.bpmTo}</span></span>`).join('')}</div>`;
}
// Hartslagdeel van het rapport: verloop over de training en per set.
function heartHtml(h) {
  if (!h) return '';
  let out = '';
  if (h.series) out += `<div class="ins-block"><div class="eyebrow">${t('app.hartslagTijdensDeTraining')}</div>${hrChartSvg({ ...h, perSet: null })}${h.zones ? zoneBars(h.zones) : ''}<div class="muted small">${t('app.hartslagUitOokTijdens', { a: esc(h.source), b: h.ref ? t('app.maxBpm', { max: h.ref.max, a: esc(h.ref.how) }) : t('app.vulJeGeboortejaarIn2') })}</div></div>`;
  if (h.perSet) out += `<div class="ins-block"><div class="eyebrow">${t('app.hartslagPerSet')}</div>${hrChartSvg({ ...h, series: null })}<div class="muted small">${t('app.maximaleHartslagPerSet2', { a: h.ref ? t('app.zonesTOV', { max: h.ref.max }) : '' })}</div></div>`;
  return out;
}
// Vergelijking met de laatste 4 keer in het rapport.
function compareHtml(c) {
  if (!c) return '';
  const fmtV = (r, v) => `${Math.round(v).toLocaleString(localeOf())}${r.unit ? ' ' + r.unit : ''}`;
  // up = groen (gunstig), down = rood (ongunstig). Hartslag: lager is beter. Binnen 2% neutraal.
  const tone = (r) => r.tone || (Math.abs(r.pct) <= 2 ? 'muted' : ((r.pct > 0) !== !!r.lowerBetter ? 'up' : 'down'));
  return `<div class="ins-block"><div class="eyebrow">${t('app.vergelekenMet', { a: c.basis === 'same' ? t('app.deLaatsteKeerDeze', { n: c.n }) : t('app.jeLaatsteTrainingen', { n: c.n }) })}</div>
    <table class="cmp"><tbody>${c.rows.map((r) => `<tr><td>${esc(r.label)}</td><td class="num"><b>${fmtV(r, r.cur)}</b></td><td class="num muted">${t('app.gem2', { a: fmtV(r, r.ref) })}</td><td class="num ${tone(r)}">${r.pct > 0 ? '+' : ''}${r.pct}%</td></tr>`).join('')}</tbody></table></div>`;
}
// Tijd onder spanning en rust in het rapport.
function timeHtml(t) {
  if (!t) return '';
  const dur = t.duration || 0, rest = Math.min(t.rest || 0, Math.max(0, dur - t.tut)), other = Math.max(0, dur - t.tut - rest);
  const m = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  return `<div class="ins-block"><div class="eyebrow">${tx('app.tijdOnderSpanning')}</div>
    <div class="big-num">${m(t.tut)} <span class="muted small">min${dur ? tx('app.vanDeTraining', { a: Math.round((t.tut / dur) * 100) }) : ''}</span></div>
    ${dur ? `<div class="zbar"><span style="flex:${t.tut};background:var(--a)" title="${tx('app.onderSpanning')}"></span>${rest ? `<span style="flex:${rest};background:var(--b);opacity:.7" title="${tx('app.rustTussenSets')}"></span>` : ''}${other ? `<span style="flex:${other};background:var(--line)" title="${tx('app.overig')}"></span>` : ''}</div>
    <div class="zleg"><span><i style="background:var(--a)"></i>${tx('app.onderSpanning2')} <b>${m(t.tut)}</b></span>${rest ? `<span><i style="background:var(--b)"></i>${tx('app.rustTussenSets2')} <b>${m(rest)}</b></span>` : ''}${other ? `<span><i style="background:var(--line)"></i>${tx('app.wisselenInstellen')} <b>${m(other)}</b></span>` : ''}</div>` : ''}
    <div class="muted small">${tx('app.gemSPerHerhaling', { a: n1nl(t.perRep), b: t.coverage < 100 ? tx('app.gemetenBijVanDe', { coverage: t.coverage }) : '' })}</div></div>`;
}
// Alle extra blokken van het rapport samen.
function insightsHtml(d) {
  const parts = [compareHtml(d.compare), timeHtml(d.time)].filter(Boolean);
  const note = d.compare?.day ? `<p class="muted small">${t('app.reportDayHealth')}</p>` : '';
  return `${parts.length ? `<div class="ins-grid">${parts.join('')}</div>` : ''}${note}${heartHtml(d.heart)}`;
}
