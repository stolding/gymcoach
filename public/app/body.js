// GymCoach — Tabblad Lichaam: metingen, grenzen, samenstelling, segmenten en Withings.
// Deel van de app in de browser; public/app.js start alles.
import { t, t as tx, tmap, localeOf, has, fmtNum, getLang } from '../i18n.js';
import { askConfirm } from '../dialogs.js';
import { $, actColor, actLabel, actLine, api, busy, esc, fmtDate, state, toast } from './core.js';
import { goSettings } from './about.js';
import { drawRecovery } from './review.js';
import { renderSuspectNotes } from './suspects.js';
import { bandOf, lineChart } from './charts.js';
import { bandTone, ffmiLevel, groupMetrics } from './body-model.js';
import { renderHealthScore } from './overview.js';
import { periodStart, savePeriod } from './stats.js';
import { ZONE_COLORS, hrRefClient, openDay } from './workouts.js';
import { load } from './start.js';

// ---------- lichaamssamenstelling ----------
const COMP = tmap([
  ['kg', '§app.comp.kg', 'kg', 'down'], ['fat', '§app.comp.fat', '%', 'down'], ['fatMass', '§app.comp.fatMass', 'kg', 'down'],
  ['muscle', '§app.comp.muscle', 'kg', 'up'], ['fatFree', '§app.comp.fatFree', 'kg', 'up'], ['bone', '§app.comp.bone', 'kg', 'up'],
  ['water', '§app.comp.water', 'kg', null], ['ecw', '§app.comp.ecw', 'kg', null], ['icw', '§app.comp.icw', 'kg', null],
  ['ecwTbw', '§app.comp.ecwTbw', '', 'down'],
  ['visceral', '§app.comp.visceral', '', 'down'], ['bmr', '§app.comp.bmr', 'kcal', 'up'], ['metAge', '§app.comp.metAge', 'jr', 'down'],
  ['bmi', '§app.comp.bmi', '', null], ['ffmi', '§app.comp.ffmi', '', 'up'], ['musclePct', '§app.comp.musclePct', '%', 'up'],
  ['restHr', '§app.comp.restHr', 'bpm', 'down'], ['pwv', '§app.comp.pwv', 'm/s', 'down'], ['vascAge', '§app.comp.vascAge', 'jr', 'down'],
  ['nerve', '§app.comp.nerve', 'µS', 'up'],
  ['hrv', '§app.comp.hrv', 'ms', 'up'], ['vo2max', '§app.comp.vo2max', 'ml/kg/min', 'up'],
]);
// style-attribuut voor de gekleurde lijn boven een tegel (leeg als er geen zone is)
export const zoneStyle = (color) => (color ? ` style="--zc:${color}"` : '');
// Kleur van de hartslagzone (Z1–Z5) waar bpm in valt, als de maximale hartslag bekend is.
function hrZoneColor(bpm) {
  const ref = hrRefClient(); if (!ref || !(bpm > 0)) return null;
  const f = bpm / ref.max, i = [0.5, 0.6, 0.7, 0.8, 0.9].filter((x) => f >= x).length - 1;
  return i >= 0 ? ZONE_COLORS[i] : null;
}
// Hartslag-tegel: gemiddelde/maximum, gekleurd naar de zone van het gemiddelde.
export const hrTile = (avg, max) => [t('app.hrAvgMax'), `${avg ?? '—'}${max ? `/${max}` : ''}`, hrZoneColor(avg)];

