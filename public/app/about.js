// GymCoach — Eerste keer (wizard), voorwaarden, handleiding, uitleg, Over GymCoach en bijwerken.
// Deel van de app in de browser; public/app.js start alles.
import { TERMS_VERSION, termsHtml } from '../terms.js';
import { explain } from '../explain.js';
import { t, localeOf, getLang } from '../i18n.js';
import { $, api, busy, esc, state, toast } from './core.js';
import { setPane, showSetPane } from './review.js';
import { load } from './start.js';

// ---------- eerste keer: welkom en stappen ----------
export function goSettings(pane) { document.querySelector('.tab[data-tab=settings]').click(); showSetPane(pane); window.scrollTo(0, 0); }
// Wizard voor nieuwe gebruikers: voorwaarden, account, voorkeuren, eerste plan.
export function renderSetup() {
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
export function renderGuidePane() {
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

export function startUpdateWatch() {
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
