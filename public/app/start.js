// GymCoach — Opstarten: inlogstatus (boot), alles laden en tekenen (load), sync-knop en hertekenen bij een andere vensterbreedte.
// Deel van de app in de browser; public/app.js start alles.
import { figureFor, setDefaultFigure } from '../bodymap.js';
import { t, setLang, resolveLang, applyI18n } from '../i18n.js';
import { langPicker, storedLang } from '../langpick.js';
import { $, api, busy, renderSyncStatus, setState, state, toast } from './core.js';
import { renderCoach, renderPlan } from './plan.js';
import { renderHome, renderMuscleRecovery, renderSignals } from './overview.js';
import { applySavedPeriods, loadStats, redrawProgress, renderProgress } from './stats.js';
import { renderBody } from './body.js';
import { drawGoalCharts, goalView, renderGoal, setGoalView } from './goal.js';
import { fillSettings, pickLang, renderMe, renderWithingsSettings, showAuth } from './settings.js';
import { loadAnalysis, renderBigCal } from './review.js';
import { startUpdateWatch } from './about.js';
import { loadTemplates } from './templates.js';
import { renderSuspectNotes } from './suspects.js';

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
export async function load() {
  const [st, gv] = await Promise.all([api('GET', '/api/state'), api('GET', '/api/goal').catch(() => null)]);
  setState(st);
  applySavedPeriods();
  if (gv) setGoalView(gv);
  // taal: eigen keuze, anders die van de browser; daarna alle vaste teksten in de pagina vullen
  setLang(resolveLang(state.settings?.lang || storedLang(), navigator.languages || [navigator.language]));
  applyI18n();
  // vlaggetjes in de menubalk: zelfde keuze als Instellingen → Training → Taal
  if ($('#topLang')) langPicker($('#topLang'), { auto: true, value: state.settings?.lang || '', onPick: pickLang });
  setDefaultFigure(figureFor(state.settings || {}));
  renderMe();
  renderSuspectNotes();
  renderSyncStatus(); renderPlan(); fillSettings(); renderWithingsSettings();
  if ($('#tab-plan')?.classList.contains('active')) loadTemplates();
  if ($('#tab-home').classList.contains('active')) renderHome();
  if ($('#tab-stats').classList.contains('active')) { loadStats(); loadAnalysis(); renderBigCal(); renderProgress(); }
  renderCoach(state.meta?.coach || null);
  if ($('#tab-body').classList.contains('active')) renderBody();
  if ($('#tab-goal').classList.contains('active')) renderGoal();
  startUpdateWatch();
  // een nieuwe gebruiker kiest eerst zijn voorkeuren; pas daarna een plan
  if (!state.plan && !state.setup?.needed) { state.plan = (await api('POST', '/api/plan/generate')).plan; renderPlan(); }
}
let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!state) return; if ($('#tab-home').classList.contains('active')) { renderSignals(); renderMuscleRecovery(); } if ($('#tab-stats').classList.contains('active')) redrawProgress(); if ($('#tab-body').classList.contains('active')) renderBody(); if ($('#tab-goal').classList.contains('active')) drawGoalCharts(); }, 150); });
boot().catch((e) => toast(e.message, true));
