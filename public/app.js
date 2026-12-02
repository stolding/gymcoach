// GymCoach — de app in de browser (één bestand, geen framework).
// Tabbladen: Overzicht, Plan, Doel, Lichaam, Training, Terugkijken en Instellingen.
// Alle gegevens komen van de eigen server via api(); grafieken zijn zelfgemaakte SVG's.
import { bodyMap, MUSCLE_LABELS, figureFor, setDefaultFigure, recoveryFill, fatiguePoints } from './bodymap.js';
import { TERMS_VERSION, termsHtml } from './terms.js';
import { explain } from './explain.js';
import { openEditor, plannedVolume } from './editor.js';
import { t, t as tx, tmap, localeOf, has, setLang, resolveLang, applyI18n, LANGS, fmtNum, doseText, getLang } from './i18n.js';
import { isTimedItem, warmRows } from './warmedit.js';
import { askConfirm, askText } from './dialogs.js';
import { langPicker, storedLang, storeLang } from './langpick.js';
import { weekRingCircles } from './weekring.js';
import { rememberPeriod, rememberedPeriod, keepOnLogout } from './periodpref.js';
import { ACCESSORY_ICON, sessionAccessoryKeys } from './accessories.js';

// taal vóór het inloggen: de keuze op het inlogscherm, anders die van de browser; na het laden die van de gebruiker (zie load)
setLang(resolveLang(storedLang(), navigator.languages || [navigator.language]));
applyI18n();
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const GOAL = tmap({ spieropbouw: '§app.goal.spieropbouw', combinatie: '§app.goal.combinatie', afvallen: '§app.goal.afvallen', gemengd: '§app.goal.gemengd', circuit: '§app.goal.circuit', buiten: '§app.goal.buiten' });
const DAY_TYPES = tmap({ spieropbouw: '§app.daytypes.spieropbouw', combinatie: '§app.daytypes.combinatie', afvallen: '§app.daytypes.afvallen', circuit: '§app.daytypes.circuit', buiten: '§app.daytypes.buiten' });
// categorieën van activiteiten uit Apple Health (de soort zelf, bijv. "Voetbal" of "Padel", staat in a.label)
const ACT = tmap({ wandelen: ['§app.act.wandelen', '#6c9cff', '🚶'], fietsen: ['§app.act.fietsen', '#e5b84b', '🚴'], hardlopen: ['§app.act.hardlopen', '#ff6b9a', '🏃'], zwemmen: ['§app.act.zwemmen', '#4cc9e5', '🏊'], roeien: ['§app.act.roeien', '#9b8cff', '🚣'],
  racket: ['§app.act.racket', '#d6e04b', '🎾'], teamsport: ['§app.act.teamsport', '#3fd29a', '⚽'], water: ['§app.act.water', '#3f8fe0', '🏄'], wintersport: ['§app.act.wintersport', '#a9dcff', '⛷️'], vechtsport: ['§app.act.vechtsport', '#e0705a', '🥊'], dans: ['§app.act.dans', '#ff8fd0', '💃'],
  kracht: ['§app.act.kracht', '#4cc26a', '🏋️'], hiit: ['§app.act.hiit', '#ff9f43', '⚡'], yoga: ['§app.act.yoga', '#c77dff', '🧘'], elliptical: ['§app.act.elliptical', '#7fd1ae', '🏃'], overig: ['§app.act.overig', '#9a9ca1', '•'] });
const actLabel = (t) => (ACT[t] || ACT.overig)[0], actColor = (t) => (ACT[t] || ACT.overig)[1];
// Zelfde lijst als PRESETS in lib/actgoal.js. De browser laadt dat bestand niet.
const ACT_GOAL_IDS = ['wandelen', 'fietsen', 'hardlopen', 'zwemmen', 'roeien', 'padel', 'teamsport', 'yoga', 'hiit', 'elliptical', 'vechtsport', 'dans', 'water', 'wintersport'];
const ACT_GOAL_KM = new Set(['wandelen', 'fietsen', 'hardlopen', 'zwemmen', 'roeien', 'water', 'wintersport', 'elliptical']);
const ACT_GOAL_EASY = ['wandelen', 'fietsen', 'hardlopen'];
// kalenderweek van het plan, zoals in de programmanaam op het toestel ("GC 2026-W45 Full Body A")
function isoWeekOf(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = t.getUTCFullYear(); return { y, w: Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7) }; }
const planIso = (p) => isoWeekOf(new Date(p?.generatedAt || Date.now()));
const planLabel = (p) => { const { y, w } = planIso(p); return `${y}-W${String(w).padStart(2, '0')}`; };
const progName = (p, s) => `GC ${planLabel(p)} ${s.name}`;
const actName = (a) => (a.label ? (has('actname.' + a.label) ? t('actname.' + a.label) : a.label) : actLabel(a.type));
const actLine = (a) => `${actName(a)}${a.km ? ` ${(Math.round(a.km * 10) / 10).toLocaleString(localeOf())} km` : ''}${a.minutes ? ` · ${a.minutes} min` : ''}`;
const DAY_SHORT = tmap({ spieropbouw: '§app.dayshort.spieropbouw', combinatie: '§app.dayshort.combinatie', afvallen: '§app.dayshort.afvallen', circuit: '§app.dayshort.circuit', buiten: '§app.dayshort.buiten' });

let state = null;

// Roept de GymCoach-API aan (JSON); gooit een fout met de melding van de server.
async function api(method, url, data) {
  const headers = data ? { 'content-type': 'application/json' } : {};
  if (storedLang()) headers['accept-language'] = storedLang(); // gekozen taal ook voor meldingen en mails van de server
  const r = await fetch(url, { method, headers, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && j.login) { showAuth('login'); throw new Error(t('app.logOpnieuwIn')); }
  // fout met een code uit het woordenboek: in de taal van de browserkant tonen
  if (!r.ok) throw new Error(j.code && has(j.code) ? t(j.code, j.vars || {}) : j.error || t('app.http', { status: r.status }));
  return j;
}

let toastTimer;
// Korte melding onderin beeld.
function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast' + (err ? ' err' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), err ? 8000 : 3500);
}

// Zet een knop op "bezig" zolang fn loopt.
async function busy(btn, fn) {
  btn.disabled = true;
  try { return await fn(); } catch (e) { toast(e.message, true); } finally { btn.disabled = false; }
}

// ---------- thema ----------
const THEMES = tmap({ dark: ['🌙', '§app.themes.dark'], light: ['☀️', '§app.themes.light'], auto: ['🖥️', '§app.themes.auto'] });
// Licht of donker thema toepassen en onthouden.
function applyTheme(t) {
  const root = document.documentElement;
  if (t === 'auto') delete root.dataset.theme; else root.dataset.theme = t;
  try { localStorage.setItem('gc-theme', t); } catch {}
  const [icon, label] = THEMES[t];
  $('#themeBtn').textContent = icon; $('#themeBtn').title = tx('app.themaKlikOmTe', { label });
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name=theme-color]').content = dark ? '#0f1012' : '#f4f3ef';
}
let theme = 'dark';
try { theme = localStorage.getItem('gc-theme') || 'dark'; } catch {}
applyTheme(theme);
// Thema kiezen (knop in de menubalk of het gebruikersvenster); grafieken opnieuw tekenen in de nieuwe kleuren.
function setTheme(next) {
  theme = next;
  applyTheme(theme); toast(t('app.thema', { a: THEMES[theme][1] }));
  if (state) { renderHome(); if ($('#tab-progress').classList.contains('active')) renderProgress(); if ($('#tab-body').classList.contains('active')) renderBody(); if ($('#tab-goal').classList.contains('active')) drawGoalCharts(); }
}
$('#themeBtn').addEventListener('click', () => { const order = ['dark', 'light', 'auto']; setTheme(order[(order.indexOf(theme) + 1) % 3]); });

// ---------- tabs ----------
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === b));
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + b.dataset.tab));
  if (b.dataset.tab === 'progress') renderProgress();
  if (b.dataset.tab === 'home') renderHome();
  if (b.dataset.tab === 'stats') { loadStats(); loadAnalysis(); renderBigCal(); }
  if (b.dataset.tab === 'settings') { loadAccount(); loadHealth(); if (state?.me?.role === 'admin') loadUsers(); }
  if (b.dataset.tab === 'body') renderBody();
  if (b.dataset.tab === 'goal') loadGoal();
}));

