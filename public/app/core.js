// GymCoach — Gedeelde kern: toestand (state), api(), toast, thema, opmaak van datums en kleine hulpjes die elk tabblad gebruikt.
// Deel van de app in de browser; public/app.js start alles.
import { t, t as tx, tmap, localeOf, has, setLang, resolveLang, applyI18n } from '../i18n.js';
import { storedLang } from '../langpick.js';

// taal vóór het inloggen: de keuze op het inlogscherm, anders die van de browser; na het laden die van de gebruiker (zie load)
setLang(resolveLang(storedLang(), navigator.languages || [navigator.language]));
applyI18n();
export const $ = (s, el = document) => el.querySelector(s);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const GOAL = tmap({ spieropbouw: '§app.goal.spieropbouw', combinatie: '§app.goal.combinatie', afvallen: '§app.goal.afvallen', gemengd: '§app.goal.gemengd', circuit: '§app.goal.circuit', buiten: '§app.goal.buiten' });
export const DAY_TYPES = tmap({ spieropbouw: '§app.daytypes.spieropbouw', combinatie: '§app.daytypes.combinatie', afvallen: '§app.daytypes.afvallen', circuit: '§app.daytypes.circuit', buiten: '§app.daytypes.buiten' });
// categorieën van activiteiten uit Apple Health (de soort zelf, bijv. "Voetbal" of "Padel", staat in a.label)
export const ACT = tmap({ wandelen: ['§app.act.wandelen', '#6c9cff', '🚶'], fietsen: ['§app.act.fietsen', '#e5b84b', '🚴'], hardlopen: ['§app.act.hardlopen', '#ff6b9a', '🏃'], zwemmen: ['§app.act.zwemmen', '#4cc9e5', '🏊'], roeien: ['§app.act.roeien', '#9b8cff', '🚣'],
  racket: ['§app.act.racket', '#d6e04b', '🎾'], teamsport: ['§app.act.teamsport', '#3fd29a', '⚽'], water: ['§app.act.water', '#3f8fe0', '🏄'], wintersport: ['§app.act.wintersport', '#a9dcff', '⛷️'], vechtsport: ['§app.act.vechtsport', '#e0705a', '🥊'], dans: ['§app.act.dans', '#ff8fd0', '💃'],
  kracht: ['§app.act.kracht', '#4cc26a', '🏋️'], hiit: ['§app.act.hiit', '#ff9f43', '⚡'], yoga: ['§app.act.yoga', '#c77dff', '🧘'], elliptical: ['§app.act.elliptical', '#7fd1ae', '🏃'], overig: ['§app.act.overig', '#9a9ca1', '•'] });
export const actLabel = (t) => (ACT[t] || ACT.overig)[0], actColor = (t) => (ACT[t] || ACT.overig)[1];
// Zelfde lijst als PRESETS in lib/actgoal.js. De browser laadt dat bestand niet.
export const ACT_GOAL_IDS = ['wandelen', 'fietsen', 'hardlopen', 'zwemmen', 'roeien', 'padel', 'teamsport', 'yoga', 'hiit', 'elliptical', 'vechtsport', 'dans', 'water', 'wintersport'];
export const ACT_GOAL_KM = new Set(['wandelen', 'fietsen', 'hardlopen', 'zwemmen', 'roeien', 'water', 'wintersport', 'elliptical']);
export const ACT_GOAL_EASY = ['wandelen', 'fietsen', 'hardlopen'];
// kalenderweek van het plan, zoals in de programmanaam op het toestel ("GC 2026-W45 Full Body A")
function isoWeekOf(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = t.getUTCFullYear(); return { y, w: Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7) }; }
export const planIso = (p) => isoWeekOf(new Date(p?.generatedAt || Date.now()));
export const planLabel = (p) => { const { y, w } = planIso(p); return `${y}-W${String(w).padStart(2, '0')}`; };
export const progName = (p, s) => `GC ${planLabel(p)} ${s.name}`;
export const actName = (a) => (a.label ? (has('actname.' + a.label) ? t('actname.' + a.label) : a.label) : actLabel(a.type));
export const actLine = (a) => `${actName(a)}${a.km ? ` ${(Math.round(a.km * 10) / 10).toLocaleString(localeOf())} km` : ''}${a.minutes ? ` · ${a.minutes} min` : ''}`;
export const DAY_SHORT = tmap({ spieropbouw: '§app.dayshort.spieropbouw', combinatie: '§app.dayshort.combinatie', afvallen: '§app.dayshort.afvallen', circuit: '§app.dayshort.circuit', buiten: '§app.dayshort.buiten' });

