// Withings-koppeling: OAuth2 + gewicht/vetpercentage ophalen.
import { randomBytes } from 'node:crypto';
import * as store from './store.js';
import { tr } from './lang.js';
import { rebuild as rebuildScores } from './scores.js';

const AUTH_URL = 'https://account.withings.com/oauth2_user/authorize2';
const API = process.env.WITHINGS_API || 'https://wbsapi.withings.net';
const TOKEN_URL = `${API}/v2/oauth2`;
const MEASURE_URL = `${API}/measure`;

const pendingStates = new Map(); // state -> { userId, at }

// De Withings-inlogpagina om de koppeling te starten.
export function authorizeUrl(settings) {
  const w = settings.withings || {};
  if (!w.clientId || !w.redirectUri) throw Object.assign(new Error(tr('withings.vulEerstClientId')), { status: 400 });
  const state = randomBytes(16).toString('hex');
  for (const [k, v] of pendingStates) if (Date.now() - v.at > 15 * 60e3) pendingStates.delete(k);
  pendingStates.set(state, { userId: store.currentUser()?.id, at: Date.now() });
  const q = new URLSearchParams({ response_type: 'code', client_id: w.clientId, scope: 'user.metrics', redirect_uri: w.redirectUri, state });
  return `${AUTH_URL}?${q}`;
}

// Vraagt of vernieuwt een Withings-token.
async function tokenRequest(params) {
  const r = await fetch(TOKEN_URL, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ action: 'requesttoken', ...params }) });
  const j = await r.json();
  if (j.status !== 0 || !j.body?.access_token) throw new Error(tr('withings.withingsTokenFoutStatus', { status: j.status, a: j.error || 'onbekend' }));
  const b = j.body;
  const tok = { accessToken: b.access_token, refreshToken: b.refresh_token, expiresAt: Date.now() + (b.expires_in - 120) * 1000, userId: b.userid, connectedAt: new Date().toISOString() };
  const prev = await store.getWithings();
  await store.saveWithings({ ...prev, ...tok });
  return tok;
}

// Verwerkt de terugkeer van Withings na het inloggen en bewaart de tokens.
export async function handleCallback(settings, { code, state }) {
  if (!code) throw Object.assign(new Error(tr('withings.geenAutorisatiecodeOntvangen')), { status: 400 });
  const p = pendingStates.get(state);
  if (!p || p.userId !== store.currentUser()?.id) throw Object.assign(new Error(tr('withings.ongeldigeStateStartDe')), { status: 400 });
  pendingStates.delete(state);
  const w = settings.withings;
  return tokenRequest({ grant_type: 'authorization_code', client_id: w.clientId, client_secret: w.clientSecret, code, redirect_uri: w.redirectUri });
}

// Een geldig toegangstoken; vernieuwt het als het bijna verloopt.
async function accessToken(settings) {
  const t = await store.getWithings();
  if (!t?.refreshToken) throw new Error(tr('withings.withingsIsNogNiet'));
  if (t.accessToken && Date.now() < t.expiresAt) return t.accessToken;
  const w = settings.withings;
  const fresh = await tokenRequest({ grant_type: 'refresh_token', client_id: w.clientId, client_secret: w.clientSecret, refresh_token: t.refreshToken });
  return fresh.accessToken;
}

