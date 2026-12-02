// GymCoach — Tabbladen en thema wisselen; een wissel tekent het gekozen tabblad opnieuw.
// Deel van de app in de browser; public/app.js start alles.
import { t } from '../i18n.js';
import { $, THEMES, applyTheme, assignTheme, state, theme, toast } from './core.js';
import { renderHome } from './overview.js';
import { loadHealth, loadStats, progSec, redrawProgress, renderProgress, showProgSec } from './stats.js';
import { loadBodyRecovery, renderBody } from './body.js';
import { drawGoalCharts, loadGoal } from './goal.js';
import { loadAccount, loadUsers } from './settings.js';
import { loadAnalysis, renderBigCal } from './review.js';

// Thema kiezen (knop in de menubalk of het gebruikersvenster); grafieken opnieuw tekenen in de nieuwe kleuren.
export function setTheme(next) {
  assignTheme(next);
  applyTheme(theme); toast(t('app.thema', { a: THEMES[theme][1] }));
  if (state) { renderHome(); if ($('#tab-stats').classList.contains('active')) redrawProgress(); if ($('#tab-body').classList.contains('active')) renderBody(); if ($('#tab-goal').classList.contains('active')) drawGoalCharts(); }
}
$('#themeBtn')?.addEventListener('click', () => { const order = ['dark', 'light', 'auto']; setTheme(order[(order.indexOf(theme) + 1) % 3]); });

// ---------- tabs ----------
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === b));
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + b.dataset.tab));
  if (b.dataset.tab === 'home') renderHome();
  if (b.dataset.tab === 'stats') { showProgSec(progSec, false); loadStats(); loadAnalysis(); renderBigCal(); renderProgress(); }
  if (b.dataset.tab === 'settings') { loadAccount(); loadHealth(); if (state?.me?.role === 'admin') loadUsers(); }
  if (b.dataset.tab === 'body') { renderBody(); loadBodyRecovery(); }
  if (b.dataset.tab === 'goal') loadGoal();
}));
