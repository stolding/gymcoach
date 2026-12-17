// GymCoach — kaart Vandaag en de tegels van deze week op het Overzicht, in lit-html.
// lit-html ontsnapt alle tekst in ${…} zelf; @click koppelt handlers zonder inline onclick (past bij de CSP).
// De gegevens komen uit today-model.js; handlers en kant-en-klare SVG (ring, sigLine) geeft overview.js mee.
import { html, svg, render, nothing } from '../vendor/lit-html/lit-html.js';
import { unsafeHTML } from '../vendor/lit-html/directives/unsafe-html.js';
import { t, localeOf } from '../i18n.js';

const fmt = (n) => Number(n || 0).toLocaleString(localeOf());
// Kleine lijn in een tegel; leeg als er te weinig punten zijn.
const sparkline = (points, cls = '') => (points ? html`<svg class="tl-spark ${cls}" viewBox="0 0 96 28" aria-hidden="true">${svg`<polyline points=${points}></polyline>`}</svg>` : nothing);

// Linkerkant van de kaart: de volgende training met knoppen.
function nextPart(n, on) {
  if (n.kind === 'none') return html`
    <p class="eyebrow">${t('app.volgendeTraining')}</p>
    <h2 class="td-title">${t('app.nogGeenPlan')}</h2>
    <div class="td-actions"><button class="btn accent" @click=${on.generate}>${t('app.maakEenVoorstel')}</button></div>`;
  if (n.kind === 'outdoor') return html`
    <p class="eyebrow">${t('app.volgendeTraining')}</p>
    <h2 class="td-title">${n.name}</h2>
    <div class="td-meta"><span>${t('app.min3', { estMinutes: n.minutes })}</span><span>${t('app.wandelenOfFietsen')}</span></div>
    ${n.advice ? html`<p class="td-advice">${n.advice}</p>` : nothing}
    <div class="td-actions"><button class="btn" @click=${on.view}>${t('app.bekijkInPlan')}</button></div>`;
  if (n.kind === 'sportschool') return html`
    <p class="eyebrow">${t('app.volgendeTraining')}</p>
    <h2 class="td-title">${n.name}</h2>
    <div class="td-meta"><span>${t('app.min3', { estMinutes: n.minutes })}</span><span>${n.focus ? t('gym.focus.' + n.focus) : t('gym.noFocus')}</span></div>
    <p class="td-advice">${t('gym.startOnPhone')}</p>
    <div class="td-actions"><button class="btn" @click=${on.view}>${t('app.bekijkInPlan')}</button></div>`;
  return html`
    <p class="eyebrow">${t('app.volgendeTraining')}</p>
    <h2 class="td-title">${n.name}</h2>
    <div class="td-meta">
      <span>${t('app.min3', { estMinutes: n.minutes })}</span>
      <span>${t('app.oefeningen', { count: n.count })}</span>
      ${n.sets ? html`<span>${t('today.sets', { n: n.sets })}</span>` : nothing}
      ${n.volume ? html`<span>${t('today.volume', { kg: fmt(n.volume) })}</span>` : nothing}
      ${n.goal ? html`<span>${n.goal}</span>` : nothing}
      ${n.pushed ? html`<span class="badge ok">${t('app.opToestel')}</span>` : nothing}
    </div>
    <ul class="td-chips">${n.exercises.map((x) => html`<li>${x}</li>`)}</ul>
    <div class="td-actions">
      <button class="btn accent" @click=${on.push}>${n.pushed ? t('app.opnieuwOpToestelZetten') : t('app.zetOpGymMonster')}</button>
      <button class="btn" @click=${on.view}>${t('app.bekijkInPlan')}</button>
    </div>`;
}