// ---------- charts (SVG, geen dependencies) ----------
// series: [{ cls, label, unit, points: [{x: 'YYYY-MM-DD', y}] }]
const fmtDate = (x) => { const d = new Date(String(x).slice(0, 10) + 'T12:00:00'); if (isNaN(d)) return String(x); const t = d.toLocaleDateString(localeOf(), { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1); };
// eenheid voor de y-as: kort en leesbaar
const axisUnit = (u) => ({ '%-punt': '%-pt' }[u] ?? u ?? '');
const fmtTick = (v, dec, unit) => `${v.toLocaleString(localeOf(), { minimumFractionDigits: dec, maximumFractionDigits: dec })}${unit ? (/^[%×]/.test(unit) ? '' : ' ') + unit : ''}`;

// Lijngrafiek (SVG) met een of meer reeksen, as-labels en tooltip.
function lineChart(el, series, { yLabel = '', fromZero = false, yUnit, marks = [], onPick, bands = null, shades = null, tipNote = null, zoneColor = null, spanDates = false, ySpan = null, onZoom = null } = {}) {
  const pts = series.flatMap((s) => s.points);
  if (pts.length < 1) { el.innerHTML = '<div class="empty">' + t('app.nogGeenData') + '</div>'; return; }
  // eenheid op de y-as: expliciet, of de gemeenschappelijke eenheid van alle reeksen
  const units = [...new Set(series.map((s) => s.unit || ''))];
  const unit = axisUnit(yUnit ?? (units.length === 1 ? units[0] : ''));
  const xs = [...new Set(pts.map((p) => p.x))].sort();
  // activiteiten krijgen een eigen strook tussen de grafiek en de datums
  const inMarks = xs.length > 1 ? marks.filter((m) => m.x >= xs[0] && m.x <= xs[xs.length - 1]) : [];
  const perDay = {}; for (const m of inMarks) perDay[m.x] = (perDay[m.x] || 0) + 1;
  const stackMax = Math.max(0, ...Object.values(perDay));
  const STRIP = stackMax ? 6 + stackMax * 6 : 0;
  const W = el.clientWidth || 600, H = el.clientHeight || 220, R = 12, T = 10, B = 26 + STRIP;
  let L = 40;
  const ys = pts.map((p) => p.y).concat((shades || []).flatMap((s) => [s.y0, s.y1]).filter((n) => Number.isFinite(n)));
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (lo === hi) { lo -= 1; hi += 1; }
  // krachtdoel: de as dekt het hele doel, zodat een kleine dip klein blijft
  if (Array.isArray(ySpan) && ySpan.length === 2 && ySpan.every((n) => Number.isFinite(n))) {
    lo = Math.min(lo, ySpan[0], ySpan[1]);
    hi = Math.max(hi, ySpan[0], ySpan[1]);
    const mid = (ySpan[0] + ySpan[1]) / 2;
    const minSpan = Math.max(Math.abs(ySpan[1] - ySpan[0]), Math.abs(mid) * 0.12, 8);
    if (hi - lo < minSpan) { const extra = (minSpan - (hi - lo)) / 2; lo -= extra; hi += extra; }
  }
  // met richtwaarden: bereik iets oprekken tot de dichtstbijzijnde grens, zodat je ziet waar je zit
  if (bands?.length) {
    const span = Math.max(hi - lo, Math.abs(hi) * 0.05);
    const edges = bands.flatMap((b) => [b.from, b.to]).filter(Number.isFinite);
    const below = edges.filter((e) => e < lo).sort((a, b) => b - a)[0];
    const above = edges.filter((e) => e > hi).sort((a, b) => a - b)[0];
    if (below != null && lo - below <= span * 1.5) lo = below - span * 0.15;
    if (above != null && above - hi <= span * 1.5) hi = above + span * 0.15;
  }
  const pad = (hi - lo) * 0.1; lo -= pad; hi += pad;
  if (fromZero) { lo = 0; hi = Math.max(hi, 2); }
  // datums op een echte tijdas (gaten in de metingen blijven zichtbaar); anders gelijk verdeeld
  const isDate = xs.every((x) => /^\d{4}-\d{2}-\d{2}$/.test(x));
  const tOf = (x) => new Date(x + 'T12:00:00').getTime();
  const t0 = isDate ? tOf(xs[0]) : 0, t1 = isDate ? tOf(xs[xs.length - 1]) : 1;
  const X = (x) => L + (xs.length === 1 ? (W - L - R) / 2 : (isDate ? (tOf(x) - t0) / (t1 - t0) : xs.indexOf(x) / (xs.length - 1)) * (W - L - R));
  const Y = (y) => T + (1 - (y - lo) / (hi - lo)) * (H - T - B);
  let g = '';
  const dec = hi - lo < 1 ? 2 : hi - lo < 10 ? 1 : 0;
  L = Math.max(40, Math.max(fmtTick(lo, dec, unit).length, fmtTick(hi, dec, unit).length) * 6.4 + 12);
  // richtwaarden als lichte achtergrondbanden (alleen het deel binnen het zichtbare bereik)
  for (const b of bands || []) {
    const top = Math.min(hi, b.to), bot = Math.max(lo, b.from);
    if (top <= bot) continue;
    g += `<rect class="band ${b.cls}" x="${L}" width="${W - R - L}" y="${Y(top)}" height="${Y(bot) - Y(top)}"/>`;
  }
  g += shadeRects(shades, X, T, H - B);
  for (let i = 0; i <= 4; i++) {
    const v = lo + ((hi - lo) * i) / 4;
    g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${esc(fmtTick(v, dec, unit))}</text>`;
  }
  const step = Math.ceil(xs.length / 6);
  // over meerdere jaren: maand + jaar tonen (bijv. mrt '24), anders maand-dag
  const multiYear = /^\d{4}-/.test(xs[0]) && String(xs[0]).slice(0, 4) !== String(xs[xs.length - 1]).slice(0, 4);
  const MND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  const xl = (x) => multiYear ? `${MND[+String(x).slice(5, 7) - 1]} '${String(x).slice(2, 4)}` : String(x).slice(5);
  const spanLab = (iso, long) => {
    const month = MND[Math.max(0, +String(iso).slice(5, 7) - 1)] || '';
    return long ? `${month} ${String(iso).slice(0, 4)}` : `${+String(iso).slice(8, 10)} ${month}`;
  };
  if (spanDates && isDate && xs.length > 1 && t1 > t0) {
    const a = xs[0], b = xs[xs.length - 1];
    const long = a.slice(0, 4) !== b.slice(0, 4) || (t1 - t0) > 366 * 864e5;
    const ticks = [{ x: a, anchor: 'start' }];
    if (W - L > 260) {
      const mid = new Date(t0 + (t1 - t0) / 2);
      const iso = `${mid.getFullYear()}-${String(mid.getMonth() + 1).padStart(2, '0')}-${String(mid.getDate()).padStart(2, '0')}`;
      if (iso > a && iso < b) ticks.push({ x: iso, anchor: 'middle' });
    }
    ticks.push({ x: b, anchor: 'end' });
    for (const m of ticks) g += `<text x="${X(m.x)}" y="${H - 6}" text-anchor="${m.anchor}">${esc(spanLab(m.x, long))}</text>`;
  } else if (isDate && xs.length > 1) {
    for (let k = 0; k <= 5; k++) {
      const d = new Date(t0 + ((t1 - t0) * k) / 5).toISOString().slice(0, 10);
      g += `<text x="${L + ((W - L - R) * k) / 5}" y="${H - 6}" text-anchor="${k === 0 ? 'start' : k === 5 ? 'end' : 'middle'}">${esc(xl(d))}</text>`;
    }
  } else xs.forEach((x, i) => { if ((i % step === 0 && i <= xs.length - step / 2) || i === xs.length - 1) g += `<text x="${X(x)}" y="${H - 6}" text-anchor="middle">${esc(xl(x))}</text>`; });
  // overlay: trainingsdagen als lichte verticale balkjes (alleen op een tijdas)
  const markDays = isDate && xs.length > 1 ? marks.filter((m) => m.x >= xs[0] && m.x <= xs[xs.length - 1]) : [];
  const dayW = Math.max(2, Math.min(10, (W - L - R) / ((t1 - t0) / 864e5 || 1)));
  // streepjes onderaan op één lijn; alleen bij meerdere activiteiten op dezelfde dag gestapeld
  const stack = {};
  for (const m of markDays) {
    const st = m.color ? ` style="fill:${m.color}"` : '';
    const n = (stack[m.x] = (stack[m.x] ?? -1) + 1);
    // in een eigen strook onder de grafiek: geen kleurvlak over de richtwaarden (goed / let op / niet goed) heen
    g += `<rect class="tmark-tick"${st} x="${X(m.x) - dayW / 2}" y="${H - B + 5 + n * 6}" width="${dayW}" height="5" rx="1"/>`;
  }
  for (const s of series) {
    const st = s.color ? ` style="stroke:${s.color}${s.dash ? ';stroke-dasharray:4 3;stroke-width:1.6;opacity:.9' : ''}"` : '';
    if (!s.dotsOnly) g += `<polyline class="${s.cls || 'la'}"${st} points="${s.points.map((q) => `${X(q.x)},${Y(q.y)}`).join(' ')}"/>`;
    if (!s.noDots && (s.dotsOnly || ((s.cls === 'la' || s.color) && !s.dash)) && xs.length <= 120) s.points.forEach((q) => { g += `<circle class="pt"${s.color ? ` style="fill:${s.color}"` : ''} cx="${X(q.x)}" cy="${Y(q.y)}" r="${s.color ? 2.4 : 3}"/>`; });
  }
  // hulplijn en markeringen voor de muis: onzichtbaar tot je over de grafiek beweegt
  g += `<line class="guide" visibility="hidden" y1="${T}" y2="${H - B}" x1="0" x2="0"/>` + series.map((s, i) => `<circle class="hl ${s.cls || 'la'}" visibility="hidden"${s.color ? ` style="stroke:${s.color}"` : ''} data-i="${i}" r="5" cx="0" cy="0"/>`).join('');
  el.innerHTML = `<div class="chartbox"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(yLabel)}">${g}</svg><div class="ctip hidden"></div></div>`;

  // hover/tap: dichtstbijzijnde meetpunt tonen
  const hoverXs = [...new Set([...xs, ...markDays.map((m) => m.x)])];
  const svg = el.querySelector('svg'), tip = el.querySelector('.ctip'), guide = el.querySelector('.guide'), hls = el.querySelectorAll('.hl');
  let zooming = false;
  const show = (ev) => {
    if (zooming) return;
    const r = svg.getBoundingClientRect();
    const mx = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) * (W / r.width);
    let best = xs[0], bd = Infinity;
    for (const x of hoverXs) { const d = Math.abs(X(x) - mx); if (d < bd) { bd = d; best = x; } }
    const cx = X(best);
    guide.setAttribute('x1', cx); guide.setAttribute('x2', cx); guide.setAttribute('visibility', 'visible');
    let rows = '', topY = H;
    series.forEach((s, i) => {
      const q = s.points.find((p) => p.x === best);
      const c = hls[i];
      if (!q) { c.setAttribute('visibility', 'hidden'); return; }
      c.setAttribute('cx', cx); c.setAttribute('cy', Y(q.y)); c.setAttribute('visibility', 'visible'); topY = Math.min(topY, Y(q.y));
      const dot = s.cls === 'lb' ? 'b' : s.cls === 'lc' ? 'c' : s.cls === 'ld' ? 'd' : 'a';
      rows += `<div class="trow"><span class="dot ${dot}"${s.color ? ` style="background:${s.color}"` : ''}></span>${esc(s.label || yLabel || 'Waarde')}: <b>${q.y}${s.unit ? ' ' + esc(s.unit) : ''}</b>${q.note ? ` <span class="muted">${esc(q.note)}</span>` : ''}</div>`;
      if (Array.isArray(q.detail)) rows += q.detail.map((line) => `<div class="trow sub">${esc(line)}</div>`).join('');
    });
    const tr = markDays.filter((m) => m.x === best);
    if (tr.length) rows += tr.map((m) => `<div class="trow"><span class="dot tm"${m.color ? ` style="background:${m.color}"` : ''}></span>${m.color ? '' : t('app.getraind')}<b>${esc(m.label)}</b></div>`).join('');
    tip.dataset.x = best;
    // gekleurde lijn bovenaan: de band (goed/let op/niet goed) of zone waar de waarde van de eerste reeks in valt
    const q0 = series[0]?.points.find((p) => p.x === best);
    const zc = q0 ? (zoneColor ? zoneColor(q0.y) : BAND_COLORS[bandOf(bands, q0.y)]) : null;
    tip.classList.toggle('zoned', !!zc); if (zc) tip.style.setProperty('--zc', zc); else tip.style.removeProperty('--zc');
    const note = tipNote ? tipNote(best) : '';
    tip.classList.toggle('kcal', !!note);
    tip.innerHTML = `<div class="tdate">${esc(fmtDate(best))}</div>${rows}${note}${tr.length && onPick ? '<div class="small muted">' + t('app.klikVoorDetails') + '</div>' : ''}`;
    tip.classList.remove('hidden');
    const px = (cx / W) * r.width, py = (topY / H) * r.height;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    // nooit over de trainingsstreepjes en de x-as: de popup blijft boven de onderkant van het grafiekvlak
    const plotBottom = ((H - B) / H) * r.height - 4;
    let left = px - tw / 2, top = py - th - 12;
    if (top < 0) {
      // geen ruimte boven het punt: naast de hulplijn, verticaal rond het punt
      top = py - th / 2;
      left = px + 14 + tw <= r.width ? px + 14 : px - tw - 14;
    }
    top = Math.min(top, plotBottom - th);
    tip.style.left = Math.min(Math.max(left, 0), r.width - tw) + 'px';
    tip.style.top = top + 'px';
  };
  const hide = () => { tip.classList.add('hidden'); guide.setAttribute('visibility', 'hidden'); hls.forEach((c) => c.setAttribute('visibility', 'hidden')); };
  svg.addEventListener('mousemove', show); svg.addEventListener('mouseleave', hide);
  if (onPick && markDays.length) {
    svg.style.cursor = 'pointer';
    svg.addEventListener('click', (ev) => { show(ev); const d = tip.dataset.x; if (d && markDays.some((m) => m.x === d)) onPick(d); });
  }
  svg.addEventListener('touchstart', show, { passive: true }); svg.addEventListener('touchmove', show, { passive: true });
  if (onZoom && isDate && xs.length > 1 && t1 > t0) {
    svg.style.cursor = 'crosshair';
    svg.style.touchAction = 'none';
    const sel = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    sel.style.pointerEvents = 'none';
    sel.setAttribute('class', 'zoom-sel');
    sel.setAttribute('visibility', 'hidden');
    svg.appendChild(sel);
    let drag = null;
    let suppressClick = false;
    const at = (ev) => {
      const r = svg.getBoundingClientRect();
      const p = ev.touches ? ev.touches[0] : ev;
      return { x: (p.clientX - r.left) * (W / r.width), y: (p.clientY - r.top) * (H / r.height) };
    };
    const dateAt = (sx) => {
      const f = Math.min(1, Math.max(0, (sx - L) / (W - L - R)));
      const d = new Date(t0 + f * (t1 - t0));
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    svg.addEventListener('click', (ev) => {
      if (!suppressClick) return;
      suppressClick = false;
      ev.stopImmediatePropagation();
      ev.preventDefault();
    }, true);
    svg.addEventListener('dblclick', (ev) => { ev.preventDefault(); onZoom(null, null); });
    svg.addEventListener('pointerdown', (ev) => {
      if (ev.button != null && ev.button !== 0) return;
      const p = at(ev);
      if (p.x < L || p.x > W - R || p.y < T || p.y > H - B) return;
      drag = { ...p, moved: false };
      try { svg.setPointerCapture(ev.pointerId); } catch { /* de sleep volgt de muis ook zonder capture */ }
    });
    svg.addEventListener('pointermove', (ev) => {
      if (!drag) return;
      const p = at(ev);
      if (Math.hypot(p.x - drag.x, p.y - drag.y) > 5) drag.moved = true;
      if (!drag.moved) return;
      ev.preventDefault();
      zooming = true;
      hide();
      const x = Math.max(L, Math.min(drag.x, p.x, W - R));
      const x2 = Math.min(W - R, Math.max(drag.x, p.x, L));
      const y = Math.max(T, Math.min(drag.y, p.y, H - B));
      const y2 = Math.min(H - B, Math.max(drag.y, p.y, T));
      sel.setAttribute('x', x); sel.setAttribute('y', y);
      sel.setAttribute('width', Math.max(0, x2 - x)); sel.setAttribute('height', Math.max(0, y2 - y));
      sel.setAttribute('visibility', 'visible');
    });
    const endDrag = (ev) => {
      if (!drag) return;
      const moved = drag.moved;
      const startX = drag.x;
      drag = null;
      zooming = false;
      sel.setAttribute('visibility', 'hidden');
      if (!moved) return;
      suppressClick = true;
      const a = dateAt(startX), b = dateAt(at(ev).x);
      const from = a < b ? a : b, to = a < b ? b : a;
      if (from !== to) onZoom(from, to);
    };
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', () => { drag = null; zooming = false; sel.setAttribute('visibility', 'hidden'); });
  }
}

// Staafgrafiek (SVG) voor een reeks waarden.
function barChart(el, items, { unit = '' } = {}) {
  if (!items.length) { el.innerHTML = '<div class="empty">' + t('app.nogGeenData') + '</div>'; return; }
  const W = el.clientWidth || 600, H = el.clientHeight || 200, R = 10, T = 10, B = 26;
  const raw = Math.max(...items.map((i) => i.y), 1);
  const L = Math.max(44, fmtTick(raw, 0, unit).length * 6.4 + 12);
  // ronde asstappen (1, 2, 2,5 of 5 × 10^n)
  let ticks, hi;
  if (raw <= 6) { ticks = Math.ceil(raw); hi = ticks; }
  else {
    const mag = 10 ** Math.floor(Math.log10(raw / 4));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((st) => raw / st <= 5);
    ticks = Math.ceil(raw / step); hi = ticks * step;
  }
  const bw = (W - L - R) / items.length;
  let g = '';
  for (let i = 0; i <= ticks; i++) {
    const v = (hi * i) / ticks, y = T + (1 - v / hi) * (H - T - B);
    g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text x="${L - 6}" y="${y + 4}" text-anchor="end">${esc(fmtTick(Math.round(v), 0, unit))}</text>`;
  }
  items.forEach((it, i) => {
    const h = (it.y / hi) * (H - T - B), x = L + i * bw;
    g += `<rect class="bar" x="${x + bw * 0.15}" y="${H - B - h}" width="${bw * 0.7}" height="${h}" rx="3"><title>${esc(it.x)}: ${esc(fmtTick(it.y, 0, unit))}</title></rect>`;
    if (i % Math.ceil(items.length / 8) === 0) g += `<text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${esc(it.x.slice(5))}</text>`;
  });
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${g}</svg>`;
}

// ---------- plan ----------
function renderSyncStatus() {
  const m = state.meta || {};
  const s = $('#syncStatus');
  if (state.setup && !state.setup.speediance) { s.textContent = t('app.speedianceNogNietGekoppeld'); s.title = t('app.instellingenSpeedianceAccount'); s.style.color = ''; return; }
  if (m.lastSyncError) { s.textContent = t('app.syncFout'); s.title = m.lastSyncError; s.style.color = 'var(--warn)'; }
  else if (m.lastSync) { s.textContent = t('app.gesynct') + new Date(m.lastSync).toLocaleString(localeOf(), { dateStyle: 'short', timeStyle: 'short' }); s.style.color = ''; s.title = ''; }
  else s.textContent = t('app.nogNietGesynct');
}

const pushMob = () => state?.settings?.pushMobility === 'on';
// Kleur van een advies: omhoog, omlaag of neutraal.
function noteClass(n = '') { return n.startsWith('↑') ? 'up' : n.startsWith('↓') ? 'down' : ''; }

const FOCUS_LABELS = tmap({ armen: '§app.focuslabels.armen', borst: '§app.focuslabels.borst', schouders: '§app.focuslabels.schouders', bovenrug: '§app.focuslabels.bovenrug', onderrug: '§app.focuslabels.onderrug', core: '§app.focuslabels.core', billen: '§app.focuslabels.billen', benen: '§app.focuslabels.benen' });
const FOCUS_WORDS = {
  armen: ['arm', 'biceps', 'triceps'], borst: ['borst', 'pecs', 'chest'], schouders: ['schouder', 'delt'],
  bovenrug: ['bovenrug', 'rug', 'lats', 'trapez'], onderrug: ['onderrug', 'lage rug'], core: ['buik', 'core', 'abs', 'romp'],
  billen: ['bil', 'glute'], benen: ['been', 'benen', 'quad', 'hamstring', 'kuit'],
};
const setsSummary = (e) => `${e.sets.length} × ${e.sets[0]?.reps} · ${e.sets[0]?.weight} kg`;
// Oefeningen, warming-up en cooldown. Dezelfde lijst staat ingeklapt op de kaart en in de hover.
function exerciseRows(s) {
  const warm = s.warmup && (s.warmup.mobility.length + s.warmup.cable.length)
    ? `<button type="button" class="row-item wc" data-open="warm"><span class="ri-dot warm"></span><span class="ri-name">${t('ed.warmup')}</span><span class="ri-sum">${t('app.oef6Min', { a: s.warmup.mobility.length + s.warmup.cable.length })}</span><span class="ri-chev" aria-hidden="true">›</span></button>`
    : '';
  const ex = (s.exercises || []).map((e, i) => `
        <button type="button" class="row-item${exDone(s, e) ? ' ex-done' : ''}" data-open="ex" data-i="${i}">
          ${exDone(s, e) ? '<span class="ri-check" title="' + t('app.gedaan3') + '">✓</span>' : `<span class="ri-dot ${e.focus ? 'focus' : ''}" title="${e.focus ? t('app.focusDezeWeek') : ''}"></span>`}
          <span class="ri-name">${e.group ? `<span class="badge ss">${esc(e.group)}${s.exercises.slice(0, i + 1).filter((x) => x.group === e.group).length}</span> ` : ''}${esc(e.title)}</span>
          <span class="ri-sum">${e.sets?.length ? setsSummary(e) : '—'}${/^↑/.test(e.note || '') ? ' <span class="up">↑</span>' : /^↓/.test(e.note || '') ? ' <span class="down">↓</span>' : ''}</span>
          <span class="ri-chev" aria-hidden="true">›</span>
        </button>`).join('');
  const cool = s.cooldown?.length
    ? `<button type="button" class="row-item wc" data-open="cool"><span class="ri-dot cool"></span><span class="ri-name">${t('ed.cooldown')}</span><span class="ri-sum">${t('app.stretchesMin', { n: s.cooldown.length, a: coolMin(s.cooldown) })}</span><span class="ri-chev" aria-hidden="true">›</span></button>`
    : '';
  return warm + ex + cool;
}
const MAX_MUSCLE = () => Math.max(1, ...Object.values(state.plan?.muscles || {}));

// ---------- vorige weken ----------
// Het tabblad Plan kan terugbladeren naar bewaarde weekplannen: per training gepland tegenover gedaan, per oefening.
const nlNum = (n) => Number(n || 0).toLocaleString(localeOf(), { maximumFractionDigits: 1 });
let pastWeek = null;       // null = deze week, anders "2026-W44"
const exOpen = new Set(); // kaarten waarvan de oefeningenlijst open staat
let weekList = null;       // [{ week, planned, done, … }] uit het archief, nieuwste eerst
let pastData = null;       // het rapport van de bekeken week

// Haalt de lijst met bewaarde weken op (één keer per bezoek aan Plan).
async function loadWeekList() {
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
function renderPlan() {
  const plan = state.plan;
  const wrap = $('#sessions');
  const coachOn = !!(state.settings?.ai?.provider && state.settings.ai.provider !== 'none');
  $('#coachBtn')?.classList.toggle('hidden', !coachOn);
  if (!plan || state.setup?.needed) {
    $('#planTitle').textContent = t('ui.plan.weekplan');
    $('#planMeta').innerHTML = state.setup?.needed ? '' + t('app.nogGeenPlanDoorloop') + ' <a href="#" data-go-tab="home">' + t('ui.tabs.overzicht') + '</a>' + t('app.speedianceAccountJeVoorkeuren') + '' : t('app.nogGeenPlanKlik');
    $('#planOverview').innerHTML = ''; wrap.innerHTML = ''; return;
  }
  if (pastWeek) return renderPastWeek();
  $('#planTitle').textContent = t('app.week3', { w: planIso(plan).w, y: planIso(plan).y });
  updateWeekNav();
  // Een wandeling of andere activiteit telt mee zodra er deze week een bijpassende binnenkomst is.
  const nPlan = plan.sessions.length;
  const nDone = plan.sessions.filter((x) => (x.outdoor || x.type === 'buiten') ? outdoorActs(x).length > 0 : doneOf(x)).length;
  $('#planMeta').innerHTML = t('app.perWeekBron', { a: GOAL[plan.goal] || plan.goal, daysPerWeek: plan.daysPerWeek, b: esc(String(plan.source || '').replace('regels', t('app.src.rules'))) }) + (plan.deload ? ' · <span class="badge warn"' + (plan.deloadReason === 'recovery' ? ` title="${t('sig.deloadEarly')}"` : '') + '>' + t('app.deloadWeek') + (plan.deloadReason === 'recovery' ? ' · ' + t('sig.deloadEarlyShort') : '') + '</span>' : '')
    + (nDone ? ` · <span class="badge ok">${t('app.vanGedaan', { nDone, nGym: nPlan, a: nDone >= nPlan ? t('app.weekCompleet') : '' })}</span>` : '');

  renderWeekMap();

  const slotBtns = `<button class="btn ghost" data-act="replace">${t('ed.replace')}</button><button class="btn ghost" data-act="remove">${t('ed.removeFromPlan')}</button>`;
  wrap.innerHTML = plan.sessions.map((s) => s.outdoor ? `
    <article class="card session outdoor${outdoorCardClass(s)}" data-key="${esc(s.key)}">
      <header data-open="plan" tabindex="0" role="button" title="${esc(t('ui.plan.openSession'))}" aria-label="${esc(t('ui.plan.openSession'))}"><div><h3>${weekdayBadge(s)}${esc(s.name)}</h3><div class="muted small">${outdoorMeta(s)}</div></div>
        <div class="out-ico" aria-hidden="true">${ACT[s.activity]?.[2] || '🚶‍♂️🚴'}</div></header>
      <p class="small">${esc(s.advice || '')}</p>
      ${outdoorDone(s)}
      ${outdoorGoalLine(s)}
      ${outdoorMeters(s)}
      <p class="muted small">${t('app.geenProgrammaVoorDe')}</p>
      ${outdoorActBanners(s)}
      <footer>${slotBtns}</footer>
    </article>` : `
    <article class="card session${doneOf(s) ? ' done' : ''}${exOpen.has(s.key) ? '' : ' ex-shut'}" data-key="${esc(s.key)}">
      <header data-open="plan" tabindex="0" role="button" title="${esc(t('ui.plan.openSession'))}" aria-label="${esc(t('ui.plan.openSession'))}"><div><h3>${weekdayBadge(s)}${esc(s.name)}${s.locked ? ` <span class="badge lock-on" title="${t('ed.locked')}">🔒 ${t('ed.badgeLocked')}</span>` : ''}${s.edited ? ` <span class="badge">${t('ed.badgeEdited')}</span>` : ''}${s.custom ? ` <span class="badge custom">${t('ed.badgeCustom')}</span>` : ''}${s.short ? ` <span class="badge">${t('app.shortBadge')}</span>` : ''}${s.lightened ? ` <span class="badge" title="${t('sig.lightenedHint')}">${t('sig.lightened')}</span>` : ''}</h3><div class="muted small">${t('app.minOefeningen', { estMinutes: s.estMinutes, n: s.exercises.length, a: s.type && s.type !== 'eigen' && plan.goal === 'gemengd' ? ` · <span class="badge">${esc(DAY_SHORT[s.type] || s.type)}</span>` : s.type === 'circuit' ? ' · <span class="badge">' + t('app.cardioCircuit') + '</span>' : '', b: doneOf(s) ? '' : s.pushedAt ? '· <span class="badge ok">' + t('app.opToestel') + '</span>' : s.changedAfterPush ? '· <span class="badge warn">' + t('app.gewijzigdOpnieuwOpToestel') + '</span>' : '' })}</div></div>
        <div class="head-side">${accessoryIcons(s)}<div class="mini-map">${bodyMap(s.muscles || {}, { height: 92, labels: false, title: s.name })}</div></div>${exerciseRows(s) ? `<div class="ex-pop">${exerciseRows(s)}</div>` : ''}</header>
      ${whenPick(s)}
      ${(s.shifts || []).map((sh) => `<p class="small shift">${esc(t('plan.shift', { title: sh.title, from: sh.from, muscle: t('bm.' + sh.muscle), pct: fatiguePoints(sh.pct) }))}</p>`).join('')}
      ${exerciseRows(s) ? `<button type="button" class="ex-fold-btn" data-act="fold" aria-expanded="${exOpen.has(s.key) ? 'true' : 'false'}">${t('app.exList')}<span class="ri-chev" aria-hidden="true">›</span></button><div class="ex-fold">${exerciseRows(s)}</div>` : ''}
      ${doneBanner(s)}
      <footer>${doneOf(s) ? `
        <button class="btn accent" data-act="view">${t('app.bekijkTraining')}</button>
        <button class="btn ghost" data-act="edit">${t('ed.edit')}</button>
        <button class="btn ghost" data-act="lock" title="${s.locked ? t('ed.unlockHint') : t('ed.lockHint')}">${s.locked ? t('ed.unlock') : t('ed.lock')}</button>
        ${s.edited ? `<button class="btn ghost" data-act="revert">${t('ed.reset')}</button>` : ''}
        <button class="btn ghost" data-act="push">${t('app.opnieuwOpToestel')}</button>
        ${slotBtns}` : `
        <button class="btn ghost" data-act="edit">${t('ed.edit')}</button>
        <button class="btn ghost" data-act="lock" title="${s.locked ? t('ed.unlockHint') : t('ed.lockHint')}">${s.locked ? t('ed.unlock') : t('ed.lock')}</button>
        ${s.edited ? `<button class="btn ghost" data-act="revert">${t('ed.reset')}</button>` : ''}
        ${slotBtns}
        ${state.settings.ai?.provider && state.settings.ai.provider !== 'none' ? `<button class="btn ghost" data-act="coach" title="${t('app.laatDeAiCoach')}">${t('app.aiAdvies')}</button>` : ''}
        <button class="btn ghost" data-act="dry">${t('app.controleer')}</button>
        <button class="btn accent" data-act="push">${t('app.zetOpGymMonster')}</button>`}
      </footer>
    </article>`).join('');
  highlightSessions();
}

// Zelfde telling als "4 van 5 gedaan": kracht uit het plan én een wandeling die deze week binnen is.
function planRingCount() {
  const plan = state.plan;
  const gym = state.overview?.week?.done || 0;
  if (!plan?.sessions?.length) return { done: gym };
  const done = plan.sessions.filter((x) => (x.outdoor || x.type === 'buiten') ? outdoorActs(x).length > 0 : doneOf(x)).length;
  return { done };
}
// training uit het plan die deze week al gedaan is
const normName = (x) => String(x || '').toLowerCase().replace(/[（(].*?[)）]/g, '').replace(/[^a-z0-9]+/g, '');
const doneOf = (s) => state.planDone?.[s.key] || null;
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
function actGoalName(id) { return id === 'padel' ? t('nt.act.padel') : (ACT[id]?.[0] || id); }
function actGoalText(p) {
  if (!p) return '';
  const km = p.km ? t('goal.form.proposalKm', { km: Number(p.km).toLocaleString(localeOf()) }) : '';
  return t('goal.form.proposalLine', { times: p.times, min: p.minutes, km });
}
function fixedActId(session) {
  if (!session?.outdoor && session?.type !== 'buiten') return '';
  if (normName(session.activityLabel) === 'padel') return 'padel';
  if (session.activity && ACT_GOAL_IDS.includes(session.activity)) return session.activity;
  return '';
}
function goalsForCard(session) {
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
  const top = Object.entries(plan.muscles || {}).sort((a, b) => b[1] - a[1]);
  if (selMuscle && !plan.muscles?.[selMuscle]) selMuscle = null;
  const fatigue = weekRecoveryScores(plan);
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
    <div class="wm-fig">${bodyMap(fatigue, { height: 340, title: t('app.spiergroepenDezeWeek'), selected: selMuscle, figure: figureFor(state.settings || {}), scale: 'recovery', caption: (k, pct) => `${MUSCLE_LABELS[k]}: ${fatigueLabel(pct)}` })}
      <div class="muted small" style="text-align:center">${t('app.klikOpEenSpiergroep')}</div></div>
    <div class="wm-info">
      <div class="eyebrow">${t('ui.stats.dezeWeek')}</div>
      ${plan.focus?.length ? `<div class="chips-inline">${plan.focus.map((f) => `<span class="chip on">${esc(FOCUS_LABELS[f] || f)}</span>`).join('')}</div>` : '<div class="muted small">' + t('app.geenFocusGekozenEvenwichtig') + '</div>'}
      ${plan.wish ? `<div class="wish">“${esc(plan.wish)}”</div>` : ''}
      <div class="eyebrow" style="margin-top:.8rem">${t('app.setsPerSpiergroepIncl')}</div>
      <div class="mbars">${top.map(([k, v]) => `<button class="mbar ${selMuscle === k ? 'on' : selMuscle ? 'off' : ''}" data-m="${k}" aria-pressed="${selMuscle === k}"><span>${esc(MUSCLE_LABELS[k] || k)}</span><div class="ht"><div class="hf" style="width:${(v / top[0][1]) * 100}%"></div></div><b>${Math.round(v * 10) / 10}${fatOf(k)}</b></button>`).join('')}</div>
      ${detail}
      ${balanceHtml(plan)}
      <p class="muted small">${t('rec.legend')}</p>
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
const DAY_SLOTS = [[6, 9], [9, 12], [12, 15], [15, 18], [18, 21], [21, 24]];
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
// Herstelpercentage zoals het binnenkomt. Alleen de balkhoogte blijft binnen 0–100; het getal niet.
function recoveryReading(pct) {
  const n = Number(pct);
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : 0;
}
// Zelfde kleur als het figuur. Elke vermoeidheid kleurt mee, ook een meewerkende spier.
function weekGridFill(pct) {
  return recoveryFill(pct);
}
const WB_GRAD = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><defs><linearGradient id="wbGrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--ok)"/></linearGradient></defs><rect x="1.5" y="1.5" width="13" height="13" rx="2" fill="url(#wbGrad)"/></svg>';
const WB_STACK = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="1.5" y="9" width="13" height="5.5" rx="1.2" fill="var(--accent)"/><rect x="1.5" y="1.5" width="13" height="6.5" rx="1.2" fill="var(--ok)"/></svg>';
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

// gekozen spiergroep ook in de trainingskaarten uitlichten (primair sterk, secundair licht, rest gedimd)
function highlightSessions() {
  const plan = state.plan; if (!plan) return;
  document.querySelectorAll('#sessions .session').forEach((card) => {
    const s = plan.sessions.find((x) => x.key === card.dataset.key); if (!s) return;
    let sets = 0;
    card.querySelectorAll('.ex-fold .row-item').forEach((row) => {
      row.classList.remove('mh-primary', 'mh-secondary', 'mh-dim');
      row.querySelector('.mh-tag')?.remove();
      const twin = card.querySelector(row.dataset.open === 'ex'
        ? `.ex-pop .row-item[data-open="ex"][data-i="${row.dataset.i}"]`
        : `.ex-pop .row-item[data-open="${row.dataset.open}"]`);
      if (!selMuscle) {
        if (twin) { twin.classList.remove('mh-primary', 'mh-secondary', 'mh-dim'); twin.querySelector('.mh-tag')?.remove(); }
        return;
      }
      const e = row.dataset.open === 'ex' ? s.exercises[+row.dataset.i] : null;
      const w = e?.muscles?.[selMuscle] || 0;
      if (!w) row.classList.add('mh-dim');
      else {
        sets += e.sets.length * w;
        row.classList.add(w >= 1 ? 'mh-primary' : 'mh-secondary');
        row.querySelector('.ri-name').insertAdjacentHTML('beforeend', ` <span class="mh-tag">${w >= 1 ? 'primair' : 'secundair'}</span>`);
      }
      if (twin) {
        twin.classList.remove('mh-primary', 'mh-secondary', 'mh-dim');
        twin.querySelector('.mh-tag')?.remove();
        twin.classList.add(...[...row.classList].filter((c) => c.startsWith('mh-')));
        const tag = row.querySelector('.mh-tag');
        if (tag) twin.querySelector('.ri-name').insertAdjacentHTML('beforeend', tag.outerHTML);
      }
    });
    const mm = card.querySelector('.mini-map');
    if (mm) mm.innerHTML = bodyMap(s.muscles || {}, { height: 92, labels: false, title: s.name, selected: selMuscle });
    card.querySelector('.mh-sum')?.remove();
    card.classList.toggle('mh-none', !!selMuscle && sets === 0);
    if (selMuscle) card.querySelector('header > div').insertAdjacentHTML('beforeend', `<div class="mh-sum small">${sets ? t('app.mhSets', { n: fmtNum(sets), m: esc(lc(MUSCLE_LABELS[selMuscle] || selMuscle)) }) : t('app.mhNone', { m: esc(lc(MUSCLE_LABELS[selMuscle] || selMuscle)) })}</div>`);
  });
}
$('#planOverview').addEventListener('click', (ev) => {
  const modeBtn = ev.target.closest('[data-wb-mode]');
  if (modeBtn) { setRecoveryBars(modeBtn.dataset.wbMode); return; }
  if (ev.target.closest('[data-clear]')) { selMuscle = null; renderWeekMap(); return; }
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
function savePlanSoon() {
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
function openSession(session) {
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
        <div class="legend"><span class="sq m1"></span>${t('app.licht')} <span class="sq m2"></span>${t('app.gemiddeld')} <span class="sq m3"></span>${t('app.veel')}</div>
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
  const rows = session.outdoor ? `<p class="small">${esc(session.advice || '')}</p>${outdoorDone(session)}${outdoorActBanners(session)}${activityEditor(session)}` : `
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
  const act = btn.dataset.act;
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
function openExercise(session, i) {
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
const coolMin = (list) => Math.max(1, Math.round((list || []).reduce((t, c) => {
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
function openWarmCool(session, which) {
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
function renderCoach(c) {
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


// ---------- overzicht ----------
// Beperkte Markdown uit de gezondheidsstatus: koppen, lijsten, tabellen en vet. De tekst wordt eerst geëscaped.
function inlineMd(s) {
  return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
}
// Kolomsoort in de trendtabel, in de taal van het antwoord.
function healthCol(label) {
  const s = label.trim().toLowerCase();
  if (/[\u0394\u2206\u03B4]/.test(label) || /delta|verschil|änderung|aenderung|change|endring/.test(s)) return 'delta';
  if (s.includes('trend') || /pijl|richting|arrow/.test(s)) return 'trend';
  if (/beoordel|oordeel|assessment|rating|bewertung|vurdering|duiding/.test(s)) return 'judge';
  return '';
}
// Goed, aandacht of neutraal, afgeleid van de beoordeling. Een pijl omhoog is niet vanzelf gunstig.
function healthTone(judge) {
  const s = judge.toLowerCase();
  if (/slecht|risico|ongunstig|verhoogd|te hoog|te laag|poor|elevated|schlecht|risiko|erhöht|dårlig|forhøyet/.test(s)) return 'bad';
  if (/let op|attention|caution|achtung|pass på/.test(s)) return 'watch';
  if (/onderkant|bovenkant|below average|above average|unteres mittel|øvre|nedre|matig|moderate|mäßig|moderat/.test(s)) return 'watch';
  if (/\bgoed\b|gunstig|prima|uitstekend|\bgood\b|favour|favor|günstig|\bgut\b|\bbra\b|utmerket/.test(s)) return 'good';
  return 'flat';
}
function renderHealthMd(src) {
  const lines = String(src || '').split(/\r?\n/);
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^#{1,3}\s+/.test(line)) {
      out.push(`<h3>${inlineMd(line.replace(/^#+\s+/, ''))}</h3>`);
      i++; continue;
    }
    if (line.trim().startsWith('|') && lines[i + 1] && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i++]);
      const cells = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
      const head = cells(rows[0]);
      const kinds = head.map(healthCol);
      const judgeAt = kinds.indexOf('judge');
      const toneOf = (raw) => {
        if (judgeAt >= 0) return healthTone(raw[judgeAt] || '');
        let tone = '';
        for (const c of raw) {
          const t = healthTone(c);
          if (t === 'bad') return 'bad';
          if (t === 'watch') tone = 'watch';
          else if (t === 'good' && !tone) tone = 'good';
        }
        return tone;
      };
      out.push('<div class="tablewrap"><table class="health-table"><thead><tr>' + head.map((c) => `<th>${inlineMd(c)}</th>`).join('') + '</tr></thead><tbody>'
        + rows.slice(2).map((r) => {
          const raw = cells(r);
          const tone = toneOf(raw);
          return '<tr>' + raw.map((c, n) => {
            const mark = tone && (kinds[n] === 'delta' || kinds[n] === 'trend' || kinds[n] === 'judge');
            const body = inlineMd(c).replace(/[↑⬇↓⬆→➡]/g, (ch) => `<span class="ht-arrow">${ch === '⬇' || ch === '↓' ? '↓' : ch === '⬆' || ch === '↑' ? '↑' : '→'}&#xFE0E;</span>`);
            return `<td${mark ? ` class="ht-${tone}"` : ''}>${body}</td>`;
          }).join('') + '</tr>';
        }).join('')
        + '</tbody></table></div>');
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(inlineMd(lines[i++].replace(/^\s*[-*]\s+/, '')));
      out.push('<ul>' + items.map((it) => `<li>${it}</li>`).join('') + '</ul>');
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) items.push(inlineMd(lines[i++].replace(/^\s*\d+\.\s+/, '')));
      out.push('<ol>' + items.map((it) => `<li>${it}</li>`).join('') + '</ol>');
      continue;
    }
    const para = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !/^#{1,3}\s+/.test(lines[i]) && !lines[i].trim().startsWith('|') && !/^\s*[-*]\s+/.test(lines[i]) && !/^\s*\d+\.\s+/.test(lines[i])) para.push(lines[i++]);
    out.push(`<p>${inlineMd(para.join(' '))}</p>`);
  }
  return out.join('');
}

function renderHealth() {
  const el = $('#healthStatusCard');
  if (!el) return;
  const h = state.meta?.healthStatus;
  el.classList.remove('hidden');
  const when = h?.at ? new Date(h.at).toLocaleString(localeOf(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  el.innerHTML = `<div class="row between wrap gap">
      <div><div class="eyebrow">${t('app.health.title')}</div><div class="muted small">${t('app.health.lead')}</div></div>
      <button type="button" class="btn accent" id="healthBtn">${h?.text ? t('app.health.refresh') : t('app.health.make')}</button>
    </div>
    ${h?.text ? `<div class="health-md">${renderHealthMd(h.text)}</div><div class="muted small">${t('app.health.at', { when })} · ${esc(h.provider || '')}${h.model ? ' · ' + esc(h.model) : ''}</div><p class="muted small">${t('app.health.disclaimer')}</p>` : `<p class="muted" style="margin:.6rem 0 0">${t('app.health.empty')}</p>`}`;
  $('#healthBtn').addEventListener('click', (ev) => {
    const btn = ev.currentTarget;
    const label = btn.textContent;
    btn.textContent = t('app.health.thinking');
    busy(btn, async () => {
      try {
        const r = await api('POST', '/api/health-status');
        if (!state.meta) state.meta = {};
        state.meta.healthStatus = r;
        renderHealth();
      } catch (e) { btn.textContent = label; throw e; }
    });
  });
}

function spark(values, { w = 120, h = 32, cls = 'sp' } = {}) {
  if (!values || values.length < 2) return '';
  const lo = Math.min(...values), hi = Math.max(...values), r = hi - lo || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 3 - ((v - lo) / r) * (h - 6)}`).join(' ');
  const last = pts.split(' ').pop().split(',');
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${pts}"/><circle cx="${last[0]}" cy="${last[1]}" r="2.6"/></svg>`;
}
// Achtergrond van het tekort: de hele kolom van die dag, niet alleen het vlak tussen twee lijnen.
function shadeRects(shades, X, top, bottom) {
  const rows = (shades || []).filter((s) => s.x);
  rows.sort((a, b) => String(a.x).localeCompare(String(b.x)));
  let out = '';
  for (let i = 0; i < rows.length; i++) {
    const s = rows[i];
    if (!s.cls) continue;
    const x = X(s.x);
    const prev = i > 0 ? X(rows[i - 1].x) : null;
    const next = i < rows.length - 1 ? X(rows[i + 1].x) : null;
    const halfL = prev == null ? (next == null ? 6 : (next - x) / 2) : (x - prev) / 2;
    const halfR = next == null ? (prev == null ? 6 : (x - prev) / 2) : (next - x) / 2;
    out += `<rect class="kcal-gap ${s.cls}" x="${x - halfL}" y="${top}" width="${Math.max(1, halfL + halfR)}" height="${Math.max(1, bottom - top)}"/>`;
  }
  return out;
}
function sparkPoints(rows) {
  return (rows || []).filter((row) => row.intake > 0 || row.target > 0 || row.maintenance > 0 || row.rmr > 0);
}
function intakeTip(day) {
  if (!day || !(day.maintenance > 0) || !(day.target > 0)) return '';
  const maintenance = Math.round(day.maintenance);
  const intake = day.intake > 0 ? Math.round(day.intake) : null;
  const lines = [
    t('goal.tip.how'),
    t('goal.tip.parts', { maintenance: goalInt(maintenance), rmr: goalInt(day.rmr), sedentary: goalInt(day.sedentary), active: goalInt(day.activeMean) }),
    t('goal.tip.want', { kcal: goalInt(day.planned) }),
  ];
  if (day.floored) lines.push(t('goal.tip.floor'));
  if (intake != null) {
    lines.push(t('goal.tip.real', { kcal: goalInt(maintenance - intake), maintenance: goalInt(maintenance), intake: goalInt(intake) }));
    if (day.rmr > 0 && day.intake < day.rmr) lines.push(t('goal.tip.low'));
  }
  return lines.map((s) => `<div class="trow sub">${esc(s)}</div>`).join('');
}
function intakeValueRows(day) {
  const rows = [
    ['a', 'goal.legend.intake', day.intake],
    ['b', 'goal.legend.target', day.target],
    ['c', 'goal.legend.maintenance', day.maintenance],
    ['d', 'goal.legend.bmr', day.rmr],
  ];
  return rows.filter(([, , v]) => v > 0).map(([dot, key, v]) => `<div class="trow"><span class="dot ${dot}"></span>${esc(t(key))}: <b>${goalInt(v)} kcal</b></div>`).join('') + intakeTip(day);
}
function goalSpark(rows) {
  const pts = sparkPoints(rows);
  if (pts.length < 2) return '';
  const vals = pts.flatMap((row) => [row.intake, row.target, row.maintenance, row.rmr].filter((v) => v > 0));
  if (vals.length < 2) return '';
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1, w = 168, h = 48;
  const xAt = (i) => (i / (pts.length - 1)) * w;
  const yAt = (v) => h - 4 - ((v - lo) / span) * (h - 8);
  const xy = (v, i) => `${xAt(i)},${yAt(v)}`;
  let shades = '';
  pts.forEach((row, i) => {
    if (!(row.intake > 0) || !(row.maintenance > 0) || !row.tone) return;
    const x = xAt(i);
    const prev = i > 0 ? xAt(i - 1) : null;
    const next = i < pts.length - 1 ? xAt(i + 1) : null;
    const halfL = prev == null ? (next == null ? 4 : (next - x) / 2) : (x - prev) / 2;
    const halfR = next == null ? (prev == null ? 4 : (x - prev) / 2) : (next - x) / 2;
    shades += `<rect class="kcal-gap ${row.tone}" x="${x - halfL}" y="0" width="${Math.max(1, halfL + halfR)}" height="${h}"/>`;
  });
  const line = (key, cls) => {
    const p = pts.map((row, i) => (row[key] > 0 ? xy(row[key], i) : null)).filter(Boolean);
    return p.length > 1 ? `<polyline class="${cls}" points="${p.join(' ')}"/>` : '';
  };
  const drawn = shades + line('rmr', 'base') + line('maintenance', 'need') + line('target', 'b') + line('intake', '');
  return drawn ? `<svg class="goal-sp" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${drawn}</svg>` : '';
}
function bindIntakeSpark(host, rows) {
  const svg = host?.querySelector('svg.goal-sp');
  const pts = sparkPoints(rows);
  if (!svg || pts.length < 2) return;
  let tip = document.querySelector('#goalSparkTip');
  if (!tip) {
    tip = document.createElement('div');
    tip.id = 'goalSparkTip';
    tip.className = 'ctip gtip kcal hidden';
    document.body.appendChild(tip);
  }
  const hide = () => tip.classList.add('hidden');
  const show = (ev) => {
    const r = svg.getBoundingClientRect();
    const p = ev.touches ? ev.touches[0] : ev;
    const mx = (p.clientX - r.left) * (168 / r.width);
    let best = 0, bd = Infinity;
    pts.forEach((row, i) => {
      const x = pts.length === 1 ? 84 : (i / (pts.length - 1)) * 168;
      const d = Math.abs(x - mx);
      if (d < bd) { bd = d; best = i; }
    });
    const day = pts[best];
    tip.innerHTML = `<div class="tdate">${esc(fmtDate(day.date))}</div>${intakeValueRows(day)}`;
    tip.classList.remove('hidden');
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.min(Math.max(8, p.clientX - tw / 2), innerWidth - tw - 8) + 'px';
    tip.style.top = Math.max(8, p.clientY - th - 14) + 'px';
  };
  svg.addEventListener('mousemove', show);
  svg.addEventListener('mouseleave', hide);
  svg.addEventListener('touchstart', show, { passive: true });
}
// Voortgangsring (SVG). Elke volledige ronde van het weekdoel is een eigen ring.
function ring(done, target) {
  const dNum = Math.max(0, Number(done) || 0);
  const tNum = Math.max(0, Number(target) || 0);
  const extraN = Math.max(0, dNum - tNum);
  const label = extraN > 0 ? t('app.ringExtra', { done: dNum, target: tNum, extra: extraN }) : t('app.ringLabel', { done: dNum, target: tNum });
  const num = `<text x="65" y="63" text-anchor="middle" class="ring-num">${dNum}<tspan class="ring-of">/${tNum}</tspan></text>
    <text x="65" y="84" text-anchor="middle" class="ring-lbl">${t('app.dezeWeek')}</text>`;
  return `<svg viewBox="0 0 130 130" class="ring" role="img" aria-label="${esc(label)}">
    ${weekRingCircles(dNum, tNum)}${num}</svg>`;
}
const fmt = (n) => Number(n || 0).toLocaleString(localeOf());
// Verschil met vorige week als gekleurd percentage.
function delta(cur, prev, unit = '%') {
  if (!prev) return '<span class="muted">' + t('app.geenVergelijking') + '</span>';
  if (!cur) return `<span class="muted">${t('app.vorigeWeekKg', { a: fmt(prev) })}</span>`;
  const d = Math.round(((cur - prev) / prev) * 100);
  return `<span class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}${unit}</span> <span class="muted">${t('app.tOVVorige')}</span>`;
}

// Tabblad Overzicht: deze week, volgende training, trends, kalender en activiteiten.
// Herstelscore en afvaltempo op het overzicht (lib/signals.js). Uitleg en bronnen: 'Hoe GymCoach werkt' → signalen.
const SIG_STATE = tmap({ good: '§sig.state.good', watch: '§sig.state.watch', easy: '§sig.state.easy' });
function sigLine(s) {
  const lvl = s.level >= 2 ? 'down' : s.level === 1 ? 'balwarn' : 'up';
  const txt = s.key === 'restHr' ? t('sig.restHr', { recent: fmtNum(s.recent), base: fmtNum(s.base), d: (s.delta > 0 ? '+' : '') + fmtNum(s.delta) })
    : s.key === 'hrv' ? t('sig.hrv', { recent: fmtNum(s.recent), base: fmtNum(s.base), p: (s.pct > 0 ? '+' : '') + s.pct })
    : s.key === 'reps' ? t('sig.reps', { recent: s.recent, base: s.base })
    : t('sig.slow', { recent: s.recent, base: s.base });
  return `<li><span class="sig-dot ${lvl}"></span>${esc(txt)}</li>`;
}
const SCORE_ORDER = {
  body: ['fat', 'visceral', 'ffmi', 'bmi', 'bonePct'],
  heart: ['restHr', 'pwv', 'vascDelta'],
  fitness: ['vo2max', 'hrv'],
  other: ['nerve', 'metDelta', 'ecwTbw'],
};
const SCORE_UNIT = { fat: '%', visceral: '', ffmi: '', bmi: '', bonePct: '%', restHr: 'bpm', pwv: 'm/s', vascDelta: 'yr', vo2max: '', hrv: 'ms', nerve: 'µS', metDelta: 'yr', ecwTbw: '' };
function scoreBand(n) {
  if (n == null || !Number.isFinite(Number(n))) return '';
  if (n >= 7) return 'good';
  if (n >= 5.5) return 'mid';
  return 'low';
}
function scoreNum(n) {
  return fmtNum(n, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
// Verschil in scorepunten. Onder 0,2 telt als gelijk, net als bij de totaalscore.
function scoreShift(now, was) {
  if (now == null || was == null || !Number.isFinite(Number(now)) || !Number.isFinite(Number(was))) return null;
  return Math.round((Number(now) - Number(was)) * 10) / 10;
}
function basePart(raw) {
  if (raw == null) return null;
  return typeof raw === 'number' ? { score: raw, value: null } : raw;
}
function metricDigits(id) {
  return id === 'ecwTbw' ? 3 : id === 'ffmi' || id === 'bmi' || id === 'pwv' || id === 'bonePct' || id === 'vo2max' || id === 'fat' || id === 'visceral' || id === 'nerve' ? 1 : 0;
}
function shownMetric(m, id) {
  if (!m) return null;
  if ((id === 'vascDelta' || id === 'metDelta') && m.measured != null) return m.measured;
  return m.value ?? null;
}
// Helling van de score op deze waarde. Negatief: een lagere meting geeft een hogere score, zoals BMI boven 22.
function scoreSlope(points, value) {
  const pts = [...(points || [])].filter((p) => Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1])).sort((a, b) => a[0] - b[0]);
  if (pts.length < 2 || !Number.isFinite(Number(value))) return 0;
  let i = 1;
  while (i < pts.length - 1 && value > pts[i][0]) i++;
  const [x0, y0] = pts[i - 1];
  const [x1, y1] = pts[i];
  return x1 === x0 ? 0 : (y1 - y0) / (x1 - x0);
}
// Groen als de meting de gezondere kant op ging, rood als die ongezonder werd. Bij BMI telt dalen alleen richting 22 als goed.
function valueHealthDir(points, now, was) {
  if (now == null || was == null) return 'flat';
  const gain = ((scoreSlope(points, was) + scoreSlope(points, now)) / 2) * (now - was);
  if (Math.abs(gain) < 1e-9) return 'flat';
  return gain > 0 ? 'up' : 'down';
}
function metricDeltaText(id, d) {
  const digits = metricDigits(id);
  const rounded = Math.round(d * 10 ** digits) / 10 ** digits;
  if (!rounded) return '';
  const n = fmtNum(Math.abs(rounded), { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return (rounded > 0 ? '+' : '−') + n;
}
function valueMoveSpan(id, now, was, dir) {
  const text = now == null || was == null ? '' : metricDeltaText(id, now - was);
  if (!text) return '';
  return `<span class="score-move ${dir}">${text}</span>`;
}
function scoreMovesHtml(view) {
  const base = view.baseline;
  const rec = view.record;
  if (!base || !rec?.metrics) return '';
  const up = [];
  const down = [];
  for (const id of Object.keys(SCORE_ORDER)) {
    for (const k of SCORE_ORDER[id]) {
      const m = rec.metrics?.[k];
      const prev = basePart(base.metrics?.[k]);
      if (!m || !prev) continue;
      const scoreD = scoreShift(m.score, prev.score);
      if (scoreD == null || Math.abs(scoreD) < 0.2) continue;
      const now = shownMetric(m, k);
      const was = shownMetric(prev, k);
      const text = now == null || was == null ? `${scoreD > 0 ? '+' : ''}${scoreNum(scoreD)}` : metricDeltaText(k, now - was);
      if (!text) continue;
      const dir = now == null || was == null ? (scoreD > 0 ? 'up' : 'down') : valueHealthDir(m.points, m.value, prev.value);
      const bit = `${t('score.m.' + k)} ${text}`;
      (dir === 'down' ? down : up).push(bit);
    }
  }
  if (!up.length && !down.length) return `<div class="score-moves muted small">${t('score.movedNone')}</div>`;
  return `<div class="score-moves small">${up.length ? `<div class="up">${esc(t('score.movedUp', { a: up.join(' · ') }))}</div>` : ''}${down.length ? `<div class="down">${esc(t('score.movedDown', { a: down.join(' · ') }))}</div>` : ''}</div>`;
}
function scoreWhen(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(localeOf(), { day: 'numeric', month: 'short' });
}
function scoreUnit(id) {
  return SCORE_UNIT[id] === 'yr' ? t('score.unit.yr') : (SCORE_UNIT[id] || '');
}
function scoreMetricValue(id, v) {
  if (v == null || !Number.isFinite(Number(v))) return '—';
  const digits = id === 'ecwTbw' ? 3 : id === 'ffmi' || id === 'bmi' || id === 'pwv' || id === 'bonePct' || id === 'vo2max' || id === 'nerve' ? 1 : 0;
  const n = fmtNum(v, { minimumFractionDigits: id === 'ecwTbw' ? 3 : 0, maximumFractionDigits: digits === 0 && Math.abs(v) >= 10 ? 0 : Math.max(digits, 1) });
  const unit = scoreUnit(id);
  return unit ? `${n} ${unit}` : n;
}
function scoreHomeHtml() {
  const view = state.healthScore;
  if (!view) return '';
  const rec = view.record;
  if (view.status === 'nobirth') return `<div class="card sig-card score-card score-home"><div class="eyebrow">${t('score.title')}</div><p class="muted small">${t('score.noBirth')}</p></div>`;
  if (view.status === 'under18') return `<div class="card sig-card score-card score-home"><div class="eyebrow">${t('score.title')}</div><p class="muted small">${t('score.under18')}</p></div>`;
  if (!rec || view.status === 'empty') return `<div class="card sig-card score-card score-home"><div class="eyebrow">${t('score.title')}</div><p class="muted small">${t('score.empty')}</p></div>`;
  const band = scoreBand(rec.total);
  const delta = view.delta4w;
  const dir = view.trend || 'flat';
  const deltaTxt = delta == null ? '' : `<div class="score-delta ${dir}">${t('score.since', { d: (delta > 0 ? '+' : '') + scoreNum(delta), date: scoreWhen(view.since) })}</div>${scoreMovesHtml(view)}`;
  const total = rec.total == null ? `<p class="muted small">${t('score.low')}</p>` : `<div class="score-num">${t('score.per10', { n: scoreNum(rec.total) })}</div>`;
  const chart = (view.history || []).some((p) => p.total != null) ? '<div class="chart score-line" data-score-chart></div>' : '';
  return `<div class="card sig-card score-card score-home ${band ? 'band-' + band : ''}">
    <div class="row between"><div class="eyebrow">${t('score.title')}</div><button type="button" class="btn ghost small" data-score-info aria-label="${esc(t('score.info'))}">i</button></div>
    ${total}${deltaTxt}${chart}
    <p class="score-note muted small hidden">${t('score.info')}</p>
    ${rec.normsApproximated ? `<div class="muted small">${t('score.approx')}</div>` : ''}
    <a href="#body" data-score-history>${t('score.history')}</a>
  </div>`;
}
function scoreDetailHtml() {
  const view = state.healthScore;
  const el = $('#scoreCard');
  if (!el) return;
  if (!view) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.classList.remove('hidden');
  const rec = view.record;
  if (view.status === 'nobirth' || view.status === 'under18' || !rec || view.status === 'empty') {
    el.className = 'card score-card';
    el.innerHTML = `<div class="eyebrow">${t('score.title')}</div><p class="muted">${t(view.status === 'nobirth' ? 'score.noBirth' : view.status === 'under18' ? 'score.under18' : 'score.empty')}</p>`;
    return;
  }
  const band = scoreBand(rec.total);
  el.className = `card score-card ${band ? 'band-' + band : ''}`;
  const delta = view.delta4w;
  const dir = view.trend || 'flat';
  const cats = ['body', 'heart', 'fitness', 'other'].map((id) => {
    const n = rec.categories?.[id];
    if (n == null) return '';
    const b = scoreBand(n);
    const metrics = (SCORE_ORDER[id] || []).filter((k) => rec.metrics?.[k]).map((k) => {
      const m = rec.metrics[k];
      const mb = scoreBand(m.score);
      const shown = shownMetric(m, k);
      const prev = basePart(view.baseline?.metrics?.[k]);
      const dirM = valueHealthDir(m.points, m.value, prev?.value);
      const move = valueMoveSpan(k, shown, shownMetric(prev, k), dirM);
      const scoreDir = move && (dirM === 'up' || dirM === 'down') ? dirM : 'flat';
      return `<div class="score-metric"><i class="score-dot band-${mb}"></i><span>${t('score.m.' + k)}</span><span class="muted score-reading">${esc(scoreMetricValue(k, shown))}${move}</span><b class="${scoreDir}">${scoreNum(m.score)}</b></div>`;
    }).join('');
    const cd = scoreShift(n, view.baseline?.categories?.[id]);
    const dirC = cd == null || Math.abs(cd) < 0.2 ? 'flat' : cd > 0 ? 'up' : 'down';
    return `<div class="score-cat"><div class="row between"><span>${t('score.cat.' + id)}</span><b class="${dirC}">${scoreNum(n)}</b></div><div class="score-bar"><i class="band-${b}" style="width:${Math.max(0, Math.min(100, n * 10))}%"></i></div>${metrics}</div>`;
  }).join('');
  el.innerHTML = `<div class="row between wrap gap"><div class="eyebrow">${t('score.title')}</div><button type="button" class="btn ghost small" data-score-info aria-label="${esc(t('score.info'))}">i</button></div>
    ${rec.total == null ? `<p class="muted">${t('score.low')}</p>` : `<div class="score-num">${t('score.per10', { n: scoreNum(rec.total) })}</div>`}
    ${delta == null ? '' : `<div class="score-delta ${dir}">${t('score.since', { d: (delta > 0 ? '+' : '') + scoreNum(delta), date: scoreWhen(view.since) })}</div>${scoreMovesHtml(view)}`}
    ${(view.history || []).some((p) => p.total != null) ? '<div class="chart score-line" data-score-chart></div>' : ''}
    <p class="score-note muted small hidden">${t('score.info')}</p>
    ${rec.normsApproximated ? `<div class="muted small">${t('score.approx')}</div>` : ''}
    <details id="scoreCats"><summary>${t('score.categories')}</summary><p class="score-window muted small">${t('score.window')}</p><div class="score-cats">${cats}</div></details>`;
}
function drawScoreChart(root) {
  const el = root?.querySelector('[data-score-chart]');
  if (!el) return;
  const pts = (state.healthScore?.history || []).filter((p) => p.total != null);
  if (pts.length < 1) { el.remove(); return; }
  const points = pts.map((p, i) => {
    const prev = i > 0 ? pts[i - 1] : null;
    const detail = ['body', 'heart', 'fitness', 'other'].map((id) => {
      const n = p.categories?.[id];
      if (n == null) return '';
      const d = scoreShift(n, prev?.categories?.[id]);
      const move = d == null || Math.abs(d) < 0.2 ? '' : ` ${d > 0 ? '+' : ''}${scoreNum(d)}`;
      return `${t('score.cat.' + id)} ${scoreNum(n)}${move}`;
    }).filter(Boolean);
    return { x: p.date, y: p.total, detail };
  });
  lineChart(el, [{ cls: 'la', label: t('score.title'), points }], { yLabel: t('score.title') });
}
function bindScore(root) {
  if (!root) return;
  drawScoreChart(root);
  root.querySelector('[data-score-info]')?.addEventListener('click', () => root.querySelector('.score-note')?.classList.toggle('hidden'));
  root.querySelector('[data-score-history]')?.addEventListener('click', (ev) => {
    ev.preventDefault();
    document.querySelector('.tab[data-tab="body"]')?.click();
    requestAnimationFrame(() => {
      const card = $('#scoreCard');
      card?.querySelector('#scoreCats')?.setAttribute('open', '');
      card?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}
function renderHealthScore() {
  scoreDetailHtml();
  bindScore($('#scoreCard'));
}
function renderSignals() {
  const box = $('#sigBar'), sg = state.signals || {};
  const r = sg.recovery, w = sg.weightLoss;
  const scoreHtml = state.setup?.needed ? '' : scoreHomeHtml();
  if (state.setup?.needed || (!r && !w?.warn && !scoreHtml)) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  // de eerstvolgende krachttraining (geen cardio buiten) die deze week nog niet gedaan is
  const ses = state.plan?.sessions || [];
  const nk = state.overview?.next && ses.find((x) => x.key === state.overview.next.key);
  const next = nk && !nk.outdoor ? nk : ses.find((x) => !x.outdoor && !doneOf(x));
  const canLighten = r?.state === 'easy' && next && !next.outdoor && !next.lightened;
  box.innerHTML = `${r ? `<div class="card sig-card sig-${r.state}">
      <div class="row between wrap gap"><div><div class="eyebrow">${t('sig.title')}</div><div class="mid">${esc(SIG_STATE[r.state])}</div></div>
      ${canLighten ? `<button class="btn small" id="sigLighter">${t('sig.lighter', { name: esc(next.name) })}</button>` : next?.lightened ? `<span class="badge">${t('sig.lightened')}</span>` : ''}</div>
      <ul class="sig-list small">${r.signals.map(sigLine).join('')}</ul>
      <div class="small muted">${t('sig.' + r.state + 'Text')} <a href="#" data-explain="signalen">${t('sig.why')}</a></div></div>` : ''}
    ${w?.warn ? `<div class="card sig-card sig-watch"><div class="eyebrow">${t('sig.lossTitle')}</div>
      <div class="small">${t('sig.lossText', { pct: fmtNum(w.pctWeek), kg: fmtNum(w.kgWeek), muscle: fmtNum(w.muscleKg28) })} <a href="#" data-explain="signalen">${t('sig.why')}</a></div></div>` : ''}
    ${scoreHtml}`;
  bindScore(box);
  $('#sigLighter')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
    state.plan = (await api('POST', '/api/plan/lighter', { session: next.key })).plan;
    toast(t('sig.lightenedToast', { name: next.name })); renderSignals(); renderPlan();
  }));
}
let recKey = 'all';
const REC_COLOR = { pecs: '#ff7a2e', lats: '#6c9cff', rearDelts: '#c084fc', sideDelts: '#f0c14a', frontDelts: '#ff9f6b', traps: '#5ec8c5', triceps: '#e85d75', biceps: '#7dcea0', forearms: '#d4a574', abs: '#f4d35e', glutes: '#ff6b6b', quads: '#4cc26a', hamstrings: '#9b8cff', calves: '#7eb6ff', adductors: '#e08ad3', lowerBack: '#c9a227' };
let recTip = null;
let recTipTouch = false;
function renderMuscleRecovery() {
  const el = $('#muscleRec');
  if (!el) return;
  const rec = state.muscleRecovery;
  if (!rec || state.setup?.needed) { el.classList.add('hidden'); el.innerHTML = ''; recTip = null; recTipTouch = false; return; }
  el.classList.remove('hidden');
  const muscles = Array.isArray(rec.muscles) ? rec.muscles : [];
  if (!muscles.length) {
    el.innerHTML = `<div class="eyebrow">${esc(t('rec.title'))}</div><p class="muted small">${esc(t('rec.note'))}</p><div class="empty">${esc(t('rec.empty'))}</div>`;
    recTip = null; recTipTouch = false;
    return;
  }
  if (recKey !== 'all' && !muscles.some((m) => m.key === recKey)) recKey = 'all';
  const known = new Map(muscles.map((m) => [m.key, m]));
  if (recTip && !known.has(recTip)) { recTip = null; recTipTouch = false; }
  const nameOf = (m) => MUSCLE_LABELS[m.key] || m.name || m.key;
  const recovery = Object.fromEntries(muscles.map((m) => [m.key, m.pct]));
  const chips = `<button type="button" data-rec="all" class="${recKey === 'all' ? 'on' : ''}">${esc(t('rec.all'))}</button>` + muscles.map((m) => `<button type="button" data-rec="${esc(m.key)}" class="${m.key === recKey ? 'on' : ''}">${esc(nameOf(m))}</button>`).join('');
  const allLegend = recKey === 'all' ? `<div class="legend">${muscles.map((m) => `<span class="lg"><i style="background:${REC_COLOR[m.key] || 'var(--a)'}"></i>${esc(nameOf(m))}</span>`).join('')}</div>` : '';
  el.innerHTML = `<div class="eyebrow">${esc(t('rec.title'))}</div><p class="muted small" style="margin-top:0">${esc(t('rec.note'))}</p>
    <div class="rec-grid">
      <div class="rec-fig">${bodyMap(recovery, { height: 260, title: t('rec.title'), selected: recKey === 'all' ? null : recKey, figure: figureFor(state.settings || {}), scale: 'recovery' })}
        <p class="muted small">${esc(t('rec.legend'))}</p></div>
      <div><div class="chips sgchips" role="group" aria-label="${esc(t('rec.pick'))}">${chips}</div><p class="muted small rec-axis">${esc(t('rec.chart'))}</p><div id="recChart" class="chart tall"></div>${allLegend}</div>
    </div>
    <div class="rec-tip hidden" role="tooltip"></div>`;
  const host = el.querySelector('#recChart');
  const seriesOf = (list) => list.map((m) => {
    const ser = (rec.series || []).find((s) => s.key === m.key);
    if (!ser?.points?.length) return null;
    const one = list.length === 1;
    // Serie is herstel%; toon percentage vermoeid (100 − herstel).
    return { label: nameOf(m), unit: '%', cls: 'la', color: one ? '' : (REC_COLOR[m.key] || '#ff7a2e'), noDots: !one, points: ser.points.map((p) => ({ x: p.d, y: fatiguePoints(p.y) })) };
  }).filter(Boolean);
  const drawn = seriesOf(recKey === 'all' ? muscles : muscles.filter((m) => m.key === recKey));
  if (host && drawn.length) lineChart(host, drawn, { yLabel: t('rec.chart'), yUnit: '%' });
  else if (host) host.innerHTML = '<div class="empty">' + t('rec.empty') + '</div>';
  const tip = el.querySelector('.rec-tip');
  const muscleKey = (node) => {
    const path = node?.closest?.('.rec-fig path[data-m]');
    const key = path?.dataset.m;
    return key && known.has(key) ? key : null;
  };
  const hideTip = () => { recTip = null; recTipTouch = false; tip?.classList.add('hidden'); };
  const placeTip = (clientX, clientY) => {
    const m = known.get(recTip);
    if (!m || !tip) return;
    const pct = recoveryReading(m.pct);
    const fatigue = fatiguePoints(pct);
    const mix = recoveryFill(pct);
    const bar = Math.max(0, Math.min(100, fatigue));
    tip.setAttribute('aria-label', t('rec.tipFatigue', { name: nameOf(m), n: fatigue }));
    const num = t('rec.fatiguePct', { n: fatigue });
    tip.innerHTML = `<div class="rec-tip-name">${esc(nameOf(m))}</div><div class="rec-tip-label">${esc(t('ui.plan.fatigue'))}</div><div class="rec-tip-row"><div class="ht"><div class="hf" style="width:${bar}%;background:${mix}"></div></div><b style="color:${mix}">${esc(num)}</b></div>`;
    tip.classList.remove('hidden');
    const card = el.getBoundingClientRect();
    const fig = el.querySelector('.rec-fig')?.getBoundingClientRect();
    let x = clientX, y = clientY;
    if (x == null || y == null) {
      const path = el.querySelector(`.rec-fig path[data-m="${CSS.escape(m.key)}"]`);
      const r = path?.getBoundingClientRect();
      x = r ? r.left + r.width / 2 : card.left + 28;
      y = r ? r.top : card.top + 28;
    }
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let left = x - card.left + 14;
    let top = y - card.top + 14;
    const figLeft = fig ? fig.left - card.left : 8;
    const figRight = fig ? fig.right - card.left : card.width;
    const figTop = fig ? fig.top - card.top : 8;
    const figBottom = fig ? fig.bottom - card.top : card.height;
    if (left + tw > figRight - 4) left = x - card.left - tw - 12;
    if (top + th > figBottom - 4) top = y - card.top - th - 12;
    left = Math.max(figLeft + 4, Math.min(left, Math.max(figLeft + 4, figRight - tw - 4)));
    top = Math.max(figTop + 4, Math.min(top, Math.max(figTop + 4, figBottom - th - 4)));
    tip.style.left = Math.max(8, Math.min(left, card.width - tw - 8)) + 'px';
    tip.style.top = Math.max(8, Math.min(top, card.height - th - 8)) + 'px';
  };
  el.onpointerover = (ev) => {
    if (ev.pointerType === 'touch') return;
    const key = muscleKey(ev.target);
    if (!key) return;
    recTipTouch = false;
    recTip = key;
    placeTip(ev.clientX, ev.clientY);
  };
  el.onpointermove = (ev) => {
    if (ev.pointerType === 'touch' || recTipTouch) return;
    if (!ev.target.closest?.('.rec-fig')) return;
    const key = muscleKey(ev.target);
    if (!key) { hideTip(); return; }
    recTip = key;
    placeTip(ev.clientX, ev.clientY);
  };
  el.onpointerout = (ev) => {
    if (ev.pointerType === 'touch' || recTipTouch) return;
    if (!muscleKey(ev.target)) return;
    if (muscleKey(ev.relatedTarget)) return;
    hideTip();
  };
  el.onpointerdown = (ev) => {
    if (ev.pointerType !== 'touch') return;
    const key = muscleKey(ev.target);
    if (key) {
      recTipTouch = true;
      recTip = recTip === key ? null : key;
      if (recTip) placeTip(ev.clientX, ev.clientY); else tip?.classList.add('hidden');
    } else if (!ev.target.closest?.('.sgchips')) hideTip();
  };
  el.onclick = (ev) => {
    const chip = ev.target.closest('[data-rec]');
    const key = chip?.dataset.rec || muscleKey(ev.target);
    if (!key || key === recKey || (key !== 'all' && !known.has(key))) return;
    recKey = key;
    renderMuscleRecovery();
  };
  if (recTip && known.has(recTip)) placeTip(null, null);
  if (!renderMuscleRecovery.outside) {
    renderMuscleRecovery.outside = (ev) => {
      const host = document.getElementById('muscleRec');
      if (!host || host.contains(ev.target) || !recTipTouch) return;
      recTip = null;
      recTipTouch = false;
      host.querySelector('.rec-tip')?.classList.add('hidden');
    };
    document.addEventListener('pointerdown', renderMuscleRecovery.outside, true);
  }
}
const WS_LABEL = {
  ahead: () => t('ws.ahead'),
  on: () => t('ws.on'),
  behind: () => t('ws.behind'),
  done: () => t('ws.done'),
  wait: () => t('ws.wait'),
  empty: () => t('ws.empty'),
};
function wsDelta(now, prev) {
  const d = (Number(now) || 0) - (Number(prev) || 0);
  const cls = d > 0 ? 'up' : d < 0 ? 'down' : 'muted';
  const sign = d > 0 ? '+' : '';
  return `<b class="${cls}">${sign}${fmt(d)}</b>`;
}
function renderWeekStand() {
  const el = $('#weekStand');
  if (!el) return;
  const s = state.overview?.weekStand;
  if (!s || s.state === 'empty' || state.setup?.needed) {
    el.classList.add('hidden');
    el.innerHTML = '';
    return;
  }
  el.classList.remove('hidden');
  const sets = s.sets || {};
  const planned = Math.max(0, sets.planned || 0);
  const done = Math.max(0, sets.done || 0);
  const expected = Math.max(0, sets.expected || 0);
  const pct = planned ? Math.max(0, Math.min(100, Math.round((done / planned) * 100))) : 0;
  const mark = planned ? Math.max(0, Math.min(100, Math.round((expected / planned) * 100))) : 0;
  const lead = s.state === 'done' ? t('ws.leadDone', { planned })
    : s.state === 'wait' ? t('ws.leadWait', { planned })
    : t('ws.lead', { done, planned, expected });
  const prev = s.previous;
  const cmp = prev ? `<div class="ws-cmp small">
      <span>${t('ws.cmpSets', { now: fmt(s.planned.sets), prev: fmt(prev.sets) })} ${wsDelta(s.planned.sets, prev.sets)}</span>
      <span>${t('ws.cmpSessions', { now: fmt(s.planned.sessions), prev: fmt(prev.sessions) })} ${wsDelta(s.planned.sessions, prev.sessions)}</span>
      <span>${t('ws.cmpMinutes', { now: fmt(s.planned.minutes), prev: fmt(prev.minutes) })} ${wsDelta(s.planned.minutes, prev.minutes)}</span>
      ${(s.planned.volume || prev.volume) ? `<span>${t('ws.cmpVolume', { now: fmt(s.planned.volume), prev: fmt(prev.volume) })} ${wsDelta(s.planned.volume, prev.volume)}</span>` : ''}
    </div>` : `<div class="ws-cmp small muted">${t('ws.noPrev')}</div>`;
  const label = (WS_LABEL[s.state] || WS_LABEL.wait)();
  el.className = `card full ws-${s.state}`;
  el.innerHTML = `<div class="ws">
      <div>
        <div class="eyebrow">${t('ws.title')}</div>
        <div class="ws-status">${esc(label)}</div>
        <p class="small" style="margin:.35rem 0 0">${esc(lead)}</p>
        ${planned ? `<div class="ws-track" role="img" aria-label="${esc(label)}"><div class="ws-fill" style="width:${pct}%"></div><i class="ws-mark" style="left:${mark}%" title="${esc(t('ws.mark'))}"></i></div>
          <div class="ws-scale"><span>${t('ws.scaleDone', { n: fmt(done) })}</span><span>${t('ws.scalePlanned', { n: fmt(planned) })}</span></div>` : ''}
      </div>
      <div class="ws-nums">
        <div class="ws-num"><div class="eyebrow">${t('ws.sets')}</div><div class="mid">${fmt(done)}<small>/${fmt(planned)}</small></div></div>
        <div class="ws-num"><div class="eyebrow">${t('ws.sessions')}</div><div class="mid">${fmt(s.sessions.done)}<small>/${fmt(s.sessions.planned)}</small></div></div>
        <div class="ws-num"><div class="eyebrow">${t('ws.minutes')}</div><div class="mid">${fmt(s.minutes.done)}<small>/${fmt(s.minutes.planned)}</small></div></div>
      </div>
      ${cmp}
    </div>`;
}
function renderHome() {
  const o = state.overview; if (!o) return;
  const now = new Date();
  $('#today').textContent = now.toLocaleDateString(localeOf(), { weekday: 'long', day: 'numeric', month: 'long' });
  const h = now.getHours();
  $('#greet').textContent = (h < 12 ? t('app.goedemorgen') : h < 18 ? t('app.goedemiddag') : t('app.goedenavond')) + ', ' + (state.me?.name || '');
  $('#tip').textContent = o.tip;
  renderSignals();

  const n = o.next;
  document.querySelector('.dash').classList.toggle('setup-mode', !!state.setup?.needed);
  renderWeekStand();
  if (state.setup?.needed) { renderSetup(); return; }
  renderHealth();
  renderMuscleRecovery();
  $('#nextCard').classList.remove('setup');
  // cardio buiten: geen programma voor het toestel, wel het advies
  const nOut = n && (state.plan?.sessions || []).find((x) => x.name === n.name && x.outdoor);
  $('#nextCard').innerHTML = nOut ? `
    <div class="eyebrow">${t('app.volgendeTraining')}</div>
    <div class="hero-title">${esc(n.name)}</div>
    <div class="hero-meta"><span>${t('app.min3', { estMinutes: n.estMinutes })}</span><span>${t('app.wandelenOfFietsen')}</span></div>
    <p class="muted" style="margin:.4rem 0 .8rem">${esc(nOut.advice || '')}</p>
    <div class="row gap wrap"><button class="btn ghost" id="heroView">${t('app.bekijkInPlan')}</button></div>` : n ? `
    <div class="eyebrow">${t('app.volgendeTraining')}</div>
    <div class="hero-title">${esc(n.name)}</div>
    <div class="hero-meta"><span>${t('app.min3', { estMinutes: n.estMinutes })}</span><span>${t('app.oefeningen', { count: n.count })}</span><span>${esc(GOAL[o.goal] || '')}</span>${n.pushedAt ? '<span class="badge ok">' + t('app.opToestel') + '</span>' : ''}</div>
    <ol class="hero-list">${n.exercises.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
    <div class="row gap wrap">
      <button class="btn accent" id="heroPush">${n.pushedAt ? t('app.opnieuwOpToestelZetten') : t('app.zetOpGymMonster')}</button>
      <button class="btn ghost" id="heroView">${t('app.bekijkInPlan')}</button>
    </div>` : `<div class="eyebrow">${t('app.volgendeTraining')}</div><div class="hero-title">${t('app.nogGeenPlan')}</div><button class="btn accent" id="heroGen">${t('app.maakEenVoorstel')}</button>`;
  $('#heroPush')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
    if (!await askConfirm(t('app.opJeGymMonster2', { a: progName(state.plan, n) }), { okText: t('app.zetOpToestel') })) return;
    const r = await api('POST', '/api/plan/push', { sessionKey: n.key, dryRun: false });
    toast(t('app.opJeGymMonster', { name: r.plan.name })); await load();
  }));
  $('#heroView')?.addEventListener('click', () => document.querySelector('.tab[data-tab=plan]').click());
  $('#heroGen')?.addEventListener('click', () => $('#genBtn').click());

  const ringDone = planRingCount();
  $('#weekRing').innerHTML = `<div class="eyebrow">${t('app.weekdoel')}</div>${ring(ringDone.done, o.week.target)}`;
  $('#tStreak').innerHTML = `<div class="eyebrow">${t('app.streak')}</div><div class="big">${o.streak}<small> ${o.streak === 1 ? t('app.week') : t('app.weken')}</small></div><div class="muted">${t('app.opRijJeWeekdoel')}</div>`;
  $('#tVolume').innerHTML = `<div class="eyebrow">${t('app.volumeDezeWeek')}</div><div class="big">${fmt(o.week.volume)}<small> kg</small></div><div class="small">${delta(o.week.volume, o.week.prevVolume)}</div>`;
  $('#tMinutes').innerHTML = `<div class="eyebrow">${t('app.trainingstijd')}</div><div class="big">${o.week.minutes}<small> min</small></div><div class="muted">${t('app.kcalDezeWeek', { a: fmt(o.week.calories) })}</div>`;
  const b = o.body;
  $('#tBody').innerHTML = `<div class="eyebrow">${t('ui.body.lichaamsgewicht')}</div>` + (b
    ? `<div class="big">${b.kg}<small> kg</small>${b.fat ? `<small> ${t('app.vet', { fat: b.fat })}</small>` : ''}</div><div class="row between"><div class="small">${b.slope == null ? '<span class="muted">' + t('app.teWeinigMetingen') + '</span>' : `<span class="${(o.goal === 'spieropbouw' ? b.slope >= 0 : b.slope <= 0) ? 'up' : 'down'}">${t('app.kgWeek', { a: b.slope > 0 ? '+' : '', slope: b.slope })}</span>`}</div>${spark(b.spark, { w: 90, h: 28, cls: 'sp b' })}</div>`
    : `<div class="muted" style="margin-top:.5rem">${t('app.nogGeenMetingen')}</div><button class="btn small ghost" style="margin-top:.5rem" data-go-tab="body">${t('app.gewichtInvoeren')}</button>`);

  $('#strength').innerHTML = `<div class="eyebrow">${t('app.krachtGeschat1rmLaatste')}</div>` + (o.strength.length
    ? `<div class="str-grid">${o.strength.map((x) => `<div class="str"><div class="str-name">${esc(x.name)}</div><div class="row between"><div><span class="mid">${x.e1rm}</span> <span class="muted">kg</span><div class="small"><span class="${x.deltaPct >= 0 ? 'up' : 'down'}">${x.deltaPct >= 0 ? '▲' : '▼'} ${Math.abs(x.deltaPct)}%</span></div></div>${spark(x.spark)}</div></div>`).join('')}</div>`
    : '<div class="empty">' + t('app.naEenPaarTrainingen') + '</div>');

  // trainingskalender: laatste 8 weken, nieuwste bovenaan
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const short = (d) => d.toLocaleDateString(localeOf(), { day: 'numeric', month: 'short' }).replace('.', '');
  let rows = '', trainedDays = 0;
  for (let wk = 0; wk < 8; wk++) {
    const ws = new Date(monday); ws.setDate(monday.getDate() - wk * 7);
    const we = new Date(ws); we.setDate(ws.getDate() + 6);
    let cells = '', count = 0;
    for (let d = 0; d < 7; d++) {
      const dt = new Date(ws); dt.setDate(ws.getDate() + d);
      const info = o.days[keyOf(dt)];
      const future = dt > today, isToday = keyOf(dt) === keyOf(today);
      const dayActs = (state.activities || []).filter((a) => a.date === keyOf(dt));
      // het getal in het vak is de hele dag, ook als er alleen Apple Health is
      const min = Math.round((info?.min || 0) + dayActs.reduce((s, a) => s + (Number(a.minutes) > 0 ? Number(a.minutes) : 0), 0));
      const lvl = !min ? '' : min < 25 ? 'l1' : min < 45 ? 'l2' : 'l3';
      if (info) { count += Math.max(1, info.titles.length); trainedDays++; }
      const tipParts = [];
      if (min) tipParts.push(t('fmt.minutes', { m: min }));
      if (info) tipParts.push(info.titles.join(', ') || t('app.training'));
      if (dayActs.length) tipParts.push(dayActs.map(actLine).join(', '));
      else if (!info && !future) tipParts.push(t('app.rustdag'));
      const tip = `${dt.toLocaleDateString(localeOf(), { weekday: 'long', day: 'numeric', month: 'long' })}${tipParts.length ? ' — ' + tipParts.join(' — ') : ''}`;
      const actDots = dayActs.length ? `<span class="cd-acts">${dayActs.slice(0, 3).map((a) => `<i style="background:${actColor(a.type)}"></i>`).join('')}</span>` : '';
      cells += `<div class="cd ${lvl} ${future ? 'fut' : ''} ${isToday ? 'today' : ''}${info || dayActs.length ? ' click" data-date="' + keyOf(dt) + '" tabindex="0" role="button' : ''}" data-day="${keyOf(dt)}" title="${esc(tip)}"><span class="dn">${dt.getDate()}</span>${min ? `<span class="dm">${min}′</span>` : ''}${actDots}</div>`;
    }
    const hit = count >= o.week.target;
    rows += `<div class="cw" data-from="${keyOf(ws)}" data-to="${keyOf(we)}" data-n="${count}" data-goal="${o.week.target}">${wk === 0 ? t('ui.stats.dezeWeek') : `${short(ws)} – ${short(we)}`}</div>${cells}<div class="cs ${hit ? 'hit' : ''}">${count}/${o.week.target}</div>`;
  }
  $('#heat').innerHTML = `<div class="row between wrap gap"><div class="eyebrow">${t('app.trainingskalenderLaatste8Weken')}</div><div class="muted">${t('app.trainingsdagen2', { trainedDays })}</div></div>
    <div class="cal">
      <div></div>${weekdaysShort().map((d) => `<div class="ch">${d}</div>`).join('')}<div class="ch">${t('app.doel')}</div>
      ${rows}
    </div>
    <div class="legend">${t('app.gekleurdGetraind4343')} <span class="sq l1"></span>&lt;25 <span class="sq l2"></span>25–45 <span class="sq l3"></span>${t('app.gt45MinOmrand')}</div>`;
  $('#heat').querySelectorAll('.cd[data-date]').forEach((c) => {
    const go = () => openDay(c.dataset.date);
    c.addEventListener('click', go);
    c.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } });
  });

  // plan deze week
  const pl = state.plan;
  if (!pl) $('#weekPlan').innerHTML = '<div class="eyebrow">' + t('app.planDezeWeek') + '</div><div class="empty">' + t('app.nogGeenPlan2') + '</div>';
  else {
    const all = pl.sessions.flatMap((x) => x.exercises);
    const sets = all.reduce((n, e) => n + e.sets.length, 0);
    const vol = plannedVolume(all, state.volFactors);
    const mins = pl.sessions.reduce((n, x) => n + (x.estMinutes || 0), 0);
    const ups = all.filter((e) => /^↑/.test(e.note || '')).length;
    const top = Object.entries(pl.muscles || {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const done = new Set(state.recent.filter((w) => w.date && new Date(w.date) >= (() => { const m = new Date(); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m; })()).map((w) => String(w.title || '')));
    $('#weekPlan').innerHTML = `<div class="row between wrap gap"><div class="eyebrow" style="margin:0">${t('app.planDezeWeekWeek', { w: planIso(pl).w })}</div>
        <button class="btn small ghost" id="wpOpen">${t('app.openPlan')}</button></div>
      ${pl.deload ? '<span class="badge warn" style="margin-top:.4rem;display:inline-block">' + t('app.deloadWeek') + '</span>' : ''}
      <div class="wp">
        <div>${bodyMap(pl.muscles || {}, { height: 190, title: t('app.spiergroepenDezeWeek') })}</div>
        <div>
          ${pl.focus?.length ? `<div class="chips-inline" style="margin-bottom:.5rem">${pl.focus.map((f) => `<span class="chip on">${esc(FOCUS_LABELS[f] || f)}</span>`).join('')}</div>` : ''}
          <div class="wp-stats">
            <div class="wp-stat"><div class="eyebrow">${t('tp.title')}</div><div class="mid">${pl.sessions.length}<small> ${t('app.min4', { a: Math.round(mins / pl.sessions.length) })}</small></div></div>
            <div class="wp-stat"><div class="eyebrow">${t('app.werksets')}</div><div class="mid">${sets}<small> ${t('app.oef', { n: all.length })}</small></div></div>
            <div class="wp-stat"><div class="eyebrow">${t('app.geplandVolume')}</div><div class="mid">${vol >= 10000 ? (vol / 1000).toLocaleString(localeOf(), { maximumFractionDigits: 1 }) + '<small> t</small>' : fmt(Math.round(vol)) + '<small> kg</small>'}</div></div>
            <div class="wp-stat"><div class="eyebrow">${t('app.zwaarder')}</div><div class="mid ${ups ? 'up' : ''}">${ups}<small> ${t('app.oefeningen2')}</small></div></div>
          </div>
          <div class="wp-top">${top.map(([k, v]) => `<div class="mbar"><span>${esc(MUSCLE_LABELS[k] || k)}</span><div class="ht"><div class="hf" style="width:${(v / top[0][1]) * 100}%"></div></div><b>${Math.round(v * 10) / 10}</b></div>`).join('')}</div>
          <div class="wp-sess">${pl.sessions.map((x) => `<span class="${[...done].some((t) => t.endsWith(x.name)) ? 'done' : ''}">${[...done].some((t) => t.endsWith(x.name)) ? '✓ ' : ''}${esc(x.name)}</span>`).join('')}</div>
        </div>
      </div>`;
    $('#wpOpen').addEventListener('click', () => document.querySelector('.tab[data-tab=plan]').click());
  }

  $('#prs').innerHTML = `<div class="eyebrow">${t('app.records14Dagen')}</div>` + (o.prs.length
    ? o.prs.slice(0, 3).map((p) => `<div class="pr"><span class="medal">★</span><div class="pr-body"><div class="str-name">${esc(p.name)}</div><div class="muted">${t('app.kgKg1rm', { a: esc(p.date), top: p.top, e1rm: p.e1rm })}</div></div></div>`).join('')
    : '<div class="empty small-empty">' + t('app.nogGeenNieuweRecords') + '</div>');
  renderGoalTile();
}

const PACE_KEY = { on: 'goal.tile.paceOn', ahead: 'goal.tile.paceAhead', behind: 'goal.tile.paceBehind', wait: 'goal.tile.paceWait' };

function renderGoalTile() {
  const el = $('#goalTile');
  if (!el) return;
  const comp = goalView?.outcome?.composition, goals = goalView?.strengths || [], board = goalView?.board;
  if (!comp && !goals.length) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.classList.remove('hidden');
  const pace = comp ? board?.weight : board?.strength;
  const paceCls = pace?.state === 'behind' ? 'down' : pace?.state === 'on' || pace?.state === 'ahead' ? 'up' : 'muted';
  const lines = [];
  if (comp) lines.push(t('goal.tile.weight', { weight: goalSigned(comp.weightDeltaKg), date: fmtDate(comp.endDate) }));
  if (comp?.muscleDeltaKg > 0) lines.push(t('goal.tile.muscle', { muscle: goalNum(comp.muscleDeltaKg) }));
  for (const g of goals) lines.push(t('goal.tile.strength', { name: g.label || g.name, pct: goalNum(g.pct, 0), date: fmtDate(g.endDate) }));
  const food = board?.food || { state: 'none' };
  const note = food.state === 'notarget' ? t('goal.tile.noTarget')
    : food.state === 'over' ? t('goal.tile.over', { over: goalInt(food.over) })
    : food.state === 'protein' ? t('goal.tile.protein', { g: goalInt(food.protein), target: goalInt(food.proteinTarget) })
    : food.state === 'on' ? t('goal.tile.on', { left: goalInt(food.left) })
    : t('goal.tile.none');
  const bar = (have, target, warn) => !(target > 0) ? '' : `<div class="ht"><div class="hf${warn ? ' over' : ''}" style="width:${Math.max(4, Math.min(100, Math.round(((have || 0) / target) * 100)))}%"></div></div>`;
  const intakeSvg = goalSpark(board?.spark);
  const svg = intakeSvg || (board?.weightSpark?.length > 1 ? spark(board.weightSpark, { w: 168, h: 48 }) : '');
  const legend = intakeSvg
    ? `<span class="lg"><i style="background:var(--a)"></i>${esc(t('goal.legend.intake'))}</span> <span class="lg"><i style="background:var(--b)"></i>${esc(t('goal.legend.target'))}</span> <span class="lg"><i style="background:var(--need)"></i>${esc(t('goal.legend.maintenance'))}</span> <span class="lg"><i style="background:var(--base)"></i>${esc(t('goal.legend.bmr'))}</span>`
    : (svg ? `<span class="lg"><i style="background:var(--a)"></i>${esc(t('goal.legend.weight'))}</span>` : '');
  el.innerHTML = `<div class="goal-home">
      <div>
        <div class="row between wrap gap"><div class="eyebrow" style="margin:0">${esc(t('goal.tile.title'))}</div>
          <button type="button" class="btn small ghost" id="goalTileOpen">${esc(t('goal.tile.open'))}</button></div>
        <div class="mid ${paceCls}">${esc(t(PACE_KEY[pace?.state] || 'goal.tile.paceWait'))}</div>
        <div class="small">${lines.map((x) => esc(x)).join(' · ')}</div>
        <p class="small" style="margin:.45rem 0 0">${esc(note)}</p>
      </div>
      <div>
        ${svg ? `<div class="goal-spark" id="goalSparkHost">${svg}<div class="legend small">${legend}</div></div>` : ''}
        <div class="goal-bars">
          <div class="gbar"><span>${esc(t('goal.tile.kcal', { have: goalInt(food.intake), target: goalInt(food.target) }))}</span>${bar(food.intake, food.target, food.state === 'over')}</div>
          <div class="gbar"><span>${esc(t('goal.tile.prot', { have: goalInt(food.protein), target: goalInt(food.proteinTarget) }))}</span>${bar(food.protein, food.proteinTarget, food.state === 'protein')}</div>
        </div>
      </div>
    </div>`;
  $('#goalTileOpen')?.addEventListener('click', () => document.querySelector('.tab[data-tab=goal]').click());
  if (intakeSvg) bindIntakeSpark($('#goalSparkHost'), board?.spark);
}


// ---------- statistieken ----------
let stats = null, statDays = '84', statMetric = 'volume';
const statSort = { muscleTable: { k: 'volume', d: -1 }, exTable: { k: 'volume', d: -1 } };
const kg = (v) => (v >= 10000 ? `${(v / 1000).toLocaleString(localeOf(), { maximumFractionDigits: 1 })} t` : `${fmt(v)} kg`);

// begin van de lopende kalenderperiode (lokale tijd) als JJJJ-MM-DD
function periodStart(kind) {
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
function savePeriod(screen, value) {
  try { rememberPeriod(localStorage, state?.me?.id, screen, value); } catch {}
}
// Zet de bewaarde periode terug op elk scherm, zodra bekend is wie er ingelogd is.
function applySavedPeriods() {
  statDays = periodOf('stats');
  const sel = $('#statRange');
  if (sel) {
    sel.value = String(statDays);
    if (!sel.value) { statDays = '84'; sel.value = '84'; }
  }
  bodyCompRange = periodOf('bodyComp');
  bodySegRange = periodOf('bodySeg');
}
// Haalt de statistieken voor de gekozen periode op.
async function loadStats() {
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
    stacks: [{ label: t(barKey), color: 'var(--accent)', values: months.map((m) => Number(m[yearsBar]) || 0) }],
    barUnit,
    colorOf: (v) => `color-mix(in oklab, var(--accent) ${Math.max(12, Math.round((v / maxM) * 100))}%, #2a2c31)`,
    line: series.length ? { label: t(lineKey), unit: lineUnit, color: 'var(--ink)', points: series.map((m) => ({ x: m.key + '-01', y: m[yearsLine] })) } : null,
    label: t('years.title'),
    xLabel: (xx) => (xx.slice(5, 7) === '01' || xx === x[0] ? xx.slice(0, 4) : ''),
    yearMarks: true,
    tipLabel: monthName,
  });
  $('#yearsLegend').innerHTML = legendHtml([['var(--accent)', t(barKey)], ['var(--ink)', t(lineKey), true]]);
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

// Tabblad Statistieken.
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
    <tbody>${sorted.length ? sorted.map((r) => `<tr>${cols.map((c) => cell(r, c)).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length}" class="empty">${t('app.nogGeenData')}</td></tr>`}</tbody>`;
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
function renderProgress() {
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
async function loadHealth(newLink) {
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

// ---------- trainingen: lijst en details ----------
let woList = null, woShown = 25;
// Haalt de trainingslijst op.
async function loadWorkouts() {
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
async function openDay(date) {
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
async function openWorkouts(ids, acts = [], date = null) {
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
function drawExercise() {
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

// Kleur van de lijn boven een tegel: dezelfde kleuren als de achtergrondbanden in de grafieken.
const BAND_COLORS = {
  ok: '#4cc26a', warn: '#e5b84b', bad: '#ff6b6b',
  ffmi1: '#8aa0c8', ffmi2: '#e5b84b', ffmi3: '#7dcea0', ffmi4: '#2f9e55', ffmi5: '#c77dff',
  vo2low: '#8aa0c8', vo2avg: '#e5b84b', vo2good: '#2f9e55',
  pwvok: '#2f9e55', pwvmid: '#e5b84b', pwvhigh: '#ff6b6b',
};
// In welke band (ok/warn/bad) valt waarde v?
const bandOf = (bands, v) => (bands && v != null ? bands.find((b) => v >= b.from && v < b.to)?.cls || null : null);
// style-attribuut voor de gekleurde lijn boven een tegel (leeg als er geen zone is)
const zoneStyle = (color) => (color ? ` style="--zc:${color}"` : '');
// Kleur van de hartslagzone (Z1–Z5) waar bpm in valt, als de maximale hartslag bekend is.
function hrZoneColor(bpm) {
  const ref = hrRefClient(); if (!ref || !(bpm > 0)) return null;
  const f = bpm / ref.max, i = [0.5, 0.6, 0.7, 0.8, 0.9].filter((x) => f >= x).length - 1;
  return i >= 0 ? ZONE_COLORS[i] : null;
}
// Hartslag-tegel: gemiddelde/maximum, gekleurd naar de zone van het gemiddelde.
const hrTile = (avg, max) => [t('app.hrAvgMax'), `${avg ?? '—'}${max ? `/${max}` : ''}`, hrZoneColor(avg)];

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
let bodyCompRange = 'all';
let bodySegRange = 'all';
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
function runningMax(points) {
  let best = -Infinity;
  return (points || []).map((p) => {
    best = Math.max(best, p.y);
    return { x: p.x, y: Math.round(best * 10) / 10 };
  });
}
// Namen van segmenten worden in het Nederlands bewaard (instelling); voor het tonen vertaald.
// Labels midden in een zin: klein, behalve in het Duits (zelfstandige naamwoorden met hoofdletter).
const lc = (x) => (getLang() === 'de' ? String(x) : String(x).toLowerCase());
const segName = (n) => (has('app.seg.' + n) ? t('app.seg.' + n) : n);
const SEG_GUESS = ['Linkerarm', 'Rechterarm', 'Romp', 'Linkerbeen', 'Rechterbeen'];
const SEG_DEFAULT = { 2: 'Linkerarm', 3: 'Rechterarm', 10: 'Linkerbeen', 11: 'Rechterbeen', 12: 'Romp' };
const SEG_COLORS = ['#ff7a2e', '#6c9cff', '#4cc26a', '#e5b84b', '#c77dff', '#ff6b9a'];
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
function renderComposition() {
  const log = withBmi(withWatch(state.bodyLog));
  const avail = COMP.filter(([k]) => log.some((b) => b[k] != null));
  const card = $('#compCard');
  if (!avail.length) { card.innerHTML = '<h2>' + t('app.lichaamssamenstelling') + '</h2><div class="empty">' + t('app.nogGeenMetingenKoppel') + '</div>'; $('#segCard').classList.add('hidden'); return; }
  if (!avail.some(([k]) => k === compMetric)) compMetric = avail[0][0];
  const tiles = avail.map(([k, label, unit, good]) => {
    const cur = lastWith(log, k);
    const old = lastWith(log, k, daysBefore(cur.date, 30)) || log.find((b) => b[k] != null);
    const places = k === 'ecwTbw' ? 3 : 1;
    const roundTo = (v) => Math.round(v * 10 ** places) / 10 ** places;
    const d = old && old !== cur ? roundTo(cur[k] - old[k]) : null;
    const quiet = k === 'ecwTbw' && d != null && Math.abs(d) < 0.005;
    const cls = d == null || d === 0 || !good || quiet ? 'muted' : (d > 0) === (good === 'up') ? 'up' : 'down';
    const num = (v) => k === 'ecwTbw' ? v.toLocaleString(localeOf(), { minimumFractionDigits: 3, maximumFractionDigits: 3 }) : v;
    const zc = BAND_COLORS[bandOf(healthBands(k)?.bands, cur[k])];
    const infoOf = { ffmi: ['ui.ffmi.info'], vo2max: ['ui.vo2.info'], pwv: ['ui.pwv.info'], ecwTbw: ['ui.ecw.info'] };
    const hasInfo = k in infoOf;
    const infoLabel = hasInfo ? t(infoOf[k][0]) : '';
    const info = hasInfo ? `<button type="button" class="info-i" data-metric-info="${k}" aria-label="${esc(infoLabel)}"><span aria-hidden="true">i</span></button>` : '';
    const open = hasInfo ? '<div' : '<button';
    const close = hasInfo ? '</div>' : '</button>';
    const role = hasInfo ? ' role="button" tabindex="0"' : '';
    return `${open} class="ctile zoned ${k === compMetric ? 'on' : ''}" data-k="${k}"${role}${zoneStyle(zc)}>
      ${info}<div class="eyebrow">${label}</div><div class="mid">${num(cur[k])}<small> ${unit}</small></div>
      <div class="small ${cls}">${d == null ? '—' : `${d > 0 ? '+' : ''}${num(d)} ${unit}`} <span class="muted">${old && old !== cur ? t('app.sinds', { a: esc(old.date.slice(5)) }) : ''}</span></div>${close}`;
  }).join('');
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
  card.innerHTML = `<div class="row between wrap gap"><h2>${t('app.lichaamssamenstelling')}</h2><span class="muted">${t('app.laatsteMeting', { a: esc(lastWith(log, 'kg')?.date || '') })}</span></div>
    <div class="ctiles">${tiles}</div>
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
    const dlg = $('#' + ({ ffmi: 'ffmiDlg', vo2max: 'vo2Dlg', pwv: 'pwvDlg', ecwTbw: 'ecwDlg' }[key] || 'ffmiDlg'));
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
  const pairs = [[t('app.seg.armen'), 'Linkerarm', 'Rechterarm', '#ff7a2e'], [t('app.seg.benen'), 'Linkerbeen', 'Rechterbeen', '#4cc26a']]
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
function renderWithings() {
  const w = state.withings || {};
  $('#withingsCard').innerHTML = `<div class="row between wrap gap">
    <div><div class="eyebrow">${t('app.withingsWeegschaal')}</div>
      <div>${w.connected ? `<span class="badge ok">${t('app.gekoppeld')}</span> <span class="muted">${t('app.laatstOpgehaald', { a: w.lastSync ? new Date(w.lastSync).toLocaleString(localeOf(), { dateStyle: 'short', timeStyle: 'short' }) : t('app.nogNiet') })}</span>` : '<span class="muted">' + t('app.nietGekoppeldKoppelenDoe') + '</span>'}
      ${w.lastError ? `<div class="down small">${esc(w.lastError)}</div>` : ''}</div></div>
    <div class="row gap wrap">
      ${w.connected ? `<button class="btn" id="wSync">${t('app.nuOphalen')}</button><button class="btn ghost" id="wSyncFull" title="${esc(t('app.withingsHistorieOpnieuwTitle'))}">${t('app.withingsHistorieOpnieuw')}</button>` : ''}
      <button class="btn accent" id="bwAdd">${t('app.metingToevoegen')}</button>
    </div></div>`;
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
      state.bodyLog = (await api('POST', '/api/bodyweight', { date: f.date.value, kg: +f.kg.value, fat: f.fat.value ? +f.fat.value : null })).bodyLog;
      toast(t('app.metingOpgeslagen')); renderBody();
    } catch (e) { toast(e.message, true); }
  };
  dlg.showModal();
}

// Tabblad Doel: streefinname, haalbaar doel, en de dagen daarna.
let goalView = null;
let goalShowAll = false;
const goalNum = (v, d = 1) => (v == null || v === '' || Number.isNaN(+v) ? '—' : (+v).toLocaleString(localeOf(), { maximumFractionDigits: d }));
const goalInt = (v) => (v == null || v === '' || Number.isNaN(+v) ? '—' : Math.round(+v).toLocaleString(localeOf()));
const goalSigned = (v) => { const n = Math.round(+v); return (n > 0 ? '+' : '') + n.toLocaleString(localeOf()); };

async function loadGoal() {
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

function activityEditor(session) {
  const fixed = fixedActId(session);
  const ids = fixed ? [fixed] : ACT_GOAL_EASY;
  const known = goalsForCard(session);
  const g = (fixed && known[0]) || (!fixed && known.length === 1 ? known[0] : null);
  return `<div class="act-goal"><p class="eyebrow">${esc(t('goal.form.actHead'))}</p><p class="muted small">${esc(t('goal.form.actLead'))}</p>${activityRow(g || (fixed ? { id: fixed } : null), ids, !!fixed)}<p class="row"><button type="button" class="btn small" data-x="save-act">${esc(t('goal.form.save'))}</button></p></div>`;
}

function bindActivityEditor(dlg, session) {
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


function renderGoal() {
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

function drawGoalCharts() {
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

// Tabblad Lichaam.
function renderBody() {
  renderWithings();
  renderHealthScore();
  renderComposition();
  const log = state.bodyLog;
  $('#bwCount').textContent = `(${log.length})`;
  $('#bwList').innerHTML = log.length ? `<div class="tablewrap"><table><thead><tr><th>${t('app.datum')}</th><th class="num">kg</th><th class="num">${t('app.vet3')}</th><th class="num">${t('app.spier')}</th><th>${t('app.bron')}</th><th></th></tr></thead><tbody>${log.slice().reverse().map((b) => `<tr><td>${esc(b.date)}</td><td class="num">${b.kg ?? '—'}</td><td class="num">${b.fat ?? '—'}</td><td class="num">${b.muscle ?? '—'}</td><td class="muted">${b.source === 'withings' ? t('ui.settings.withings') : 'handmatig'}</td><td style="text-align:right"><button class="btn small ghost" data-del="${esc(b.date)}">${t('app.verwijder')}</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">' + t('app.nogGeenMetingen2') + '</div>';
}
$('#bwList').addEventListener('click', async (ev) => {
  const d = ev.target.dataset.del;
  if (!d || !await askConfirm(t('app.metingVanVerwijderen', { d }), { danger: true, okText: t('tp.delete') })) return;
  state.bodyLog = (await api('DELETE', '/api/bodyweight?date=' + encodeURIComponent(d))).bodyLog; renderBody();
});

// Withings koppelen/ontkoppelen (Instellingen)
function renderWithingsSettings() {
  const w = state.withings || {}, cfg = state.settings.withings || {};
  const box = $('#wsStatus'); if (!box) return;
  const configured = cfg.clientId && cfg.redirectUri;
  box.innerHTML = `<div class="row between wrap gap"><div>${w.connected ? `<span class="badge ok">${t('app.gekoppeld')}</span> <span class="muted small">${t('app.sinds', { a: w.connectedAt ? new Date(w.connectedAt).toLocaleDateString(localeOf()) : '—' })}</span>` : `<span class="muted small">${configured ? t('app.nietGekoppeldKlikOp') : state.me?.role === 'admin' ? t('app.vulEerstHieronderDe') : t('app.deBeheerderHeeftDe')}</span>`}</div>
    <div class="row gap">${w.connected ? '<button type="button" class="btn ghost small" id="wOff">' + t('app.ontkoppelen') + '</button>' : configured ? '<a class="btn accent small" href="/api/withings/connect" target="_blank" id="wConnect">' + t('app.koppelWithings') + '</a>' : ''}</div></div>`;
  $('#wOff')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
    if (!await askConfirm(t('app.withingsOntkoppelenOpgehaaldeMetingen'))) return;
    await api('POST', '/api/withings/disconnect'); await load(); renderWithingsSettings();
  }));
}

// ---------- instellingen ----------
function fillSettings() {
  const f = $('#settingsForm'), s = state.settings;
  setDefaultFigure(figureFor(s || {}));
  for (const el of f.elements) {
    if (!el.name) continue;
    const [grp, key] = el.name.includes('.') ? el.name.split('.') : [null, el.name];
    const v = grp ? s[grp]?.[key] : s[key];
    if (el.name === 'ai.apiKey' || el.name === 'withings.clientSecret' || el.name === 'smtp.pass') { el.value = ''; el.placeholder = v ? t('app.ingesteldLeegOngewijzigd', { v }) : t('app.nogNietIngesteld'); continue; }
    el.value = v ?? '';
  }
  if (!f['withings.redirectUri'].value) f['withings.redirectUri'].value = cbDefault();
  // accessoires die je niet gebruikt: vinkjes zonder name, zodat de algemene formulierlus ze overslaat
  const no = new Set(s.noAccessories || []);
  $('#accBox').innerHTML = (state.accessories || []).map((a) => `<label class="chip-check"><input type="checkbox" data-acc="${esc(a.key)}"${no.has(a.key) ? ' checked' : ''}><span>${esc(a.label)}<i class="acc-n" title="${t('app.oefeningenMetDitAccessoire')}">${a.count}</i></span></label>`).join('');
  const mc = s.smtp && (s.smtp.configured ?? !!(s.smtp.host && s.smtp.from));
  $('#mailNote').textContent = mc ? '' : t('app.letOpDeBeheerder');
  // taalkeuze: pas zichtbaar als er meer dan één taal te kiezen is
  $('#langWrap').classList.toggle('hidden', LANGS.length < 2);
  f.lang.innerHTML = `<option value="">${esc(t('lang.auto'))}</option>` + LANGS.map((l) => `<option value="${l.code}">${esc(l.name)}</option>`).join('');
  f.lang.value = s.lang || '';
  const toggleBand = () => $('#bandSexWrap').classList.toggle('hidden', ['m', 'v'].includes(f.sex.value));
  toggleBand(); f.sex.onchange = toggleBand;
  const yearMax = new Date().getFullYear() - 10;
  if (f.birthYear) f.birthYear.max = yearMax;
  if (f.birthDate) {
    f.birthDate.max = yearMax + '-12-31';
    f.birthDate.onchange = () => {
      const y = Number(String(f.birthDate.value || '').slice(0, 4));
      if (y >= 1920 && y <= yearMax && f.birthYear) f.birthYear.value = String(y);
    };
  }
  syncOutputs();
  const lb = state.library || {};
  const MODEL = { 1: 'Gym Monster 1', 2: 'Gym Monster 2' };
  $('#libInfo').textContent = !lb.source ? (lb.deviceType ? t('app.nogGeenOefeningencatalogusVoor') : t('app.deOefeningencatalogusWordtOpgehaald'))
    : lb.source === 'account' ? t('app.oefeningenVoorOpgehaaldVan', { count: lb.count, a: MODEL[lb.deviceType] || 'toestel ' + lb.deviceType, b: lb.updatedAt ? ` op ${new Date(lb.updatedAt.replace(' ', 'T') + 'Z').toLocaleDateString(localeOf(), { day: 'numeric', month: 'long', year: 'numeric' })}` : '' })
    : t('app.oefeningenUitDeIngebouwde', { count: lb.count });
}
// Toont de waarden van de schuifjes (dagen, minuten) in Instellingen.
function syncOutputs() {
  const f = $('#settingsForm');
  $('#daysOut').textContent = f.daysPerWeek.value + '×';
  $('#minOut').textContent = f.minutesPerSession.value + ' min';
  document.querySelector('.ai-local').classList.toggle('hidden', f['ai.provider'].value !== 'openai');
  const ai = state.settings?.ai || {};
  if ($('#aiStatus')) $('#aiStatus').innerHTML = ai.provider === 'anthropic' && ai.apiKey ? `<span class="badge ok">${t('app.actief')}</span> <span class="small">${t('app.claudeApiModelSleutel', { a: esc(ai.model || 'claude-sonnet-5-5'), b: esc(ai.apiKey) })}</span>`
    : ai.provider === 'openai' ? `<span class="badge ok">${t('app.actief')}</span> <span class="small">${t('app.lokaalModelVia', { a: esc(ai.baseUrl || '') })}</span>`
    : `<span class="badge warn">${t('app.uit')}</span> <span class="small muted">${ai.apiKey ? t('app.erIsWelEen') : t('app.kiesEenProviderEn')}</span>`;
}
$('#settingsForm').addEventListener('input', syncOutputs);
$('#settingsForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget, out = { ai: {}, withings: {}, smtp: {} };
  for (const el of f.elements) {
    if (!el.name) continue;
    if (el.name.includes('.')) {
      const [grp, key] = el.name.split('.');
      if ((el.name === 'ai.apiKey' || el.name === 'withings.clientSecret' || el.name === 'smtp.pass') && !el.value) continue;
      out[grp][key] = el.value.trim();
    }
    else out[el.name] = ['heightCm', 'birthYear', 'hrMax'].includes(el.name) ? (el.value === '' ? null : +el.value) : el.type === 'number' || el.type === 'range' ? +el.value : el.value;
  }
  if ($('#accBox').children.length) out.noAccessories = [...f.querySelectorAll('[data-acc]:checked')].map((x) => x.dataset.acc);
  try {
    const before = state.settings;
    state.settings = (await api('PUT', '/api/settings', out)).settings;
    fillSettings();
    const cs = (x) => (['m', 'v'].includes(x.sex) ? x.sex : ['m', 'v'].includes(x.bandSex) ? x.bandSex : '');
    const changed = ['goal', 'daysPerWeek', 'minutesPerSession', 'experience', 'warmup', 'cooldown', 'pushMobility'].some((k) => before[k] !== state.settings[k]) || cs(before) !== cs(state.settings)
      || [...(before.noAccessories || [])].sort().join() !== [...(state.settings.noAccessories || [])].sort().join();
    if ((before.lang || '') !== (state.settings.lang || '')) { storeLang(state.settings.lang || ''); location.reload(); return; } // andere taal: alles opnieuw opbouwen
    if (before.sex !== state.settings.sex || before.birthDate !== state.settings.birthDate || before.heightCm !== state.settings.heightCm) {
      const latest = await api('GET', '/api/health-score/latest');
      const history = await api('GET', '/api/health-score/history?days=180');
      state.healthScore = { status: latest.status, record: latest.date ? latest : null, delta4w: latest.delta4w ?? null, trend: latest.trend ?? null, since: latest.since ?? null, baseline: latest.baseline || null, history: history.points || [] };
      renderSignals();
      if ($('#tab-body').classList.contains('active')) renderHealthScore();
    }
    if (figureFor(before) !== figureFor(state.settings)) { renderPlan(); if ($('#tab-home').classList.contains('active')) renderHome(); }
    if (state.setup?.needed) { await load(); toast(t('app.opgeslagen')); }
    else if (changed) { state.plan = (await api('POST', '/api/plan/generate')).plan; if (state.meta) state.meta.coach = null; renderCoach(null); renderPlan(); toast(t('app.opgeslagenNieuwPlanGemaakt')); }
    else toast(t('app.opgeslagen'));
  } catch (e) { toast(e.message, true); }
});
$('#mailTest').addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
  try { const r = await api('POST', '/api/mail/test'); toast(t('app.testmailVerstuurdNaar', { to: r.to })); } catch (e) { toast(e.message, true); }
}));
const cbDefault = () => location.origin + '/api/withings/callback';
$('#cbFill').addEventListener('click', () => { $('#settingsForm')['withings.redirectUri'].value = cbDefault(); toast(t('app.adresIngevuldVergeetNiet')); });
$('#cbCopy').addEventListener('click', async () => {
  const el = $('#settingsForm')['withings.redirectUri'];
  if (!el.value) el.value = cbDefault();
  try { await navigator.clipboard.writeText(el.value); toast(t('app.gekopieerd2') + el.value); }
  catch { el.select(); document.execCommand('copy'); toast(t('app.gekopieerd2') + el.value); }
});
$('#fullSyncBtn').addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
  toast(t('app.volledigeHistorieOphalenDit'));
  try { const r = await api('POST', '/api/sync?full=1'); toast(t('app.klaarNieuweTrainingenMet', { a: r.meta.lastSyncFetched ?? 0 })); }
  catch (e) { toast(e.message, true); }
  finally { await load(); }
}));
$('#libBtn').addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
  const r = await api('POST', '/api/library/refresh'); state.libraryCount = r.count; fillSettings(); toast(t('app.catalogusVerverstOefeningen', { count: r.count }));
}));


