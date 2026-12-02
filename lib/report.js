// PDF-rapporten in één opmaak: het rapport van Voortgang (gekozen periode) en de bouwstenen die het jaaroverzicht ook gebruikt.
// Wit papier, oranje lijn bovenaan, data in blauw, status in groen/geel/rood (zelfde betekenis als in de app).
import { Pdf, textWidth } from './pdf.js';
import { tr, fmtNum, userLang } from './lang.js';
import { localeOf } from '../public/i18n.js';

export const C = {
  ink: '#1c1d20', muted: '#6b6e73', faint: '#9a9ca1', line: '#e4e2dd', fill: '#f4f3ef', paper: '#fbfaf7',
  accent: '#ff7a2e', blue: '#3b6fd8', blue2: '#9db8ef', ok: '#2f9e55', attn: '#c98a10', bad: '#d64545',
  okBg: '#e3f3e8', attnBg: '#fbf0d9', badBg: '#fbe3e3', attnInk: '#a8730c', badInk: '#c03b3b',
};
// Lijnen per spiergroep (krachtontwikkeling): blauw eerst, dan goed te onderscheiden kleuren.
export const SERIES = [C.blue, '#7a5cc7', C.ok, C.attn, '#2aa6b8', C.bad, '#c2477a', '#6b6e73'];

export const L = 36, R = 559, W = R - L, TOP = 100, BOTTOM = 806;

const day10 = (d) => String(d || '').slice(0, 10);
// Mooie bovengrens voor een as: 1, 2, 4, 5 of 10 × een macht van 10, zodat ook de helft een rond getal is.
export function niceMax(v) {
  if (!(v > 0)) return 1;
  const e = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 4, 5, 10]) if (m * e >= v) return m * e;
  return 10 * e;
}
const asDate = (iso) => new Date(`${day10(iso)}T12:00:00`);
export const num = (v, d = 0) => fmtNum(Number(v) || 0, { maximumFractionDigits: d, minimumFractionDigits: d });
export const signedPct = (v, d = 0) => `${v > 0 ? '+' : ''}${num(v, d)}%`;
const loc = () => localeOf(userLang());
// "wo 2 dec", met het jaar erbij als het niet dit jaar is ("di 9 dec 2025")
export const shortDay = (iso) => {
  const d = asDate(iso);
  const opts = { weekday: 'short', day: 'numeric', month: 'short' };
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString(loc(), opts).replace(/\./g, '');
};
// "2 dec 2026"
export const longDate = (iso) => asDate(iso).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '');
// "2 dec"
export const dayMonth = (iso) => asDate(iso).toLocaleDateString(loc(), { day: 'numeric', month: 'short' }).replace(/\./g, '');
// "9 sep – 2 dec 2026" (jaar alleen aan het eind als het gelijk is)
export function span(from, to) {
  const a = asDate(from), b = asDate(to);
  return `${a.getFullYear() === b.getFullYear() ? dayMonth(from) : longDate(from)} – ${longDate(to)}`;
}

// Breekt tekst af op woorden binnen een breedte. Delen met bold: true staan vet.
function layout(parts, size, width) {
  const words = [];
  for (const p of parts) for (const w of String(p.text).split(/\s+/).filter(Boolean)) words.push({ w, bold: !!p.bold });
  const lines = [[]];
  let x = 0;
  const space = textWidth(' ', size);
  for (const it of words) {
    const ww = textWidth(it.w, size, it.bold);
    if (x > 0 && x + space + ww > width) { lines.push([]); x = 0; }
    lines[lines.length - 1].push({ ...it, x: x ? x + space : 0 });
    x = (x ? x + space : 0) + ww;
  }
  return lines;
}

/** Een rapport over meerdere pagina's: kop, voet, onderdelen die heel blijven. */
export class Report {
  constructor({ title, period, userName = '', made = new Date() }) {
    this.pdf = new Pdf();
    this.title = title;
    this.period = period;
    this.userName = userName;
    this.made = made;
    this.head();
  }

