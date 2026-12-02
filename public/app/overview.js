// GymCoach — Tabblad Overzicht: herstel, gezondheidsscore en -status, spierherstel, deze week en de tegels.
// Deel van de app in de browser; public/app.js start alles.
import { bodyMap, MUSCLE_LABELS, figureFor, recoveryFill, fatiguePoints } from '../bodymap.js';
import { plannedVolume } from '../editor.js';
import { t, tmap, localeOf, fmtNum } from '../i18n.js';
import { askConfirm } from '../dialogs.js';
import { weekRingCircles } from '../weekring.js';
import { $, GOAL, actColor, actLine, api, busy, esc, fmtDate, planIso, progName, state, toast } from './core.js';
import { lineChart } from './charts.js';
import { FOCUS_LABELS, doneOf, planRingCount, recoveryReading, renderPlan } from './plan.js';
import { openDay } from './workouts.js';
import { goalInt, goalNum, goalSigned, goalView } from './goal.js';
import { weekdaysShort } from './review.js';
import { renderSetup } from './about.js';
import { load } from './start.js';

// ---------- overzicht ----------
// Beperkte Markdown uit de gezondheidsstatus: koppen, lijsten, tabellen en vet. De tekst wordt eerst geëscaped.
function inlineMd(s) {
  return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
}
// Kolomsoort in de trendtabel, in de taal van het antwoord.
function healthCol(label) {
  const s = label.trim().toLowerCase();
  if (/[\u0394\u2206\u03B4]/.test(label) || /delta|verschil|änderung|aenderung|change|endring/.test(s)) return 'delta';
  if (s.includes('trend') || /pijl|richting|arrow/.test(s)) return 'trend';
  if (/beoordel|oordeel|assessment|rating|bewertung|vurdering|duiding/.test(s)) return 'judge';
  return '';
}
// Goed, aandacht of neutraal, afgeleid van de beoordeling. Een pijl omhoog is niet vanzelf gunstig.
function healthTone(judge) {
  const s = judge.toLowerCase();
  if (/slecht|risico|ongunstig|verhoogd|te hoog|te laag|poor|elevated|schlecht|risiko|erhöht|dårlig|forhøyet/.test(s)) return 'bad';
  if (/let op|attention|caution|achtung|pass på/.test(s)) return 'watch';
  if (/onderkant|bovenkant|below average|above average|unteres mittel|øvre|nedre|matig|moderate|mäßig|moderat/.test(s)) return 'watch';
  if (/\bgoed\b|gunstig|prima|uitstekend|\bgood\b|favour|favor|günstig|\bgut\b|\bbra\b|utmerket/.test(s)) return 'good';
  return 'flat';
}
function renderHealthMd(src) {
  const lines = String(src || '').split(/\r?\n/);
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^#{1,3}\s+/.test(line)) {
      out.push(`<h3>${inlineMd(line.replace(/^#+\s+/, ''))}</h3>`);
      i++; continue;
    }
    if (line.trim().startsWith('|') && lines[i + 1] && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i++]);
      const cells = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
      const head = cells(rows[0]);
      const kinds = head.map(healthCol);
      const judgeAt = kinds.indexOf('judge');
      const toneOf = (raw) => {
        if (judgeAt >= 0) return healthTone(raw[judgeAt] || '');
        let tone = '';
        for (const c of raw) {
          const t = healthTone(c);
          if (t === 'bad') return 'bad';
          if (t === 'watch') tone = 'watch';
          else if (t === 'good' && !tone) tone = 'good';
        }
        return tone;
      };
      out.push('<div class="tablewrap"><table class="health-table"><thead><tr>' + head.map((c) => `<th>${inlineMd(c)}</th>`).join('') + '</tr></thead><tbody>'
        + rows.slice(2).map((r) => {
          const raw = cells(r);
          const tone = toneOf(raw);
          return '<tr>' + raw.map((c, n) => {
            const mark = tone && (kinds[n] === 'delta' || kinds[n] === 'trend' || kinds[n] === 'judge');
            const body = inlineMd(c).replace(/[↑⬇↓⬆→➡]/g, (ch) => `<span class="ht-arrow">${ch === '⬇' || ch === '↓' ? '↓' : ch === '⬆' || ch === '↑' ? '↑' : '→'}&#xFE0E;</span>`);
            return `<td${mark ? ` class="ht-${tone}"` : ''}>${body}</td>`;
          }).join('') + '</tr>';
        }).join('')
        + '</tbody></table></div>');
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(inlineMd(lines[i++].replace(/^\s*[-*]\s+/, '')));
      out.push('<ul>' + items.map((it) => `<li>${it}</li>`).join('') + '</ul>');
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) items.push(inlineMd(lines[i++].replace(/^\s*\d+\.\s+/, '')));
      out.push('<ol>' + items.map((it) => `<li>${it}</li>`).join('') + '</ol>');
      continue;
    }
    const para = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !/^#{1,3}\s+/.test(lines[i]) && !lines[i].trim().startsWith('|') && !/^\s*[-*]\s+/.test(lines[i]) && !/^\s*\d+\.\s+/.test(lines[i])) para.push(lines[i++]);
    out.push(`<p>${inlineMd(para.join(' '))}</p>`);
  }
  return out.join('');
}