// Richtwaarden per meting (subtiele achtergrond in de grafiek). ok = groen, warn = geel, bad = rood.
// Bronnen: BMI WHO; vet% Gallagher e.a. (2000, naar leeftijd en geslacht); overige zijn grove richtwaarden.
// VO2max: gemiddeld tot goed/uitstekend per leeftijd en geslacht. Onder de 30 geldt de rij 20–29.
function vo2Cut(sex, age) {
  if (!sex || !(age > 0)) return null;
  const rows = sex === 'm'
    ? [[42, 47], [40, 45], [37, 42], [34, 39], [30, 35]]
    : [[33, 38], [31, 36], [29, 34], [26, 31], [23, 28]];
  const idx = age < 30 ? 0 : age < 40 ? 1 : age < 50 ? 2 : age < 60 ? 3 : 4;
  const labels = ['20–29', '30–39', '40–49', '50–59', '60+'];
  const starts = [20, 30, 40, 50, 60];
  return { idx, label: labels[idx], row: starts[idx], avg: rows[idx][0], good: rows[idx][1] };
}
function markVo2Row(dlg) {
  if (!dlg || !state?.settings) return;
  const s = state.settings;
  const age = s.birthYear ? new Date().getFullYear() - s.birthYear : null;
  const sx = ['m', 'v'].includes(s.sex) ? s.sex : (['m', 'v'].includes(s.bandSex) ? s.bandSex : '');
  const cut = vo2Cut(sx, age);
  dlg.querySelectorAll('[data-vo2-age]').forEach((tr) => tr.classList.toggle('on', !!cut && tr.dataset.vo2Age === String(cut.row)));
}
// Polsgolfsnelheid: tot de bovenkant van het leeftijdsgemiddelde is normaal of soepeler. Daarboven, tot en met de grens, is boven gemiddeld. Strikt boven de grens is verhoogde stijfheid.
function pwvCut(age) {
  if (!(age > 0)) return null;
  const rows = [[6.5, 7.5], [7.0, 8.5], [7.8, 9.5], [8.8, 10.5], [10.3, 11.5], [12.0, 13.0]];
  const idx = age < 30 ? 0 : age < 40 ? 1 : age < 50 ? 2 : age < 60 ? 3 : age < 70 ? 4 : 5;
  const labels = ['< 30', '30–39', '40–49', '50–59', '60–69', '70+'];
  const starts = [0, 30, 40, 50, 60, 70];
  return { idx, label: labels[idx], row: starts[idx], avgTop: rows[idx][0], stiff: rows[idx][1] };
}
function markPwvRow(dlg) {
  if (!dlg || !state?.settings) return;
  const age = state.settings.birthYear ? new Date().getFullYear() - state.settings.birthYear : null;
  const cut = pwvCut(age);
  dlg.querySelectorAll('[data-pwv-age]').forEach((tr) => tr.classList.toggle('on', !!cut && tr.dataset.pwvAge === String(cut.row)));
}
function healthBands(metric) {
  const s = state.settings, age = s.birthYear ? new Date().getFullYear() - s.birthYear : null, h = heightM();
  // richtwaarden per man/vrouw; bij een ander geslacht de zelfgekozen tabel
  const sex = ['m', 'v'].includes(s.sex) ? s.sex : s.bandSex;
  const B = (...r) => r.map(([from, to, cls]) => ({ from, to, cls }));
  const ageBands = (a) => a ? B([-Infinity, a + 0.5, 'ok'], [a + 0.5, a + 5.5, 'warn'], [a + 5.5, Infinity, 'bad']) : null;
  switch (metric) {
    case 'bmi': return { bands: B([-Infinity, 18.5, 'warn'], [18.5, 25, 'ok'], [25, 30, 'warn'], [30, Infinity, 'bad']), note: t('app.bmi18525') };
    case 'kg': return h ? { bands: B([-Infinity, 18.5 * h * h, 'warn'], [18.5 * h * h, 25 * h * h, 'ok'], [25 * h * h, 30 * h * h, 'warn'], [30 * h * h, Infinity, 'bad']), note: t('app.gezondGewichtBijCm', { a: Math.round(h * 100), b: Math.round(18.5 * h * h), c: Math.round(25 * h * h) }) } : null;
    case 'fat': {
      if (!sex || !age) return { bands: null, note: tx('app.vulGeslachtOfDe') };
      const t = sex === 'm' ? (age < 40 ? [8, 20, 25] : age < 60 ? [11, 22, 28] : [13, 25, 30]) : (age < 40 ? [21, 33, 39] : age < 60 ? [23, 34, 40] : [24, 36, 42]);
      return { bands: B([-Infinity, t[0], 'warn'], [t[0], t[1], 'ok'], [t[1], t[2], 'warn'], [t[2], Infinity, 'bad']), note: tx('app.gezondVoorJouwLeeftijd', { a: t[0], b: t[1] }) };
    }
    case 'visceral': return { bands: B([-Infinity, 12.5, 'ok'], [12.5, 14.5, 'warn'], [14.5, Infinity, 'bad']), note: t('app.richtwaardeOnder13Gezond') };
    case 'ffmi': {
      // Grenzen zijn inclusief aan de onderkant. 25 (mannen) en 21 (vrouwen) horen nog bij «zeer gespierd»; daarboven is uitzonderlijk.
      if (!sex) return { bands: null, note: t('app.vulGeslachtOfDe2') };
      const edge = sex === 'm' ? [18, 20, 22, 25] : [15, 17, 19, 21];
      const cls = ['ffmi1', 'ffmi2', 'ffmi3', 'ffmi4', 'ffmi5'];
      const name = ['low', 'avg', 'fit', 'high', 'exc'];
      const from = [-Infinity, edge[0], edge[1], edge[2], edge[3] + 0.05];
      const to = [edge[0], edge[1], edge[2], edge[3] + 0.05, Infinity];
      const bands = cls.map((c, i) => ({ from: from[i], to: to[i], cls: c }));
      const legend = cls.map((c, i) => {
        const range = i === 0 ? `< ${edge[0]}` : i === 4 ? `> ${edge[3]}` : `${edge[i - 1]}–${edge[i]}`;
        return { cls: c, label: `${range} ${t('ui.ffmi.short.' + name[i])}` };
      });
      return { bands, legend, lead: t(sex === 'm' ? 'ui.ffmi.men' : 'ui.ffmi.women') };
    }
    case 'restHr': {
      const apple = (state.healthDaily || []).some((d) => d.restHr > 30);
      return { bands: B([-Infinity, 75, 'ok'], [75, 90, 'warn'], [90, Infinity, 'bad']), note: t('app.richtwaardeOnder75Goed') + (apple ? ' · ' + t('app.restHrBron') : '') };
    }
    case 'pwv': {
      const cut = pwvCut(age);
      if (!cut) return { bands: null, note: t('app.vulJeGeboortejaarIn') };
      const edge = 0.05;
      const n = (v) => v.toLocaleString(localeOf(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      const bands = [
        { from: -Infinity, to: cut.avgTop + edge, cls: 'pwvok' },
        { from: cut.avgTop + edge, to: cut.stiff + edge, cls: 'pwvmid' },
        { from: cut.stiff + edge, to: Infinity, cls: 'pwvhigh' },
      ];
      const legend = [
        { cls: 'pwvok', label: `≤ ${n(cut.avgTop)} ${t('ui.pwv.short.avg')}` },
        { cls: 'pwvmid', label: `${n(cut.avgTop)}–${n(cut.stiff)} ${t('ui.pwv.short.mid')}` },
        { cls: 'pwvhigh', label: `> ${n(cut.stiff)} ${t('ui.pwv.short.high')}` },
      ];
      return { bands, legend, lead: cut.label };
    }
    case 'hrv': return { bands: null, note: t('sig.hrvNote') };
    case 'vo2max': {
      const cut = vo2Cut(sex, age);
      if (!cut) {
        const need = !sex && !age ? t('ui.vo2.need') : !sex ? t('app.vulGeslachtOfDe2') : t('app.vulJeGeboortejaarIn');
        return { bands: null, note: `${need} ${t('sig.vo2Note')}` };
      }
      const bands = [
        { from: -Infinity, to: cut.avg, cls: 'vo2low' },
        { from: cut.avg, to: cut.good, cls: 'vo2avg' },
        { from: cut.good, to: Infinity, cls: 'vo2good' },
      ];
      const legend = [
        { cls: 'vo2low', label: `< ${cut.avg} ${t('ui.vo2.short.low')}` },
        { cls: 'vo2avg', label: `${cut.avg}–${cut.good - 1} ${t('ui.vo2.short.avg')}` },
        { cls: 'vo2good', label: `≥ ${cut.good} ${t('ui.vo2.short.good')}` },
      ];
      return { bands, legend, lead: `${t(sex === 'm' ? 'ui.ffmi.men' : 'ui.ffmi.women')}, ${cut.label}`, note: t('sig.vo2Note') };
    }
    case 'ecwTbw': return { bands: B([-Infinity, 0.4, 'ok'], [0.4, 0.45, 'warn'], [0.45, Infinity, 'bad']), note: t('ui.ecw.note') };
    case 'nerve': return {
      bands: B([-Infinity, 40, 'bad'], [40, 60, 'warn'], [60, Infinity, 'ok']),
      legend: [
        { cls: 'bad', label: t('app.nerveLow') },
        { cls: 'warn', label: t('app.nerveMid') },
        { cls: 'ok', label: t('app.nerveOk') },
      ],
      note: t('app.richtwaardeVanaf60S'),
    };
    case 'metAge': case 'vascAge': return age ? { bands: ageBands(age), note: t('app.groenGelijkAanOf', { age }) } : { bands: null, note: t('app.vulJeGeboortejaarIn') };
    default: return null;
  }
}
// lengte in meters: eigen instelling gaat voor, anders uit Withings
const heightM = () => (state.settings.heightCm ? state.settings.heightCm / 100 : state.withings?.height || null);
// BMI per meting berekenen (gewicht / lengte²)
// HRV, VO2max en hartslag in rust van de Apple Watch bij de metingen van de weegschaal voegen.
// Zijn er Apple-dagen voor de rusthartslag, dan verdwijnt de momentmeting van de weegschaal uit deze grafiek.
function withWatch(log) {
  const daily = state.healthDaily || [];
  const extra = daily.filter((d) => d.hrv || d.vo2max || d.restHr > 30);
  if (!extra.length) return log;
  const appleRest = daily.some((d) => d.restHr > 30);
  const out = log.map((b) => {
    const o = { ...b };
    if (appleRest) delete o.restHr;
    return o;
  });
  const byDay = new Map(out.map((b) => [String(b.date).slice(0, 10), b]));
  for (const d of extra) {
    const rest = d.restHr > 30 ? Math.round(d.restHr) : null;
    const b = byDay.get(d.date);
    if (b) {
      if (d.hrv) b.hrv = Math.round(d.hrv);
      if (d.vo2max) b.vo2max = Math.round(d.vo2max * 10) / 10;
      if (rest) b.restHr = rest;
    } else {
      const n = { date: d.date, ...(d.hrv && { hrv: Math.round(d.hrv) }), ...(d.vo2max && { vo2max: Math.round(d.vo2max * 10) / 10 }), ...(rest && { restHr: rest }) };
      out.push(n); byDay.set(d.date, n);
    }
  }
  return out.sort((a, b) => String(a.date).localeCompare(String(b.date)));
}
function withBmi(log) {
  const h = heightM();
  return log.map((b) => {
    const o = { ...b };
    if (h && b.kg) o.bmi = Math.round((b.kg / (h * h)) * 10) / 10;
    if (h && b.fatFree) o.ffmi = Math.round((b.fatFree / (h * h)) * 10) / 10;
    if (b.muscle && b.kg) o.musclePct = Math.round((b.muscle / b.kg) * 1000) / 10;
    if (b.ecw > 0 && b.water > 0) o.ecwTbw = Math.round((b.ecw / b.water) * 1000) / 1000;
    return o;
  });
}
let compMetric = 'fat';
let compTrend = true;
let compTrain = true;
let compZoom = null;
try { compTrain = localStorage.getItem('gc-comp-train') !== 'off'; } catch {}
// tijdsperiode voor de grafieken op de lichaamspagina (gerekend vanaf de laatste meting)
// kalenderperiodes (vanaf maandag / de 1e / 1 januari) en terugkijkperiodes (t/m de laatste meting)
const BODY_RANGES = tmap([['wk', '§app.bodyranges.wk', 'week'], ['mo', '§app.bodyranges.mo', 'month'], ['ytd', '§app.bodyranges.ytd', 'year'],
  ['1m', '§app.bodyranges.1m', 30], ['3m', '§app.bodyranges.3m', 91], ['6m', '§app.bodyranges.6m', 182], ['1y', '§app.bodyranges.1y', 365], ['all', '§app.bodyranges.all', null]]);
export let bodyCompRange = 'all';
export let bodySegRange = 'all';
const rangeStart = (lastDate, rangeKey) => {
  const r = BODY_RANGES.find(([k]) => k === rangeKey);
  if (typeof r?.[2] === 'string') return periodStart(r[2]); // kalenderperiode, niet t.o.v. de laatste meting
  return r?.[2] && lastDate ? daysBefore(lastDate, r[2]) : '';
};
const rangeChips = (id, rangeKey) => `<select id="${id}" class="period-sel" aria-label="${t('ui.stats.periode')}" title="${t('app.kalenderperiodesTellenVanafMaandag')}">
  <optgroup label="${t('ui.stats.kalender')}">${BODY_RANGES.filter((r) => typeof r[2] === 'string').map(([k, l]) => `<option value="${k}" ${k === rangeKey ? 'selected' : ''}>${l}</option>`).join('')}</optgroup>
  <optgroup label="${t('ui.stats.terugkijken')}">${BODY_RANGES.filter((r) => typeof r[2] !== 'string').map(([k, l]) => `<option value="${k}" ${k === rangeKey ? 'selected' : ''}>${l}</option>`).join('')}</optgroup></select>`;
// Koppelt de periodekeuze van één kaart in Lichaam (samenstelling en segmenten apart).
function bindRange(card, id, screen) {
  const el = card.querySelector('#' + id);
  if (!el) return;
  el.addEventListener('change', (ev) => {
    const v = ev.target.value;
    if (screen === 'bodySeg') bodySegRange = v;
    else bodyCompRange = v;
    savePeriod(screen, v);
    if (screen === 'bodyComp') { compZoom = null; renderComposition(); }
    else renderSegments();
  });
}
try { compTrend = localStorage.getItem('gc-comp-trend') !== 'off'; } catch {}

// trendlijn: rechte lijn door alle punten die de grafiek toont
function smoothTrend(points) {
  if (!points || points.length < 2) return [];
  const sorted = [...points].sort((a, b) => String(a.x).localeCompare(String(b.x)));
  const t0 = new Date(sorted[0].x + 'T12:00:00').getTime();
  const xs = sorted.map((p) => (new Date(p.x + 'T12:00:00').getTime() - t0) / 864e5);
  const ys = sorted.map((p) => p.y);
  const n = xs.length;
  const mx = xs.reduce((s, x) => s + x, 0) / n;
  const my = ys.reduce((s, y) => s + y, 0) / n;
  const den = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  const slope = den ? xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / den : 0;
  const at = (x) => Math.round((my + slope * (x - mx)) * 100) / 100;
  return [{ x: sorted[0].x, y: at(xs[0]) }, { x: sorted[n - 1].x, y: at(xs[n - 1]) }];
}

// hoogste waarde tot en met elk punt; een lichtere training trekt de lijn niet omlaag
export function runningMax(points) {
  let best = -Infinity;
  return (points || []).map((p) => {
    best = Math.max(best, p.y);
    return { x: p.x, y: Math.round(best * 10) / 10 };
  });
}
// Namen van segmenten worden in het Nederlands bewaard (instelling); voor het tonen vertaald.
// Labels midden in een zin: klein, behalve in het Duits (zelfstandige naamwoorden met hoofdletter).
export const lc = (x) => (getLang() === 'de' ? String(x) : String(x).toLowerCase());
const segName = (n) => (has('app.seg.' + n) ? t('app.seg.' + n) : n);
const SEG_GUESS = ['Linkerarm', 'Rechterarm', 'Romp', 'Linkerbeen', 'Rechterbeen'];
const SEG_DEFAULT = { 2: 'Linkerarm', 3: 'Rechterarm', 10: 'Linkerbeen', 11: 'Rechterbeen', 12: 'Romp' };
const SEG_COLORS = ['#7aa2ff', '#e0b47a', '#4cc26a', '#e5b84b', '#c77dff', '#ff6b9a'];
const daysBefore = (date, n) => new Date(new Date(date + 'T12:00:00').getTime() - n * 864e5).toISOString().slice(0, 10);

// Laatste meting met een waarde voor key, vóór een datum.
function lastWith(log, key, beforeDate) {
  for (let i = log.length - 1; i >= 0; i--) if (log[i][key] != null && (!beforeDate || log[i].date <= beforeDate)) return log[i];
  return null;
}
// helling per week over alle punten die de grafiek toont
function slopeOf(points) {
  if (!points || points.length < 2) return null;
  const t0 = new Date(points[0].x + 'T12:00:00').getTime();
  const xs = points.map((p) => (new Date(p.x + 'T12:00:00').getTime() - t0) / (7 * 864e5));
  const ys = points.map((p) => p.y);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  if (!den) return null;
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den;
  return { slope, pct: my ? (slope / my) * 100 : 0, to: points[points.length - 1].x };
}

const zoomWhen = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString(localeOf(), { day: 'numeric', month: 'short', year: '2-digit' });

// Lichaamssamenstelling: gewicht, vet, spiermassa met richtwaarden.
// Klein verloop onder een grote tegel (laatste 12 metingen).
function sparkline(vals) {
  if (vals.length < 2) return '';
  const lo = Math.min(...vals), hi = Math.max(...vals), w = 200, h = 36;
  const pts = vals.map((v, i) => `${Math.round((i * w) / (vals.length - 1))},${Math.round(h - 3 - ((v - lo) / (hi - lo || 1)) * (h - 6))}`).join(' ');
  return `<svg class="ct-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="var(--data)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}

function renderComposition() {
  const log = withBmi(withWatch(state.bodyLog));
  const avail = COMP.filter(([k]) => log.some((b) => b[k] != null));
  const card = $('#compCard');
  if (!avail.length) { card.innerHTML = '<h2>' + t('app.lichaamssamenstelling') + '</h2><div class="empty">' + t('app.nogGeenMetingenKoppel') + '</div>'; $('#segCard').classList.add('hidden'); return; }
  if (!avail.some(([k]) => k === compMetric)) compMetric = avail[0][0];
  // Eén tegel per meting. De status (Goed / Let op / Aandacht) komt uit dezelfde banden als de grafiek.
  const tile = ([k, label, unit, good], big) => {
    const cur = lastWith(log, k);
    const old = lastWith(log, k, daysBefore(cur.date, 30)) || log.find((b) => b[k] != null);
    const places = k === 'ecwTbw' ? 3 : 1;
    const roundTo = (v) => Math.round(v * 10 ** places) / 10 ** places;
    const d = old && old !== cur ? roundTo(cur[k] - old[k]) : null;
    const quiet = k === 'ecwTbw' && d != null && Math.abs(d) < 0.005;
    const cls = d == null || d === 0 || !good || quiet ? 'muted' : (d > 0) === (good === 'up') ? 'up' : 'down';
    const num = (v) => k === 'ecwTbw' ? v.toLocaleString(localeOf(), { minimumFractionDigits: 3, maximumFractionDigits: 3 }) : v;
    const band = bandOf(healthBands(k)?.bands, cur[k]);
    const tone = bandTone(band);
    const pillTxt = tone === 'level' ? t('ui.ffmi.short.' + ffmiLevel(band)) : tone ? t('body.pill.' + tone) : '';
    const pill = pillTxt ? `<span class="pill ${tone === 'level' ? '' : tone}">${esc(pillTxt)}</span>` : '';
    // uitleg: vier metingen hebben een eigen venster met richtlijnen, de rest het algemene venster (wat, waar vandaan, hoe lezen)
    const infoOf = { ffmi: ['ui.ffmi.info'], vo2max: ['ui.vo2.info'], pwv: ['ui.pwv.info'], ecwTbw: ['ui.ecw.info'] };
    const hasInfo = k in infoOf || has(`mi.${k}.what`);
    const infoLabel = k in infoOf ? t(infoOf[k][0]) : hasInfo ? t('mi.aria', { name: label }) : '';
    const info = hasInfo ? `<button type="button" class="info-i" data-metric-info="${k}" aria-label="${esc(infoLabel)}"><span aria-hidden="true">i</span></button>` : '';
    const open = hasInfo ? '<div' : '<button type="button"';
    const close = hasInfo ? '</div>' : '</button>';
    const role = hasInfo ? ' role="button" tabindex="0"' : '';
    const spark = big ? sparkline(log.filter((b) => b[k] != null).slice(-12).map((b) => b[k])) : '';
    return `${open} class="ctile ${big ? 'big' : ''} ${k === compMetric ? 'on' : ''}" data-k="${k}"${role} aria-pressed="${k === compMetric}">
      <div class="ct-head"><span class="eyebrow">${label}</span>${info}</div><div class="ct-val"><span class="mid">${num(cur[k])}<small> ${unit}</small></span>${pill}</div>
      <div class="small ${cls}">${d == null ? '—' : `${d > 0 ? '+' : ''}${num(d)} ${unit}`} <span class="muted">${old && old !== cur ? t('app.sinds', { a: esc(old.date.slice(5)) }) : ''}</span></div>${spark}${close}`;
  };
  const byKey = new Map(avail.map((c) => [c[0], c]));
  const tiles = groupMetrics(avail.map(([k]) => k)).map((g) => `<section class="cgroup" aria-label="${esc(t('body.group.' + g.id))}">
      <p class="eyebrow cg-title">${esc(t('body.group.' + g.id))}</p>
      ${g.big.length ? `<div class="ctiles big">${g.big.map((k) => tile(byKey.get(k), true)).join('')}</div>` : ''}
      ${g.small.length ? `<div class="ctiles">${g.small.map((k) => tile(byKey.get(k), false)).join('')}</div>` : ''}
    </section>`).join('');
  const [, mLabel, mUnit, mGood] = COMP.find(([k]) => k === compMetric);
  const ptsAll = log.filter((b) => b[compMetric] != null).map((b) => ({ x: b.date, y: b[compMetric] }));
  const from = rangeStart(ptsAll[ptsAll.length - 1]?.x, bodyCompRange);
  let shown = from ? ptsAll.filter((q) => q.x >= from) : ptsAll;
  if (compZoom) {
    const zoomed = shown.filter((q) => q.x >= compZoom.from && q.x <= compZoom.to);
    if (zoomed.length) shown = zoomed;
    else compZoom = null;
  }
  const tr = slopeOf(shown);
  let trendTxt = '';
  if (tr) {
    const goodDir = compMetric === 'kg' ? (state.settings.goal === 'spieropbouw' ? 'up' : 'down') : mGood;
    const cls = !goodDir || Math.abs(tr.slope) < 0.005 ? '' : (tr.slope > 0) === (goodDir === 'up') ? 'up' : 'down';
    const slopeTxt = tr.slope.toFixed(compMetric === 'ecwTbw' ? 3 : 2);
    trendTxt = `${t('app.trendChart', { a: esc(tr.to.slice(5)) })} <b class="${cls}">${tr.slope >= 0 ? '+' : ''}${slopeTxt} ${compMetric === 'fat' ? t('app.puntWeek') : mUnit ? esc(mUnit) + t('app.week4') : t('app.perWeek')}</b>`;
    if (compMetric === 'kg') trendTxt += ` (${tr.pct.toFixed(2)}%)${state.settings.goal !== 'spieropbouw' ? ' <span class="muted">' + t('app.richtwaardeBijAfvallenCa') + '</span>' : ''}`;
  }
  card.innerHTML = `<div class="row between wrap gap"><h2>${t('app.lichaamssamenstelling')}</h2><span class="muted">${t('body.vs30')}</span></div>
    <div class="cgroups">${tiles}</div>
    <p class="muted small cg-hint">${t('body.pickHint')}</p>
    <div class="row between wrap gap" style="margin-top:1rem"><div class="eyebrow" style="margin:0">${t('app.overTijd', { mLabel, a: mUnit ? ` (${mUnit})` : '' })}</div><div class="row gap wrap"><span class="small">${trendTxt}</span>${rangeChips('compRange', bodyCompRange)}${compZoom ? `<button type="button" class="chip on" id="zoomReset" title="${t('app.zoomReset')}">${esc(zoomWhen(compZoom.from))} – ${esc(zoomWhen(compZoom.to))}</button>` : ''}<button class="chip ${compTrain ? 'on' : ''}" id="trainToggle" aria-pressed="${compTrain}" title="${t('app.toonDeDagenWaarop')}"><span class="dot tm"></span> ${t('app.activiteiten')}</button><button class="chip ${compTrend ? 'on' : ''}" id="trendToggle" aria-pressed="${compTrend}" title="${t('app.trendWhole')}"><span class="dot b"></span> ${t('app.trendlijn')}</button></div></div>
    <div id="chartComp" class="chart tall" title="${esc(t('app.zoomHint'))}"></div>`;
  const series = [{ cls: 'la', label: mLabel, unit: mUnit, points: shown }];
  if (compTrend && shown.length > 2) series.push({ cls: 'lb', label: t('app.trendlijn'), unit: mUnit, points: smoothTrend(shown) });
  const marks = compTrain ? [
    ...(state.trainingDays || []).map((w) => ({ x: w.date, label: w.title + (w.min ? t('app.min5', { min: w.min }) : '') })),
    ...(state.activities || []).map((a) => ({ x: a.date, label: actLine(a), color: actColor(a.type) })),
  ] : [];
  if (compTrain && marks.length) {
    const from2 = series[0].points[0]?.x || '';
    const types = [...new Set((state.activities || []).filter((x) => x.date >= from2).map((x) => x.type))];
    const hasGm = (state.trainingDays || []).some((w) => w.date >= from2);
    if (hasGm || types.length) $('#chartComp').insertAdjacentHTML('afterend', `<div class="band-note small muted">${t('app.streepjesOnderDeGrafiek', { a: hasGm ? '<span class="sw" style="background:var(--ok);opacity:.8"></span>' + t('app.gymMonster') + ' ' : '', b: types.map((t) => `<span class="sw" style="background:${actColor(t)};opacity:.8"></span>${esc(lc(actLabel(t)))}`).join(' ') })}</div>`);
  }
  const hb = healthBands(compMetric);
  if (hb?.note || hb?.legend) {
    const legend = hb.legend?.length
      ? hb.legend.map((x) => `<span class="sw ${x.cls}"></span>${esc(x.label)}`).join(' ')
      : (hb.bands ? `<span class="sw ok"></span>${t('app.goed')} <span class="sw warn"></span>${t('app.letOp')} <span class="sw bad"></span>${t('app.nietGoed')} ` : '');
    const lead = hb.lead ? esc(hb.lead) : '';
    const note = hb.note ? esc(hb.note) : '';
    $('#chartComp').insertAdjacentHTML('afterend', `<div class="band-note small muted">${lead}${lead && (legend || note) ? ' · ' : ''}${legend}${legend && note ? ' ' : ''}${note}</div>`);
  }
  if (!series[0].points.length) $('#chartComp').innerHTML = '<div class="empty">' + t('app.geenMetingenInDeze') + '</div>';
  else lineChart($('#chartComp'), series, {
    bands: hb?.bands, marks, onPick: (d) => openDay(d),
    onZoom: (a, b) => {
      if (!a || !b || a === b) { compZoom = null; renderComposition(); return; }
      const hit = ptsAll.filter((q) => q.x >= a && q.x <= b && (!from || q.x >= from));
      if (!hit.length) return;
      compZoom = { from: a, to: b };
      renderComposition();
    },
  });
  $('#trainToggle').addEventListener('click', () => { compTrain = !compTrain; try { localStorage.setItem('gc-comp-train', compTrain ? 'on' : 'off'); } catch {} renderComposition(); });
  $('#zoomReset')?.addEventListener('click', () => { compZoom = null; renderComposition(); });
  bindRange(card, 'compRange', 'bodyComp');
  $('#trendToggle').addEventListener('click', () => { compTrend = !compTrend; try { localStorage.setItem('gc-comp-trend', compTrend ? 'on' : 'off'); } catch {} renderComposition(); });
  card.querySelectorAll('.ctile').forEach((el) => {
    el.addEventListener('click', () => { compMetric = el.dataset.k; renderComposition(); });
    if (el.tagName !== 'BUTTON') el.addEventListener('keydown', (ev) => {
      if (ev.target.closest('[data-metric-info]')) return;
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); el.click(); }
    });
  });
  card.querySelectorAll('[data-metric-info]').forEach((btn) => btn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const key = btn.dataset.metricInfo;
    if (compMetric !== key) { compMetric = key; renderComposition(); }
    const own = { ffmi: 'ffmiDlg', vo2max: 'vo2Dlg', pwv: 'pwvDlg', ecwTbw: 'ecwDlg' }[key];
    if (!own) {
      const dlg = $('#metricDlg');
      $('#miTitle').textContent = COMP.find((c) => c[0] === key)?.[1] || key;
      $('#miWhat').textContent = t(`mi.${key}.what`);
      $('#miSrc').textContent = t(`mi.${key}.src`);
      $('#miRead').textContent = t(`mi.${key}.read`);
      if (dlg && !dlg.open) dlg.showModal();
      return;
    }
    const dlg = $('#' + own);
    if (key === 'vo2max') markVo2Row(dlg);
    if (key === 'pwv') markPwvRow(dlg);
    if (dlg && !dlg.open) dlg.showModal();
  }));
  renderSegments();
}

let segMetric = 'muscle', segMode = 'delta';
let segTrend = true;
let balHidden = new Set();
try { balHidden = new Set(JSON.parse(localStorage.getItem('gc-bal-hidden') || '[]')); } catch {}
try { segTrend = localStorage.getItem('gc-seg-trend') !== 'off'; } catch {}
let segHidden = new Set();
try { segHidden = new Set(JSON.parse(localStorage.getItem('gc-seg-hidden') || '[]').map(Number)); } catch {}
const saveSegHidden = () => { try { localStorage.setItem('gc-seg-hidden', JSON.stringify([...segHidden])); } catch {} };
const SEG_METRICS = tmap({ muscle: ['§app.segmetrics.muscle', 'kg', 'up'], fatMass: ['§app.segmetrics.fatMass', 'kg', 'down'], fatFree: ['§app.segmetrics.fatFree', 'kg', 'up'], pct: ['§app.segmetrics.pct', '%', 'down'] });
const segVal = (s, m) => m === 'pct' ? (s?.fatMass != null && s?.fatFree != null ? Math.round((s.fatMass / (s.fatMass + s.fatFree)) * 1000) / 10 : null) : s?.[m] ?? null;

// Segmenten per arm, been en romp, met links/rechts-balans.
function renderSegments() {
  const log = state.bodyLog.filter((b) => b.segments && Object.keys(b.segments).length);
  const card = $('#segCard');
  const w = state.withings || {};
  if (!log.length) {
    if (w.connected && w.extended === false) {
      card.classList.remove('hidden');
      card.innerHTML = `<h2>${t('app.perSegment')}</h2><p class="muted">${t('app.withingsGeeftVoorJouw')}</p>`;
    } else card.classList.add('hidden');
    return;
  }
  card.classList.remove('hidden');
  const saved = state.settings.withings?.segmentNames || {};
  const nameOf = (p) => saved[p] || SEG_DEFAULT[p] || `Positie ${p}`;
  const showName = (p) => (saved[p] || SEG_DEFAULT[p] ? segName(saved[p] || SEG_DEFAULT[p]) : t('app.segPosition', { p }));
  const last = log[log.length - 1];
  const old = [...log].reverse().find((b) => b.date <= daysBefore(last.date, 30)) || log[0];
  const positions = [...new Set(log.flatMap((b) => Object.keys(b.segments).map(Number)))].sort((a, b) => a - b);
  const fmtD = (a, b, good) => {
    if (a == null || b == null || old === last) return '';
    const d = Math.round((a - b) * 10) / 10; if (!d) return '';
    return ` <span class="${(d > 0) === (good === 'up') ? 'up' : 'down'} small">${d > 0 ? '+' : ''}${d}</span>`;
  };
  const guessed = positions.some((p) => !saved[p]);
  // links/rechts-balans: (R − L) t.o.v. het gemiddelde in %; bij vet% het verschil in %-punt
  const posOf = (n) => positions.find((p) => nameOf(p) === n);
  const pairs = [[t('app.seg.armen'), 'Linkerarm', 'Rechterarm', '#7aa2ff'], [t('app.seg.benen'), 'Linkerbeen', 'Rechterbeen', '#4cc26a']]
    .map(([label, l, r, color]) => ({ label, l: posOf(l), r: posOf(r), color })).filter((x) => x.l != null && x.r != null);
  const balUnit = segMetric === 'pct' ? t('app.seg.pctPt') : '%';
  const balOf = (b, pr, m = segMetric) => {
    const L = segVal(b.segments?.[pr.l], m), R = segVal(b.segments?.[pr.r], m);
    if (L == null || R == null || !(L + R)) return null;
    return Math.round((m === 'pct' ? R - L : ((R - L) / ((L + R) / 2)) * 100) * 10) / 10;
  };
  const balTxt = (v) => v == null ? '—' : Math.abs(v) < 1 ? t('app.seg.balanced') : t(v > 0 ? 'app.seg.moreRight' : 'app.seg.moreLeft', { v: fmtNum(Math.abs(v)), u: balUnit });
  const balCls = (v) => v == null ? 'muted' : Math.abs(v) < 3 ? 'up' : Math.abs(v) < 8 ? 'balwarn' : 'down';
  // 6e punt op de weegschaal: visceraal vet (een index, geen segment) — klik toont de grafiek bovenaan
  const vLast = lastWith(state.bodyLog, 'visceral');
  const vOld = vLast && (lastWith(state.bodyLog, 'visceral', daysBefore(vLast.date, 30)) || null);
  const vD = vLast && vOld && vOld !== vLast ? Math.round((vLast.visceral - vOld.visceral) * 10) / 10 : null;
  const viscRow = vLast ? `<tr class="click" id="viscRow" title="${t('app.toonVisceraalVetIn')}"><td><span class="segdot" style="background:#ff6b9a"></span>${t('app.visceraalVet')} <span class="muted small">${t('app.buikholteIndex')}</span></td>
    <td class="num muted">—</td><td class="num">${t('app.index', { a: Number(vLast.visceral).toFixed(1), b: vD ? ` <span class="${vD < 0 ? 'up' : 'down'} small">${vD > 0 ? '+' : ''}${vD}</span>` : '' })}</td><td colspan="2" class="muted small">${t('app.metingRichtwaardeOnder13', { a: esc(vLast.date) })}</td></tr>` : '';
  const balTiles = pairs.length ? `<div class="bal-tiles">${pairs.map((pr) => {
    const v = balOf(last, pr), o = old !== last ? balOf(old, pr) : null;
    const L = segVal(last.segments[pr.l], segMetric), R = segVal(last.segments[pr.r], segMetric);
    const d = v != null && o != null ? Math.round((Math.abs(v) - Math.abs(o)) * 10) / 10 : null;
    return `<div class="bal-tile"><div class="eyebrow">${t('app.balans', { a: lc(pr.label), b: esc(lc(SEG_METRICS[segMetric][0])) })}</div>
      <div class="mid ${balCls(v)}">${esc(balTxt(v))}</div>
      <div class="small muted">L ${L ?? '—'} · R ${R ?? '—'} ${esc(SEG_METRICS[segMetric][1])}${d ? ` · <span class="${d < 0 ? 'up' : 'down'}">${t(d < 0 ? 'app.inBalansMeer' : 'app.inBalansMinder')}</span> ${t('app.dan', { a: esc(old.date.slice(5)) })}` : ''}</div></div>`;
  }).join('')}</div>` : '';
  const [mLabel, mUnit] = SEG_METRICS[segMetric];
  const segFrom = rangeStart(last.date, bodySegRange);
  const chartLog = segFrom ? log.filter((b) => b.date >= segFrom) : log;
  card.innerHTML = `<div class="row between wrap gap"><h2>${t('app.perSegment')}</h2><span class="muted">${esc(last.date)}${old !== last ? t('app.verschilTOV', { a: esc(old.date) }) : ''}</span></div>
    ${guessed ? '<p class="small muted" style="margin-top:-.3rem">' + t('app.namenMetZijnEen') + '</p>' : ''}
    <div class="tablewrap"><table><thead><tr><th>${t('app.segment')}</th><th class="num">${t('app.spiermassa')}</th><th class="num">${t('app.vetmassa')}</th><th class="num">${t('app.vetvrijeMassa')}</th><th class="num">${t('app.vet2')}</th></tr></thead><tbody>
    ${positions.map((p, i) => {
      const s = last.segments[p] || {}, o = old.segments?.[p] || {};
      const pct = segVal(s, 'pct');
      const cur = saved[p] || '';
      return `<tr><td><span class="segdot" style="background:${SEG_COLORS[i % SEG_COLORS.length]}"></span><select class="segname" data-p="${p}" aria-label="${t('app.segNameFor', { p })}"><option value="">${esc(SEG_DEFAULT[p] ? segName(SEG_DEFAULT[p]) + ' (?)' : t('app.segPosition', { p }))}</option>${SEG_GUESS.map((g) => `<option value="${g}" ${cur === g ? 'selected' : ''}>${segName(g)}</option>`).join('')}</select></td>
        <td class="num">${s.muscle ?? '—'}${s.muscle != null ? ' kg' : ''}${fmtD(s.muscle, o.muscle, 'up')}</td>
        <td class="num">${s.fatMass ?? '—'}${s.fatMass != null ? ' kg' : ''}${fmtD(s.fatMass, o.fatMass, 'down')}</td>
        <td class="num">${s.fatFree ?? '—'}${s.fatFree != null ? ' kg' : ''}${fmtD(s.fatFree, o.fatFree, 'up')}</td>
        <td class="num">${pct ?? '—'}${pct != null ? '%' : ''}</td></tr>`;
    }).join('')}${viscRow}</tbody></table></div>
    ${balTiles}
    <div class="row between wrap gap" style="margin-top:1rem">
      <div class="eyebrow" style="margin:0">${mLabel} ${segMode === 'bal' ? t('app.verschilLinksRechts0', { balUnit }) : t('app.perSegment2', { a: segMode === 'delta' ? t('app.veranderingSinds', { a: esc(chartLog[0]?.date || '—'), b: segMetric === 'pct' ? '%-punt' : mUnit }) : t('app.absoluut2', { mUnit }) })}</div>
      <div class="row gap wrap">
        <div class="chips small" id="segSwitch">${Object.entries(SEG_METRICS).map(([k, [l]]) => `<button data-m="${k}" class="${k === segMetric ? 'on' : ''}">${l}</button>`).join('')}</div>
        ${rangeChips('segRange', bodySegRange)}
        <button class="chip ${segTrend ? 'on' : ''}" id="segTrendToggle" aria-pressed="${segTrend}" title="${t('app.trendWhole')}"><span class="dot b"></span> ${t('app.trendlijn')}</button>
        <div class="chips small" id="segMode"><button data-v="delta" class="${segMode === 'delta' ? 'on' : ''}">${t('app.verandering')}</button><button data-v="abs" class="${segMode === 'abs' ? 'on' : ''}">${t('app.absoluut')}</button>${pairs.length ? `<button data-v="bal" class="${segMode === 'bal' ? 'on' : ''}">${t('app.balansLR')}</button>` : ''}</div>
      </div>
    </div>
    <div id="chartSeg" class="chart tall"></div>
    ${segMode === 'bal' ? `<div class="seg-toggles bal-toggles">${pairs.map((pr) => `<button class="seg-tg ${balHidden.has(pr.label) ? 'off' : ''}" data-b="${esc(pr.label)}" aria-pressed="${!balHidden.has(pr.label)}"><span class="segdot" style="background:${pr.color}"></span>${esc(pr.label)}</button>`).join('')}</div>` : ''}
    <div class="seg-toggles${segMode === 'bal' ? ' hidden' : ''}">${positions.map((p, i) => `<button class="seg-tg ${segHidden.has(p) ? 'off' : ''}" data-p="${p}" aria-pressed="${!segHidden.has(p)}"><span class="segdot" style="background:${SEG_COLORS[i % SEG_COLORS.length]}"></span>${esc(showName(p))}</button>`).join('')}
      <button class="seg-tg all" data-p="all">${segHidden.size ? t('app.allesTonen') : t('app.allesVerbergen')}</button></div>`;
  bindRange(card, 'segRange', 'bodySeg');
  const visible = positions.map((p, i) => [p, i]).filter(([p]) => !segHidden.has(p));
  if (segMode === 'bal' && !pairs.length) segMode = 'delta';
  if (!chartLog.length) $('#chartSeg').innerHTML = '<div class="empty">' + t('app.geenMetingenInDeze') + '</div>';
  else if (segMode === 'bal') {
    const shown = pairs.filter((pr) => !balHidden.has(pr.label));
    if (!shown.length) $('#chartSeg').innerHTML = '<div class="empty">' + t('app.zetArmenOfBenen') + '</div>';
    else lineChart($('#chartSeg'), shown.flatMap((pr) => {
      // grootte van het verschil (altijd positief); welke kant zwaarder is staat in de tooltip
      const all = log.map((b) => { const v = balOf(b, pr); return v == null ? null : { x: b.date, y: Math.abs(v), note: v > 0 ? t('app.rechtsMeer') : v < 0 ? t('app.linksMeer') : t('app.gelijk') }; }).filter(Boolean);
      const inRange = (q) => !segFrom || q.x >= segFrom;
      const shown = all.filter(inRange);
      const out = [{ color: pr.color, label: `${pr.label}`, unit: balUnit, points: shown }];
      if (segTrend && shown.length > 2) out.push({ color: pr.color, dash: true, label: t('app.trend', { label: pr.label }), unit: balUnit, points: smoothTrend(shown) });
      return out;
    }), { fromZero: true, bands: [{ from: 0, to: 3, cls: 'ok' }, { from: 3, to: 8, cls: 'warn' }, { from: 8, to: Infinity, cls: 'bad' }] });
  } else if (!visible.length) { $('#chartSeg').innerHTML = '<div class="empty">' + t('app.zetMinstensEenSegment') + '</div>'; }
  else lineChart($('#chartSeg'), visible.flatMap(([p, i]) => {
    const all = log.map((b) => ({ x: b.date, y: segVal(b.segments[p], segMetric) })).filter((q) => q.y != null);
    const inRange = (q) => !segFrom || q.x >= segFrom;
    const pts = all.filter(inRange);
    const base = pts[0]?.y ?? 0;
    const rel = (arr) => segMode === 'delta' ? arr.map((q) => ({ x: q.x, y: Math.round((q.y - base) * 100) / 100 })) : arr;
    const color = SEG_COLORS[i % SEG_COLORS.length], unit = segMode === 'delta' && segMetric === 'pct' ? '%-punt' : mUnit;
    const out = [{ color, label: showName(p) + (segMode === 'delta' ? ' (Δ)' : ''), unit, points: rel(pts).map((q) => ({ x: q.x, y: Math.round(q.y * 10) / 10 })) }];
    if (segTrend && pts.length > 2) out.push({ color, dash: true, label: showName(p) + t('app.trend2'), unit, points: rel(smoothTrend(pts)) });
    return out;
  }));
  card.querySelector('.bal-toggles')?.addEventListener('click', (ev) => {
    const b = ev.target.closest('.seg-tg'); if (!b) return;
    if (balHidden.has(b.dataset.b)) balHidden.delete(b.dataset.b); else balHidden.add(b.dataset.b);
    try { localStorage.setItem('gc-bal-hidden', JSON.stringify([...balHidden])); } catch {}
    renderSegments();
  });
  card.querySelector('#segTrendToggle').addEventListener('click', () => { segTrend = !segTrend; try { localStorage.setItem('gc-seg-trend', segTrend ? 'on' : 'off'); } catch {} renderSegments(); });
  card.querySelector('#viscRow')?.addEventListener('click', () => { compMetric = 'visceral'; renderComposition(); $('#compCard').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    card.querySelector('#segSwitch').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; segMetric = b.dataset.m; renderSegments(); });
  card.querySelector('.seg-toggles').addEventListener('click', (ev) => {
    const b = ev.target.closest('.seg-tg'); if (!b) return;
    if (b.dataset.p === 'all') { if (segHidden.size) segHidden.clear(); else positions.forEach((p) => segHidden.add(p)); }
    else { const p = +b.dataset.p; if (segHidden.has(p)) segHidden.delete(p); else segHidden.add(p); }
    saveSegHidden(); renderSegments();
  });
  card.querySelector('#segMode').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; segMode = b.dataset.v; renderSegments(); });
  card.querySelectorAll('.segname').forEach((sel) => sel.addEventListener('change', async () => {
    const n = { ...(state.settings.withings?.segmentNames || {}) };
    if (sel.value) n[sel.dataset.p] = sel.value; else delete n[sel.dataset.p];
    try { const r = await api('PUT', '/api/withings/segments', { names: n }); state.settings.withings.segmentNames = r.segmentNames; toast(t('app.segmentnaamOpgeslagen')); renderSegments(); }
    catch (e) { toast(e.message, true); }
  }));
}

// ---------- lichaam ----------
// Withings als kopregel onder de titel: status, laatste meting en de knoppen.
function renderWithings() {
  const w = state.withings || {};
  const last = lastWith(withBmi(state.bodyLog || []), 'kg')?.date;
  const when = w.lastSync ? new Date(w.lastSync).toLocaleString(localeOf(), { dateStyle: 'short', timeStyle: 'short' }) : t('app.nogNiet');
  $('#withingsCard').innerHTML = `<div class="wh-line">
      ${w.connected
        ? `<span class="wh-dot ok" aria-hidden="true"></span><span>${t('body.wh.on')}</span><span class="muted">· ${t('app.laatstOpgehaald', { a: esc(when) })}${last ? ` · ${t('body.wh.last', { date: esc(fmtDate(last)) })}` : ''}</span>`
        : `<span class="wh-dot" aria-hidden="true"></span><span class="muted">${t('body.wh.off')}${last ? ` · ${t('body.wh.last', { date: esc(fmtDate(last)) })}` : ''}</span>`}
      ${w.lastError ? `<span class="down small">${esc(w.lastError)}</span>` : ''}
    </div>
    <div class="row gap wrap">
      ${w.connected ? `<button type="button" class="btn" id="wSync">${t('app.nuOphalen')}</button><button type="button" class="btn ghost" id="wSyncFull" title="${esc(t('app.withingsHistorieOpnieuwTitle'))}">${t('app.withingsHistorieOpnieuw')}</button>` : `<button type="button" class="btn" id="wLink">${t('body.wh.link')}</button>`}
      <button type="button" class="btn" id="bwAdd">${t('app.metingToevoegen')}</button>
    </div>`;
  $('#wLink')?.addEventListener('click', () => goSettings('withings'));
  const pullWithings = (full) => async () => {
    if (full) toast(t('app.withingsHistorieBezig'));
    const r = await api('POST', '/api/withings/sync' + (full ? '?full=1' : ''));
    toast(t('app.dagEnBijgewerkt', { added: r.added }));
    await load();
    renderBody();
  };
  $('#wSync')?.addEventListener('click', (ev) => busy(ev.currentTarget, pullWithings(false)));
  $('#wSyncFull')?.addEventListener('click', (ev) => busy(ev.currentTarget, pullWithings(true)));
  $('#bwAdd').addEventListener('click', openAddMeasurement);
}

// Venster voor een handmatige meting.
function openAddMeasurement() {
  const dlg = $('#bwDlg');
  const last = lastWith(state.bodyLog, 'kg');
  dlg.innerHTML = `<form method="dialog" class="exd" id="bwForm">
    <div class="exd-head"><div><div class="eyebrow">${t('app.handmatig')}</div><h2>${t('app.metingToevoegen')}</h2></div><button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button></div>
    <div class="row gap wrap">
      <label style="flex:1 1 150px">${t('app.datum')} <input type="date" name="date" required value="${new Date().toISOString().slice(0, 10)}"></label>
      <label style="flex:1 1 120px">${t('app.gewichtKg')} <input type="number" name="kg" step="0.1" min="20" max="400" required placeholder="${last ? last.kg : ''}"></label>
      <label style="flex:1 1 120px">${t('app.vetOptioneel')} <input type="number" name="fat" step="0.1" min="2" max="70"></label>
    </div>
    <p class="muted small" style="margin:0">${t('app.eenHandmatigeMetingOp')}</p>
    <div class="row gap end"><button value="close" class="btn ghost" formnovalidate>${t('ed.cancel')}</button><button value="ok" class="btn accent">${t('ed.save')}</button></div></form>`;
  const f = dlg.querySelector('#bwForm');
  dlg.returnValue = '';
  dlg.onclose = async () => {
    if (dlg.returnValue !== 'ok') return;
    try {
      const r = await api('POST', '/api/bodyweight', { date: f.date.value, kg: +f.kg.value, fat: f.fat.value ? +f.fat.value : null });
      state.bodyLog = r.bodyLog; state.bodySuspects = r.bodySuspects || []; renderSuspectNotes();
      toast(t('app.metingOpgeslagen')); renderBody();
    } catch (e) { toast(e.message, true); }
  };
  dlg.showModal();
}

// Tabblad Lichaam.
// Herstel: eigen vaste periode van 8 weken, opgehaald als je het tabblad opent.
let bodyRecovery = null;
export async function loadBodyRecovery() {
  try { bodyRecovery = await api('GET', '/api/analysis?days=56'); } catch { bodyRecovery = null; }
  $('#recoveryCard')?.classList.toggle('hidden', !bodyRecovery?.recovery);
  if ($('#tab-body').classList.contains('active')) drawRecovery(bodyRecovery);
}
export function renderBody() {
  renderWithings();
  renderHealthScore();
  renderComposition();
  if (bodyRecovery) drawRecovery(bodyRecovery);
  // alle metingen, ook de afwijkende (met een label dat ze niet meetellen)
  const log = [...(state.bodyLog || []), ...(state.bodySuspects || [])].sort((x, y) => String(x.date).localeCompare(String(y.date)));
  $('#bwCount').textContent = `(${log.length})`;
  $('#bwList').innerHTML = log.length ? `<div class="tablewrap"><table><thead><tr><th>${t('app.datum')}</th><th class="num">kg</th><th class="num">${t('app.vet3')}</th><th class="num">${t('app.spier')}</th><th>${t('app.bron')}</th><th></th></tr></thead><tbody>${log.slice().reverse().map((b) => `<tr${b.suspect ? ' class="sus-row-l"' : ''}><td>${esc(b.date)}${b.suspect ? ` <span class="pill attn">${esc(t('sus.notCounted'))}</span>` : ''}</td><td class="num">${b.kg ?? '—'}</td><td class="num">${b.fat ?? '—'}</td><td class="num">${b.muscle ?? '—'}</td><td class="muted">${b.source === 'withings' ? t('ui.settings.withings') : 'handmatig'}</td><td style="text-align:right"><button class="btn small ghost" data-del="${esc(b.date)}">${t('app.verwijder')}</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">' + t('app.nogGeenMetingen2') + '</div>';
}
$('#bwList').addEventListener('click', async (ev) => {
  const d = ev.target.dataset.del;
  if (!d || !await askConfirm(t('app.metingVanVerwijderen', { d }), { danger: true, okText: t('tp.delete') })) return;
  const r = await api('DELETE', '/api/bodyweight?date=' + encodeURIComponent(d));
  state.bodyLog = r.bodyLog; state.bodySuspects = r.bodySuspects || []; renderSuspectNotes(); renderBody();
});
// Zet bodyCompRange vanuit een andere module (een import is alleen-lezen).
export function setBodyCompRange(v) { bodyCompRange = v; }

// Zet bodySegRange vanuit een andere module (een import is alleen-lezen).
export function setBodySegRange(v) { bodySegRange = v; }