// ---------- Speediance-account ----------
async function loadAccount() {
  try {
    const a = await api('GET', '/api/account');
    const f = $('#accountForm');
    f.email.value = a.email; f.password.value = '';
    f.password.placeholder = a.passwordSet ? t('app.ingesteldLeegLatenOngewijzigd') : t('app.nogNietIngesteld');
    f.region.value = a.region;
    if (a.deviceType === 1 || a.deviceType === 2) { f.deviceType.value = String(a.deviceType); $('#dtOther').classList.add('hidden'); }
    else { f.deviceType.value = 'other'; f.deviceTypeNum.value = a.deviceType; $('#dtOther').classList.remove('hidden'); }
  } catch (e) { $('#accountInfo').innerHTML = `<span class="down">${esc(e.message)}</span>`; }
}
$('#accountForm').deviceType.addEventListener('change', (ev) => $('#dtOther').classList.toggle('hidden', ev.target.value !== 'other'));
$('#accountForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget, btn = f.querySelector('button.accent');
  const deviceType = f.deviceType.value === 'other' ? +f.deviceTypeNum.value : +f.deviceType.value;
  const payload = { email: f.email.value.trim(), region: f.region.value, deviceType };
  if (f.password.value) payload.password = f.password.value;
  $('#accountInfo').innerHTML = '<span class="muted">' + t('app.opslaanEnInloggenBij') + '</span>';
  await busy(btn, async () => {
    const r = await api('PUT', '/api/account', payload);
    f.password.value = '';
    $('#accountInfo').innerHTML = r.login.ok
      ? `<span class="up">${t('app.ingelogdBijSpeediance')}</span>${r.library ? ` <span class="muted">${t('app.catalogus', { a: esc(String(r.library)), b: typeof r.library === 'number' ? ' ' + t('app.adj.exercisesWord') : '' })}</span>` : ''}`
      : `<span class="down">${esc(r.login.error)}</span>`;
    if (r.login.ok) { await load(); loadAccount(); }
  });
});
$('#detectBtn').addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
  const r = await api('POST', '/api/account/detect');
  const box = $('#accountInfo');
  if (r.deviceType) {
    const f = $('#accountForm');
    if (r.deviceType === 1 || r.deviceType === 2) { f.deviceType.value = String(r.deviceType); $('#dtOther').classList.add('hidden'); }
    else { f.deviceType.value = 'other'; f.deviceTypeNum.value = r.deviceType; $('#dtOther').classList.remove('hidden'); }
    box.innerHTML = `<span class="up">${t('app.gevondenInJeAccount', { deviceType: r.deviceType })}</span> <span class="muted">${t('app.klikOpOpslaanEn')}</span>`;
  } else {
    box.innerHTML = `<span class="muted">${t('app.jeAccountVermeldtGeen', { a: r.error ? ` (${esc(r.error)})` : '' })}</span>`
      + (r.fields?.length ? `<details style="margin-top:.4rem"><summary class="muted">${t('app.gevondenToestelvelden')}</summary><pre class="small">${esc(r.fields.map((x) => `${x.key}: ${x.value}`).join('\n'))}</pre></details>` : '');
  }
}));


