// GymCoach — Korte training op een vrije dag: kies de spiergroepen (de grootste tekorten van deze week staan al aan) en de duur.
// De server stelt de training samen (lib/engine.js: shortOptions en buildShortSession).
import { t, localeOf } from '../i18n.js';
import { api, busy, esc, state, toast } from './core.js';

const fmt = (n) => Number(n).toLocaleString(localeOf(), { maximumFractionDigits: 1 });

// Opent het venster voor dag d (0 = maandag) met datum date. done(plan, key) na toevoegen.
export async function openShortDialog(d, date, done) {
  let r;
  try { r = await api('GET', '/api/plan/short-options?day=' + d); } catch (e) { toast(e.message, true); return; }
  const dlg = document.createElement('dialog');
  dlg.className = 'short-dlg';
  const when = date.toLocaleDateString(localeOf(), { weekday: 'long', day: 'numeric', month: 'long' });
  const chip = (o) => `<label class="sh-chip ${o.blocked ? 'blocked' : ''}">
      <input type="checkbox" name="m" value="${esc(o.muscle)}"${r.suggested.includes(o.muscle) ? ' checked' : ''}>
      <span class="sh-name">${esc(o.label)}</span>
      <span class="sh-sets ${o.sets < 6 ? 'low' : ''}">${esc(t('short.sets', { n: fmt(o.sets) }))}</span>
      ${o.blocked ? `<span class="sh-note">${esc(t('short.blocked'))}</span>` : o.muscle === 'lowerBack' ? `<span class="sh-note">${esc(t('short.viaHinge'))}</span>` : ''}
    </label>`;
  dlg.innerHTML = `<form method="dialog" class="sh-form">
      <h2>${esc(t('short.title'))}</h2>
      <p class="muted small">${esc(t(r.suggested.length ? 'short.lead' : 'short.leadNone', { day: when }))}</p>
      <p class="eyebrow">${esc(t('short.muscles'))}</p>
      <div class="sh-chips">${r.options.map(chip).join('')}</div>
      <p class="muted small">${esc(t('short.hint'))}</p>
      <p class="eyebrow">${esc(t('short.minutes'))}</p>
      <div class="sh-mins" role="radiogroup">${[15, 20, 25, 30].map((m) => `<label><input type="radio" name="min" value="${m}"${m === 25 ? ' checked' : ''}><span>${m} min</span></label>`).join('')}</div>
      <div class="savebar"><button type="submit" class="btn accent" value="add">${esc(t('short.addBtn'))}</button><button type="button" class="btn ghost" value="cancel" data-x="later">${esc(t('gd.cancel'))}</button></div>
    </form>`;
  document.body.appendChild(dlg);
  const form = dlg.querySelector('form');
  const sync = () => {
    const n = form.querySelectorAll('[name=m]:checked').length;
    form.querySelector('[value=add]').disabled = !n;
    form.querySelectorAll('[name=m]').forEach((x) => { x.disabled = !x.checked && n >= 4; });
  };
  form.addEventListener('change', sync); sync();
  dlg.querySelector('[data-x=later]').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => dlg.remove());
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const muscles = [...form.querySelectorAll('[name=m]:checked')].map((x) => x.value);
    const minutes = Number(form.querySelector('[name=min]:checked')?.value) || 25;
    busy(form.querySelector('[value=add]'), async () => {
      try {
        const res = await api('POST', '/api/plan/short', { day: d, muscles, minutes });
        state.plan = res.plan;
        dlg.close();
        toast(res.missing?.length ? t('short.addedMissing', { list: res.missing.join(', ') }) : t('short.added'), !!res.missing?.length);
        done?.(res.plan, res.key);
      } catch (e) { toast(e.message, true); }
    });
  });
  dlg.showModal();
}
