// GymCoach — tabblad Plan in lit-html: de weekstrook en de trainingskaarten.
// lit-html ontsnapt tekst in ${…} zelf. De knoppen op de kaarten houden data-act/data-open: één klikafhandeling in plan.js doet de rest.
// Kant-en-klare HTML die de app zelf maakt en al ontsnapt (dag kiezen, gedaan-balk, buitenkaart) komt via unsafeHTML.
import { html, render, nothing } from '../vendor/lit-html/lit-html.js';
import { unsafeHTML } from '../vendor/lit-html/directives/unsafe-html.js';
import { t, localeOf } from '../i18n.js';

const STATUS = { done: 'plan.status.done', device: 'plan.status.device', changed: 'plan.status.changed', draft: 'plan.status.draft', gym: 'plan.status.gym', live: 'plan.status.live' };
// Label met de status van een training.
export const statusPill = (st) => (STATUS[st] ? html`<span class="st-pill st-${st}">${st === 'done' ? '✓ ' : ''}${t(STATUS[st])}</span>` : nothing);

// Tekent de weekstrook (ma–zo) in el. on: { open(key), drop(key, weekday), drag: boolean, canAdd(day), addShort(day) }.
export function renderWeekStrip(el, strip, on) {
  const chip = (x) => html`<button type="button" class="ws2-chip st-${x.status}" draggable=${on.drag && x.status !== 'done' ? 'true' : 'false'}
      title=${t('ui.plan.openSession')}
      @click=${() => on.open(x.key)}
      @dragstart=${(ev) => { ev.dataTransfer.setData('text/plain', x.key); ev.dataTransfer.effectAllowed = 'move'; ev.currentTarget.classList.add('dragging'); }}
      @dragend=${(ev) => ev.currentTarget.classList.remove('dragging')}>
      <span class="ws2-name">${x.name}</span><span class="ws2-sub">${x.minutes ? `${x.minutes} min` : ''}</span>${statusPill(x.status)}</button>`;
  const over = (ev, onOff) => { if (!on.drag) return; ev.preventDefault(); ev.currentTarget.classList.toggle('over', onOff); };
  render(html`
    <div class="ws2-head"><p class="eyebrow">${t('ui.stats.dezeWeek')}</p>${on.drag ? html`<span class="muted small">${t('plan.dragHint')}</span>` : nothing}</div>
    <div class="ws2-days">${strip.days.map((d) => html`
      <div class="ws2-day ${d.isToday ? 'is-today' : ''} ${d.sessions.length ? '' : 'rest'}"
        @dragover=${(ev) => over(ev, true)} @dragleave=${(ev) => over(ev, false)}
        @drop=${(ev) => { if (!on.drag) return; ev.preventDefault(); ev.currentTarget.classList.remove('over'); const key = ev.dataTransfer?.getData('text/plain'); if (key) on.drop(key, d.d); }}>
        <div class="ws2-date"><b>${d.date.toLocaleDateString(localeOf(), { weekday: 'short' }).replace('.', '')}</b> ${d.date.toLocaleDateString(localeOf(), { day: 'numeric', month: 'short' }).replace('.', '')}${d.isToday ? html` <span class="ws2-today">${t('plan.today')}</span>` : nothing}</div>
        ${d.sessions.length ? d.sessions.map(chip) : html`<div class="ws2-rest">${t('plan.rest')}${on.canAdd?.(d) ? html`<button type="button" class="ws2-add" @click=${() => on.addShort(d)}>${t('short.add')}</button>` : nothing}</div>`}
      </div>`)}</div>
    ${strip.unplanned.length ? html`<div class="ws2-extra"><span class="muted small">${t('plan.noDay')}</span>${strip.unplanned.map(chip)}</div>` : nothing}
    ${strip.outdoor.length ? html`<p class="ws2-out small"><span class="muted">${t('plan.outdoorWeek')}</span> ${strip.outdoor.map((x, i) => html`${i ? ' · ' : ''}<button type="button" class="linklike" @click=${() => on.open(x.key)}>${x.done ? '✓ ' : ''}${x.name}</button>`)}</p>` : nothing}`, el);
}