// ---------- inloggen & gebruikers ----------
let authMode = 'login';
// Inlogscherm, of het scherm om het eerste account te maken.
function showAuth(mode) {
  authMode = mode;
  const setup = mode === 'setup';
  $('#authScreen').classList.remove('hidden');
  $('#authTitle').textContent = setup ? t('app.welkomBijGymcoach') : t('ui.auth.inloggen');
  $('#authIntro').textContent = setup ? t('app.maakHetEersteAccount') : '';
  $('#authNameRow').classList.toggle('hidden', !setup);
  $('#authPw2Row').classList.toggle('hidden', !setup);
  $('#authSubmit').textContent = setup ? t('app.accountAanmaken') : t('ui.auth.inloggen');
  $('#authForm').password.autocomplete = setup ? 'new-password' : 'current-password';
  $('#authErr').textContent = '';
  langPicker($('#authLang'), { value: getLang(), onPick: (c) => { storeLang(c); setLang(c); applyI18n(); showAuth(mode); } });
  setTimeout(() => (setup ? $('#authForm').name : $('#authForm').username).focus(), 50);
}
$('#authForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget, btn = $('#authSubmit');
  $('#authErr').textContent = '';
  if (authMode === 'setup' && f.password.value !== f.password2.value) { $('#authErr').textContent = t('app.deWachtwoordenZijnNiet'); return; }
  btn.disabled = true;
  try {
    const r = await fetch(authMode === 'setup' ? '/api/auth/setup' : '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: f.username.value.trim(), password: f.password.value, name: f.name.value.trim() }) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 409 && authMode === 'setup') { showAuth('login'); $('#authErr').textContent = j.error || t('app.erBestaatAlEen'); return; }
    if (!r.ok) throw new Error(j.error || t('app.inloggenMislukt'));
    f.password.value = ''; f.password2.value = '';
    $('#authScreen').classList.add('hidden');
    if (j.migrated?.length) toast(t('app.jeBestaandeGegevensZijn'));
    await load();
  } catch (e) { $('#authErr').textContent = e.message; } finally { btn.disabled = false; }
});