// Rechterkant: weekdoel met reeks, herstel en de meest vermoeide spiergroepen.
function sidePart(v, on) {
  const r = v.recovery;
  return html`
    <div class="td-week">
      <div class="td-ring">${unsafeHTML(v.ringSvg)}</div>
      <div><p class="eyebrow">${t('app.weekdoel')}</p>
        <p class="td-streak"><b>${v.streak}</b> ${v.streak === 1 ? t('app.week') : t('app.weken')} ${t('app.opRijJeWeekdoel')}</p></div>
    </div>
    ${r ? html`<div class="td-rec">
      <p class="eyebrow">${t('sig.title')}</p>
      <p class="td-state sig-${r.state}">${r.label}</p>
      <ul class="sig-list small">${unsafeHTML(r.linesHtml)}</ul>
      <p class="small muted">${r.text} <a href="#" data-explain="signalen">${t('sig.why')}</a></p>
      ${r.lighterName ? html`<button class="btn small" @click=${on.lighter}>${t('sig.lighter', { name: r.lighterName })}</button>`
        : r.lightened ? html`<span class="badge">${t('sig.lightened')}</span>` : nothing}
    </div>` : nothing}
    ${v.tiredShown ? html`<div class="td-tired">
      <p class="eyebrow">${t('today.tired')}</p>
      ${v.tired.length ? v.tired.map((m) => html`<button type="button" class="td-mus" title=${t('today.tiredOpen', { name: m.name })} @click=${() => on.muscle(m.key)}>
          <span>${m.name}</span><span class="td-bar"><i style="width:${Math.min(100, m.fatigue)}%;background:${m.color}"></i></span><b>${t('rec.fatiguePct', { n: m.fatigue })}</b></button>`)
        : html`<p class="small muted">${t('today.allRested')}</p>`}
    </div>` : nothing}`;
}

// Tekent de kaart Vandaag in el.
export function renderTodayCard(el, v, on) {
  render(html`<div class="td-main">${nextPart(v.next, on)}</div><div class="td-side">${sidePart(v, on)}</div>`, el);
}

// Tekent de vier tegels van deze week in el.
export function renderWeekTiles(el, tiles, on) {
  const { volume, minutes, body, score } = tiles;
  const tile = (label, value, sub, extra = nothing, cls = '') => html`<div class="card tile2 ${cls}"><p class="eyebrow">${label}</p><p class="tl-big">${value}</p><div class="tl-sub">${sub}${extra}</div></div>`;
  const vol = tile(t('app.volumeDezeWeek'), html`${fmt(volume.value)}<small> kg</small>`,
    volume.delta ? html`<span class=${volume.delta.up ? 'up' : 'down'}>${volume.delta.up ? '▲' : '▼'} ${volume.delta.pct}%</span> <span class="muted">${t('app.tOVVorige')}</span>`
      : volume.prev && !volume.value ? html`<span class="muted">${t('app.vorigeWeekKg', { a: fmt(volume.prev) })}</span>` : html`<span class="muted">${t('app.geenVergelijking')}</span>`);
  const min = tile(t('app.trainingstijd'), html`${fmt(minutes.value)}<small> min</small>`, html`<span class="muted">${t('app.kcalDezeWeek', { a: fmt(minutes.kcal) })}</span>`);
  const bod = body
    ? tile(t('ui.body.lichaamsgewicht'), html`${fmt(body.kg)}<small> kg${body.fat ? ' ' + t('app.vet', { fat: fmt(body.fat) }) : ''}</small>`,
      body.slope == null ? html`<span class="muted">${t('app.teWeinigMetingen')}</span>`
        : html`<span class=${body.good ? 'up' : 'down'}>${t('app.kgWeek', { a: body.slope > 0 ? '+' : '', slope: fmt(body.slope) })}</span>`,
      sparkline(body.spark))
    : tile(t('ui.body.lichaamsgewicht'), html`<span class="muted tl-none">${t('app.nogGeenMetingen')}</span>`,
      html`<button class="btn small" data-go-tab="body">${t('app.gewichtInvoeren')}</button>`);
  const sc = score.state === 'ok'
    ? tile(t('score.title'), html`${fmt(score.total)}<small> / 10</small>`,
      score.delta == null ? nothing : html`<span class=${score.trend === 'up' ? 'up' : score.trend === 'down' ? 'down' : 'muted'}>${t('score.since', { d: (score.delta > 0 ? '+' : '') + fmt(score.delta), date: on.when(score.since) })}</span>`,
      html`${sparkline(score.spark)}<a href="#body" class="tl-link" @click=${on.score}>${t('score.history')}</a>`)
    : tile(t('score.title'), html`<span class="muted tl-none">${t(score.state === 'nobirth' ? 'score.noBirth' : score.state === 'under18' ? 'score.under18' : 'score.empty')}</span>`, nothing);
  render(html`${vol}${min}${bod}${sc}`, el);
}
