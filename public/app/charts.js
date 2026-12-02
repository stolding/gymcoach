// GymCoach — Grafieken als eigen SVG: lijn-, staaf- en combinatiegrafiek en de legenda.
// Deel van de app in de browser; public/app.js start alles.
import { t } from '../i18n.js';
import { axisUnit, esc, fmtDate, fmtTick } from './core.js';

// Lijngrafiek (SVG) met een of meer reeksen, as-labels en tooltip.
export function lineChart(el, series, { yLabel = '', fromZero = false, yUnit, marks = [], onPick, bands = null, shades = null, tipNote = null, zoneColor = null, spanDates = false, ySpan = null, onZoom = null, yFixed = null } = {}) {
  const pts = series.flatMap((s) => s.points);
  if (pts.length < 1) { el.innerHTML = '<div class="empty">' + t('app.nogGeenData') + '</div>'; return; }
  // eenheid op de y-as: expliciet, of de gemeenschappelijke eenheid van alle reeksen
  const units = [...new Set(series.map((s) => s.unit || ''))];
  const unit = axisUnit(yUnit ?? (units.length === 1 ? units[0] : ''));
  const xs = [...new Set(pts.map((p) => p.x))].sort();
  // activiteiten krijgen een eigen strook tussen de grafiek en de datums
  const inMarks = xs.length > 1 ? marks.filter((m) => m.x >= xs[0] && m.x <= xs[xs.length - 1]) : [];
  const perDay = {}; for (const m of inMarks) perDay[m.x] = (perDay[m.x] || 0) + 1;
  const stackMax = Math.max(0, ...Object.values(perDay));
  const STRIP = stackMax ? 6 + stackMax * 6 : 0;
  const W = el.clientWidth || 600, H = el.clientHeight || 220, R = 12, T = 10, B = 26 + STRIP;
  let L = 40;
  const ys = pts.map((p) => p.y).concat((shades || []).flatMap((s) => [s.y0, s.y1]).filter((n) => Number.isFinite(n)));
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (lo === hi) { lo -= 1; hi += 1; }
  // krachtdoel: de as dekt het hele doel, zodat een kleine dip klein blijft
  if (Array.isArray(ySpan) && ySpan.length === 2 && ySpan.every((n) => Number.isFinite(n))) {
    lo = Math.min(lo, ySpan[0], ySpan[1]);
    hi = Math.max(hi, ySpan[0], ySpan[1]);
    const mid = (ySpan[0] + ySpan[1]) / 2;
    const minSpan = Math.max(Math.abs(ySpan[1] - ySpan[0]), Math.abs(mid) * 0.12, 8);
    if (hi - lo < minSpan) { const extra = (minSpan - (hi - lo)) / 2; lo -= extra; hi += extra; }
  }
  // met richtwaarden: bereik iets oprekken tot de dichtstbijzijnde grens, zodat je ziet waar je zit
  if (bands?.length) {
    const span = Math.max(hi - lo, Math.abs(hi) * 0.05);
    const edges = bands.flatMap((b) => [b.from, b.to]).filter(Number.isFinite);
    const below = edges.filter((e) => e < lo).sort((a, b) => b - a)[0];
    const above = edges.filter((e) => e > hi).sort((a, b) => a - b)[0];
    if (below != null && lo - below <= span * 1.5) lo = below - span * 0.15;
    if (above != null && above - hi <= span * 1.5) hi = above + span * 0.15;
  }
  const pad = (hi - lo) * 0.1; lo -= pad; hi += pad;
  if (fromZero) { lo = 0; hi = Math.max(hi, 2); }
  // vaste as (zoals de gezondheidsscore 0–10), zonder extra ruimte
  if (Array.isArray(yFixed) && yFixed.length === 2) { lo = Math.min(yFixed[0], lo + pad); hi = Math.max(yFixed[1], hi - pad); }
  // datums op een echte tijdas (gaten in de metingen blijven zichtbaar); anders gelijk verdeeld
  const isDate = xs.every((x) => /^\d{4}-\d{2}-\d{2}$/.test(x));
  const tOf = (x) => new Date(x + 'T12:00:00').getTime();
  const t0 = isDate ? tOf(xs[0]) : 0, t1 = isDate ? tOf(xs[xs.length - 1]) : 1;
  const X = (x) => L + (xs.length === 1 ? (W - L - R) / 2 : (isDate ? (tOf(x) - t0) / (t1 - t0) : xs.indexOf(x) / (xs.length - 1)) * (W - L - R));
  const Y = (y) => T + (1 - (y - lo) / (hi - lo)) * (H - T - B);
  let g = '';
  const dec = yFixed ? (Number.isInteger((hi - lo) / 4) ? 0 : 1) : hi - lo < 1 ? 2 : hi - lo < 10 ? 1 : 0;
  L = Math.max(40, Math.max(fmtTick(lo, dec, unit).length, fmtTick(hi, dec, unit).length) * 6.4 + 12);
  // richtwaarden als lichte achtergrondbanden (alleen het deel binnen het zichtbare bereik)
  for (const b of bands || []) {
    const top = Math.min(hi, b.to), bot = Math.max(lo, b.from);
    if (top <= bot) continue;
    g += `<rect class="band ${b.cls}" x="${L}" width="${W - R - L}" y="${Y(top)}" height="${Y(bot) - Y(top)}"/>`;
  }
  g += shadeRects(shades, X, T, H - B, L, W - R);
  for (let i = 0; i <= 4; i++) {
    const v = lo + ((hi - lo) * i) / 4;
    g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${esc(fmtTick(v, dec, unit))}</text>`;
  }
  const step = Math.ceil(xs.length / 6);
  // over meerdere jaren: maand + jaar tonen (bijv. mrt '24), anders maand-dag
  const multiYear = /^\d{4}-/.test(xs[0]) && String(xs[0]).slice(0, 4) !== String(xs[xs.length - 1]).slice(0, 4);
  const MND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  const xl = (x) => multiYear ? `${MND[+String(x).slice(5, 7) - 1]} '${String(x).slice(2, 4)}` : String(x).slice(5);
  const spanLab = (iso, long) => {
    const month = MND[Math.max(0, +String(iso).slice(5, 7) - 1)] || '';
    return long ? `${month} ${String(iso).slice(0, 4)}` : `${+String(iso).slice(8, 10)} ${month}`;
  };
  if (spanDates && isDate && xs.length > 1 && t1 > t0) {
    const a = xs[0], b = xs[xs.length - 1];
    const long = a.slice(0, 4) !== b.slice(0, 4) || (t1 - t0) > 366 * 864e5;
    const ticks = [{ x: a, anchor: 'start' }];
    if (W - L > 260) {
      const mid = new Date(t0 + (t1 - t0) / 2);
      const iso = `${mid.getFullYear()}-${String(mid.getMonth() + 1).padStart(2, '0')}-${String(mid.getDate()).padStart(2, '0')}`;
      if (iso > a && iso < b) ticks.push({ x: iso, anchor: 'middle' });
    }
    ticks.push({ x: b, anchor: 'end' });
    for (const m of ticks) g += `<text x="${X(m.x)}" y="${H - 6}" text-anchor="${m.anchor}">${esc(spanLab(m.x, long))}</text>`;
  } else if (isDate && xs.length > 1) {
    for (let k = 0; k <= 5; k++) {
      const d = new Date(t0 + ((t1 - t0) * k) / 5).toISOString().slice(0, 10);
      g += `<text x="${L + ((W - L - R) * k) / 5}" y="${H - 6}" text-anchor="${k === 0 ? 'start' : k === 5 ? 'end' : 'middle'}">${esc(xl(d))}</text>`;
    }
  } else xs.forEach((x, i) => { if ((i % step === 0 && i <= xs.length - step / 2) || i === xs.length - 1) g += `<text x="${X(x)}" y="${H - 6}" text-anchor="middle">${esc(xl(x))}</text>`; });
  // overlay: trainingsdagen als lichte verticale balkjes (alleen op een tijdas)
  const markDays = isDate && xs.length > 1 ? marks.filter((m) => m.x >= xs[0] && m.x <= xs[xs.length - 1]) : [];
  const dayW = Math.max(2, Math.min(10, (W - L - R) / ((t1 - t0) / 864e5 || 1)));
  // streepjes onderaan op één lijn; alleen bij meerdere activiteiten op dezelfde dag gestapeld
  const stack = {};
  for (const m of markDays) {
    const st = m.color ? ` style="fill:${m.color}"` : '';
    const n = (stack[m.x] = (stack[m.x] ?? -1) + 1);
    // in een eigen strook onder de grafiek: geen kleurvlak over de richtwaarden (goed / let op / niet goed) heen
    g += `<rect class="tmark-tick"${st} x="${X(m.x) - dayW / 2}" y="${H - B + 5 + n * 6}" width="${dayW}" height="5" rx="1"/>`;
  }
  for (const s of series) {
    const st = s.color ? ` style="stroke:${s.color}${s.dash ? ';stroke-dasharray:4 3;stroke-width:1.6;opacity:.9' : ''}"` : '';
    if (!s.dotsOnly) g += `<polyline class="${s.cls || 'la'}"${st} points="${s.points.map((q) => `${X(q.x)},${Y(q.y)}`).join(' ')}"/>`;
    if (!s.noDots && (s.dotsOnly || ((s.cls === 'la' || s.color) && !s.dash)) && xs.length <= 120) s.points.forEach((q) => { g += `<circle class="pt"${s.color ? ` style="fill:${s.color}"` : ''} cx="${X(q.x)}" cy="${Y(q.y)}" r="${s.color ? 2.4 : 3}"/>`; });
  }
  // hulplijn en markeringen voor de muis: onzichtbaar tot je over de grafiek beweegt
  g += `<line class="guide" visibility="hidden" y1="${T}" y2="${H - B}" x1="0" x2="0"/>` + series.map((s, i) => `<circle class="hl ${s.cls || 'la'}" visibility="hidden"${s.color ? ` style="stroke:${s.color}"` : ''} data-i="${i}" r="5" cx="0" cy="0"/>`).join('');
  el.innerHTML = `<div class="chartbox"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(yLabel)}">${g}</svg><div class="ctip hidden"></div></div>`;

  // hover/tap: dichtstbijzijnde meetpunt tonen
  const hoverXs = [...new Set([...xs, ...markDays.map((m) => m.x)])];
  const svg = el.querySelector('svg'), tip = el.querySelector('.ctip'), guide = el.querySelector('.guide'), hls = el.querySelectorAll('.hl');
  let zooming = false;
  const show = (ev) => {
    if (zooming) return;
    const r = svg.getBoundingClientRect();
    const mx = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) * (W / r.width);
    let best = xs[0], bd = Infinity;
    for (const x of hoverXs) { const d = Math.abs(X(x) - mx); if (d < bd) { bd = d; best = x; } }
    const cx = X(best);
    guide.setAttribute('x1', cx); guide.setAttribute('x2', cx); guide.setAttribute('visibility', 'visible');
    let rows = '', topY = H;
    series.forEach((s, i) => {
      const q = s.points.find((p) => p.x === best);
      const c = hls[i];
      if (!q) { c.setAttribute('visibility', 'hidden'); return; }
      c.setAttribute('cx', cx); c.setAttribute('cy', Y(q.y)); c.setAttribute('visibility', 'visible'); topY = Math.min(topY, Y(q.y));
      const dot = s.cls === 'lb' ? 'b' : s.cls === 'lc' ? 'c' : s.cls === 'ld' ? 'd' : 'a';
      rows += `<div class="trow"><span class="dot ${dot}"${s.color ? ` style="background:${s.color}"` : ''}></span>${esc(s.label || yLabel || 'Waarde')}: <b>${q.y}${s.unit ? ' ' + esc(s.unit) : ''}</b>${q.note ? ` <span class="muted">${esc(q.note)}</span>` : ''}</div>`;
      if (Array.isArray(q.detail)) rows += q.detail.map((line) => `<div class="trow sub">${esc(line)}</div>`).join('');
    });
    const tr = markDays.filter((m) => m.x === best);
    if (tr.length) rows += tr.map((m) => `<div class="trow"><span class="dot tm"${m.color ? ` style="background:${m.color}"` : ''}></span>${m.color ? '' : t('app.getraind')}<b>${esc(m.label)}</b></div>`).join('');
    tip.dataset.x = best;
    // gekleurde lijn bovenaan: de band (goed/let op/niet goed) of zone waar de waarde van de eerste reeks in valt
    const q0 = series[0]?.points.find((p) => p.x === best);
    const zc = q0 ? (zoneColor ? zoneColor(q0.y) : BAND_COLORS[bandOf(bands, q0.y)]) : null;
    tip.classList.toggle('zoned', !!zc); if (zc) tip.style.setProperty('--zc', zc); else tip.style.removeProperty('--zc');
    const note = tipNote ? tipNote(best) : '';
    tip.classList.toggle('kcal', !!note);
    tip.innerHTML = `<div class="tdate">${esc(fmtDate(best))}</div>${rows}${note}${tr.length && onPick ? '<div class="small muted">' + t('app.klikVoorDetails') + '</div>' : ''}`;
    tip.classList.remove('hidden');
    const px = (cx / W) * r.width, py = (topY / H) * r.height;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    // nooit over de trainingsstreepjes en de x-as: de popup blijft boven de onderkant van het grafiekvlak
    const plotBottom = ((H - B) / H) * r.height - 4;
    let left = px - tw / 2, top = py - th - 12;
    if (top < 0) {
      // geen ruimte boven het punt: naast de hulplijn, verticaal rond het punt
      top = py - th / 2;
      left = px + 14 + tw <= r.width ? px + 14 : px - tw - 14;
    }
    top = Math.min(top, plotBottom - th);
    tip.style.left = Math.min(Math.max(left, 0), r.width - tw) + 'px';
    tip.style.top = top + 'px';
  };
  const hide = () => { tip.classList.add('hidden'); guide.setAttribute('visibility', 'hidden'); hls.forEach((c) => c.setAttribute('visibility', 'hidden')); };
  svg.addEventListener('mousemove', show); svg.addEventListener('mouseleave', hide);
  if (onPick && markDays.length) {
    svg.style.cursor = 'pointer';
    svg.addEventListener('click', (ev) => { show(ev); const d = tip.dataset.x; if (d && markDays.some((m) => m.x === d)) onPick(d); });
  }
  svg.addEventListener('touchstart', show, { passive: true }); svg.addEventListener('touchmove', show, { passive: true });
  if (onZoom && isDate && xs.length > 1 && t1 > t0) {
    svg.style.cursor = 'crosshair';
    svg.style.touchAction = 'none';
    const sel = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    sel.style.pointerEvents = 'none';
    sel.setAttribute('class', 'zoom-sel');
    sel.setAttribute('visibility', 'hidden');
    svg.appendChild(sel);
    let drag = null;
    let suppressClick = false;
    const at = (ev) => {
      const r = svg.getBoundingClientRect();
      const p = ev.touches ? ev.touches[0] : ev;
      return { x: (p.clientX - r.left) * (W / r.width), y: (p.clientY - r.top) * (H / r.height) };
    };
    const dateAt = (sx) => {
      const f = Math.min(1, Math.max(0, (sx - L) / (W - L - R)));
      const d = new Date(t0 + f * (t1 - t0));
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    svg.addEventListener('click', (ev) => {
      if (!suppressClick) return;
      suppressClick = false;
      ev.stopImmediatePropagation();
      ev.preventDefault();
    }, true);
    svg.addEventListener('dblclick', (ev) => { ev.preventDefault(); onZoom(null, null); });
    svg.addEventListener('pointerdown', (ev) => {
      if (ev.button != null && ev.button !== 0) return;
      const p = at(ev);
      if (p.x < L || p.x > W - R || p.y < T || p.y > H - B) return;
      drag = { ...p, moved: false };
      try { svg.setPointerCapture(ev.pointerId); } catch { /* de sleep volgt de muis ook zonder capture */ }
    });
    svg.addEventListener('pointermove', (ev) => {
      if (!drag) return;
      const p = at(ev);
      if (Math.hypot(p.x - drag.x, p.y - drag.y) > 5) drag.moved = true;
      if (!drag.moved) return;
      ev.preventDefault();
      zooming = true;
      hide();
      const x = Math.max(L, Math.min(drag.x, p.x, W - R));
      const x2 = Math.min(W - R, Math.max(drag.x, p.x, L));
      const y = Math.max(T, Math.min(drag.y, p.y, H - B));
      const y2 = Math.min(H - B, Math.max(drag.y, p.y, T));
      sel.setAttribute('x', x); sel.setAttribute('y', y);
      sel.setAttribute('width', Math.max(0, x2 - x)); sel.setAttribute('height', Math.max(0, y2 - y));
      sel.setAttribute('visibility', 'visible');
    });
    const endDrag = (ev) => {
      if (!drag) return;
      const moved = drag.moved;
      const startX = drag.x;
      drag = null;
      zooming = false;
      sel.setAttribute('visibility', 'hidden');
      if (!moved) return;
      suppressClick = true;
      const a = dateAt(startX), b = dateAt(at(ev).x);
      const from = a < b ? a : b, to = a < b ? b : a;
      if (from !== to) onZoom(from, to);
    };
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', () => { drag = null; zooming = false; sel.setAttribute('visibility', 'hidden'); });
  }
}

// Staafgrafiek (SVG) voor een reeks waarden.
export function barChart(el, items, { unit = '' } = {}) {
  if (!items.length) { el.innerHTML = '<div class="empty">' + t('app.nogGeenData') + '</div>'; return; }
  const W = el.clientWidth || 600, H = el.clientHeight || 200, R = 10, T = 10, B = 26;
  const raw = Math.max(...items.map((i) => i.y), 1);
  const L = Math.max(44, fmtTick(raw, 0, unit).length * 6.4 + 12);
  // ronde asstappen (1, 2, 2,5 of 5 × 10^n)
  let ticks, hi;
  if (raw <= 6) { ticks = Math.ceil(raw); hi = ticks; }
  else {
    const mag = 10 ** Math.floor(Math.log10(raw / 4));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((st) => raw / st <= 5);
    ticks = Math.ceil(raw / step); hi = ticks * step;
  }
  const bw = (W - L - R) / items.length;
  let g = '';
  for (let i = 0; i <= ticks; i++) {
    const v = (hi * i) / ticks, y = T + (1 - v / hi) * (H - T - B);
    g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text x="${L - 6}" y="${y + 4}" text-anchor="end">${esc(fmtTick(Math.round(v), 0, unit))}</text>`;
  }
  items.forEach((it, i) => {
    const h = (it.y / hi) * (H - T - B), x = L + i * bw;
    g += `<rect class="bar" x="${x + bw * 0.15}" y="${H - B - h}" width="${bw * 0.7}" height="${h}" rx="3"><title>${esc(it.x)}: ${esc(fmtTick(it.y, 0, unit))}</title></rect>`;
    if (i % Math.ceil(items.length / 8) === 0) g += `<text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${esc(it.x.slice(5))}</text>`;
  });
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${g}</svg>`;
}
// Achtergrond van het tekort: de hele kolom van die dag, niet alleen het vlak tussen twee lijnen.
// Achtergrondvlakken per dag; nooit buiten het grafiekvlak (left–right).
function shadeRects(shades, X, top, bottom, left = -Infinity, right = Infinity) {
  const rows = (shades || []).filter((s) => s.x);
  rows.sort((a, b) => String(a.x).localeCompare(String(b.x)));
  let out = '';
  for (let i = 0; i < rows.length; i++) {
    const s = rows[i];
    if (!s.cls) continue;
    const x = X(s.x);
    const prev = i > 0 ? X(rows[i - 1].x) : null;
    const next = i < rows.length - 1 ? X(rows[i + 1].x) : null;
    const halfL = prev == null ? (next == null ? 6 : (next - x) / 2) : (x - prev) / 2;
    const halfR = next == null ? (prev == null ? 6 : (x - prev) / 2) : (next - x) / 2;
    const x0 = Math.max(left, x - halfL), x1 = Math.min(right, x + halfR);
    if (x1 <= x0) continue;
    out += `<rect class="kcal-gap ${s.cls}" x="${x0}" y="${top}" width="${Math.max(1, x1 - x0)}" height="${Math.max(1, bottom - top)}"/>`;
  }
  return out;
}

// Kleur van de lijn boven een tegel: dezelfde kleuren als de achtergrondbanden in de grafieken.
export const BAND_COLORS = {
  ok: '#4cc26a', warn: '#e5b84b', bad: '#ff6b6b',
  ffmi1: '#8aa0c8', ffmi2: '#e5b84b', ffmi3: '#7dcea0', ffmi4: '#2f9e55', ffmi5: '#c77dff',
  vo2low: '#8aa0c8', vo2avg: '#e5b84b', vo2good: '#2f9e55',
  pwvok: '#2f9e55', pwvmid: '#e5b84b', pwvhigh: '#ff6b6b',
};
// In welke band (ok/warn/bad) valt waarde v?
export const bandOf = (bands, v) => (bands && v != null ? bands.find((b) => v >= b.from && v < b.to)?.cls || null : null);

// staafjes (eventueel gestapeld) met optioneel een lijn op een tweede as en een doellijn
export function comboChart(el, { x, stacks = [], barUnit = '', line = null, goal = null, colorOf = null, label = '', xLabel = null, yearMarks = false, tipLabel = null }) {
  if (!x.length || (!stacks.some((s) => s.values.some((v) => v > 0)) && !line?.points.length)) { el.innerHTML = '<div class="empty">' + t('app.nogGeenData') + '</div>'; return; }
  const W = el.clientWidth || 600, H = el.clientHeight || 200, T = 10, B = 24;
  const tot = x.map((_, i) => stacks.reduce((t, s) => t + (s.values[i] || 0), 0));
  const raw = Math.max(1, ...tot, goal?.value || 0);
  const mag = 10 ** Math.floor(Math.log10(raw / 4)), st = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => raw / v <= 5) || raw;
  const ticks = Math.ceil(raw / st), hi = ticks * st;
  const L = Math.max(40, fmtTick(hi, 0, barUnit).length * 6.4 + 10);
  let lp = null;
  if (line?.points.length) { const v = line.points.map((p) => p.y); let a = Math.min(...v), b = Math.max(...v); if (a === b) { a -= 1; b += 1; } const pad = (b - a) * 0.15; lp = { lo: a - pad, hi: b + pad }; }
  const R = lp ? Math.max(40, fmtTick(lp.hi, 1, line.unit).length * 6.4 + 10) : 10;
  const bw = (W - L - R) / x.length, Y = (v) => T + (1 - v / hi) * (H - T - B);
  let g = '';
  for (let i = 0; i <= ticks; i++) { const v = i * st; g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${esc(fmtTick(v, 0, barUnit))}</text>`; }
  if (lp) for (let i = 0; i <= 3; i++) { const v = lp.lo + ((lp.hi - lp.lo) * i) / 3, y = T + (1 - i / 3) * (H - T - B); g += `<text x="${W - R + 6}" y="${y + 4}" style="fill:${line.color}">${esc(fmtTick(v, lp.hi - lp.lo < 10 ? 1 : 0, line.unit))}</text>`; }
  x.forEach((xx, i) => {
    let base = 0; const tip = [`${tipLabel ? tipLabel(xx) : fmtDate(xx)}`];
    stacks.forEach((s) => {
      const v = s.values[i] || 0; if (!v) return;
      const c = colorOf ? colorOf(v, i) : s.color;
      g += `<rect x="${L + i * bw + bw * 0.15}" y="${Y(base + v)}" width="${Math.max(1, bw * 0.7)}" height="${Y(base) - Y(base + v)}" fill="${c}" opacity=".85"${stacks.length === 1 ? ' rx="2"' : ''}/>`;
      base += v; tip.push(`${s.label}: ${fmtTick(v, v % 1 ? 1 : 0, barUnit)}`);
    });
    const lpt = line?.points.find((p) => p.x === xx); if (lpt) tip.push(`${line.label}: ${fmtTick(lpt.y, 1, line.unit)}`);
    g += `<rect x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}" fill="transparent"><title>${esc(tip.join('\n'))}</title></rect>`;
  });
  const lblEvery = Math.ceil(x.length / 7);
  x.forEach((xx, i) => {
    const lab = xLabel ? xLabel(xx) : (xx.slice(8, 10) + '-' + xx.slice(5, 7));
    if (yearMarks ? !lab : i % lblEvery !== 0) return;
    g += `<text x="${L + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle">${esc(lab)}</text>`;
  });
  if (goal) g += `<line x1="${L}" x2="${W - R}" y1="${Y(goal.value)}" y2="${Y(goal.value)}" stroke="var(--ok)" stroke-dasharray="5 4" stroke-width="1.5"/><text x="${W - R - 4}" y="${Y(goal.value) - 5}" text-anchor="end" style="fill:var(--ok);paint-order:stroke;stroke:var(--surface);stroke-width:4px;font-weight:600">${esc(goal.label)}</text>`;
  if (lp) {
    const Yl = (v) => T + (1 - (v - lp.lo) / (lp.hi - lp.lo)) * (H - T - B);
    const pts = line.points.filter((p) => x.includes(p.x)).map((p) => `${L + x.indexOf(p.x) * bw + bw / 2},${Yl(p.y)}`);
    g += `<polyline points="${pts.join(' ')}" fill="none" stroke="${line.color}" stroke-width="2.2"/>`;
    if (!yearMarks || pts.length <= 18) g += pts.map((p) => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="2.6" fill="${line.color}"/>`).join('');
  }
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${g}</svg>`;
}
export const legendHtml = (items) => `<div class="legend">${items.map(([c, t, line]) => `<span class="lg"><i style="background:${c}${line ? ';height:3px;border-radius:2px' : ''}"></i>${esc(t)}</span>`).join('')}</div>`;