const avatarUrl = (u) => `/api/avatar?id=${encodeURIComponent(u.id)}&v=${u.avatar}`;
const avatarHtml = (u) => u.avatar ? `<img src="${avatarUrl(u)}" alt="">` : esc((u.name || u.username).trim().charAt(0).toUpperCase());

// foto bijsnijden tot een vierkant van 256 px (JPEG) vóór het uploaden
function squareImage(file, size = 256) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(t('app.kanDezeAfbeeldingNiet'))); };
    img.src = url;
  });
}

// Naam, foto en menu van de ingelogde gebruiker.
function renderMe() {
  const me = state?.me; if (!me) return;
  $('#userName').textContent = me.name;
  $('#avatar').innerHTML = avatarHtml(me);
  document.body.classList.toggle('is-admin', me.role === 'admin');
}

// Taal van de gebruiker wijzigen (menubalk, gebruikersvenster): bewaren en de app opnieuw opbouwen.
async function pickLang(c) {
  storeLang(c);
  try { await api('PUT', '/api/settings', { lang: c }); } catch (e) { toast(e.message, true); return; }
  location.reload();
}

$('#userBtn').addEventListener('click', () => {
  const me = state?.me; if (!me) return;
  const dlg = $('#userDlg');
  dlg.innerHTML = `<form method="dialog" class="exd" id="meForm">
    <div class="exd-head"><div><div class="eyebrow">${me.role === 'admin' ? t('app.beheerder') : t('app.gebruiker')} · ${esc(me.username)}</div><h2>${esc(me.name)}</h2></div><button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button></div>
    <div class="me-photo"><span class="avatar xl" id="meAvatar">${avatarHtml(me)}</span>
      <div class="col"><span class="muted small">${t('app.profielfotoZoZieJe')}</span>
      <div class="row gap"><label class="btn small">${t('app.fotoKiezen')}<input type="file" accept="image/*" id="meFile" hidden></label>${me.avatar ? '<button type="button" class="btn small ghost" data-x="nophoto">' + t('tp.delete') + '</button>' : ''}</div></div></div>
    <label>${t('nt.name')} <input name="name" value="${esc(me.name)}" maxlength="40"></label>
    <div class="row end"><button type="button" class="btn small" data-x="name">${t('app.naamOpslaan')}</button></div>
    <div class="eyebrow">${t('app.wachtwoordWijzigen')}</div>
    <label>${t('app.huidigWachtwoord')} <input name="current" type="password" autocomplete="current-password"></label>
    <label>${t('app.nieuwWachtwoordMin8')} <input name="pw" type="password" autocomplete="new-password" minlength="8"></label>
    <div class="row end"><button type="button" class="btn small" data-x="pw">${t('app.wachtwoordWijzigen')}</button></div>
    <div class="eyebrow">${t('app.me.prefs')}</div>
    <div class="me-pref"><span>${t('lang.label')}</span><div id="meLang"></div></div>
    <div class="me-pref"><span>${t('app.me.theme')}</span><div class="seg" role="group" aria-label="${t('app.me.theme')}">${Object.keys(THEMES).map((k) => `<button type="button" class="${k === theme ? 'on' : ''}" data-theme="${k}" aria-pressed="${k === theme}">${THEMES[k][0]} ${esc(THEMES[k][1])}</button>`).join('')}</div></div>
    <div class="row end"><button type="button" class="btn small ghost" data-x="settings">${t('app.me.allSettings')}</button></div>
    <div class="row between" style="border-top:1px solid var(--line);padding-top:.8rem"><span class="muted small">${t('app.ingelogdOpDitApparaat')}</span><button type="button" class="btn danger" data-x="logout">${t('app.uitloggen')}</button></div>
  </form>`;
  const f = dlg.querySelector('#meForm');
  langPicker(f.querySelector('#meLang'), { auto: true, value: state.settings?.lang || '', onPick: pickLang });
  f.querySelectorAll('[data-theme]').forEach((b) => b.addEventListener('click', () => {
    setTheme(b.dataset.theme);
    f.querySelectorAll('[data-theme]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
  }));
  f.querySelector('[data-x=settings]').addEventListener('click', () => { dlg.close(); document.querySelector('[data-tab=settings]')?.click(); });
  const setPhoto = (v) => { state.me = { ...state.me, avatar: v }; renderMe(); $('#userBtn').click(); };
  f.querySelector('#meFile').addEventListener('change', async (ev) => {
    const file = ev.target.files[0]; if (!file) return;
    try { const dataUrl = await squareImage(file); const r = await api('PUT', '/api/me/avatar', { dataUrl }); dlg.close(); setPhoto(r.avatar); toast(t('app.fotoOpgeslagen')); } catch (e) { toast(e.message, true); }
  });
  f.querySelector('[data-x=nophoto]')?.addEventListener('click', async () => {
    try { await api('DELETE', '/api/me/avatar'); dlg.close(); setPhoto(null); toast(t('app.fotoVerwijderd')); } catch (e) { toast(e.message, true); }
  });
  f.querySelector('[data-x=name]').addEventListener('click', async () => {
    try { state.me = (await api('PUT', '/api/me', { name: f.name.value.trim() })).me; renderMe(); renderHome(); toast(t('app.naamOpgeslagen')); } catch (e) { toast(e.message, true); }
  });
  f.querySelector('[data-x=pw]').addEventListener('click', async () => {
    try { await api('PUT', '/api/me/password', { current: f.current.value, password: f.pw.value }); dlg.close(); toast(t('app.wachtwoordGewijzigdLogOpnieuw')); showAuth('login'); } catch (e) { toast(e.message, true); }
  });
  f.querySelector('[data-x=logout]').addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    // volledig opnieuw laden: geen gegevens van deze gebruiker in formulieren of geheugen laten staan
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('gc-') && !keepOnLogout(k)) localStorage.removeItem(k); } catch {}
    location.replace('/');
  });
  dlg.showModal();
});