export let state = null;

// Roept de GymCoach-API aan (JSON); gooit een fout met de melding van de server.
export async function api(method, url, data) {
  const headers = data ? { 'content-type': 'application/json' } : {};
  if (storedLang()) headers['accept-language'] = storedLang(); // gekozen taal ook voor meldingen en mails van de server
  const r = await fetch(url, { method, headers, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && j.login) { import('./settings.js').then((m) => m.showAuth('login')); throw new Error(t('app.logOpnieuwIn')); }
  // fout met een code uit het woordenboek: in de taal van de browserkant tonen
  if (!r.ok) throw new Error(j.code && has(j.code) ? t(j.code, j.vars || {}) : j.error || t('app.http', { status: r.status }));
  return j;
}

let toastTimer;
// Korte melding onderin beeld.
export function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast' + (err ? ' err' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), err ? 8000 : 3500);
}

// Zet een knop op "bezig" zolang fn loopt.
export async function busy(btn, fn) {
  btn.disabled = true;
  try { return await fn(); } catch (e) { toast(e.message, true); } finally { btn.disabled = false; }
}

// ---------- thema ----------
export const THEMES = tmap({ dark: ['🌙', '§app.themes.dark'], light: ['☀️', '§app.themes.light'], auto: ['🖥️', '§app.themes.auto'] });
// Licht of donker thema toepassen en onthouden.
export function applyTheme(t) {
  const root = document.documentElement;
  if (t === 'auto') delete root.dataset.theme; else root.dataset.theme = t;
  try { localStorage.setItem('gc-theme', t); } catch {}
  const [icon, label] = THEMES[t];
  const tb = $('#themeBtn'); // de knop staat niet meer in de menubalk; thema kies je in het gebruikersvenster
  if (tb) { tb.textContent = icon; tb.title = tx('app.themaKlikOmTe', { label }); }
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name=theme-color]').content = dark ? '#0f1012' : '#f4f3ef';
}
export let theme = 'dark';
try { theme = localStorage.getItem('gc-theme') || 'dark'; } catch {}
applyTheme(theme);

// ---------- charts (SVG, geen dependencies) ----------
// series: [{ cls, label, unit, points: [{x: 'YYYY-MM-DD', y}] }]
export const fmtDate = (x) => { const d = new Date(String(x).slice(0, 10) + 'T12:00:00'); if (isNaN(d)) return String(x); const t = d.toLocaleDateString(localeOf(), { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1); };
// eenheid voor de y-as: kort en leesbaar
export const axisUnit = (u) => ({ '%-punt': '%-pt' }[u] ?? u ?? '');
export const fmtTick = (v, dec, unit) => `${v.toLocaleString(localeOf(), { minimumFractionDigits: dec, maximumFractionDigits: dec })}${unit ? (/^[%×]/.test(unit) ? '' : ' ') + unit : ''}`;

// ---------- plan ----------
export function renderSyncStatus() {
  const m = state.meta || {};
  const s = $('#syncStatus');
  if (state.setup && !state.setup.speediance) { s.textContent = t('app.speedianceNogNietGekoppeld'); s.title = t('app.instellingenSpeedianceAccount'); s.style.color = ''; return; }
  if (m.lastSyncError) { s.textContent = t('app.syncFout'); s.title = m.lastSyncError; s.style.color = 'var(--warn)'; }
  else if (m.lastSync) {
    // vandaag alleen de tijd, anders dag en maand erbij; de volledige datum staat in de tooltip
    const d = new Date(m.lastSync), today = d.toDateString() === new Date().toDateString();
    const when = today ? d.toLocaleTimeString(localeOf(), { hour: '2-digit', minute: '2-digit' }) : d.toLocaleString(localeOf(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    s.textContent = t('app.gesynct') + when; s.style.color = ''; s.title = d.toLocaleString(localeOf(), { dateStyle: 'full', timeStyle: 'short' });
  }
  else s.textContent = t('app.nogNietGesynct');
}

export const pushMob = () => state?.settings?.pushMobility === 'on';
// Zet state vanuit een andere module (een import is alleen-lezen).
export function setState(v) { state = v; }

// Zet theme vanuit een andere module (een import is alleen-lezen).
export function assignTheme(v) { theme = v; }