// Eén regel in de oefeningenlijst van een kaart (warming-up, oefening of cooldown), met de uitlichting van de gekozen spiergroep.
function row(r) {
  return html`<button type="button" class="row-item ${r.kind === 'ex' ? '' : 'wc'} ${r.done ? 'ex-done' : ''} ${r.mh ? 'mh-' + r.mh : ''}" data-open=${r.kind} data-i=${r.kind === 'ex' ? String(r.i) : nothing}>
    ${r.done ? html`<span class="ri-check" title=${t('app.gedaan3')}>✓</span>` : html`<span class="ri-dot ${r.kind === 'warm' ? 'warm' : r.kind === 'cool' ? 'cool' : r.focus ? 'focus' : ''}" title=${r.focus ? t('app.focusDezeWeek') : ''}></span>`}
    <span class="ri-name">${r.group ? html`<span class="badge ss">${r.group}</span> ` : nothing}${r.name}${r.tag ? html` <span class="mh-tag">${r.tag}</span>` : nothing}</span>
    <span class="ri-sum">${r.sum}${r.dir === 'up' ? html` <span class="up">↑</span>` : r.dir === 'down' ? html` <span class="down">↓</span>` : nothing}</span>
    <span class="ri-chev" aria-hidden="true">›</span></button>`;
}

// Knop in het menu ⋯ van een kaart.
const menuBtn = (m) => html`<button type="button" class="s2-mi ${m.danger ? 'danger' : ''}" data-act=${m.act} title=${m.title || nothing} role="menuitem">${m.label}</button>`;

// Eén trainingskaart.
function card(c) {
  if (c.outdoorHtml) return html`<article class="card session outdoor${c.outdoorClass}" data-key=${c.key}>${unsafeHTML(c.outdoorHtml)}</article>`;
  return html`<article class="card session s2 ${c.status === 'done' ? 'done' : ''} ${c.mhNone ? 'mh-none' : ''}" data-key=${c.key}>
    <header data-open="plan" tabindex="0" role="button" title=${t('ui.plan.openSession')} aria-label=${t('ui.plan.openSession')}>
      <div class="s2-top"><span class="s2-day">${c.dayText}</span>${statusPill(c.status)}</div>
      <h3>${c.name}${c.badges.map((b) => html` <span class="badge ${b.cls || ''}" title=${b.title || nothing}>${b.label}</span>`)}</h3>
      <div class="s2-meta"><span>${c.meta}</span>${c.accHtml ? unsafeHTML(c.accHtml) : nothing}</div>
      ${c.mhSum ? html`<div class="mh-sum small">${c.mhSum}</div>` : nothing}
    </header>
    ${c.whenHtml ? unsafeHTML(c.whenHtml) : nothing}
    ${c.shifts.map((x) => html`<p class="small shift">${x}</p>`)}
    ${c.rows.length ? html`<div class="ex-fold">${c.rows.map(row)}</div>` : nothing}
    ${c.doneHtml ? unsafeHTML(c.doneHtml) : nothing}
    <footer class="s2-foot">
      <button type="button" class="btn ${c.primary.accent ? 'accent' : ''} s2-main" data-act=${c.primary.act}>${c.primary.label}</button>
      <button type="button" class="btn" data-act="edit">${t('ed.edit')}</button>
      <details class="s2-more">
        <summary class="btn" aria-label=${t('plan.cardMore')} title=${t('plan.cardMore')}>⋯</summary>
        <div class="s2-menu" role="menu">${c.menu.map((m) => (m.sep ? html`<hr>` : menuBtn(m)))}</div>
      </details>
    </footer>
  </article>`;
}

// Tekent alle trainingskaarten in el.
export function renderSessionCards(el, cards) {
  render(html`${cards.map(card)}`, el);
}