// Gebruikersbeheer (alleen beheerder).
async function loadUsers() {
  const box = $('#usersCard');
  try {
    const { users } = await api('GET', '/api/users');
    box.innerHTML = `<h2>${t('ui.settings.gebruikers')} <span class="badge">${t('ui.setWithings.beheerder')}</span></h2>
      <p class="muted small" style="margin-top:-.4rem">${t('app.iedereGebruikerHeeftEen')}</p>
      <div class="tablewrap"><table class="utable"><thead><tr><th>${t('nt.name')}</th><th>${t('ui.auth.gebruikersnaam')}</th><th>${t('app.rol')}</th><th></th></tr></thead><tbody>
      ${users.map((u) => `<tr data-id="${esc(u.id)}"><td><span class="avatar sm">${avatarHtml(u)}</span> ${esc(u.name)}${u.id === state.me.id ? ' <span class="muted small">' + t('app.jij') + '</span>' : ''}</td><td>${esc(u.username)}</td>
        <td><select data-x="role" aria-label="${t('app.roleOf', { name: esc(u.name) })}"><option value="user" ${u.role === 'user' ? 'selected' : ''}>${t('app.gebruiker')}</option><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>${t('app.beheerder')}</option></select></td>
        <td style="text-align:right;white-space:nowrap"><button class="btn small ghost" data-x="pw">${t('app.nieuwWachtwoord')}</button>${u.id === state.me.id ? '' : ' <button class="btn small ghost" data-x="del">' + t('app.verwijder') + '</button>'}</td></tr>`).join('')}
      </tbody></table></div>
      <form id="newUser" class="row gap wrap" style="margin-top:1rem;align-items:flex-end">
        <label style="flex:1 1 140px">${t('nt.name')} <input name="name" required maxlength="40"></label>
        <label style="flex:1 1 140px">${t('ui.auth.gebruikersnaam')} <input name="username" required pattern="[a-zA-Z0-9._\\-]{2,30}" autocomplete="off"></label>
        <label style="flex:1 1 140px">${t('app.tijdelijkWachtwoord')} <input name="password" type="password" required minlength="8" autocomplete="new-password"></label>
        <label style="flex:0 1 130px">${t('app.rol')} <select name="role"><option value="user">${t('app.gebruiker')}</option><option value="admin">${t('app.beheerder')}</option></select></label>
        <button class="btn accent">${t('pk.add')}</button>
      </form>`;
    box.querySelector('#newUser').addEventListener('submit', async (ev) => {
      ev.preventDefault(); const f = ev.currentTarget;
      try { await api('POST', '/api/users', { name: f.name.value.trim(), username: f.username.value.trim(), password: f.password.value, role: f.role.value }); toast(t('app.toegevoegd', { value: f.name.value })); loadUsers(); }
      catch (e) { toast(e.message, true); }
    });
    box.querySelectorAll('tr[data-id]').forEach((tr) => {
      const id = tr.dataset.id, name = tr.cells[0].textContent.replace(' (jij)', '');
      tr.querySelector('[data-x=role]').addEventListener('change', async (ev) => {
        try { await api('PUT', '/api/users/role', { id, role: ev.target.value }); toast(t('app.rolBijgewerkt')); } catch (e) { toast(e.message, true); loadUsers(); }
      });
      tr.querySelector('[data-x=pw]').addEventListener('click', async () => {
        const pw = await askText(t('app.nieuwWachtwoordVoorMin', { name }), '', { type: 'password', minLength: 8, okText: t('app.instellen') });
        if (!pw) return;
        try { await api('PUT', '/api/users/password', { id, password: pw }); toast(t('app.wachtwoordIngesteldBestaandeSessies')); } catch (e) { toast(e.message, true); }
      });
      tr.querySelector('[data-x=del]')?.addEventListener('click', async () => {
        if (!await askConfirm(t('app.verwijderenDezeGebruikerKan', { name }), { danger: true, okText: t('tp.delete') })) return;
        try { const r = await api('DELETE', '/api/users?id=' + encodeURIComponent(id)); toast(r.note); loadUsers(); } catch (e) { toast(e.message, true); }
      });
    });
  } catch (e) { box.innerHTML = `<span class="down">${esc(e.message)}</span>`; }
}