const localDate = (ts) => {
  const d = new Date(ts * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Meettypes (Withings meastype-nummers).
const TYPES = {
  1: 'kg', 5: 'fatFree', 6: 'fat', 8: 'fatMass', 76: 'muscle', 77: 'water', 88: 'bone',
  168: 'ecw', 169: 'icw', 170: 'visceral', 226: 'bmr', 227: 'metAge',
  11: 'restHr', 91: 'pwv', 155: 'vascAge',
};
// Zenuwscore 0–100: 196 (Nerve Response Score) gaat voor, anders de hoogste van 158/159
// (links/rechts). 167 is alleen de terugval (geleiding aan de voeten). 229 (µS) niet opslaan.
const NERVE_SCORE = 3;
const NERVE_FOOT = 2;
const NERVE_FALLBACK = 1;
const SEGMENT_TYPES = { 173: 'fatFree', 174: 'fatMass', 175: 'muscle' };
const BASIC = '1,4,5,6,8,76,77,88';
const FULL = BASIC + ',11,91,155,158,159,167,168,169,170,173,174,175,196,226,227,229';
// Apart opvragen: een lange meastypes-lijst levert type 196 niet altijd mee.
const NERVE_TYPES = '158,159,167,196';
export const FETCH_VERSION = 8; // verhogen = eenmalig alles opnieuw ophalen

// true: alleen wijzigingen sinds lastUpdate. false: de volledige historie
// (eerste keer, een hogere fetchVersion, of als de gebruiker de historie opnieuw vraagt).
export function incrementalOnly(state, opts = {}) {
  return opts.full !== true && !!state?.lastUpdate && state.fetchVersion === FETCH_VERSION;
}

// Houd de beste zenuwscore van deze dag. Een hogere rang vervangt een lagere;
// twee voeten (158/159) houden het maximum, een latere 196 de laatste.
function takeNerve(rec, rank, value) {
  const v = round(value);
  const cur = rec._nerveRank || 0;
  if (rank > cur) {
    rec._nerveRank = rank;
    rec.nerve = v;
  } else if (rank === cur && rank === NERVE_FOOT) rec.nerve = Math.max(rec.nerve, v);
  else if (rank === cur) rec.nerve = v;
}

// 48,2 is 482 × 10^−1: geleiding, geen score. Een hele score (78, of 700 × 10^−1 = 70) telt wel.
function nerveScore(measure, scaled) {
  if (!Number.isFinite(scaled) || scaled < 0 || scaled > 100) return null;
  if (measure.unit < 0 && Math.abs(scaled - Math.round(scaled)) > 1e-6) return null;
  return scaled;
}

// Eén dag uit de sync op een bestaand Withings-record. Bij een volledige sync
// verdwijnt een oude zenuwwaarde als die dag geen score (196, 158/159 of 167) had.
// Een latere deel-sync met alleen type 167 vervangt een hogere score niet.
export function applyDay(prev, rec, { incremental, sawNerve }) {
  const rank = rec._nerveRank || 0;
  const entry = { ...prev, ...rec };
  delete entry._nerveRank;
  if (!incremental && !sawNerve) {
    delete entry.nerve;
    delete entry.nerveRank;
  } else if (rank > 0 && incremental && rank < (prev?.nerveRank || 0)) {
    entry.nerve = prev.nerve;
    entry.nerveRank = prev.nerveRank;
  } else if (rank > 0) entry.nerveRank = rank;
  if (!Object.keys(entry.segments || {}).length) delete entry.segments;
  return entry;
}

// Zelfde meetgroep uit twee oproepen één keer. De zenuwoproep vult ontbrekende types aan.
export function mergeMeasureGroups(base, extra) {
  const byId = new Map();
  const out = [];
  let anon = 0;
  const add = (g) => {
    const id = g?.grpid != null ? `id:${g.grpid}` : `anon:${anon++}`;
    const prev = byId.get(id);
    if (!prev) {
      const copy = { ...g, measures: [...(g.measures || [])] };
      byId.set(id, copy);
      out.push(copy);
      return;
    }
    const seen = new Set(prev.measures.map((m) => `${m.type}:${m.value}:${m.unit}:${m.position ?? ''}`));
    for (const m of g.measures || []) {
      const key = `${m.type}:${m.value}:${m.unit}:${m.position ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      prev.measures.push(m);
    }
  };
  for (const g of base || []) add(g);
  for (const g of extra || []) add(g);
  return out;
}

// Haalt metingen op bij Withings (Measure – Getmeas).
async function getmeas(token, params) {
  let groups = [], more = true, offset, pages = 0;
  while (more && pages++ < 500) {
    const body = new URLSearchParams(offset ? { ...params, offset: String(offset) } : params);
    const r = await fetch(MEASURE_URL, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/x-www-form-urlencoded' }, body });
    const j = await r.json();
    if (j.status !== 0) throw Object.assign(new Error(tr('withings.withingsMeetfoutStatus', { status: j.status, a: j.error || 'onbekend' })), { withingsStatus: j.status });
    groups = groups.concat(j.body?.measuregrps || []);
    more = !!j.body?.more; offset = j.body?.offset;
  }
  return groups;
}

const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;

// Eén meetgroep op een dagrecord. true als er een zenuwscore in zat (196, 158/159 of 167).
export function applyMeasures(rec, measures, ctx = {}) {
  let sawNerve = false;
  for (const m of measures || []) {
    const v = m.value * 10 ** m.unit;
    if (m.type === 4) { if (v > 1 && v < 2.5) ctx.height = round(v, 3); continue; }
    if (m.type === 229) continue;
    if (m.type === 196 || m.type === 158 || m.type === 159 || m.type === 167) {
      const score = nerveScore(m, v);
      if (score == null) continue;
      sawNerve = true;
      const rank = m.type === 196 ? NERVE_SCORE : (m.type === 167 ? NERVE_FALLBACK : NERVE_FOOT);
      takeNerve(rec, rank, score);
      continue;
    }
    if (SEGMENT_TYPES[m.type] && m.position != null) {
      ctx.segmentSeen = true;
      ctx.positions?.add(m.position);
      (rec.segments[m.position] ||= {})[SEGMENT_TYPES[m.type]] = round(v, 2);
    } else if (TYPES[m.type]) {
      rec[TYPES[m.type]] = ['bmr', 'metAge', 'vascAge', 'restHr'].includes(TYPES[m.type]) ? Math.round(v) : round(v);
    }
  }
  return sawNerve;
}

// Haalt metingen op en voegt ze samen met het logboek (per dag de laatste waarde per meettype).
// opts.full: de historie opnieuw, ook als de laatste sync al bij is. De gewone sync blijft incrementeel.
export async function syncWeight(settings, opts = {}) {
  const token = await accessToken(settings);
  const t = await store.getWithings();
  const params = { action: 'getmeas', category: '1' };
  const incremental = incrementalOnly(t, opts);
  if (incremental) params.lastupdate = String(t.lastUpdate);
  // anders: zonder startdatum → de volledige historie (Withings levert in pagina's via more/offset)

  let groups, extended = true;
  try { groups = await getmeas(token, { ...params, meastypes: FULL }); }
  catch (e) {
    if (e.withingsStatus == null) throw e;
    extended = false; // uitgebreide types niet toegestaan → basiswaarden
    groups = await getmeas(token, { ...params, meastypes: BASIC });
  }
  try { groups = mergeMeasureGroups(groups, await getmeas(token, { ...params, meastypes: NERVE_TYPES })); }
  catch (e) { if (e.withingsStatus == null) throw e; }

  // per dag: laatste waarde per meettype (groepen in tijdsvolgorde verwerken)
  const perDay = new Map();
  const nerveDays = new Set();
  const ctx = { height: t.height || null, positions: new Set(t.positions || []), segmentSeen: false };
  for (const g of groups.sort((a, b) => a.date - b.date)) {
    const day = localDate(g.date);
    const rec = perDay.get(day) || { segments: {} };
    if (applyMeasures(rec, g.measures, ctx)) nerveDays.add(day);
    perDay.set(day, rec);
  }
  const { height, positions } = ctx;
  const segmentSeen = ctx.segmentSeen;

  const log = await store.getBodyLog();
  const byDate = new Map(log.map((b) => [b.date, b]));
  let added = 0;
  for (const [date, rec] of perDay) {
    if (!rec.kg && !byDate.get(date)?.kg) continue;
    if (byDate.get(date)?.source === 'handmatig') continue; // handmatige meting gaat voor
    const prev = byDate.get(date)?.source === 'withings' ? byDate.get(date) : {};
    const entry = { ...applyDay(prev, rec, { incremental, sawNerve: nerveDays.has(date) }), date, source: 'withings' };
    byDate.set(date, entry); added++;
  }
  const merged = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  await store.saveBodyLog(merged);
  await rebuildScores();
  await store.saveWithings({ ...(await store.getWithings()), lastUpdate: Math.floor(Date.now() / 1000), fetchVersion: FETCH_VERSION, lastSync: new Date().toISOString(), lastError: null, extended, segmentSeen: segmentSeen || !!t.segmentSeen, positions: [...positions].sort((a, b) => a - b), height });
  return { added, total: merged.length, extended, segments: segmentSeen };
}

// Status van de Withings-koppeling voor Instellingen.
export async function status() {
  const t = await store.getWithings();
  return { connected: !!t?.refreshToken, connectedAt: t?.connectedAt || null, lastSync: t?.lastSync || null, lastError: t?.lastError || null, extended: t?.extended ?? null, segmentSeen: !!t?.segmentSeen, positions: t?.positions || [], height: t?.height || null };
}

// Verbreekt de Withings-koppeling.
export async function disconnect() { await store.saveWithings({}); }

// Bewaart de laatste fout van de koppeling, voor Instellingen.
export async function recordError(msg) {
  await store.saveWithings({ ...(await store.getWithings()), lastError: msg });
}