  head() {
    const p = this.pdf;
    p.rect(0, 0, 595, 5, { fill: C.accent });
    p.text(L, 30, 'GymCoach', { size: 8.5, bold: true, color: C.accent });
    p.text(L, 54, this.title, { size: 21, bold: true, maxWidth: W - 160 });
    p.text(L, 70, this.period, { size: 9.5, color: C.muted, maxWidth: W - 160 });
    if (this.userName) p.text(R, 30, this.userName, { size: 8.5, color: C.muted, align: 'right', maxWidth: 200 });
    const made = this.made.toLocaleString(loc(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/\./g, '');
    p.text(R, 42, tr('rep.made', { date: made }), { size: 8, color: C.muted, align: 'right', maxWidth: 220 });
    this.y = TOP;
  }

  newPage() { this.pdf.addPage(); this.head(); }

  /** Ruimte voor een blok van h punten; anders een nieuwe pagina. */
  need(h) { if (this.y + h > BOTTOM) this.newPage(); }

  /** Kop van een onderdeel met nummer: "1 Samenvatting". keep = hoogte van wat er direct onder moet passen. */
  section(no, title, keep = 60) {
    const gap = this.y > TOP + 4 ? 14 : 0;
    this.need(gap + 18 + keep);
    this.y += gap;
    const p = this.pdf;
    const nw = p.text(L, this.y + 10, String(no), { size: 10, bold: true, color: C.accent });
    p.text(L + nw + 7, this.y + 10, title, { size: 12.5, bold: true, maxWidth: W - 30 });
    this.y += 20;
  }

  /** Klein kopje boven een grafiek of tabel. */
  label(x, y, text, { size = 8.5, width = W } = {}) { this.pdf.text(x, y, text, { size, bold: true, maxWidth: width }); }

  /** Tegels: [label, waarde, toelichting]; vier per rij. */
  tiles(items, cols = 4) {
    const gap = 6, tw = (W - gap * (cols - 1)) / cols, th = 46;
    const rows = Math.ceil(items.length / cols);
    this.need(rows * (th + gap));
    const p = this.pdf;
    items.forEach(([lab, val, sub], i) => {
      const x = L + (i % cols) * (tw + gap), y = this.y + Math.floor(i / cols) * (th + gap);
      p.roundRect(x, y, tw, th, 5, { fill: C.fill });
      p.text(x + 8, y + 12, String(lab).toUpperCase(), { size: 6.5, bold: true, color: C.muted, maxWidth: tw - 14 });
      p.text(x + 8, y + 29, val, { size: 14, bold: true, maxWidth: tw - 14 });
      if (sub) p.text(x + 8, y + 40, sub, { size: 7, color: C.muted, maxWidth: tw - 14 });
    });
    this.y += rows * (th + gap);
  }

  /** Alinea in gewone taal met een blauwe streep links. parts: [{ text, bold }]. */
  callout(parts, { x = L, width = W } = {}) {
    const size = 9, lh = 12.5, lines = layout(parts, size, width - 20);
    const h = lines.length * lh + 12;
    this.need(h + 4);
    const p = this.pdf;
    p.roundRect(x, this.y, width, h, 5, { fill: C.fill });
    p.rect(x, this.y, 3, h, { fill: C.blue });
    lines.forEach((ln, i) => { for (const w of ln) p.text(x + 12 + w.x, this.y + 15 + i * lh, w.w, { size, bold: w.bold }); });
    this.y += h + 4;
    return h;
  }

  /** Lopende tekst (klein, grijs). Geeft de hoogte terug. */
  note(text, { x = L, width = W, size = 7.5, color = C.muted, y = null } = {}) {
    const lines = layout([{ text }], size, width);
    const y0 = y ?? this.y;
    lines.forEach((ln, i) => this.pdf.text(x, y0 + size + i * (size + 3), ln.map((w) => w.w).join(' '), { size, color }));
    const h = lines.length * (size + 3) + 2;
    if (y == null) this.y += h;
    return h;
  }

  /** Label rechts in een tabel of kop. tone: ok, attn, bad. */
  pill(x, y, text, tone = 'ok', align = 'right') {
    const p = this.pdf, size = 6.8, w = textWidth(text, size, true) + 10;
    const x0 = align === 'right' ? x - w : x;
    const bg = { ok: C.okBg, attn: C.attnBg, bad: C.badBg }[tone] || C.fill;
    const ink = { ok: C.ok, attn: C.attnInk, bad: C.badInk }[tone] || C.muted;
    p.roundRect(x0, y - 7.5, w, 10, 5, { fill: bg });
    p.text(x0 + 5, y, text, { size, bold: true, color: ink });
    return w;
  }

  /**
   * Tabel. cols: [{ label, w, align: 'right'|'left' }]; rows: arrays met tekst of { text, color, bold, pill, tone }.
   * Een tabel die niet past, loopt door op de volgende pagina met de kop opnieuw.
   */
  table(cols, rows, { x = L, width = W, size = 8.5, rowH = 15 } = {}) {
    const p = this.pdf;
    const fixed = cols.reduce((n, c) => n + (c.w || 0), 0);
    const flex = cols.filter((c) => !c.w).length;
    const ws = cols.map((c) => c.w || (width - fixed) / Math.max(1, flex));
    const head = () => {
      let cx = x;
      cols.forEach((c, i) => {
        p.text(c.align === 'right' ? cx + ws[i] - 4 : cx + 4, this.y + 8, String(c.label || '').toUpperCase(), { size: 6.5, bold: true, color: C.muted, align: c.align === 'right' ? 'right' : 'left', maxWidth: ws[i] - 6 });
        cx += ws[i];
      });
      p.line(x, this.y + 12, x + width, this.y + 12, { color: C.ink, width: 0.8 });
      this.y += 13;
    };
    this.need(13 + rowH * Math.min(rows.length, 3));
    head();
    for (const row of rows) {
      if (this.y + rowH > BOTTOM) { this.newPage(); head(); }
      let cx = x;
      row.forEach((cell, i) => {
        const c = cols[i] || {};
        const o = cell && typeof cell === 'object' ? cell : { text: cell };
        const tx = c.align === 'right' ? cx + ws[i] - 4 : cx + 4;
        if (o.pill) this.pill(tx, this.y + 10, o.text, o.tone, c.align === 'right' ? 'right' : 'left');
        else if (o.bar != null) {
          const bw = ws[i] - 10, f = Math.max(0, Math.min(1, o.bar));
          p.roundRect(cx + 4, this.y + 5, bw, 5, 2.5, { fill: C.fill });
          if (o.band) p.rect(cx + 4 + bw * o.band[0], this.y + 3.5, bw * (o.band[1] - o.band[0]), 8, { fill: '#dcefe2' });
          if (f > 0) p.roundRect(cx + 4, this.y + 5, Math.max(5, bw * f), 5, 2.5, { fill: C.blue });
        } else if (o.text != null && o.text !== '') {
          p.text(tx, this.y + 10, o.text, { size, bold: !!o.bold, color: o.color || C.ink, align: c.align === 'right' ? 'right' : 'left', maxWidth: ws[i] - 8 });
        }
        cx += ws[i];
      });
      p.line(x, this.y + rowH - 1, x + width, this.y + rowH - 1, { color: C.line, width: 0.5 });
      this.y += rowH;
    }
  }

  /**
   * Staafgrafiek in een vak. values: getallen (of null); labels: per staaf (leeg = geen label).
   * stack: tweede waarde per staaf (lichter blauw er bovenop). greyUntil: index tot waar "nog geen gegevens" staat.
   */
  bars({ x, y, w, h, values, labels = [], color = C.blue, stack = null, unit = '', colorOf = null, greyUntil = 0, decimals = 0 }) {
    const p = this.pdf, pl = 26, pb = 11;
    const tops = values.map((v, i) => (Number(v) || 0) + (stack ? Number(stack[i]) || 0 : 0));
    const max = niceMax(Math.max(...tops, 0) * 1.05);
    const ph = h - pb, pw = w - pl, cw = pw / Math.max(1, values.length);
    if (greyUntil > 0) {
      p.rect(x + pl, y, cw * greyUntil, ph, { fill: C.fill });
      if (cw * greyUntil > 80) p.text(x + pl + (cw * greyUntil) / 2, y + ph / 2 + 3, tr('rep.noData'), { size: 7, color: C.faint, align: 'center' });
    }
    for (let k = 0; k <= 2; k++) {
      const yy = y + ph * (1 - k / 2), v = (max * k) / 2;
      p.line(x + pl, yy, x + w, yy, { color: C.line, width: 0.5 });
      const t = v >= 10000 ? `${num(v / 1000, v % 1000 ? 1 : 0)}k` : num(v, v % 1 ? 1 : 0);
      p.text(x + pl - 3, yy + 2.5, t + (k && unit ? ` ${unit}` : ''), { size: 6, color: C.muted, align: 'right' });
    }
    values.forEach((v, i) => {
      const n = Number(v) || 0;
      const bx = x + pl + i * cw + cw * 0.16, bw = Math.max(0.8, cw * 0.68);
      if (n > 0) {
        const bh = (ph * n) / max;
        p.rect(bx, y + ph - bh, bw, bh, { fill: colorOf ? colorOf(i, n) : color });
      }
      if (stack && Number(stack[i]) > 0) {
        const b1 = (ph * n) / max, b2 = (ph * Number(stack[i])) / max;
        p.rect(bx, y + ph - b1 - b2, bw, b2, { fill: C.blue2 });
      }
    });
    labels.forEach((l, i) => { if (l) p.text(x + pl + i * cw + cw / 2, y + h - 1, l, { size: 6, color: C.muted, align: 'center' }); });
  }

  /** Lijn per week met dezelfde indeling als bars: values met null voor weken zonder meting. */
  weekLine({ x, y, w, h, values, labels = [], color = C.blue, greyUntil = 0, decimals = 1 }) {
    const p = this.pdf, pl = 26, pb = 11, ph = h - pb, pw = w - pl, cw = pw / Math.max(1, values.length);
    const vals = values.map((v) => (v == null ? null : Number(v)));
    const shown = vals.filter((v) => v != null);
    if (greyUntil > 0) {
      p.rect(x + pl, y, cw * greyUntil, ph, { fill: C.fill });
      if (cw * greyUntil > 80) p.text(x + pl + (cw * greyUntil) / 2, y + ph / 2 + 3, tr('rep.noData'), { size: 7, color: C.faint, align: 'center' });
    }
    if (!shown.length) return;
    let lo = Math.min(...shown), hi = Math.max(...shown);
    const pad = Math.max((hi - lo) * 0.15, Math.abs(hi) * 0.01, 0.2);
    lo -= pad; hi += pad;
    const Y = (v) => y + ph * (1 - (v - lo) / (hi - lo));
    for (let k = 0; k <= 2; k++) {
      const yy = y + ph * (1 - k / 2);
      p.line(x + pl, yy, x + w, yy, { color: C.line, width: 0.5 });
      p.text(x + pl - 3, yy + 2.5, num(lo + ((hi - lo) * k) / 2, decimals), { size: 6, color: C.muted, align: 'right' });
    }
    let prev = null;
    vals.forEach((v, i) => {
      if (v == null) return;
      const cx = x + pl + i * cw + cw / 2;
      if (prev) p.line(prev[0], prev[1], cx, Y(v), { color, width: 1.3 });
      p.roundRect(cx - 1.5, Y(v) - 1.5, 3, 3, 1.5, { fill: color });
      prev = [cx, Y(v)];
    });
    labels.forEach((l, i) => { if (l) p.text(x + pl + i * cw + cw / 2, y + h - 1, l, { size: 6, color: C.muted, align: 'center' }); });
  }

  /** Lijngrafiek: series [{ points: [{x: datum, y}], color }]; ref: stippellijn (bijv. 100). */
  linesChart({ x, y, w, h, series, ref = null, greyFrom = null, dots = false, decimals = 0 }) {
    const p = this.pdf, pl = 26, pb = 11, ph = h - pb, pw = w - pl;
    const all = series.flatMap((s) => s.points);
    if (!all.length) { p.text(x + pl, y + ph / 2, tr('rep.noData'), { size: 8, color: C.muted }); return; }
    const t = (d) => asDate(d).getTime();
    const t0 = greyFrom ? t(greyFrom) : Math.min(...all.map((q) => t(q.x)));
    const t1 = Math.max(...all.map((q) => t(q.x)), t0 + 864e5);
    let lo = Math.min(...all.map((q) => q.y), ref ?? Infinity), hi = Math.max(...all.map((q) => q.y), ref ?? -Infinity);
    const pad = Math.max((hi - lo) * 0.12, Math.abs(hi) * 0.01, 0.5);
    lo -= pad; hi += pad;
    const X = (d) => x + pl + (pw * (t(d) - t0)) / (t1 - t0);
    const Y = (v) => y + ph * (1 - (v - lo) / (hi - lo));
    for (let k = 0; k <= 2; k++) {
      const yy = y + ph * (1 - k / 2), v = lo + ((hi - lo) * k) / 2;
      p.line(x + pl, yy, x + w, yy, { color: C.line, width: 0.5 });
      p.text(x + pl - 3, yy + 2.5, num(v, decimals), { size: 6, color: C.muted, align: 'right' });
    }
    if (ref != null) {
      for (let xx = x + pl; xx < x + w; xx += 5) p.line(xx, Y(ref), Math.min(xx + 3, x + w), Y(ref), { color: C.ink, width: 0.6 });
    }
    for (const s of series) {
      const pts = s.points.filter((q) => q.y != null).sort((a, b) => t(a.x) - t(b.x));
      for (let i = 1; i < pts.length; i++) p.line(X(pts[i - 1].x), Y(pts[i - 1].y), X(pts[i].x), Y(pts[i].y), { color: s.color, width: 1.3 });
      if (dots || pts.length === 1) for (const q of pts) p.roundRect(X(q.x) - 1.6, Y(q.y) - 1.6, 3.2, 3.2, 1.6, { fill: s.color });
    }
    const ticks = 4;
    for (let k = 0; k <= ticks; k++) {
      const tt = t0 + ((t1 - t0) * k) / ticks;
      const iso = new Date(tt).toISOString().slice(0, 10);
      p.text(x + pl + (pw * k) / ticks, y + h - 1, dayMonth(iso), { size: 6, color: C.muted, align: k === 0 ? 'left' : k === ticks ? 'right' : 'center' });
    }
  }

  /** Legenda met gekleurde vakjes, afgebroken over regels. items: [{ color, text, after, afterColor }]. Geeft de hoogte. */
  legend(items, { x = L, width = W, y = null } = {}) {
    const p = this.pdf, size = 7.5;
    let cx = x, cy = (y ?? this.y) + 8;
    for (const it of items) {
      const w = 11 + textWidth(it.text, size) + (it.after ? textWidth(` ${it.after}`, size, true) : 0) + 10;
      if (cx > x && cx + w > x + width) { cx = x; cy += 11; }
      p.roundRect(cx, cy - 6.5, 7, 7, 1.5, { fill: it.color });
      const tw = p.text(cx + 10, cy, it.text, { size, color: C.muted });
      if (it.after) p.text(cx + 10 + tw + 3, cy, it.after, { size, bold: true, color: it.afterColor || C.ink });
      cx += w;
    }
    const h = cy - (y ?? this.y) + 4;
    if (y == null) this.y += h;
    return h;
  }

  /** Voettekst op elke pagina met "n / totaal". */
  finish() {
    const total = this.pdf.pages.length;
    this.pdf.pages.forEach((page, i) => {
      this.pdf.cur = page;
      this.pdf.line(L, 816, R, 816, { color: C.line, width: 0.5 });
      this.pdf.text(L, 826, `GymCoach · ${this.title} · ${this.period}`, { size: 7, color: C.faint, maxWidth: W - 60 });
      this.pdf.text(R, 826, `${i + 1} / ${total}`, { size: 7, color: C.faint, align: 'right' });
    });
    return this.pdf.toBuffer({ title: `${this.title} · ${this.period}` });
  }
}

// ---------- rapport Voortgang ----------

const mondayIso = (iso) => {
  const d = asDate(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const addDays = (iso, n) => { const d = asDate(iso); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const isoWeekNo = (iso) => {
  const d = asDate(iso);
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
};

/** Trainingen, volume en minuten per week (of per maand bij meer dan 30 weken) tussen from en to. */
export function periodBuckets(workouts, from, to) {
  const start = mondayIso(from);
  const weeks = [];
  for (let m = start; m <= to; m = addDays(m, 7)) weeks.push(m);
  const byMonth = weeks.length > 30;
  const keyOf = (iso) => (byMonth ? day10(iso).slice(0, 7) : mondayIso(iso));
  const keys = byMonth ? [...new Set(weeks.map((w) => w.slice(0, 7)))] : weeks;
  const map = new Map(keys.map((k) => [k, { key: k, sessions: 0, volume: 0, minutes: 0 }]));
  for (const w of workouts || []) {
    const d = day10(w.date);
    if (!d || d < from || d > to) continue;
    const b = map.get(keyOf(d));
    if (!b) continue;
    b.sessions += 1;
    b.volume += Number(w.volume) || 0;
    b.minutes += Math.round((Number(w.duration_secs) || 0) / 60);
  }
  const list = [...map.values()];
  const step = Math.max(1, Math.ceil(list.length / 7));
  const labels = list.map((b, i) => (i % step ? '' : byMonth
    ? asDate(`${b.key}-15`).toLocaleDateString(loc(), { month: 'short' }).replace(/\./g, '')
    : `w${isoWeekNo(b.key)}`));
  return { byMonth, list, labels };
}

// Zin over duwen/trekken en boven/onder, of null als het in balans is.
export function balanceText(b) {
  const out = [];
  const push = Number(b?.push) || 0, pull = Number(b?.pull) || 0, up = Number(b?.upper) || 0, low = Number(b?.lower) || 0;
  const advice = [];
  if (push && pull) {
    const r = pull / push;
    if (r >= 1.3) { out.push(tr('rep.bal.pullMore', { r: num(r, 1) })); advice.push(tr('rep.bal.addPush')); }
    else if (r <= 0.77) { out.push(tr('rep.bal.pushMore', { r: num(1 / r, 1) })); advice.push(tr('rep.bal.addPull')); }
  }
  if (up + low > 0) {
    const share = low / (up + low);
    if (share < 0.3) { out.push(tr('rep.bal.legsLow', { low, total: up + low })); advice.push(tr('rep.bal.addLegs')); }
    else if (share > 0.6) { out.push(tr('rep.bal.upperLow', { up, total: up + low })); advice.push(tr('rep.bal.addUpper')); }
  }
  if (!out.length) return push || pull || up || low ? tr('rep.bal.ok') : null;
  const first = out.join(tr('rep.bal.and'));
  return `${first.charAt(0).toUpperCase()}${first.slice(1)}. ${tr('rep.bal.advice', { list: advice.join(tr('rep.bal.or')) })}`;
}

function setsTone(v) {
  if (v > 12) return ['attn', tr('rep.sets.many')];
  if (v >= 6) return ['ok', tr('rep.sets.ok')];
  if (v >= 3) return ['attn', tr('rep.sets.low')];
  return ['bad', tr('rep.sets.veryLow')];
}

/**
 * Rapport van Voortgang over de gekozen periode.
 * stats: engine.stats; extra: insights.statsExtra; analysis: insights.analysis;
 * workouts: Gym Monster-trainingen ({ training_id, date, title, duration_secs, calories, volume });
 * detail: { [id]: aantal oefeningen }; health: workoutHealth; settings voor het weekdoel.
 */
export function reviewReport({ stats = {}, extra = {}, analysis = {}, workouts = [], detail = {}, health = {}, settings = {}, from, to, days = null, userName = '', made = new Date() } = {}) {
  const t = stats.totals || {}, x = stats.extra || {};
  const end = to || new Date().toISOString().slice(0, 10);
  const firstDate = day10([...workouts].map((w) => day10(w.date)).filter(Boolean).sort()[0]);
  const start = from && from !== '0000' ? from : (firstDate || end);
  const weeksTxt = days && days > 0 && days % 7 === 0 ? `${tr('rep.lastWeeks', { n: days / 7 })} · ` : (!from || from === '0000' ? `${tr('pk.all')} · ` : '');
  const rep = new Report({ title: tr('ui.tabs.voortgang'), period: weeksTxt + span(start, end), userName, made });
  const p = rep.pdf;
  const target = Math.min(5, Math.max(2, Number(settings.daysPerWeek) || 3));
  const inRange = (w) => { const d = day10(w.date); return d && d >= start && d <= end; };
  const own = workouts.filter(inRange).sort((a, b) => day10(b.date).localeCompare(day10(a.date)) || Number(b.training_id) - Number(a.training_id));
  const B = periodBuckets(workouts, start, end);

  // 1 Samenvatting
  rep.section(1, tr('rep.summary'), 110);
  const free = Math.max(0, (t.workouts || 0) - (t.programSessions || 0));
  const hours = Math.floor((t.minutes || 0) / 60), mins = (t.minutes || 0) % 60;
  rep.tiles([
    [tr('tp.title'), num(t.workouts), free ? tr('rep.progFree', { a: num(t.programSessions || 0), b: num(free) }) : ''],
    [tr('app.perWeek2'), num(x.perWeek, 1), tr('rep.goal', { n: target })],
    [tr('app.trainingstijd'), `${hours} ${tr('year.hourUnit')} ${mins} m`, x.avgMinutes ? tr('rep.avgMin', { n: num(x.avgMinutes) }) : ''],
    [tr('sum.calories'), num(t.calories), x.avgKcal ? tr('rep.avgKcal', { n: num(x.avgKcal) }) : ''],
    [tr('app.totaalVolume'), (t.volume || 0) >= 10000 ? `${num((t.volume || 0) / 1000, 1)} t` : `${num(t.volume)} kg`, t.avgVolume ? tr('rep.avgVol', { n: num(t.avgVolume) }) : ''],
    [tr('ed.sets'), num(t.sets), x.setsPerWorkout ? tr('rep.perTraining', { n: num(x.setsPerWorkout, 1) }) : ''],
    [tr('ui.analysis.records'), num(x.prs), x.bestProgress?.name ? tr('rep.bestGrowth', { name: x.bestProgress.name, pct: signedPct(x.bestProgress.pct) }) : ''],
    [tr('app.weekreeks'), tr('rep.weeksN', { n: num(x.streak) }), x.longestStreak ? tr('rep.longest', { n: num(x.longestStreak) }) : ''],
  ]);
  // in het kort
  const say = [{ text: tr('rep.inShort'), bold: true }, { text: tr('rep.sayCount', { n: num(t.workouts), pw: num(x.perWeek, 1), goal: target }) }];
  const vols = B.list.map((b) => b.volume);
  if (!B.byMonth && vols.length >= 6) {
    const k = Math.min(4, Math.floor(vols.length / 2));
    const a = vols.slice(0, k).reduce((s, v) => s + v, 0) / k, b = vols.slice(-k).reduce((s, v) => s + v, 0) / k;
    if (a > 0 && b > 0 && Math.abs(b - a) / a > 0.1) say.push({ text: tr(b > a ? 'rep.sayVolUp' : 'rep.sayVolDown', { k, a: num(a / 1000, 1), b: num(b / 1000, 1) }) });
  }
  const bal = balanceText(extra.balance);
  if (bal && bal !== tr('rep.bal.ok')) say.push({ text: bal });
  rep.callout(say);
  // drie weekgrafieken
  rep.need(96);
  const cw = (W - 24) / 3, cy = rep.y + 6;
  const per = B.byMonth ? tr('rep.perMonth') : tr('rep.perWeek');
  const charts = [
    [`${tr('tp.title')} ${per}`, B.list.map((b) => b.sessions), tr('rep.avgGoal', { a: num(x.perWeek, 1), b: target })],
    [`${tr('ed.volume')} ${per} (kg)`, B.list.map((b) => b.volume), tr('rep.total', { v: (t.volume || 0) >= 10000 ? `${num((t.volume || 0) / 1000, 1)} t` : `${num(t.volume)} kg` })],
    [`${tr('rep.minutes')} ${per}`, B.list.map((b) => b.minutes), x.avgMinutes ? tr('rep.avgMin', { n: num(x.avgMinutes) }) : ''],
  ];
  charts.forEach(([title, vals, sub], i) => {
    const cx = L + i * (cw + 12);
    rep.label(cx, cy + 8, title, { width: cw });
    rep.bars({ x: cx, y: cy + 14, w: cw, h: 60, values: vals, labels: B.labels });
    if (sub) p.text(cx, cy + 86, sub, { size: 7, color: C.muted, maxWidth: cw });
  });
  rep.y = cy + 92;

  // 2 Trainingen
  if (own.length) {
    rep.section(2, tr('tp.title'), 80);
    const prevOf = (w) => workouts.filter((o) => o.title === w.title && (day10(o.date) < day10(w.date) || (day10(o.date) === day10(w.date) && Number(o.training_id) < Number(w.training_id))))
      .sort((a, b) => day10(b.date).localeCompare(day10(a.date)))[0];
    const shown = own.slice(0, 14);
    rep.table([
      { label: tr('rep.col.date'), w: 64 }, { label: tr('rep.col.training') },
      { label: tr('rep.col.ex'), w: 36, align: 'right' }, { label: 'Min', w: 34, align: 'right' }, { label: 'kcal', w: 40, align: 'right' },
      { label: tr('rep.col.hr'), w: 48, align: 'right' }, { label: tr('ed.volume'), w: 62, align: 'right' }, { label: tr('rep.col.vsPrev'), w: 66, align: 'right' },
    ], shown.map((w) => {
      const id = String(w.training_id), h = health[id] || {};
      const prev = prevOf(w);
      const pct = prev && Number(prev.volume) > 0 && Number(w.volume) > 0 ? Math.round(((w.volume - prev.volume) / prev.volume) * 100) : null;
      const kcal = w.calories ?? h.kcal;
      return [shortDay(w.date), w.title || tr('ui.settings.training'), detail[id] ? num(detail[id]) : '—',
        w.duration_secs ? num(Math.round(w.duration_secs / 60)) : '—', kcal ? num(kcal) : '—', h.hrAvg ? num(h.hrAvg) : '—',
        Number(w.volume) > 0 ? `${num(w.volume)} kg` : '—',
        pct == null ? { text: '—', color: C.muted } : { text: signedPct(pct), bold: true, color: pct > 0 ? C.ok : pct < 0 ? C.bad : C.muted }];
    }));
    if (own.length > shown.length) {
      const rest = own.slice(shown.length);
      rep.note(tr('rep.moreTrainings', { n: rest.length, span: span(day10(rest.at(-1).date), day10(rest[0].date)) }));
    }
    rep.note(tr('rep.trainingsNote'));
  }

  // 3 Kracht
  const strength = (extra.strength || []).filter((s) => (s.points || []).length);
  const ex = (stats.exercises || []).slice().sort((a, b) => (b.progressPct || 0) - (a.progressPct || 0)).slice(0, 12);
  if (strength.length || ex.length) {
    rep.section(3, tr('rep.strength'), 170);
    const y0 = rep.y, half = (W - 16) / 2;
    let leftEnd = y0;
    if (strength.length) {
      rep.label(L, y0 + 8, tr('ui.stats.krachtontwikkelingPerSpiergroep'), { width: half });
      const rows = strength.map((s, i) => ({ ...s, color: SERIES[i % SERIES.length] }));
      rep.linesChart({ x: L, y: y0 + 14, w: half, h: 110, series: rows.map((s) => ({ points: s.points, color: s.color })), ref: 100 });
      const lh = rep.legend(rows.map((s) => ({ color: s.color, text: s.label, after: signedPct(s.change, 1), afterColor: s.change > 0 ? C.ok : s.change < 0 ? C.bad : C.muted })), { x: L, width: half, y: y0 + 128 });
      const nh = rep.note(tr('rep.strengthNote'), { x: L, width: half, y: y0 + 130 + lh });
      leftEnd = y0 + 132 + lh + nh;
    }
    if (ex.length) {
      rep.y = y0;
      rep.table([
        { label: tr('rep.col.exercise') }, { label: tr('rep.col.times'), w: 30, align: 'right' },
        { label: tr('rep.col.heaviest'), w: 44, align: 'right' }, { label: '1RM', w: 42, align: 'right' }, { label: tr('rep.col.growth'), w: 42, align: 'right' },
      ], ex.map((e) => {
        const g = Number(e.progressPct) || 0;
        return [e.name, num(e.sessions), e.maxWeight ? `${num(e.maxWeight, 1)} kg` : '—', e.bestE1rm ? `${num(e.bestE1rm, 1)} kg` : '—',
          { text: signedPct(g, 1), bold: true, color: g > 0 ? C.ok : g < 0 ? C.bad : C.muted }];
      }), { x: strength.length ? L + half + 16 : L, width: strength.length ? half : W, size: 8 });
      rep.note(tr('rep.growthNote'), { x: strength.length ? L + half + 16 : L, width: strength.length ? half : W });
    }
    rep.y = Math.max(rep.y, leftEnd);
  }

  // 4 Spiergroepen
  const muscles = (stats.muscles || []).filter((m) => m.sets).sort((a, b) => (b.setsPerWeek || 0) - (a.setsPerWeek || 0)).slice(0, 12);
  if (muscles.length) {
    rep.section(4, tr('app.spiergroepen'), 120);
    const y0 = rep.y, half = (W - 16) / 2;
    rep.label(L, y0 + 8, tr('rep.setsPerWeek'), { width: half });
    rep.y = y0 + 12;
    rep.table([{ label: tr('rep.col.muscle') }, { label: '', w: 70 }, { label: tr('rep.col.sets'), w: 30, align: 'right' }, { label: '', w: 66, align: 'right' }],
      muscles.map((m) => {
        const v = Number(m.setsPerWeek) || 0, [tone, word] = setsTone(v);
        return [m.label, { bar: v / 14, band: [6 / 14, 12 / 14] }, num(v, 1), { text: word, pill: true, tone }];
      }), { width: half, size: 8 });
    const leftEnd = rep.y;
    // balans en spiermassa rechts
    const bx = L + half + 16;
    let ry = y0;
    const b = extra.balance || {};
    if (b.push || b.pull || b.upper || b.lower) {
      rep.label(bx, ry + 8, tr('app.balans2'), { width: half });
      rep.y = ry + 12;
      const r1 = b.push ? b.pull / b.push : 0, low = (b.upper + b.lower) ? b.lower / (b.upper + b.lower) : 0;
      rep.table([{ label: '' }, { label: tr('rep.col.sets'), w: 66, align: 'right' }, { label: '', w: 48, align: 'right' }], [
        [tr('rep.bal.pushPull'), `${num(b.push)} : ${num(b.pull)}`, { text: `1 : ${num(r1, 1)}`, pill: true, tone: r1 >= 1.3 || (r1 > 0 && r1 <= 0.77) ? 'attn' : 'ok' }],
        [tr('rep.bal.upLow'), `${num(b.upper)} : ${num(b.lower)}`, { text: `${num(low * 100)}% ${tr('rep.bal.legs')}`, pill: true, tone: low < 0.3 || low > 0.6 ? 'attn' : 'ok' }],
      ], { x: bx, width: half, size: 8 });
      ry = rep.y + 4;
      const text = balanceText(b);
      if (text) {
        rep.y = ry;
        rep.callout([{ text }], { x: bx, width: half });
        ry = rep.y;
      }
    }
    const vol = extra.volumeVsMass?.volume || [], mass = extra.volumeVsMass?.mass || [];
    if (vol.some((v) => v.y > 0) && ry + 90 < BOTTOM) {
      rep.label(bx, ry + 12, mass.length >= 2 ? tr('ui.stats.spiermassaEnTrainingsvolume') : `${tr('ed.volume')} ${tr('rep.perWeek')}`, { width: half });
      rep.bars({ x: bx, y: ry + 18, w: half, h: 50, values: vol.map((v) => v.y), labels: vol.map((v, i) => (i % Math.max(1, Math.ceil(vol.length / 6)) ? '' : `w${isoWeekNo(v.x)}`)) });
      ry += 72;
      if (mass.length >= 2) {
        const d = mass.at(-1).y - mass[0].y;
        ry += rep.note(tr('rep.massNote', { a: num(mass[0].y, 1), b: num(mass.at(-1).y, 1), d: `${d > 0 ? '+' : ''}${num(d, 1)}` }), { x: bx, width: half, y: ry });
      }
    }
    rep.y = Math.max(leftEnd, ry);
  }

  // 5 Activiteit
  const cardio = stats.cardio || {};
  if (cardio.count || cardio.avgSteps) {
    rep.section(5, tr('rep.activity'), 130);
    rep.tiles([
      [tr('rep.activities'), num(cardio.count), cardio.minutes ? `${Math.floor(cardio.minutes / 60)} ${tr('year.hourUnit')} ${cardio.minutes % 60} m` : ''],
      [tr('rep.activePerWeek'), `${num(cardio.minutesPerWeek)} min`, tr('rep.guideline150')],
      [tr('rep.distance'), `${num(cardio.km, 1)} km`, (cardio.types || []).map((c) => tr('app.act.' + c.type)).join(', ')],
      [tr('ui.stats.stappenPerDag'), cardio.avgSteps ? num(cardio.avgSteps) : '—', extra.steps?.length ? tr('rep.stepsHit', { a: extra.stepHit || 0, b: extra.steps.length }) : ''],
    ]);
    const half = (W - 16) / 2, y0 = rep.y + 4;
    const cwk = extra.cardioWeeks || [];
    let drew = false;
    if (cwk.length) {
      rep.need(96);
      rep.label(L, rep.y + 12, tr('ui.stats.kilometersPerWeek'), { width: half });
      rep.bars({ x: L, y: rep.y + 18, w: half, h: 62, values: cwk.map((w) => (w.wandelen || 0) + (w.fietsen || 0) + (w.hardlopen || 0) + (w.overig || 0)), labels: cwk.map((w, i) => (i % Math.max(1, Math.ceil(cwk.length / 6)) ? '' : `w${isoWeekNo(w.x)}`)), decimals: 1 });
      drew = true;
    }
    const steps = extra.steps || [];
    if (steps.length) {
      rep.need(96);
      const sx = drew ? L + half + 16 : L, sw = drew ? half : W;
      const goal = extra.stepGoal || 8000;
      rep.label(sx, rep.y + 12, tr('ui.stats.stappenPerDag'), { width: sw });
      rep.bars({ x: sx, y: rep.y + 18, w: sw, h: 62, values: steps.map((s) => s.y), colorOf: (i, v) => (v >= goal ? C.ok : C.blue2),
        labels: steps.map((s, i) => (i % Math.max(1, Math.ceil(steps.length / 5)) ? '' : dayMonth(s.x))) });
      p.text(sx, rep.y + 90, tr('rep.stepsLegend', { goal: num(goal) }), { size: 7, color: C.muted });
      drew = true;
    }
    if (drew) rep.y = Math.max(rep.y, y0) + 96;
    if ((cardio.types || []).length) {
      rep.table([{ label: tr('rep.col.kind') }, { label: tr('rep.col.times'), w: 40, align: 'right' }, { label: tr('rep.col.time'), w: 60, align: 'right' },
        { label: tr('rep.distance'), w: 60, align: 'right' }, { label: tr('rep.col.longest'), w: 56, align: 'right' }, { label: 'kcal', w: 50, align: 'right' }, { label: tr('rep.col.hr'), w: 56, align: 'right' }],
      cardio.types.map((c) => [tr('app.act.' + c.type), num(c.count), `${Math.floor((c.minutes || 0) / 60)} ${tr('year.hourUnit')} ${(c.minutes || 0) % 60} m`,
        c.km ? `${num(c.km, 1)} km` : '—', c.longestKm ? `${num(c.longestKm, 1)} km` : '—', c.kcal ? num(c.kcal) : '—', c.hrAvg ? num(c.hrAvg) : '—']), { size: 8 });
    }
  }

  // 6 Patronen
  const lines = [];
  const heat = analysis.heat;
  if (heat?.grid?.length) {
    let best = null;
    heat.grid.forEach((row, r) => row.forEach((c, i) => {
      const v = (c.gym || 0) + (c.act || 0);
      if (!best || v > best.v) best = { v, d: new Date(2026, 0, 5 + r).toLocaleDateString(loc(), { weekday: 'long' }), t: heat.blocks[i] };
    }));
    const fav = x.favDay?.day ? tr('rep.favDay', { day: x.favDay.day, n: x.favDay.n }) : '';
    if (best?.v) lines.push([tr('rep.whenTrain'), tr('rep.whenLine', { day: best.d, block: best.t }) + (fav ? ` ${fav}` : '')]);
    else if (fav) lines.push([tr('rep.whenTrain'), fav]);
  }
  const rec = analysis.recovery || {};
  if (rec.recent != null && rec.base != null) {
    const d = Math.round((rec.recent - rec.base) * 10) / 10;
    const how = d >= 3 ? tr('rep.recHigher') : d <= -3 ? tr('rep.recLower') : tr('rep.recSame');
    lines.push([tr('ui.analysis.herstel'), tr('rep.recLine', { a: num(rec.recent, 1), b: num(rec.base, 1), how })]);
  }
  const kg = analysis.energy?.kg || [];
  if (kg.length >= 2) {
    const d = kg.at(-1).y - kg[0].y;
    const wks = Math.max(1, Math.round((asDate(kg.at(-1).x) - asDate(kg[0].x)) / (7 * 864e5)));
    lines.push([tr('ui.leg.weight'), tr('rep.kgLine', { a: num(kg[0].y, 1), b: num(kg.at(-1).y, 1), d: `${d > 0 ? '+' : ''}${num(d, 1)}`, w: wks, pw: `${d > 0 ? '+' : ''}${num(d / wks, 2)}` })]);
  }
  if (lines.length) {
    rep.section(6, tr('rep.patterns'), lines.length * 16 + 10);
    rep.table([{ label: '', w: 120 }, { label: '' }], lines.map(([a, b]) => [{ text: a, bold: true }, b]), { size: 8.5 });
  }

  // 7 Records
  const records = (analysis.records || []).slice(0, 12);
  if (records.length) {
    rep.section(7, tr('ui.analysis.records'), 60);
    rep.table([{ label: tr('rep.col.date'), w: 70 }, { label: tr('rep.col.exercise') }, { label: tr('rep.col.set'), w: 80, align: 'right' }, { label: tr('rep.col.e1rm'), w: 80, align: 'right' }, { label: tr('rep.col.growth'), w: 56, align: 'right' }],
      records.map((r) => [shortDay(r.date), r.name, r.set || '', r.e1rm ? `${num(r.e1rm, 1)} kg` : '', { text: `+${num(r.pct, 1)}%`, bold: true, color: C.ok }]), { size: 8.5 });
    const more = (analysis.recordCount || records.length) - records.length;
    if (more > 0) rep.note(tr('rep.moreRecords', { n: more }));
  }
  const name = `GymCoach ${tr('ui.tabs.voortgang')} ${span(start, end)}.pdf`.replace(/–/g, '-').normalize('NFD').replace(/[^\w .-]+/g, '');
  return { buffer: rep.finish(), filename: name };
}
