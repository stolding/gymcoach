// GymCoach — Afwijkende wegingen: een melding op Overzicht, Lichaam en Doel met de keuze Verwijderen of Toch meetellen.
// De server herkent ze (lib/outliers.js) en laat ze buiten de grafieken, het doel en de gezondheidsscore.
import { t, localeOf } from '../i18n.js';
import { askConfirm } from '../dialogs.js';
import { $, api, busy, esc, fmtDate, state, toast } from './core.js';

const kg = (v) => Number(v).toLocaleString(localeOf(), { maximumFractionDigits: 1 });

function noteHtml(list) {
  const shown = list.slice(-3).reverse();
  const rows = shown.map((b) => `<div class="sus-row">
      <p>${t('sus.line', { date: esc(fmtDate(b.date)), kg: kg(b.kg), ref: kg(b.suspect?.ref) })}</p>
      <div class="row gap wrap">
        <button type="button" class="btn small" data-sus-del="${esc(b.date)}">${esc(t('sus.delete'))}</button>
        <button type="button" class="btn small ghost" data-sus-keep="${esc(b.date)}">${esc(t('sus.keep'))}</button>
      </div></div>`).join('');
  const more = list.length > shown.length ? `<p class="muted small">${esc(t('sus.more', { n: list.length - shown.length }))}</p>` : '';
  return `<div class="sus-head"><span class="pill attn">${esc(t('sus.pill'))}</span><b>${esc(t(list.length === 1 ? 'sus.titleOne' : 'sus.title', { n: list.length }))}</b></div>
    <p class="muted small">${esc(t(list.length === 1 ? 'sus.whyOne' : 'sus.why'))}</p>${rows}${more}`;
}

// Tekent de melding in elk vak met de klasse .sus-note (leeg en verborgen als er niets afwijkt).
export function renderSuspectNotes() {
  const list = state?.bodySuspects || [];
  document.querySelectorAll('.sus-note').forEach((el) => {
    el.classList.toggle('hidden', !list.length);
    el.innerHTML = list.length ? noteHtml(list) : '';
  });
}

// Na een keuze alles opnieuw laden: lijnen, doel en score veranderen mee.
async function refresh() {
  const { load } = await import('./start.js');
  await load();
  if ($('#tab-goal')?.classList.contains('active')) (await import('./goal.js')).loadGoal();
}

document.addEventListener('click', (ev) => {
  const del = ev.target.closest?.('[data-sus-del]');
  const keep = ev.target.closest?.('[data-sus-keep]');
  if (!del && !keep) return;
  const btn = del || keep;
  const date = btn.dataset.susDel || btn.dataset.susKeep;
  busy(btn, async () => {
    if (del) {
      if (!await askConfirm(t('sus.confirm', { date: fmtDate(date) }), { danger: true, okText: t('sus.delete') })) return;
      await api('DELETE', '/api/bodyweight?date=' + encodeURIComponent(date));
      toast(t('sus.deleted'));
    } else {
      await api('POST', '/api/bodyweight/keep', { date, keep: true });
      toast(t('sus.kept'));
    }
    await refresh();
  });
});