// Start de app: ingelogd? Dan laden, anders het inlogscherm.
async function boot() {
  const st = await fetch('/api/auth/status').then((r) => r.json()).catch(() => ({}));
  if (st.setupNeeded) return showAuth('setup');
  if (!st.user) return showAuth('login');
  await load();
  if (location.hash === '#body') { document.querySelector('.tab[data-tab=body]').click(); history.replaceState(null, '', '/'); }
}

// ---------- sync / laden ----------
$('#syncBtn').addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
  $('#syncStatus').textContent = t('app.bezig');
  try { const r = await api('POST', '/api/sync'); toast(t('app.syncKlaarNieuweSessies', { a: r.meta.lastSyncFetched ?? 0 })); }
  finally { await load(); }
}));

// Laadt de toestand van de gebruiker en tekent de app opnieuw.
async function load() {
  const [st, gv] = await Promise.all([api('GET', '/api/state'), api('GET', '/api/goal').catch(() => null)]);
  state = st;
  applySavedPeriods();
  if (gv) goalView = gv;
  // taal: eigen keuze, anders die van de browser; daarna alle vaste teksten in de pagina vullen
  setLang(resolveLang(state.settings?.lang || storedLang(), navigator.languages || [navigator.language]));
  applyI18n();
  // vlaggetjes in de menubalk: zelfde keuze als Instellingen → Training → Taal
  langPicker($('#topLang'), { auto: true, value: state.settings?.lang || '', onPick: pickLang });
  setDefaultFigure(figureFor(state.settings || {}));
  renderMe();
  renderSyncStatus(); renderPlan(); fillSettings(); renderWithingsSettings();
  if ($('#tab-plan')?.classList.contains('active')) loadTemplates();
  if ($('#tab-home').classList.contains('active')) renderHome();
  if ($('#tab-stats').classList.contains('active')) { loadStats(); loadAnalysis(); renderBigCal(); }
  renderCoach(state.meta?.coach || null);
  if ($('#tab-progress').classList.contains('active')) renderProgress();
  if ($('#tab-body').classList.contains('active')) renderBody();
  if ($('#tab-goal').classList.contains('active')) renderGoal();
  startUpdateWatch();
  // een nieuwe gebruiker kiest eerst zijn voorkeuren; pas daarna een plan
  if (!state.plan && !state.setup?.needed) { state.plan = (await api('POST', '/api/plan/generate')).plan; renderPlan(); }
}
let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!state) return; if ($('#tab-home').classList.contains('active')) { renderSignals(); renderMuscleRecovery(); } if ($('#tab-progress').classList.contains('active')) renderProgress(); if ($('#tab-body').classList.contains('active')) renderBody(); if ($('#tab-goal').classList.contains('active')) drawGoalCharts(); }, 150); });
boot().catch((e) => toast(e.message, true));

// ---------- extra grafieken ----------
const ZONE_COLORS = ['#7aa2c9', '#5bb98b', '#e0c050', '#f08c3a', '#e05555'];
const PALETTE = ['#ff7a2e', '#6c9cff', '#4cc26a', '#e5b84b', '#c77dff', '#ff6b9a', '#4cc9e5', '#9a9ca1'];
const n1nl = (v) => (Math.round(v * 10) / 10).toLocaleString(localeOf());