function renderHealth() {
  const el = $('#healthStatusCard');
  if (!el) return;
  const h = state.meta?.healthStatus;
  el.classList.remove('hidden');
  const when = h?.at ? new Date(h.at).toLocaleString(localeOf(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  el.innerHTML = `<div class="row between wrap gap">
      <div><div class="eyebrow">${t('app.health.title')}</div><div class="muted small">${t('app.health.lead')}</div></div>
      <button type="button" class="btn accent" id="healthBtn">${h?.text ? t('app.health.refresh') : t('app.health.make')}</button>
    </div>
    ${h?.text ? `<div class="health-md">${renderHealthMd(h.text)}</div><div class="muted small">${t('app.health.at', { when })} · ${esc(h.provider || '')}${h.model ? ' · ' + esc(h.model) : ''}</div><p class="muted small">${t('app.health.disclaimer')}</p>` : `<p class="muted" style="margin:.6rem 0 0">${t('app.health.empty')}</p>`}`;
  $('#healthBtn').addEventListener('click', (ev) => {
    const btn = ev.currentTarget;
    const label = btn.textContent;
    btn.textContent = t('app.health.thinking');
    busy(btn, async () => {
      try {
        const r = await api('POST', '/api/health-status');
        if (!state.meta) state.meta = {};
        state.meta.healthStatus = r;
        renderHealth();
      } catch (e) { btn.textContent = label; throw e; }
    });
  });
}

function spark(values, { w = 120, h = 32, cls = 'sp' } = {}) {
  if (!values || values.length < 2) return '';
  const lo = Math.min(...values), hi = Math.max(...values), r = hi - lo || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 3 - ((v - lo) / r) * (h - 6)}`).join(' ');
  const last = pts.split(' ').pop().split(',');
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${pts}"/><circle cx="${last[0]}" cy="${last[1]}" r="2.6"/></svg>`;
}
function sparkPoints(rows) {
  return (rows || []).filter((row) => row.intake > 0 || row.target > 0 || row.maintenance > 0 || row.rmr > 0);
}
export function intakeTip(day) {
  if (!day || !(day.maintenance > 0) || !(day.target > 0)) return '';
  const maintenance = Math.round(day.maintenance);
  const intake = day.intake > 0 ? Math.round(day.intake) : null;
  const lines = [
    t('goal.tip.how'),
    t('goal.tip.parts', { maintenance: goalInt(maintenance), rmr: goalInt(day.rmr), sedentary: goalInt(day.sedentary), active: goalInt(day.activeMean) }),
    t('goal.tip.want', { kcal: goalInt(day.planned) }),
  ];
  if (day.floored) lines.push(t('goal.tip.floor'));
  if (intake != null) {
    lines.push(t('goal.tip.real', { kcal: goalInt(maintenance - intake), maintenance: goalInt(maintenance), intake: goalInt(intake) }));
    if (day.rmr > 0 && day.intake < day.rmr) lines.push(t('goal.tip.low'));
  }
  return lines.map((s) => `<div class="trow sub">${esc(s)}</div>`).join('');
}
function intakeValueRows(day) {
  const rows = [
    ['a', 'goal.legend.intake', day.intake],
    ['b', 'goal.legend.target', day.target],
    ['c', 'goal.legend.maintenance', day.maintenance],
    ['d', 'goal.legend.bmr', day.rmr],
  ];
  return rows.filter(([, , v]) => v > 0).map(([dot, key, v]) => `<div class="trow"><span class="dot ${dot}"></span>${esc(t(key))}: <b>${goalInt(v)} kcal</b></div>`).join('') + intakeTip(day);
}
function goalSpark(rows) {
  const pts = sparkPoints(rows);
  if (pts.length < 2) return '';
  const vals = pts.flatMap((row) => [row.intake, row.target, row.maintenance, row.rmr].filter((v) => v > 0));
  if (vals.length < 2) return '';
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1, w = 168, h = 48;
  const xAt = (i) => (i / (pts.length - 1)) * w;
  const yAt = (v) => h - 4 - ((v - lo) / span) * (h - 8);
  const xy = (v, i) => `${xAt(i)},${yAt(v)}`;
  let shades = '';
  pts.forEach((row, i) => {
    if (!(row.intake > 0) || !(row.maintenance > 0) || !row.tone) return;
    const x = xAt(i);
    const prev = i > 0 ? xAt(i - 1) : null;
    const next = i < pts.length - 1 ? xAt(i + 1) : null;
    const halfL = prev == null ? (next == null ? 4 : (next - x) / 2) : (x - prev) / 2;
    const halfR = next == null ? (prev == null ? 4 : (x - prev) / 2) : (next - x) / 2;
    shades += `<rect class="kcal-gap ${row.tone}" x="${x - halfL}" y="0" width="${Math.max(1, halfL + halfR)}" height="${h}"/>`;
  });
  const line = (key, cls) => {
    const p = pts.map((row, i) => (row[key] > 0 ? xy(row[key], i) : null)).filter(Boolean);
    return p.length > 1 ? `<polyline class="${cls}" points="${p.join(' ')}"/>` : '';
  };
  const drawn = shades + line('rmr', 'base') + line('maintenance', 'need') + line('target', 'b') + line('intake', '');
  return drawn ? `<svg class="goal-sp" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${drawn}</svg>` : '';
}
function bindIntakeSpark(host, rows) {
  const svg = host?.querySelector('svg.goal-sp');
  const pts = sparkPoints(rows);
  if (!svg || pts.length < 2) return;
  let tip = document.querySelector('#goalSparkTip');
  if (!tip) {
    tip = document.createElement('div');
    tip.id = 'goalSparkTip';
    tip.className = 'ctip gtip kcal hidden';
    document.body.appendChild(tip);
  }
  const hide = () => tip.classList.add('hidden');
  const show = (ev) => {
    const r = svg.getBoundingClientRect();
    const p = ev.touches ? ev.touches[0] : ev;
    const mx = (p.clientX - r.left) * (168 / r.width);
    let best = 0, bd = Infinity;
    pts.forEach((row, i) => {
      const x = pts.length === 1 ? 84 : (i / (pts.length - 1)) * 168;
      const d = Math.abs(x - mx);
      if (d < bd) { bd = d; best = i; }
    });
    const day = pts[best];
    tip.innerHTML = `<div class="tdate">${esc(fmtDate(day.date))}</div>${intakeValueRows(day)}`;
    tip.classList.remove('hidden');
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.min(Math.max(8, p.clientX - tw / 2), innerWidth - tw - 8) + 'px';
    tip.style.top = Math.max(8, p.clientY - th - 14) + 'px';
  };
  svg.addEventListener('mousemove', show);
  svg.addEventListener('mouseleave', hide);
  svg.addEventListener('touchstart', show, { passive: true });
}
// Voortgangsring (SVG). Elke volledige ronde van het weekdoel is een eigen ring.
function ring(done, target) {
  const dNum = Math.max(0, Number(done) || 0);
  const tNum = Math.max(0, Number(target) || 0);
  const extraN = Math.max(0, dNum - tNum);
  const label = extraN > 0 ? t('app.ringExtra', { done: dNum, target: tNum, extra: extraN }) : t('app.ringLabel', { done: dNum, target: tNum });
  const num = `<text x="65" y="63" text-anchor="middle" class="ring-num">${dNum}<tspan class="ring-of">/${tNum}</tspan></text>
    <text x="65" y="84" text-anchor="middle" class="ring-lbl">${t('app.dezeWeek')}</text>`;
  return `<svg viewBox="0 0 130 130" class="ring" role="img" aria-label="${esc(label)}">
    ${weekRingCircles(dNum, tNum)}${num}</svg>`;
}
export const fmt = (n) => Number(n || 0).toLocaleString(localeOf());
// Verschil met vorige week als gekleurd percentage.
function delta(cur, prev, unit = '%') {
  if (!prev) return '<span class="muted">' + t('app.geenVergelijking') + '</span>';
  if (!cur) return `<span class="muted">${t('app.vorigeWeekKg', { a: fmt(prev) })}</span>`;
  const d = Math.round(((cur - prev) / prev) * 100);
  return `<span class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}${unit}</span> <span class="muted">${t('app.tOVVorige')}</span>`;
}

// Tabblad Overzicht: deze week, volgende training, trends, kalender en activiteiten.
// Herstelscore en afvaltempo op het overzicht (lib/signals.js). Uitleg en bronnen: 'Hoe GymCoach werkt' → signalen.
export const SIG_STATE = tmap({ good: '§sig.state.good', watch: '§sig.state.watch', easy: '§sig.state.easy' });
export function sigLine(s) {
  const lvl = s.level >= 2 ? 'down' : s.level === 1 ? 'balwarn' : 'up';
  const txt = s.key === 'restHr' ? t('sig.restHr', { recent: fmtNum(s.recent), base: fmtNum(s.base), d: (s.delta > 0 ? '+' : '') + fmtNum(s.delta) })
    : s.key === 'hrv' ? t('sig.hrv', { recent: fmtNum(s.recent), base: fmtNum(s.base), p: (s.pct > 0 ? '+' : '') + s.pct })
    : s.key === 'reps' ? t('sig.reps', { recent: s.recent, base: s.base })
    : t('sig.slow', { recent: s.recent, base: s.base });
  return `<li><span class="sig-dot ${lvl}"></span>${esc(txt)}</li>`;
}
const SCORE_ORDER = {
  body: ['fat', 'visceral', 'ffmi', 'bmi', 'bonePct'],
  heart: ['restHr', 'pwv', 'vascDelta'],
  fitness: ['vo2max', 'hrv'],
  other: ['nerve', 'metDelta', 'ecwTbw'],
};
const SCORE_UNIT = { fat: '%', visceral: '', ffmi: '', bmi: '', bonePct: '%', restHr: 'bpm', pwv: 'm/s', vascDelta: 'yr', vo2max: '', hrv: 'ms', nerve: 'µS', metDelta: 'yr', ecwTbw: '' };
function scoreBand(n) {
  if (n == null || !Number.isFinite(Number(n))) return '';
  if (n >= 7) return 'good';
  if (n >= 5.5) return 'mid';
  return 'low';
}
function scoreNum(n) {
  return fmtNum(n, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
// Verschil in scorepunten. Onder 0,2 telt als gelijk, net als bij de totaalscore.
function scoreShift(now, was) {
  if (now == null || was == null || !Number.isFinite(Number(now)) || !Number.isFinite(Number(was))) return null;
  return Math.round((Number(now) - Number(was)) * 10) / 10;
}
function basePart(raw) {
  if (raw == null) return null;
  return typeof raw === 'number' ? { score: raw, value: null } : raw;
}
function metricDigits(id) {
  return id === 'ecwTbw' ? 3 : id === 'ffmi' || id === 'bmi' || id === 'pwv' || id === 'bonePct' || id === 'vo2max' || id === 'fat' || id === 'visceral' || id === 'nerve' ? 1 : 0;
}
function shownMetric(m, id) {
  if (!m) return null;
  if ((id === 'vascDelta' || id === 'metDelta') && m.measured != null) return m.measured;
  return m.value ?? null;
}
// Helling van de score op deze waarde. Negatief: een lagere meting geeft een hogere score, zoals BMI boven 22.
function scoreSlope(points, value) {
  const pts = [...(points || [])].filter((p) => Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1])).sort((a, b) => a[0] - b[0]);
  if (pts.length < 2 || !Number.isFinite(Number(value))) return 0;
  let i = 1;
  while (i < pts.length - 1 && value > pts[i][0]) i++;
  const [x0, y0] = pts[i - 1];
  const [x1, y1] = pts[i];
  return x1 === x0 ? 0 : (y1 - y0) / (x1 - x0);
}
// Groen als de meting de gezondere kant op ging, rood als die ongezonder werd. Bij BMI telt dalen alleen richting 22 als goed.
function valueHealthDir(points, now, was) {
  if (now == null || was == null) return 'flat';
  const gain = ((scoreSlope(points, was) + scoreSlope(points, now)) / 2) * (now - was);
  if (Math.abs(gain) < 1e-9) return 'flat';
  return gain > 0 ? 'up' : 'down';
}
function metricDeltaText(id, d) {
  const digits = metricDigits(id);
  const rounded = Math.round(d * 10 ** digits) / 10 ** digits;
  if (!rounded) return '';
  const n = fmtNum(Math.abs(rounded), { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return (rounded > 0 ? '+' : '−') + n;
}
function valueMoveSpan(id, now, was, dir) {
  const text = now == null || was == null ? '' : metricDeltaText(id, now - was);
  if (!text) return '';
  return `<span class="score-move ${dir}">${text}</span>`;
}
function scoreMovesHtml(view) {
  const base = view.baseline;
  const rec = view.record;
  if (!base || !rec?.metrics) return '';
  const up = [];
  const down = [];
  for (const id of Object.keys(SCORE_ORDER)) {
    for (const k of SCORE_ORDER[id]) {
      const m = rec.metrics?.[k];
      const prev = basePart(base.metrics?.[k]);
      if (!m || !prev) continue;
      const scoreD = scoreShift(m.score, prev.score);
      if (scoreD == null || Math.abs(scoreD) < 0.2) continue;
      const now = shownMetric(m, k);
      const was = shownMetric(prev, k);
      const text = now == null || was == null ? `${scoreD > 0 ? '+' : ''}${scoreNum(scoreD)}` : metricDeltaText(k, now - was);
      if (!text) continue;
      const dir = now == null || was == null ? (scoreD > 0 ? 'up' : 'down') : valueHealthDir(m.points, m.value, prev.value);
      const bit = `${t('score.m.' + k)} ${text}`;
      (dir === 'down' ? down : up).push(bit);
    }
  }
  if (!up.length && !down.length) return `<div class="score-moves muted small">${t('score.movedNone')}</div>`;
  return `<div class="score-moves small">${up.length ? `<div class="up">${esc(t('score.movedUp', { a: up.join(' · ') }))}</div>` : ''}${down.length ? `<div class="down">${esc(t('score.movedDown', { a: down.join(' · ') }))}</div>` : ''}</div>`;
}
function scoreWhen(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(localeOf(), { day: 'numeric', month: 'short' });
}
function scoreUnit(id) {
  return SCORE_UNIT[id] === 'yr' ? t('score.unit.yr') : (SCORE_UNIT[id] || '');
}
function scoreMetricValue(id, v) {
  if (v == null || !Number.isFinite(Number(v))) return '—';
  const digits = id === 'ecwTbw' ? 3 : id === 'ffmi' || id === 'bmi' || id === 'pwv' || id === 'bonePct' || id === 'vo2max' || id === 'nerve' ? 1 : 0;
  const n = fmtNum(v, { minimumFractionDigits: id === 'ecwTbw' ? 3 : 0, maximumFractionDigits: digits === 0 && Math.abs(v) >= 10 ? 0 : Math.max(digits, 1) });
  const unit = scoreUnit(id);
  return unit ? `${n} ${unit}` : n;
}
function scoreHomeHtml() {
  const view = state.healthScore;
  if (!view) return '';
  const rec = view.record;
  if (view.status === 'nobirth') return `<div class="card sig-card score-card score-home"><div class="eyebrow">${t('score.title')}</div><p class="muted small">${t('score.noBirth')}</p></div>`;
  if (view.status === 'under18') return `<div class="card sig-card score-card score-home"><div class="eyebrow">${t('score.title')}</div><p class="muted small">${t('score.under18')}</p></div>`;
  if (!rec || view.status === 'empty') return `<div class="card sig-card score-card score-home"><div class="eyebrow">${t('score.title')}</div><p class="muted small">${t('score.empty')}</p></div>`;
  const band = scoreBand(rec.total);
  const delta = view.delta4w;
  const dir = view.trend || 'flat';
  const deltaTxt = delta == null ? '' : `<div class="score-delta ${dir}">${t('score.since', { d: (delta > 0 ? '+' : '') + scoreNum(delta), date: scoreWhen(view.since) })}</div>${scoreMovesHtml(view)}`;
  const total = rec.total == null ? `<p class="muted small">${t('score.low')}</p>` : `<div class="score-num">${t('score.per10', { n: scoreNum(rec.total) })}</div>`;
  const chart = (view.history || []).some((p) => p.total != null) ? '<div class="chart score-line" data-score-chart></div>' : '';
  return `<div class="card sig-card score-card score-home ${band ? 'band-' + band : ''}">
    <div class="row between"><div class="eyebrow">${t('score.title')}</div><button type="button" class="btn ghost small" data-score-info aria-label="${esc(t('score.info'))}">i</button></div>
    ${total}${deltaTxt}${chart}
    <p class="score-note muted small hidden">${t('score.info')}</p>
    ${rec.normsApproximated ? `<div class="muted small">${t('score.approx')}</div>` : ''}
    <a href="#body" data-score-history>${t('score.history')}</a>
  </div>`;
}
function scoreDetailHtml() {
  const view = state.healthScore;
  const el = $('#scoreCard');
  if (!el) return;
  if (!view) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.classList.remove('hidden');
  const rec = view.record;
  if (view.status === 'nobirth' || view.status === 'under18' || !rec || view.status === 'empty') {
    el.className = 'card score-card';
    el.innerHTML = `<div class="eyebrow">${t('score.title')}</div><p class="muted">${t(view.status === 'nobirth' ? 'score.noBirth' : view.status === 'under18' ? 'score.under18' : 'score.empty')}</p>`;
    return;
  }
  const band = scoreBand(rec.total);
  el.className = `card score-card ${band ? 'band-' + band : ''}`;
  const delta = view.delta4w;
  const dir = view.trend || 'flat';
  const cats = ['body', 'heart', 'fitness', 'other'].map((id) => {
    const n = rec.categories?.[id];
    if (n == null) return '';
    const b = scoreBand(n);
    const metrics = (SCORE_ORDER[id] || []).filter((k) => rec.metrics?.[k]).map((k) => {
      const m = rec.metrics[k];
      const mb = scoreBand(m.score);
      const shown = shownMetric(m, k);
      const prev = basePart(view.baseline?.metrics?.[k]);
      const dirM = valueHealthDir(m.points, m.value, prev?.value);
      const move = valueMoveSpan(k, shown, shownMetric(prev, k), dirM);
      const scoreDir = move && (dirM === 'up' || dirM === 'down') ? dirM : 'flat';
      return `<div class="score-metric"><i class="score-dot band-${mb}"></i><span>${t('score.m.' + k)}</span><span class="muted score-reading">${esc(scoreMetricValue(k, shown))}${move}</span><b class="${scoreDir}">${scoreNum(m.score)}</b></div>`;
    }).join('');
    const cd = scoreShift(n, view.baseline?.categories?.[id]);
    const dirC = cd == null || Math.abs(cd) < 0.2 ? 'flat' : cd > 0 ? 'up' : 'down';
    return `<div class="score-cat"><div class="row between"><span>${t('score.cat.' + id)}</span><b class="${dirC}">${scoreNum(n)}</b></div><div class="score-bar"><i class="band-${b}" style="width:${Math.max(0, Math.min(100, n * 10))}%"></i></div>${metrics}</div>`;
  }).join('');
  el.innerHTML = `<div class="row between wrap gap"><div class="eyebrow">${t('score.title')}</div><button type="button" class="btn ghost small" data-score-info aria-label="${esc(t('score.info'))}">i</button></div>
    ${rec.total == null ? `<p class="muted">${t('score.low')}</p>` : `<div class="score-num">${t('score.per10', { n: scoreNum(rec.total) })}</div>`}
    ${delta == null ? '' : `<div class="score-delta ${dir}">${t('score.since', { d: (delta > 0 ? '+' : '') + scoreNum(delta), date: scoreWhen(view.since) })}</div>${scoreMovesHtml(view)}`}
    ${(view.history || []).some((p) => p.total != null) ? '<div class="chart score-line" data-score-chart></div>' : ''}
    <p class="score-note muted small hidden">${t('score.info')}</p>
    ${rec.normsApproximated ? `<div class="muted small">${t('score.approx')}</div>` : ''}
    <details id="scoreCats"><summary>${t('score.categories')}</summary><p class="score-window muted small">${t('score.window')}</p><div class="score-cats">${cats}</div></details>`;
}
function drawScoreChart(root) {
  const el = root?.querySelector('[data-score-chart]');
  if (!el) return;
  const pts = (state.healthScore?.history || []).filter((p) => p.total != null);
  if (pts.length < 1) { el.remove(); return; }
  const points = pts.map((p, i) => {
    const prev = i > 0 ? pts[i - 1] : null;
    const detail = ['body', 'heart', 'fitness', 'other'].map((id) => {
      const n = p.categories?.[id];
      if (n == null) return '';
      const d = scoreShift(n, prev?.categories?.[id]);
      const move = d == null || Math.abs(d) < 0.2 ? '' : ` ${d > 0 ? '+' : ''}${scoreNum(d)}`;
      return `${t('score.cat.' + id)} ${scoreNum(n)}${move}`;
    }).filter(Boolean);
    return { x: p.date, y: p.total, detail };
  });
  lineChart(el, [{ cls: 'la', label: t('score.title'), points }], { yLabel: t('score.title') });
}
function bindScore(root) {
  if (!root) return;
  drawScoreChart(root);
  root.querySelector('[data-score-info]')?.addEventListener('click', () => root.querySelector('.score-note')?.classList.toggle('hidden'));
  root.querySelector('[data-score-history]')?.addEventListener('click', (ev) => {
    ev.preventDefault();
    document.querySelector('.tab[data-tab="body"]')?.click();
    requestAnimationFrame(() => {
      const card = $('#scoreCard');
      card?.querySelector('#scoreCats')?.setAttribute('open', '');
      card?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}
export function renderHealthScore() {
  scoreDetailHtml();
  bindScore($('#scoreCard'));
}
export function renderSignals() {
  const box = $('#sigBar'), sg = state.signals || {};
  const r = sg.recovery, w = sg.weightLoss;
  const scoreHtml = state.setup?.needed ? '' : scoreHomeHtml();
  if (state.setup?.needed || (!r && !w?.warn && !scoreHtml)) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  // de eerstvolgende krachttraining (geen cardio buiten) die deze week nog niet gedaan is
  const ses = state.plan?.sessions || [];
  const nk = state.overview?.next && ses.find((x) => x.key === state.overview.next.key);
  const next = nk && !nk.outdoor ? nk : ses.find((x) => !x.outdoor && !doneOf(x));
  const canLighten = r?.state === 'easy' && next && !next.outdoor && !next.lightened;
  box.innerHTML = `${r ? `<div class="card sig-card sig-${r.state}">
      <div class="row between wrap gap"><div><div class="eyebrow">${t('sig.title')}</div><div class="mid">${esc(SIG_STATE[r.state])}</div></div>
      ${canLighten ? `<button class="btn small" id="sigLighter">${t('sig.lighter', { name: esc(next.name) })}</button>` : next?.lightened ? `<span class="badge">${t('sig.lightened')}</span>` : ''}</div>
      <ul class="sig-list small">${r.signals.map(sigLine).join('')}</ul>
      <div class="small muted">${t('sig.' + r.state + 'Text')} <a href="#" data-explain="signalen">${t('sig.why')}</a></div></div>` : ''}
    ${w?.warn ? `<div class="card sig-card sig-watch"><div class="eyebrow">${t('sig.lossTitle')}</div>
      <div class="small">${t('sig.lossText', { pct: fmtNum(w.pctWeek), kg: fmtNum(w.kgWeek), muscle: fmtNum(w.muscleKg28) })} <a href="#" data-explain="signalen">${t('sig.why')}</a></div></div>` : ''}
    ${scoreHtml}`;
  bindScore(box);
  $('#sigLighter')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
    state.plan = (await api('POST', '/api/plan/lighter', { session: next.key })).plan;
    toast(t('sig.lightenedToast', { name: next.name })); renderSignals(); renderPlan();
  }));
}
let recKey = 'all';
const REC_COLOR = { pecs: '#ff7a2e', lats: '#6c9cff', rearDelts: '#c084fc', sideDelts: '#f0c14a', frontDelts: '#ff9f6b', traps: '#5ec8c5', triceps: '#e85d75', biceps: '#7dcea0', forearms: '#d4a574', abs: '#f4d35e', glutes: '#ff6b6b', quads: '#4cc26a', hamstrings: '#9b8cff', calves: '#7eb6ff', adductors: '#e08ad3', lowerBack: '#c9a227' };
let recTip = null;
let recTipTouch = false;
export function renderMuscleRecovery() {
  const el = $('#muscleRec');
  if (!el) return;
  const rec = state.muscleRecovery;
  if (!rec || state.setup?.needed) { el.classList.add('hidden'); el.innerHTML = ''; recTip = null; recTipTouch = false; return; }
  el.classList.remove('hidden');
  const muscles = Array.isArray(rec.muscles) ? rec.muscles : [];
  if (!muscles.length) {
    el.innerHTML = `<div class="eyebrow">${esc(t('rec.title'))}</div><p class="muted small">${esc(t('rec.note'))}</p><div class="empty">${esc(t('rec.empty'))}</div>`;
    recTip = null; recTipTouch = false;
    return;
  }
  if (recKey !== 'all' && !muscles.some((m) => m.key === recKey)) recKey = 'all';
  const known = new Map(muscles.map((m) => [m.key, m]));
  if (recTip && !known.has(recTip)) { recTip = null; recTipTouch = false; }
  const nameOf = (m) => MUSCLE_LABELS[m.key] || m.name || m.key;
  const recovery = Object.fromEntries(muscles.map((m) => [m.key, m.pct]));
  const chips = `<button type="button" data-rec="all" class="${recKey === 'all' ? 'on' : ''}">${esc(t('rec.all'))}</button>` + muscles.map((m) => `<button type="button" data-rec="${esc(m.key)}" class="${m.key === recKey ? 'on' : ''}">${esc(nameOf(m))}</button>`).join('');
  const allLegend = recKey === 'all' ? `<div class="legend">${muscles.map((m) => `<span class="lg"><i style="background:${REC_COLOR[m.key] || 'var(--a)'}"></i>${esc(nameOf(m))}</span>`).join('')}</div>` : '';
  el.innerHTML = `<div class="eyebrow">${esc(t('rec.title'))}</div><p class="muted small" style="margin-top:0">${esc(t('rec.note'))}</p>
    <div class="rec-grid">
      <div class="rec-fig">${bodyMap(recovery, { height: 260, title: t('rec.title'), selected: recKey === 'all' ? null : recKey, figure: figureFor(state.settings || {}), scale: 'recovery' })}
        <p class="muted small">${esc(t('rec.legend'))}</p></div>
      <div><div class="chips sgchips" role="group" aria-label="${esc(t('rec.pick'))}">${chips}</div><p class="muted small rec-axis">${esc(t('rec.chart'))}</p><div id="recChart" class="chart tall"></div>${allLegend}</div>
    </div>
    <div class="rec-tip hidden" role="tooltip"></div>`;
  const host = el.querySelector('#recChart');
  const seriesOf = (list) => list.map((m) => {
    const ser = (rec.series || []).find((s) => s.key === m.key);
    if (!ser?.points?.length) return null;
    const one = list.length === 1;
    // Serie is herstel%; toon percentage vermoeid (100 − herstel).
    return { label: nameOf(m), unit: '%', cls: 'la', color: one ? '' : (REC_COLOR[m.key] || '#7aa2ff'), noDots: !one, points: ser.points.map((p) => ({ x: p.d, y: fatiguePoints(p.y) })) };
  }).filter(Boolean);
  const drawn = seriesOf(recKey === 'all' ? muscles : muscles.filter((m) => m.key === recKey));
  if (host && drawn.length) lineChart(host, drawn, { yLabel: t('rec.chart'), yUnit: '%' });
  else if (host) host.innerHTML = '<div class="empty">' + t('rec.empty') + '</div>';
  const tip = el.querySelector('.rec-tip');
  const muscleKey = (node) => {
    const path = node?.closest?.('.rec-fig path[data-m]');
    const key = path?.dataset.m;
    return key && known.has(key) ? key : null;
  };
  const hideTip = () => { recTip = null; recTipTouch = false; tip?.classList.add('hidden'); };
  const placeTip = (clientX, clientY) => {
    const m = known.get(recTip);
    if (!m || !tip) return;
    const pct = recoveryReading(m.pct);
    const fatigue = fatiguePoints(pct);
    const mix = recoveryFill(pct);
    const bar = Math.max(0, Math.min(100, fatigue));
    tip.setAttribute('aria-label', t('rec.tipFatigue', { name: nameOf(m), n: fatigue }));
    const num = t('rec.fatiguePct', { n: fatigue });
    tip.innerHTML = `<div class="rec-tip-name">${esc(nameOf(m))}</div><div class="rec-tip-label">${esc(t('ui.plan.fatigue'))}</div><div class="rec-tip-row"><div class="ht"><div class="hf" style="width:${bar}%;background:${mix}"></div></div><b style="color:${mix}">${esc(num)}</b></div>`;
    tip.classList.remove('hidden');
    const card = el.getBoundingClientRect();
    const fig = el.querySelector('.rec-fig')?.getBoundingClientRect();
    let x = clientX, y = clientY;
    if (x == null || y == null) {
      const path = el.querySelector(`.rec-fig path[data-m="${CSS.escape(m.key)}"]`);
      const r = path?.getBoundingClientRect();
      x = r ? r.left + r.width / 2 : card.left + 28;
      y = r ? r.top : card.top + 28;
    }
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let left = x - card.left + 14;
    let top = y - card.top + 14;
    const figLeft = fig ? fig.left - card.left : 8;
    const figRight = fig ? fig.right - card.left : card.width;
    const figTop = fig ? fig.top - card.top : 8;
    const figBottom = fig ? fig.bottom - card.top : card.height;
    if (left + tw > figRight - 4) left = x - card.left - tw - 12;
    if (top + th > figBottom - 4) top = y - card.top - th - 12;
    left = Math.max(figLeft + 4, Math.min(left, Math.max(figLeft + 4, figRight - tw - 4)));
    top = Math.max(figTop + 4, Math.min(top, Math.max(figTop + 4, figBottom - th - 4)));
    tip.style.left = Math.max(8, Math.min(left, card.width - tw - 8)) + 'px';
    tip.style.top = Math.max(8, Math.min(top, card.height - th - 8)) + 'px';
  };
  el.onpointerover = (ev) => {
    if (ev.pointerType === 'touch') return;
    const key = muscleKey(ev.target);
    if (!key) return;
    recTipTouch = false;
    recTip = key;
    placeTip(ev.clientX, ev.clientY);
  };
  el.onpointermove = (ev) => {
    if (ev.pointerType === 'touch' || recTipTouch) return;
    if (!ev.target.closest?.('.rec-fig')) return;
    const key = muscleKey(ev.target);
    if (!key) { hideTip(); return; }
    recTip = key;
    placeTip(ev.clientX, ev.clientY);
  };
  el.onpointerout = (ev) => {
    if (ev.pointerType === 'touch' || recTipTouch) return;
    if (!muscleKey(ev.target)) return;
    if (muscleKey(ev.relatedTarget)) return;
    hideTip();
  };
  el.onpointerdown = (ev) => {
    if (ev.pointerType !== 'touch') return;
    const key = muscleKey(ev.target);
    if (key) {
      recTipTouch = true;
      recTip = recTip === key ? null : key;
      if (recTip) placeTip(ev.clientX, ev.clientY); else tip?.classList.add('hidden');
    } else if (!ev.target.closest?.('.sgchips')) hideTip();
  };
  el.onclick = (ev) => {
    const chip = ev.target.closest('[data-rec]');
    const key = chip?.dataset.rec || muscleKey(ev.target);
    if (!key || key === recKey || (key !== 'all' && !known.has(key))) return;
    recKey = key;
    renderMuscleRecovery();
  };
  if (recTip && known.has(recTip)) placeTip(null, null);
  if (!renderMuscleRecovery.outside) {
    renderMuscleRecovery.outside = (ev) => {
      const host = document.getElementById('muscleRec');
      if (!host || host.contains(ev.target) || !recTipTouch) return;
      recTip = null;
      recTipTouch = false;
      host.querySelector('.rec-tip')?.classList.add('hidden');
    };
    document.addEventListener('pointerdown', renderMuscleRecovery.outside, true);
  }
}
const WS_LABEL = {
  ahead: () => t('ws.ahead'),
  on: () => t('ws.on'),
  behind: () => t('ws.behind'),
  done: () => t('ws.done'),
  wait: () => t('ws.wait'),
  empty: () => t('ws.empty'),
};
function wsDelta(now, prev) {
  const d = (Number(now) || 0) - (Number(prev) || 0);
  const cls = d > 0 ? 'up' : d < 0 ? 'down' : 'muted';
  const sign = d > 0 ? '+' : '';
  return `<b class="${cls}">${sign}${fmt(d)}</b>`;
}
function renderWeekStand() {
  const el = $('#weekStand');
  if (!el) return;
  const s = state.overview?.weekStand;
  if (!s || s.state === 'empty' || state.setup?.needed) {
    el.classList.add('hidden');
    el.innerHTML = '';
    return;
  }
  el.classList.remove('hidden');
  const sets = s.sets || {};
  const planned = Math.max(0, sets.planned || 0);
  const done = Math.max(0, sets.done || 0);
  const expected = Math.max(0, sets.expected || 0);
  const pct = planned ? Math.max(0, Math.min(100, Math.round((done / planned) * 100))) : 0;
  const mark = planned ? Math.max(0, Math.min(100, Math.round((expected / planned) * 100))) : 0;
  const lead = s.state === 'done' ? t('ws.leadDone', { planned })
    : s.state === 'wait' ? t('ws.leadWait', { planned })
    : t('ws.lead', { done, planned, expected });
  const prev = s.previous;
  const cmp = prev ? `<div class="ws-cmp small">
      <span>${t('ws.cmpSets', { now: fmt(s.planned.sets), prev: fmt(prev.sets) })} ${wsDelta(s.planned.sets, prev.sets)}</span>
      <span>${t('ws.cmpSessions', { now: fmt(s.planned.sessions), prev: fmt(prev.sessions) })} ${wsDelta(s.planned.sessions, prev.sessions)}</span>
      <span>${t('ws.cmpMinutes', { now: fmt(s.planned.minutes), prev: fmt(prev.minutes) })} ${wsDelta(s.planned.minutes, prev.minutes)}</span>
      ${(s.planned.volume || prev.volume) ? `<span>${t('ws.cmpVolume', { now: fmt(s.planned.volume), prev: fmt(prev.volume) })} ${wsDelta(s.planned.volume, prev.volume)}</span>` : ''}
    </div>` : `<div class="ws-cmp small muted">${t('ws.noPrev')}</div>`;
  const label = (WS_LABEL[s.state] || WS_LABEL.wait)();
  el.className = `card full ws-${s.state}`;
  el.innerHTML = `<div class="ws">
      <div>
        <div class="eyebrow">${t('ws.title')}</div>
        <div class="ws-status">${esc(label)}</div>
        <p class="small" style="margin:.35rem 0 0">${esc(lead)}</p>
        ${planned ? `<div class="ws-track" role="img" aria-label="${esc(label)}"><div class="ws-fill" style="width:${pct}%"></div><i class="ws-mark" style="left:${mark}%" title="${esc(t('ws.mark'))}"></i></div>
          <div class="ws-scale"><span>${t('ws.scaleDone', { n: fmt(done) })}</span><span>${t('ws.scalePlanned', { n: fmt(planned) })}</span></div>` : ''}
      </div>
      <div class="ws-nums">
        <div class="ws-num"><div class="eyebrow">${t('ws.sets')}</div><div class="mid">${fmt(done)}<small>/${fmt(planned)}</small></div></div>
        <div class="ws-num"><div class="eyebrow">${t('ws.sessions')}</div><div class="mid">${fmt(s.sessions.done)}<small>/${fmt(s.sessions.planned)}</small></div></div>
        <div class="ws-num"><div class="eyebrow">${t('ws.minutes')}</div><div class="mid">${fmt(s.minutes.done)}<small>/${fmt(s.minutes.planned)}</small></div></div>
      </div>
      ${cmp}
    </div>`;
}
export function renderHome() {
  const o = state.overview; if (!o) return;
  const now = new Date();
  $('#today').textContent = now.toLocaleDateString(localeOf(), { weekday: 'long', day: 'numeric', month: 'long' });
  const h = now.getHours();
  $('#greet').textContent = (h < 12 ? t('app.goedemorgen') : h < 18 ? t('app.goedemiddag') : t('app.goedenavond')) + ', ' + (state.me?.name || '');
  $('#tip').textContent = o.tip;
  renderSignals();

  const n = o.next;
  document.querySelector('.dash').classList.toggle('setup-mode', !!state.setup?.needed);
  renderWeekStand();
  if (state.setup?.needed) { renderSetup(); return; }
  renderHealth();
  renderMuscleRecovery();
  $('#nextCard').classList.remove('setup');
  // cardio buiten: geen programma voor het toestel, wel het advies
  const nOut = n && (state.plan?.sessions || []).find((x) => x.name === n.name && x.outdoor);
  $('#nextCard').innerHTML = nOut ? `
    <div class="eyebrow">${t('app.volgendeTraining')}</div>
    <div class="hero-title">${esc(n.name)}</div>
    <div class="hero-meta"><span>${t('app.min3', { estMinutes: n.estMinutes })}</span><span>${t('app.wandelenOfFietsen')}</span></div>
    <p class="muted" style="margin:.4rem 0 .8rem">${esc(nOut.advice || '')}</p>
    <div class="row gap wrap"><button class="btn ghost" id="heroView">${t('app.bekijkInPlan')}</button></div>` : n ? `
    <div class="eyebrow">${t('app.volgendeTraining')}</div>
    <div class="hero-title">${esc(n.name)}</div>
    <div class="hero-meta"><span>${t('app.min3', { estMinutes: n.estMinutes })}</span><span>${t('app.oefeningen', { count: n.count })}</span><span>${esc(GOAL[o.goal] || '')}</span>${n.pushedAt ? '<span class="badge ok">' + t('app.opToestel') + '</span>' : ''}</div>
    <ol class="hero-list">${n.exercises.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
    <div class="row gap wrap">
      <button class="btn accent" id="heroPush">${n.pushedAt ? t('app.opnieuwOpToestelZetten') : t('app.zetOpGymMonster')}</button>
      <button class="btn ghost" id="heroView">${t('app.bekijkInPlan')}</button>
    </div>` : `<div class="eyebrow">${t('app.volgendeTraining')}</div><div class="hero-title">${t('app.nogGeenPlan')}</div><button class="btn accent" id="heroGen">${t('app.maakEenVoorstel')}</button>`;
  $('#heroPush')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
    if (!await askConfirm(t('app.opJeGymMonster2', { a: progName(state.plan, n) }), { okText: t('app.zetOpToestel') })) return;
    const r = await api('POST', '/api/plan/push', { sessionKey: n.key, dryRun: false });
    toast(t('app.opJeGymMonster', { name: r.plan.name })); await load();
  }));
  $('#heroView')?.addEventListener('click', () => document.querySelector('.tab[data-tab=plan]').click());
  $('#heroGen')?.addEventListener('click', () => $('#genBtn').click());

  const ringDone = planRingCount();
  $('#weekRing').innerHTML = `<div class="eyebrow">${t('app.weekdoel')}</div>${ring(ringDone.done, o.week.target)}`;
  $('#tStreak').innerHTML = `<div class="eyebrow">${t('app.streak')}</div><div class="big">${o.streak}<small> ${o.streak === 1 ? t('app.week') : t('app.weken')}</small></div><div class="muted">${t('app.opRijJeWeekdoel')}</div>`;
  $('#tVolume').innerHTML = `<div class="eyebrow">${t('app.volumeDezeWeek')}</div><div class="big">${fmt(o.week.volume)}<small> kg</small></div><div class="small">${delta(o.week.volume, o.week.prevVolume)}</div>`;
  $('#tMinutes').innerHTML = `<div class="eyebrow">${t('app.trainingstijd')}</div><div class="big">${o.week.minutes}<small> min</small></div><div class="muted">${t('app.kcalDezeWeek', { a: fmt(o.week.calories) })}</div>`;
  const b = o.body;
  $('#tBody').innerHTML = `<div class="eyebrow">${t('ui.body.lichaamsgewicht')}</div>` + (b
    ? `<div class="big">${b.kg}<small> kg</small>${b.fat ? `<small> ${t('app.vet', { fat: b.fat })}</small>` : ''}</div><div class="row between"><div class="small">${b.slope == null ? '<span class="muted">' + t('app.teWeinigMetingen') + '</span>' : `<span class="${(o.goal === 'spieropbouw' ? b.slope >= 0 : b.slope <= 0) ? 'up' : 'down'}">${t('app.kgWeek', { a: b.slope > 0 ? '+' : '', slope: b.slope })}</span>`}</div>${spark(b.spark, { w: 90, h: 28, cls: 'sp a' })}</div>`
    : `<div class="muted" style="margin-top:.5rem">${t('app.nogGeenMetingen')}</div><button class="btn small ghost" style="margin-top:.5rem" data-go-tab="body">${t('app.gewichtInvoeren')}</button>`);

  $('#strength').innerHTML = `<div class="eyebrow">${t('app.krachtGeschat1rmLaatste')}</div>` + (o.strength.length
    ? `<div class="str-grid">${o.strength.map((x) => `<div class="str"><div class="str-name">${esc(x.name)}</div><div class="row between"><div><span class="mid">${x.e1rm}</span> <span class="muted">kg</span><div class="small"><span class="${x.deltaPct >= 0 ? 'up' : 'down'}">${x.deltaPct >= 0 ? '▲' : '▼'} ${Math.abs(x.deltaPct)}%</span></div></div>${spark(x.spark)}</div></div>`).join('')}</div>`
    : '<div class="empty">' + t('app.naEenPaarTrainingen') + '</div>');

  // trainingskalender: laatste 8 weken, nieuwste bovenaan
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const short = (d) => d.toLocaleDateString(localeOf(), { day: 'numeric', month: 'short' }).replace('.', '');
  let rows = '', trainedDays = 0;
  for (let wk = 0; wk < 8; wk++) {
    const ws = new Date(monday); ws.setDate(monday.getDate() - wk * 7);
    const we = new Date(ws); we.setDate(ws.getDate() + 6);
    let cells = '', count = 0;
    for (let d = 0; d < 7; d++) {
      const dt = new Date(ws); dt.setDate(ws.getDate() + d);
      const info = o.days[keyOf(dt)];
      const future = dt > today, isToday = keyOf(dt) === keyOf(today);
      const dayActs = (state.activities || []).filter((a) => a.date === keyOf(dt));
      // het getal in het vak is de hele dag, ook als er alleen Apple Health is
      const min = Math.round((info?.min || 0) + dayActs.reduce((s, a) => s + (Number(a.minutes) > 0 ? Number(a.minutes) : 0), 0));
      const lvl = !min ? '' : min < 25 ? 'l1' : min < 45 ? 'l2' : 'l3';
      if (info) { count += Math.max(1, info.titles.length); trainedDays++; }
      const tipParts = [];
      if (min) tipParts.push(t('fmt.minutes', { m: min }));
      if (info) tipParts.push(info.titles.join(', ') || t('app.training'));
      if (dayActs.length) tipParts.push(dayActs.map(actLine).join(', '));
      else if (!info && !future) tipParts.push(t('app.rustdag'));
      const tip = `${dt.toLocaleDateString(localeOf(), { weekday: 'long', day: 'numeric', month: 'long' })}${tipParts.length ? ' — ' + tipParts.join(' — ') : ''}`;
      const actDots = dayActs.length ? `<span class="cd-acts">${dayActs.slice(0, 3).map((a) => `<i style="background:${actColor(a.type)}"></i>`).join('')}</span>` : '';
      cells += `<div class="cd ${lvl} ${future ? 'fut' : ''} ${isToday ? 'today' : ''}${info || dayActs.length ? ' click" data-date="' + keyOf(dt) + '" tabindex="0" role="button' : ''}" data-day="${keyOf(dt)}" title="${esc(tip)}"><span class="dn">${dt.getDate()}</span>${min ? `<span class="dm">${min}′</span>` : ''}${actDots}</div>`;
    }
    const hit = count >= o.week.target;
    rows += `<div class="cw" data-from="${keyOf(ws)}" data-to="${keyOf(we)}" data-n="${count}" data-goal="${o.week.target}">${wk === 0 ? t('ui.stats.dezeWeek') : `${short(ws)} – ${short(we)}`}</div>${cells}<div class="cs ${hit ? 'hit' : ''}">${count}/${o.week.target}</div>`;
  }
  $('#heat').innerHTML = `<div class="row between wrap gap"><div class="eyebrow">${t('app.trainingskalenderLaatste8Weken')}</div><div class="muted">${t('app.trainingsdagen2', { trainedDays })}</div></div>
    <div class="cal">
      <div></div>${weekdaysShort().map((d) => `<div class="ch">${d}</div>`).join('')}<div class="ch">${t('app.doel')}</div>
      ${rows}
    </div>
    <div class="legend">${t('app.gekleurdGetraind4343')} <span class="sq l1"></span>&lt;25 <span class="sq l2"></span>25–45 <span class="sq l3"></span>${t('app.gt45MinOmrand')}</div>`;
  $('#heat').querySelectorAll('.cd[data-date]').forEach((c) => {
    const go = () => openDay(c.dataset.date);
    c.addEventListener('click', go);
    c.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } });
  });

  // plan deze week
  const pl = state.plan;
  if (!pl) $('#weekPlan').innerHTML = '<div class="eyebrow">' + t('app.planDezeWeek') + '</div><div class="empty">' + t('app.nogGeenPlan2') + '</div>';
  else {
    const all = pl.sessions.flatMap((x) => x.exercises);
    const sets = all.reduce((n, e) => n + e.sets.length, 0);
    const vol = plannedVolume(all, state.volFactors);
    const mins = pl.sessions.reduce((n, x) => n + (x.estMinutes || 0), 0);
    const ups = all.filter((e) => /^↑/.test(e.note || '')).length;
    const top = Object.entries(pl.muscles || {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const done = new Set(state.recent.filter((w) => w.date && new Date(w.date) >= (() => { const m = new Date(); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m; })()).map((w) => String(w.title || '')));
    $('#weekPlan').innerHTML = `<div class="row between wrap gap"><div class="eyebrow" style="margin:0">${t('app.planDezeWeekWeek', { w: planIso(pl).w })}</div>
        <button class="btn small ghost" id="wpOpen">${t('app.openPlan')}</button></div>
      ${pl.deload ? '<span class="badge warn" style="margin-top:.4rem;display:inline-block">' + t('app.deloadWeek') + '</span>' : ''}
      <div class="wp">
        <div>${bodyMap(pl.muscles || {}, { height: 190, title: t('app.spiergroepenDezeWeek') })}</div>
        <div>
          ${pl.focus?.length ? `<div class="chips-inline" style="margin-bottom:.5rem">${pl.focus.map((f) => `<span class="chip on">${esc(FOCUS_LABELS[f] || f)}</span>`).join('')}</div>` : ''}
          <div class="wp-stats">
            <div class="wp-stat"><div class="eyebrow">${t('tp.title')}</div><div class="mid">${pl.sessions.length}<small> ${t('app.min4', { a: Math.round(mins / pl.sessions.length) })}</small></div></div>
            <div class="wp-stat"><div class="eyebrow">${t('app.werksets')}</div><div class="mid">${sets}<small> ${t('app.oef', { n: all.length })}</small></div></div>
            <div class="wp-stat"><div class="eyebrow">${t('app.geplandVolume')}</div><div class="mid">${vol >= 10000 ? (vol / 1000).toLocaleString(localeOf(), { maximumFractionDigits: 1 }) + '<small> t</small>' : fmt(Math.round(vol)) + '<small> kg</small>'}</div></div>
            <div class="wp-stat"><div class="eyebrow">${t('app.zwaarder')}</div><div class="mid ${ups ? 'up' : ''}">${ups}<small> ${t('app.oefeningen2')}</small></div></div>
          </div>
          <div class="wp-top">${top.map(([k, v]) => `<div class="mbar"><span>${esc(MUSCLE_LABELS[k] || k)}</span><div class="ht"><div class="hf" style="width:${(v / top[0][1]) * 100}%"></div></div><b>${Math.round(v * 10) / 10}</b></div>`).join('')}</div>
          <div class="wp-sess">${pl.sessions.map((x) => `<span class="${[...done].some((t) => t.endsWith(x.name)) ? 'done' : ''}">${[...done].some((t) => t.endsWith(x.name)) ? '✓ ' : ''}${esc(x.name)}</span>`).join('')}</div>
        </div>
      </div>`;
    $('#wpOpen').addEventListener('click', () => document.querySelector('.tab[data-tab=plan]').click());
  }

  $('#prs').innerHTML = `<div class="eyebrow">${t('app.records14Dagen')}</div>` + (o.prs.length
    ? o.prs.slice(0, 3).map((p) => `<div class="pr"><span class="medal">★</span><div class="pr-body"><div class="str-name">${esc(p.name)}</div><div class="muted">${t('app.kgKg1rm', { a: esc(p.date), top: p.top, e1rm: p.e1rm })}</div></div></div>`).join('')
    : '<div class="empty small-empty">' + t('app.nogGeenNieuweRecords') + '</div>');
  renderGoalTile();
}

export const PACE_KEY = { on: 'goal.tile.paceOn', ahead: 'goal.tile.paceAhead', behind: 'goal.tile.paceBehind', wait: 'goal.tile.paceWait' };

export function renderGoalTile() {
  const el = $('#goalTile');
  if (!el) return;
  const comp = goalView?.outcome?.composition, goals = goalView?.strengths || [], board = goalView?.board;
  if (!comp && !goals.length) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.classList.remove('hidden');
  const pace = comp ? board?.weight : board?.strength;
  const paceCls = pace?.state === 'behind' ? 'down' : pace?.state === 'on' || pace?.state === 'ahead' ? 'up' : 'muted';
  const lines = [];
  if (comp) lines.push(t('goal.tile.weight', { weight: goalSigned(comp.weightDeltaKg), date: fmtDate(comp.endDate) }));
  if (comp?.muscleDeltaKg > 0) lines.push(t('goal.tile.muscle', { muscle: goalNum(comp.muscleDeltaKg) }));
  for (const g of goals) lines.push(t('goal.tile.strength', { name: g.label || g.name, pct: goalNum(g.pct, 0), date: fmtDate(g.endDate) }));
  const food = board?.food || { state: 'none' };
  const note = food.state === 'notarget' ? t('goal.tile.noTarget')
    : food.state === 'over' ? t('goal.tile.over', { over: goalInt(food.over) })
    : food.state === 'protein' ? t('goal.tile.protein', { g: goalInt(food.protein), target: goalInt(food.proteinTarget) })
    : food.state === 'on' ? t('goal.tile.on', { left: goalInt(food.left) })
    : t('goal.tile.none');
  const bar = (have, target, warn) => !(target > 0) ? '' : `<div class="ht"><div class="hf${warn ? ' over' : ''}" style="width:${Math.max(4, Math.min(100, Math.round(((have || 0) / target) * 100)))}%"></div></div>`;
  const intakeSvg = goalSpark(board?.spark);
  const svg = intakeSvg || (board?.weightSpark?.length > 1 ? spark(board.weightSpark, { w: 168, h: 48 }) : '');
  const legend = intakeSvg
    ? `<span class="lg"><i style="background:var(--a)"></i>${esc(t('goal.legend.intake'))}</span> <span class="lg"><i style="background:var(--b)"></i>${esc(t('goal.legend.target'))}</span> <span class="lg"><i style="background:var(--need)"></i>${esc(t('goal.legend.maintenance'))}</span> <span class="lg"><i style="background:var(--base)"></i>${esc(t('goal.legend.bmr'))}</span>`
    : (svg ? `<span class="lg"><i style="background:var(--a)"></i>${esc(t('goal.legend.weight'))}</span>` : '');
  el.innerHTML = `<div class="goal-home">
      <div>
        <div class="row between wrap gap"><div class="eyebrow" style="margin:0">${esc(t('goal.tile.title'))}</div>
          <button type="button" class="btn small ghost" id="goalTileOpen">${esc(t('goal.tile.open'))}</button></div>
        <div class="mid ${paceCls}">${esc(t(PACE_KEY[pace?.state] || 'goal.tile.paceWait'))}</div>
        <div class="small">${lines.map((x) => esc(x)).join(' · ')}</div>
        <p class="small" style="margin:.45rem 0 0">${esc(note)}</p>
      </div>
      <div>
        ${svg ? `<div class="goal-spark" id="goalSparkHost">${svg}<div class="legend small">${legend}</div></div>` : ''}
        <div class="goal-bars">
          <div class="gbar"><span>${esc(t('goal.tile.kcal', { have: goalInt(food.intake), target: goalInt(food.target) }))}</span>${bar(food.intake, food.target, food.state === 'over')}</div>
          <div class="gbar"><span>${esc(t('goal.tile.prot', { have: goalInt(food.protein), target: goalInt(food.proteinTarget) }))}</span>${bar(food.protein, food.proteinTarget, food.state === 'protein')}</div>
        </div>
      </div>
    </div>`;
  $('#goalTileOpen')?.addEventListener('click', () => document.querySelector('.tab[data-tab=goal]').click());
  if (intakeSvg) bindIntakeSpark($('#goalSparkHost'), board?.spark);
}
