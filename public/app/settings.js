// GymCoach — Tabblad Instellingen: voorkeuren, koppelingen, Speediance-account, inloggen, profiel en gebruikers.
// Deel van de app in de browser; public/app.js start alles.
import { figureFor, setDefaultFigure } from '../bodymap.js';
import { t, localeOf, setLang, applyI18n, LANGS, getLang } from '../i18n.js';
import { askConfirm, askText } from '../dialogs.js';
import { langPicker, storeLang } from '../langpick.js';
import { keepOnLogout } from '../periodpref.js';
import { $, THEMES, api, busy, esc, state, theme, toast } from './core.js';
import { renderCoach, renderPlan } from './plan.js';
import { renderHealthScore, renderHome, renderSignals } from './overview.js';
import { setTheme } from './nav.js';
import { load } from './start.js';

// Uitrusting van de sportschool (zelfde lijst als lib/gymex.js EQUIPMENT).
const GYM_EQ = ['machines', 'cable', 'dumbbells', 'barbell', 'bodyweight'];

// Withings koppelen/ontkoppelen (Instellingen)
export function renderWithingsSettings() {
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
export function fillSettings() {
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
  // uitrusting van de sportschool (standaard alles aan)
  const eq = new Set(Array.isArray(s.gymEquipment) ? s.gymEquipment : GYM_EQ);
  $('#gymEqBox').innerHTML = GYM_EQ.map((k) => `<label class="chip-check"><input type="checkbox" data-gymeq="${k}"${eq.has(k) ? ' checked' : ''}><span>${esc(t('gym.eq.' + k))}</span></label>`).join('');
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
  if ($('#gymEqBox').children.length) out.gymEquipment = [...f.querySelectorAll('[data-gymeq]:checked')].map((x) => x.dataset.gymeq);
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
export async function loadAccount() {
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
export function showAuth(mode) {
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
export function renderMe() {
  const me = state?.me; if (!me) return;
  $('#userName').textContent = me.name;
  $('#avatar').innerHTML = avatarHtml(me);
  document.body.classList.toggle('is-admin', me.role === 'admin');
}

// Taal van de gebruiker wijzigen (menubalk, gebruikersvenster): bewaren en de app opnieuw opbouwen.
export async function pickLang(c) {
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
export async function loadUsers() {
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