// maximale hartslag (zelfde regel als de server) voor zones bij activiteiten
function hrRefClient() {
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

// staafjes (eventueel gestapeld) met optioneel een lijn op een tweede as en een doellijn
function comboChart(el, { x, stacks = [], barUnit = '', line = null, goal = null, colorOf = null, label = '', xLabel = null, yearMarks = false, tipLabel = null }) {
  if (!x.length || (!stacks.some((s) => s.values.some((v) => v > 0)) && !line?.points.length)) { el.innerHTML = '<div class="empty">' + t('app.nogGeenData') + '</div>'; return; }
  const W = el.clientWidth || 600, H = el.clientHeight || 200, T = 10, B = 24;
  const tot = x.map((_, i) => stacks.reduce((t, s) => t + (s.values[i] || 0), 0));
  const raw = Math.max(1, ...tot, goal?.value || 0);
  const mag = 10 ** Math.floor(Math.log10(raw / 4)), st = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => raw / v <= 5) || raw;
  const ticks = Math.ceil(raw / st), hi = ticks * st;
  const L = Math.max(40, fmtTick(hi, 0, barUnit).length * 6.4 + 10);
  let lp = null;
  if (line?.points.length) { const v = line.points.map((p) => p.y); let a = Math.min(...v), b = Math.max(...v); if (a === b) { a -= 1; b += 1; } const pad = (b - a) * 0.15; lp = { lo: a - pad, hi: b + pad }; }
  const R = lp ? Math.max(40, fmtTick(lp.hi, 1, line.unit).length * 6.4 + 10) : 10;
  const bw = (W - L - R) / x.length, Y = (v) => T + (1 - v / hi) * (H - T - B);
  let g = '';
  for (let i = 0; i <= ticks; i++) { const v = i * st; g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${esc(fmtTick(v, 0, barUnit))}</text>`; }
  if (lp) for (let i = 0; i <= 3; i++) { const v = lp.lo + ((lp.hi - lp.lo) * i) / 3, y = T + (1 - i / 3) * (H - T - B); g += `<text x="${W - R + 6}" y="${y + 4}" style="fill:${line.color}">${esc(fmtTick(v, lp.hi - lp.lo < 10 ? 1 : 0, line.unit))}</text>`; }
  x.forEach((xx, i) => {
    let base = 0; const tip = [`${tipLabel ? tipLabel(xx) : fmtDate(xx)}`];
    stacks.forEach((s) => {
      const v = s.values[i] || 0; if (!v) return;
      const c = colorOf ? colorOf(v, i) : s.color;
      g += `<rect x="${L + i * bw + bw * 0.15}" y="${Y(base + v)}" width="${Math.max(1, bw * 0.7)}" height="${Y(base) - Y(base + v)}" fill="${c}" opacity=".85"${stacks.length === 1 ? ' rx="2"' : ''}/>`;
      base += v; tip.push(`${s.label}: ${fmtTick(v, v % 1 ? 1 : 0, barUnit)}`);
    });
    const lpt = line?.points.find((p) => p.x === xx); if (lpt) tip.push(`${line.label}: ${fmtTick(lpt.y, 1, line.unit)}`);
    g += `<rect x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}" fill="transparent"><title>${esc(tip.join('\n'))}</title></rect>`;
  });
  const lblEvery = Math.ceil(x.length / 7);
  x.forEach((xx, i) => {
    const lab = xLabel ? xLabel(xx) : (xx.slice(8, 10) + '-' + xx.slice(5, 7));
    if (yearMarks ? !lab : i % lblEvery !== 0) return;
    g += `<text x="${L + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle">${esc(lab)}</text>`;
  });
  if (goal) g += `<line x1="${L}" x2="${W - R}" y1="${Y(goal.value)}" y2="${Y(goal.value)}" stroke="var(--ok)" stroke-dasharray="5 4" stroke-width="1.5"/><text x="${W - R - 4}" y="${Y(goal.value) - 5}" text-anchor="end" style="fill:var(--ok);paint-order:stroke;stroke:var(--surface);stroke-width:4px;font-weight:600">${esc(goal.label)}</text>`;
  if (lp) {
    const Yl = (v) => T + (1 - (v - lp.lo) / (lp.hi - lp.lo)) * (H - T - B);
    const pts = line.points.filter((p) => x.includes(p.x)).map((p) => `${L + x.indexOf(p.x) * bw + bw / 2},${Yl(p.y)}`);
    g += `<polyline points="${pts.join(' ')}" fill="none" stroke="${line.color}" stroke-width="2.2"/>`;
    if (!yearMarks || pts.length <= 18) g += pts.map((p) => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="2.6" fill="${line.color}"/>`).join('');
  }
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${g}</svg>`;
}
const legendHtml = (items) => `<div class="legend">${items.map(([c, t, line]) => `<span class="lg"><i style="background:${c}${line ? ';height:3px;border-radius:2px' : ''}"></i>${esc(t)}</span>`).join('')}</div>`;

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
  document.body.classList.add('print-review');
  const done = () => { document.body.classList.remove('print-review'); window.removeEventListener('afterprint', done); };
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

// ---------- analyse ----------
let analysisData = null;
$('#heatActs').addEventListener('change', () => analysisData && renderAnalysis());
// Patronen op Terugkijken, dezelfde periode als de cijfers.
async function loadAnalysis() {
  const from = periodStart(statDays);
  try { analysisData = await api('GET', '/api/analysis?' + (from ? `from=${from}` : `days=${statDays}`)); renderAnalysis(); } catch (e) { toast(e.message, true); }
}
// Tabblad Analyse: kalender, wanneer je traint, records, energie en herstel.
function renderAnalysis() {
  const a = analysisData;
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

  // 10. herstel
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

  // 9. calorieën en gewicht
  const en = a.energy;
  comboChart($('#chartEnergy'), { x: en.kcal.map((p) => p.x), stacks: [{ label: t('app.actieveEnergie'), color: 'var(--a)', values: en.kcal.map((p) => p.y) }], barUnit: 'kcal', line: en.kg.length ? { label: t('app.gewicht'), unit: 'kg', color: 'var(--b)', points: en.kg } : null, label: t('app.actieveEnergiePerWeek') });
  const kc = en.kcal.filter((p) => p.y > 0);
  $('#energyNote').textContent = `${kc.length ? t('app.energyAvg', { kcal: fmt(Math.round(kc.reduce((s2, p) => s2 + p.y, 0) / kc.length)) }) : t('app.energyNone')}${en.kg.length >= 2 ? t('app.energyWeight', { d: `${en.kg[en.kg.length - 1].y - en.kg[0].y >= 0 ? '+' : ''}${n1nl(en.kg[en.kg.length - 1].y - en.kg[0].y)}` }) : ''}. ${en.fromHealth ? t('app.energySrcHealth') : t('app.energySrcGym')}`;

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
let setPane = 'account';
try { setPane = localStorage.getItem('gc-set-pane') || 'account'; } catch {}
// Toont één onderdeel van Instellingen (en onthoudt het).
function showSetPane(key, remember = true) {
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
const weekdaysShort = () => [5, 6, 7, 8, 9, 10, 11].map((d) => new Date(2026, 0, d).toLocaleDateString(localeOf(), { weekday: 'short' }).replace('.', ''));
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
// Grote kalender (maand of jaar) met de volledige historie.
function renderBigCal() {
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
  const gymHtml = gym.map((w) => `<div class="dt-row"><span class="dt-dot" style="background:var(--accent)"></span><div><b>${esc(w.title)}</b>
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
    const color = gym.length ? 'var(--accent)' : actColor(acts[0]?.type);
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

// ---------- eerste keer: welkom en stappen ----------
function goSettings(pane) { document.querySelector('.tab[data-tab=settings]').click(); showSetPane(pane); window.scrollTo(0, 0); }
// Wizard voor nieuwe gebruikers: voorwaarden, account, voorkeuren, eerste plan.
function renderSetup() {
  const st = state.setup;
  const step = (n, done, title, text, btn) => `<li class="su-step ${done ? 'done' : ''}"><span class="su-n">${done ? '✓' : n}</span><div><b>${title}</b><div class="muted small">${text}</div></div>${btn || ''}</li>`;
  $('#tip').textContent = '';
  $('#nextCard').classList.add('setup');
  const onlyTerms = !st.terms && st.speediance && st.prefs && st.plan;
  const lock = !st.terms ? ` disabled title="${t('app.acceptTermsFirst')}"` : '';
  if (onlyTerms) {
    $('#nextCard').innerHTML = `<div class="eyebrow">${t('app.voordatJeVerdergaat')}</div><div class="hero-title">${t('app.voorwaardenEnGezondheid')}</div>
      <ol class="su-list">${step('!', false, t('app.leesEnAccepteerDe'), t('app.gymcoachIsEenHulpmiddel'), '<button class="btn accent small" id="suTerms">' + t('app.lezenEnAkkoord') + '</button>')}</ol>`;
    $('#suTerms').addEventListener('click', openTerms);
    return;
  }
  $('#nextCard').innerHTML = `<div class="eyebrow">${t('app.welkomBijGymcoach')}</div>
    <div class="hero-title">${t('app.inVierStappenAan')}</div>
    <ol class="su-list">
      ${step(1, st.terms, t('app.leesDeVoorwaardenEn'), t('app.gymcoachIsEenHulpmiddel2'), st.terms ? '' : '<button class="btn accent small" id="suTerms">' + t('app.lezenEnAkkoord') + '</button>')}
      ${step(2, st.speediance, t('app.koppelJeSpeedianceAccount'), st.speediance && state.library?.count ? t('app.gekoppeldOefeningencatalogusVanJouw', { count: state.library.count, a: state.library.source === 'standaard' ? t('app.standaardlijst') : '' }) : t('app.metJeEigenE'), st.speediance ? '' : `<button class="btn accent small" data-go="account"${lock}>${t('app.instellen')}</button>`)}
      ${step(3, st.prefs, t('app.kiesJeDoelEn'), t('app.spieropbouwAfvallenOfEen'), `<button class="btn ${st.prefs ? 'ghost' : 'accent'} small" data-go="training"${lock}>${st.prefs ? t('app.aanpassen') : t('app.instellen')}</button>`)}
      ${step(4, st.plan, t('app.maakJeEersteWeekplan'), st.terms && st.speediance && st.prefs ? t('app.gymcoachMaaktEenPlan') : t('app.kanZodraDeStappen'), `<button class="btn accent small" id="suPlan" ${st.terms && st.speediance && st.prefs ? '' : 'disabled'}>${t('app.maakMijnPlan')}</button>`)}
    </ol>
    <div class="muted small">${t('app.optioneelKoppelJe')} <a href="#" data-go="withings">${t('app.withingsWeegschaal')}</a> ${t('app.of')} <a href="#" data-go="health">${t('ui.settings.appleHealth')}</a> ${t('app.voorGewichtWandelenEn')}</div>`;
  $('#suTerms')?.addEventListener('click', openTerms);
  $('#nextCard').querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', (ev) => { ev.preventDefault(); if (!b.disabled) goSettings(b.dataset.go); }));
  $('#suPlan')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
    try { state.plan = (await api('POST', '/api/plan/generate')).plan; toast(t('app.jeEerstePlanStaat')); await load(); document.querySelector('.tab[data-tab=plan]').click(); }
    catch (e) { toast(e.message, true); }
  }));
}

// ---------- voorwaarden en gezondheid ----------
function openTerms() {
  let dlg = $('#termsDlg');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'termsDlg'; dlg.className = 'terms-dlg'; document.body.appendChild(dlg); }
  dlg.innerHTML = `<form method="dialog" class="terms">
      <div class="exd-head"><h2>${t('app.voorwaardenEnGezondheid')}</h2><button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button></div>
      <div class="terms-body">${termsHtml()}</div>
      <label class="inline-check"><input type="checkbox" id="tc1"> ${t('app.ikHebDitGelezen')}</label>
      <label class="inline-check"><input type="checkbox" id="tc2"> ${t('app.ikOverlegMetMijn')}</label>
      <div class="row gap"><button type="button" class="btn accent" id="tcOk" disabled>${t('app.akkoord')}</button><button value="close" class="btn ghost">${t('app.later')}</button></div>
    </form>`;
  const ok = dlg.querySelector('#tcOk'), c1 = dlg.querySelector('#tc1'), c2 = dlg.querySelector('#tc2');
  const upd = () => { ok.disabled = !(c1.checked && c2.checked); };
  c1.addEventListener('change', upd); c2.addEventListener('change', upd);
  ok.addEventListener('click', () => busy(ok, async () => {
    try { await api('POST', '/api/terms/accept', { version: TERMS_VERSION }); dlg.close(); toast(t('app.bedanktJeKuntVerder')); await load(); }
    catch (e) { toast(e.message, true); }
  }));
  dlg.showModal();
}
// Onderdeel Voorwaarden in Instellingen.
function renderTermsPane() {
  const el = $('#termsPane'); if (!el) return;
  const st = state?.setup || {};
  el.innerHTML = `<h2>${t('app.voorwaardenEnGezondheid')}</h2>
    <p class="muted small" style="margin-top:-.4rem">${st.terms && st.termsAt ? t('app.geaccepteerdOp', { a: new Date(st.termsAt).toLocaleDateString(localeOf(), { day: 'numeric', month: 'long', year: 'numeric' }) }) : t('app.nogNietGeaccepteerd')}</p>
    <div class="terms-body">${termsHtml()}</div>
    ${st.terms ? '' : '<button type="button" class="btn accent" id="tpAccept">' + t('app.lezenEnAkkoord') + '</button>'}`;
  $('#tpAccept')?.addEventListener('click', openTerms);
}
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { if (b.dataset.tab === 'settings') renderTermsPane(); }));
$('#setNav').addEventListener('click', (ev) => { if (ev.target.closest('[data-pane=terms]')) renderTermsPane(); });

// ---------- handleiding ----------
function renderGuidePane() {
  const el = $('#guidePane');
  if (!el) return;
  const lang = getLang();
  if (el.dataset.lang === lang && el.querySelector('.explain')) return;
  el.dataset.lang = lang;
  const secs = explain();
  el.innerHTML = `<h2>${t('ui.settings.handleiding')}</h2>
    <p class="muted small" style="margin-top:-.4rem">${t('app.guideLead')}</p>
    <div class="explain guide-page">
      <nav class="explain-nav">${secs.map((x) => `<button type="button" data-sec="${x.id}">${esc(x.title)}</button>`).join('')}</nav>
      <div class="explain-body">${secs.map((x) => `<section id="gd-${x.id}"><h3>${esc(x.title)}</h3>${x.html}</section>`).join('')}</div>
    </div>`;
  const nav = el.querySelector('.explain-nav');
  const mark = (id) => nav.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.sec === id));
  nav.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-sec]');
    if (!b) return;
    mark(b.dataset.sec);
    el.querySelector('#gd-' + b.dataset.sec)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  mark(secs[0].id);
}

// ---------- uitleg: hoe GymCoach werkt ----------
function openExplain(section = 'kort') {
  let dlg = $('#explainDlg');
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.id = 'explainDlg'; dlg.className = 'terms-dlg explain-dlg'; document.body.appendChild(dlg);
    dlg.innerHTML = `<form method="dialog" class="terms">
      <div class="exd-head"><h2>${t('app.hoeGymcoachWerkt')}</h2><button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button></div>
      <div class="explain">
        <nav class="explain-nav">${explain().map((x) => `<button type="button" data-sec="${x.id}">${esc(x.title)}</button>`).join('')}</nav>
        <div class="terms-body explain-body">${explain().map((x) => `<section id="ex-${x.id}"><h3>${esc(x.title)}</h3>${x.html}</section>`).join('')}</div>
      </div></form>`;
    const body = dlg.querySelector('.explain-body'), nav = dlg.querySelector('.explain-nav');
    // gekozen onderdeel blijft gemarkeerd, ook als het te kort is om bovenaan te komen (zoals de laatste onderdelen)
    let pinned = null;
    const mark = (id) => {
      nav.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.sec === id));
      const on = nav.querySelector('.on');
      if (on && nav.scrollWidth > nav.clientWidth && (on.offsetLeft < nav.scrollLeft || on.offsetLeft + on.offsetWidth > nav.scrollLeft + nav.clientWidth)) nav.scrollLeft = on.offsetLeft - 8;
    };
    const top = (id) => dlg.querySelector('#ex-' + id).offsetTop - body.offsetTop;
    dlg._goto = (id, smooth) => { pinned = id; mark(id); body.scrollTo({ top: top(id), behavior: smooth ? 'smooth' : 'auto' }); };
    nav.addEventListener('click', (ev) => { const b = ev.target.closest('[data-sec]'); if (b) dlg._goto(b.dataset.sec, true); });
    // zelf scrollen (wiel, vinger, toetsen) heft de keuze op
    for (const t of ['wheel', 'touchmove', 'keydown', 'mousedown']) body.addEventListener(t, () => { pinned = null; }, { passive: true });
    body.addEventListener('scroll', () => {
      if (pinned) return;
      let cur = explain()[0].id;
      for (const x of explain()) if (top(x.id) <= body.scrollTop + 40) cur = x.id;
      if (body.scrollTop + body.clientHeight >= body.scrollHeight - 2) cur = explain()[explain().length - 1].id; // helemaal onderaan
      mark(cur);
    });
  }
  dlg.showModal();
  dlg._goto(explain().some((x) => x.id === section) ? section : explain()[0].id, false);
}
document.addEventListener('click', (ev) => { const a = ev.target.closest('[data-explain]'); if (a) { ev.preventDefault(); openExplain(a.dataset.explain); } });

// ---------- over GymCoach ----------
async function renderAboutPane() {
  const el = $('#aboutPane'); if (!el) return;
  let a = { version: state?.version };
  el.innerHTML = aboutHtml(a);
  try { a = await api('GET', '/api/about'); el.innerHTML = aboutHtml(a); } catch {}
  el.querySelector('[data-go=terms]')?.addEventListener('click', (ev) => { ev.preventDefault(); showSetPane('terms'); renderTermsPane(); });
  el.querySelector('#histBtn')?.addEventListener('click', () => openChangelog(a.changelog, a.version));
  el.querySelector('#updBtn')?.addEventListener('click', () => {
    const btn = el.querySelector('#updBtn');
    busy(btn, async () => {
      const msg = el.querySelector('#updMsg');
      msg.textContent = t('upd.bezig');
      const s = await api('GET', '/api/update?fresh=1');
      if (!s.git && !s.docker) { msg.textContent = t('upd.geenGit'); return; }
      if (!s.behind) { msg.textContent = s.docker ? t('upd.bijDocker', { v: s.version }) : t('upd.bij', { v: s.version, sha: s.local }); return; }
      msg.textContent = '';
      openUpdateOffer(s);
    });
  });
}
// Na het herstarten wachten tot de nieuwe server antwoordt, en dan de pagina opnieuw laden.
async function reloadAfterRestart(previous) {
  const deadline = Date.now() + 40000;
  let down = false;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 700));
    try {
      const r = await fetch('/api/auth/status', { cache: 'no-store' });
      if (!r.ok) { down = true; continue; }
      const j = await r.json();
      if (down || (j.version && j.version !== previous)) { location.reload(); return; }
    } catch { down = true; }
  }
  toast(t('upd.herstartKlaar'), true);
}
// Na het inloggen en daarna elk uur, zolang het venster open is. Alleen de beheerder.
const UPDATE_EVERY = 60 * 60 * 1000;
let updateWatchStarted = false;
let lastUpdateCheck = 0;
let updateChecking = null;
let offeredRemote = '';
let offeredAt = 0;

function startUpdateWatch() {
  if (updateWatchStarted || state?.me?.role !== 'admin') return;
  updateWatchStarted = true;
  checkUpdateAuto(true);
  setInterval(() => checkUpdateAuto(false), UPDATE_EVERY);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdateAuto(false); });
}

// force: meteen, na inloggen of bij het openen van een bestaande sessie. Daarna alleen als de app zichtbaar is en het uur om is.
function checkUpdateAuto(force) {
  if (state?.me?.role !== 'admin') return;
  if (!force && (document.hidden || Date.now() - lastUpdateCheck < UPDATE_EVERY)) return;
  lastUpdateCheck = Date.now();
  if (updateChecking) return;
  updateChecking = api('GET', '/api/update').then((s) => {
    if (!s?.behind) return;
    const key = s.remote || '';
    if ($('#updOffer')?.open) return;
    if (key === offeredRemote && Date.now() - offeredAt < UPDATE_EVERY) return;
    openUpdateOffer(s);
  }).catch(() => {}).finally(() => { updateChecking = null; });
}

// Venster met de wijzigingen en de knop om die versie binnen te halen.
function openUpdateOffer(s) {
  offeredRemote = s.remote || '';
  offeredAt = Date.now();
  let dlg = $('#updOffer');
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.id = 'updOffer'; dlg.className = 'terms-dlg changelog-dlg'; document.body.appendChild(dlg);
    dlg.addEventListener('cancel', (ev) => { ev.preventDefault(); dlg.close(); });
  }
  const v = s.remoteVersion || s.remote || '';
  const notes = s.notes || [];
  const nlNote = getLang() === 'nl' || !notes.length ? '' : `<p class="muted small">${t('about.historyNl')}</p>`;
  const docker = !!s.docker;
  const actions = docker
    ? `<pre class="upd-cmd"><code>${esc(s.command || '')}</code></pre>
      <p class="muted small">${esc(t('upd.dockerData'))}</p>
      <p class="muted small">${esc(t('upd.dockerBuild'))}</p>
      <div class="row end gap"><button type="button" class="btn ghost" data-x="later">${t('upd.later')}</button><button type="button" class="btn accent" data-x="copy">${t('upd.kopieer')}</button></div>`
    : `<div class="row end gap"><button type="button" class="btn ghost" data-x="later">${t('upd.later')}</button><button type="button" class="btn accent" data-x="go">${t('upd.nu')}</button></div>`;
  dlg.innerHTML = `<form class="terms" id="updOfferForm">
      <div class="exd-head"><h2>${t('upd.titel', { v: esc(v) })}</h2><button type="button" class="btn ghost small" data-x="later" aria-label="${t('pk.close')}">✕</button></div>
      <p class="muted" style="margin:0">${docker ? t('upd.dockerLead') : t('upd.herstartKort')}</p>
      <div class="terms-body changelog">${nlNote}${notes.length ? releaseBlocks(notes, true) : ''}</div>
      ${actions}
    </form>`;
  const close = () => { if (dlg.open) dlg.close(); };
  dlg.querySelectorAll('[data-x=later]').forEach((b) => b.addEventListener('click', close));
  dlg.querySelector('[data-x=copy]')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    try {
      await navigator.clipboard.writeText(s.command || '');
      btn.textContent = t('upd.gekopieerd');
    } catch { btn.textContent = t('upd.kopieer'); }
  });
  dlg.querySelector('[data-x=go]')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    try {
      const r = await api('POST', '/api/update');
      if (r.restarting) { close(); toast(t('upd.herstart')); await reloadAfterRestart(s.version); return; }
      if (!r.updated) { close(); toast(t('upd.bij', { v: r.version || s.version, sha: r.remote || s.remote })); return; }
      const done = t('upd.handmatig', { v: r.version || s.remoteVersion || '' });
      close();
      toast(done);
    } catch (e) { toast(e.message, true); btn.disabled = false; }
  });
  if (!dlg.open) dlg.showModal();
  (dlg.querySelector('[data-x=copy]') || dlg.querySelector('[data-x=go]'))?.focus();
}
// Inhoud van Over GymCoach.
function aboutHtml(a) {
  const row = (k, v) => (v ? `<tr><td class="muted">${k}</td><td>${esc(String(v))}</td></tr>` : '');
  return `<div class="about">
    <img src="logo.svg" alt="${t('app.gymcoachLogo')}" class="about-logo" width="88" height="88">
    <div>
      <h2 style="margin:0">GymCoach</h2>
      <div class="about-ver">${t('app.versie', { a: esc(a.version || '—') })}</div>
      ${state?.me?.role === 'admin' ? `<p class="about-upd"><button type="button" class="btn small" id="updBtn">${t('upd.check')}</button></p><div id="updMsg" class="muted small"></div>` : ''}
      <p>${t('app.persoonlijkTrainingsdashboardVoorDe')}</p>
      <p><button type="button" class="btn ghost small" data-explain="kort">${t('app.hoeGymcoachWerkt')}</button> <button type="button" class="btn ghost small" data-explain="meten">${t('app.hoeWeMeten')}</button> <button type="button" class="btn ghost small" id="histBtn">${t('about.history')}</button></p>
      <p class="muted small">${t('app.2026AStoelwinderHolding')} <a href="#" data-go="terms">${t('app.voorwaardenEnGezondheid')}</a></p>
      <table class="about-tbl"><tbody>
        ${row('GymCoach', a.version)}${row(t('app.nodeJs'), a.node)}${row('speediance-cli', a.cli)}${row(t('ui.settings.gebruikers'), a.users)}${row(t('app.serverGestart'), a.started && new Date(a.started).toLocaleString(localeOf(), { dateStyle: 'medium', timeStyle: 'short' }))}
      </tbody></table>
    </div></div>`;
}
// Wijzigingen per versie, in een venster. De versie die nu draait staat open.
function openChangelog(list, version) {
  let dlg = $('#changelogDlg');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'changelogDlg'; dlg.className = 'terms-dlg changelog-dlg'; document.body.appendChild(dlg); }
  const note = getLang() === 'nl' ? '' : `<p class="muted small">${t('about.historyNl')}</p>`;
  dlg.innerHTML = `<form method="dialog" class="terms">
      <div class="exd-head"><h2>${t('about.history')}</h2><button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button></div>
      <div class="terms-body changelog">${note}${releaseBlocks(list || [], false, version)}</div>
    </form>`;
  dlg.showModal();
}
// Eenvoudige opmaak uit het wijzigingenbestand: `code` en *cursief*, na het escapen.
function mdLite(s) {
  return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
}
// Eén versie als inklapbaar blok. openAll: alles open (bij een beschikbare update).
function releaseBlocks(list, openAll = false, current = '') {
  const hasCurrent = list.some((r) => r.version === current);
  return list.map((r, i) => `<details${(openAll || r.version === current || (!hasCurrent && i === 0)) ? ' open' : ''}>
      <summary>${esc(r.version)}<span class="muted">${esc(r.date)}</span></summary>
      ${r.lead ? `<p class="cl-lead">${mdLite(r.lead)}</p>` : ''}
      ${r.items?.length ? `<ul>${r.items.map((it) => `<li>${mdLite(it)}</li>`).join('')}</ul>` : ''}
    </details>`).join('');
}
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { if (b.dataset.tab === 'settings' && setPane === 'about') renderAboutPane(); }));
$('#setNav').addEventListener('click', (ev) => { if (ev.target.closest('[data-pane=about]')) renderAboutPane(); });


// ---------- popup voor grafieken die als SVG-tekst worden gemaakt (hartslag) ----------
// Elementen met data-tip (regels gescheiden door \n; de eerste regel vet) en optioneel data-zc (kleur van de zone).
(() => {
  const tip = document.createElement('div'); tip.className = 'ctip gtip hidden'; document.body.appendChild(tip);
  let cur = null;
  const show = (el, x, y) => {
    if (el !== cur) {
      cur = el;
      // in een venster (dialog, bovenste laag) moet de popup in dat venster staan om zichtbaar te zijn
      const host = el.closest('dialog[open]') || document.body;
      if (tip.parentNode !== host) host.appendChild(tip);
      const [first, ...rest] = el.dataset.tip.split('\n');
      tip.innerHTML = `<div class="tdate">${esc(first)}</div>${rest.map((l) => `<div class="trow">${esc(l)}</div>`).join('')}`;
      const zc = el.dataset.zc; tip.classList.toggle('zoned', !!zc); if (zc) tip.style.setProperty('--zc', zc); else tip.style.removeProperty('--zc');
      tip.classList.remove('hidden');
    }
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.min(Math.max(x - tw / 2, 4), innerWidth - tw - 4) + 'px';
    tip.style.top = (y - th - 14 < 4 ? y + 18 : y - th - 14) + 'px';
  };
  const hide = () => { cur = null; tip.classList.add('hidden'); };
  document.addEventListener('mousemove', (ev) => { const el = ev.target.closest?.('[data-tip]'); if (el) show(el, ev.clientX, ev.clientY); else if (cur) hide(); });
  document.addEventListener('touchstart', (ev) => { const el = ev.target.closest?.('[data-tip]'); if (el) { const t = ev.touches[0]; cur = null; show(el, t.clientX, t.clientY); } else hide(); }, { passive: true });
  document.addEventListener('scroll', hide, true);
})();


// ---------- eigen trainingen en sjablonen (Mijn trainingen / gedeeld) ----------
// Context voor de editor (zie editor.js).
const edCtx = (extra = {}) => ({ state, api, esc, toast, weekLabel: (p) => t('app.weekLbl', { w: planIso(p).w, y: planIso(p).y }), onSaved: (plan) => { state.plan = plan; renderPlan(); }, onTemplates: loadTemplates, ...extra });
let tplTab = 'mine', tplData = { mine: [], shared: [] };
// Haalt de sjablonen op en tekent het paneel Trainingen.
async function loadTemplates() {
  try { tplData = await api('GET', '/api/templates'); } catch { tplData = { mine: [], shared: [] }; }
  renderTemplates();
}
// Paneel met eigen en gedeelde sjablonen onder het plan.
function renderTemplates() {
  const box = $('#tplCard'); if (!box) return;
  const list = tplTab === 'mine' ? tplData.mine : tplData.shared;
  const item = (x) => `<div class="tpl-item" data-id="${esc(x.id)}">
    <div class="row between wrap gap"><b>${esc(x.name)}</b><span class="muted small">${x.mine ? (x.shared ? `<span class="badge custom">${t('tp.sharedBadge')}</span>` : '') : esc(t('nt.by', { name: x.owner }))}</span></div>
    <div class="muted small">${esc(t('tp.sum', { n: x.count, sets: x.sets, min: x.estMinutes ? t('app.min7', { estMinutes: x.estMinutes }) : '' }))}</div>
    <div class="muted small tpl-ex">${x.exercises.slice(0, 6).map(esc).join(' · ')}${x.exercises.length > 6 ? ' …' : ''}</div>
    <div class="row gap wrap">
      <button class="btn accent small" data-tpl="use">${t('tp.inPlan')}</button>
      ${x.mine ? `<button class="btn ghost small" data-tpl="edit">${t('tp.edit')}</button>
        <button class="btn ghost small" data-tpl="share">${x.shared ? t('tp.unshare') : t('tp.share')}</button>
        <button class="btn ghost small danger-text" data-tpl="del">${t('tp.delete')}</button>` : `<button class="btn ghost small" data-tpl="copy">${t('tp.copyMine')}</button>`}
    </div></div>`;
  box.innerHTML = `<div class="row between wrap gap"><h2 style="margin:0">${t('tp.title')}</h2>
      <div class="row gap"><button class="chip ${tplTab === 'mine' ? 'on' : ''}" data-tpltab="mine">${t('tp.mine', { n: tplData.mine.length })}</button><button class="chip ${tplTab === 'shared' ? 'on' : ''}" data-tpltab="shared">${t('tp.shared', { n: tplData.shared.length })}</button></div></div>
    ${list.length ? `<div class="tpl-grid">${list.map(item).join('')}</div>` : `<p class="muted small">${tplTab === 'mine' ? t('tp.emptyMine') : t('tp.emptyShared')}</p>`}
    ${tplTab === 'shared' && list.length ? `<p class="muted small">${t('tp.weightsNote')}</p>` : ''}`;
}
$('#tplCard').addEventListener('click', async (ev) => {
  const tb = ev.target.closest('[data-tpltab]'); if (tb) { tplTab = tb.dataset.tpltab; renderTemplates(); return; }
  const b = ev.target.closest('[data-tpl]'); if (!b) return;
  const id = b.closest('.tpl-item').dataset.id, act = b.dataset.tpl;
  const x = [...tplData.mine, ...tplData.shared].find((y) => y.id === id); if (!x) return;
  try {
    if (act === 'use') {
      const r = await api('POST', '/api/plan/session', { mode: 'template', from: id });
      state.plan = r.plan; renderPlan(); toast(t('tp.added', { name: x.name }));
    } else if (act === 'edit') {
      const r = await api('GET', '/api/template?id=' + encodeURIComponent(id));
      openEditor(null, edCtx({ template: { session: { ...r.template, key: '__tpl' }, onSave: async (draft) => { await api('POST', '/api/templates', { id, name: draft.name, session: draft }); await loadTemplates(); } } }));
    } else if (act === 'share') {
      await api('PUT', '/api/templates/share', { id, shared: !x.shared }); toast(x.shared ? t('tp.sharedOff') : t('tp.sharedOn')); await loadTemplates();
    } else if (act === 'del') {
      if (!await askConfirm(t('tp.deleteConfirm', { name: x.name }), { danger: true, okText: t('tp.delete') })) return;
      await api('DELETE', '/api/templates?id=' + encodeURIComponent(id)); await loadTemplates();
    } else if (act === 'copy') {
      const r = await api('GET', '/api/template?id=' + encodeURIComponent(id));
      await api('POST', '/api/templates', { name: r.template.name, session: r.template }); tplTab = 'mine'; await loadTemplates();
    }
  } catch (e) { toast(e.message, true); }
});
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { if (b.dataset.tab === 'plan') { loadTemplates(); loadWeekList(); } }));

// Venster "Nieuwe training": leeg, kopie van een training uit het plan, of uit een sjabloon.
async function openSessionMaker({ replaceKey = null } = {}) {
  if (!state.plan) { toast(t('app.maakEerstEenPlan'), true); return; }
  await loadTemplates();
  let dlg = $('#newSessDlg');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'newSessDlg'; dlg.className = 'wide-dlg'; document.body.appendChild(dlg); }
  const copies = state.plan.sessions.filter((x) => !x.outdoor && x.key !== replaceKey);
  const opt = (v, label, sub = '') => `<label class="ns-opt"><input type="radio" name="ns" value="${esc(v)}"> <span><b>${esc(label)}</b>${sub ? `<br><span class="muted small">${esc(sub)}</span>` : ''}</span></label>`;
  const title = replaceKey ? t('nt.replaceTitle') : t('nt.title');
  const acts = [['wandelen', t('app.act.wandelen')], ['fietsen', t('app.act.fietsen')], ['hardlopen', t('app.act.hardlopen')], ['zwemmen', t('app.act.zwemmen')], ['padel', t('nt.act.padel')]];
  dlg.innerHTML = `<form method="dialog" class="exd">
    <div class="exd-head"><div><div class="eyebrow">${title}</div><h2>${title}</h2></div><button value="close" class="btn ghost small" aria-label="${t('pk.close')}">✕</button></div>
    <label>${t('nt.name')} <input name="name" maxlength="40" placeholder="${esc(t('nt.namePh'))}"></label>
    <div class="eyebrow" style="margin:0">${t('nt.start')}</div>
    <div class="ns-list">
      ${opt('empty:', t('nt.empty'), t('nt.emptySub'))}
      <div class="muted small">${t('nt.activity')} · ${t('nt.activitySub')}</div>
      ${acts.map(([id, label]) => opt('act:' + id, label)).join('')}
      ${opt('act:other', t('nt.actOther'))}
      <input name="actOther" class="ns-other" maxlength="40" placeholder="${esc(t('nt.actOtherPh'))}">
      ${copies.length ? `<div class="muted small">${t('nt.copy')}</div>${copies.map((x) => opt('copy:' + x.key, x.name, t('app.oefeningen', { count: x.exercises.length }))).join('')}` : ''}
      <div class="muted small">${t('nt.mine')}</div>${tplData.mine.length ? tplData.mine.map((x) => opt('template:' + x.id, x.name, t('tp.sum', { n: x.count, sets: x.sets, min: '' }))).join('') : `<div class="muted small">${t('nt.noTpl')}</div>`}
      ${tplData.shared.length ? `<div class="muted small">${t('nt.shared')}</div>${tplData.shared.map((x) => opt('template:' + x.id, x.name, t('nt.by', { name: x.owner }))).join('')}` : ''}
    </div>
    <div class="row gap end"><button value="close" class="btn ghost">${t('ed.cancel')}</button><button type="button" class="btn accent" id="nsMake">${replaceKey ? t('ed.replace') : t('nt.make')}</button></div>
  </form>`;
  dlg.querySelector('input[value="empty:"]').checked = true;
  const makeBtn = dlg.querySelector('#nsMake');
  const syncMake = () => {
    const act = dlg.querySelector('input[name=ns]:checked')?.value.startsWith('act:');
    makeBtn.textContent = replaceKey ? t('ed.replace') : (act ? t('nt.makeAct') : t('nt.make'));
  };
  dlg.querySelectorAll('input[name=ns]').forEach((el) => el.addEventListener('change', () => {
    syncMake();
    if (el.value === 'act:other') dlg.querySelector('input[name=actOther]')?.focus();
  }));
  dlg.querySelector('#nsMake').addEventListener('click', () => busy(dlg.querySelector('#nsMake'), async () => {
    const picked = dlg.querySelector('input[name=ns]:checked').value;
    let mode, from;
    if (picked === 'act:other') {
      mode = 'activity';
      from = dlg.querySelector('input[name=actOther]').value.trim();
      if (!from) { toast(t('nt.actNeed'), true); return; }
    } else if (picked.startsWith('act:')) { mode = 'activity'; from = picked.slice(4); }
    else [mode, from] = picked.split(/:(.*)/s);
    try {
      const r = await api('POST', '/api/plan/session', { mode, from, name: dlg.querySelector('input[name=name]').value.trim() || undefined, ...(replaceKey ? { replace: replaceKey } : {}) });
      state.plan = r.plan; renderPlan(); dlg.close();
      const made = state.plan.sessions.find((s) => s.key === r.key);
      if (replaceKey) toast(t('ed.replaced', { name: made?.name || '' }));
      if (mode !== 'activity' && (!replaceKey || mode === 'empty')) openEditor(r.key, edCtx());
    } catch (e) { toast(e.message, true); }
  }));
  dlg.showModal();
}
$('#newSessBtn').addEventListener('click', () => openSessionMaker());
