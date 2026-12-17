// PDF van een sportschoolsessie om mee te nemen: per oefening het voorschrift en vakjes om op te schrijven wat je deed.
// Zelfde stijl als de trainingssamenvatting (oranje balk, zachte tegels); past op één A4, anders een volgende pagina.
import { Pdf, textWidth } from './pdf.js';
import { gearList, gearOf } from './gymex.js';
import { tr, fmtNum, fmtDay } from './lang.js';

const ORANGE = '#e8590c', INK = '#1c1d1f', MUTED = '#6b6e73', LINE = '#d6d3cc', SOFT = '#f4f3ef';
const L = 48, R = 547, BOTTOM = 790;

// "60 kg" of "eigen gewicht".
const kg = (w) => (Number(w) > 0 ? `${fmtNum(Number(w), { maximumFractionDigits: 1 })} kg` : tr('gym.bodyweight'));

// Voorschrift als tekst: "3 × 10 · 60 kg" (of herhalingen per set als ze verschillen).
function rxText(sets) {
  if (!sets?.length) return '';
  const reps = [...new Set(sets.map((s) => s.reps))];
  const r = reps.length === 1 ? `${sets.length} × ${reps[0]}` : sets.map((s) => s.reps).join('/');
  return `${r} · ${kg(Math.max(...sets.map((s) => Number(s.weight) || 0)))}`;
}

// Bouwt de PDF. date: dag van de sessie (JJJJ-MM-DD) of null.
export function gymPdf(session, { userName = '', date = null } = {}) {
  const pdf = new Pdf();
  const ex = session.exercises || [];

  // kop
  pdf.rect(0, 0, 595, 6, { fill: ORANGE });
  pdf.text(L, 44, tr('gym.pdf.kicker'), { size: 8.5, bold: true, color: ORANGE });
  pdf.text(R, 44, userName, { size: 9, color: MUTED, align: 'right' });
  pdf.text(L, 74, session.name || tr('gym.name'), { size: 22, bold: true, maxWidth: R - L });
  const sub = [date ? fmtDay(date) : '', session.focus ? tr('gym.focus.' + session.focus) : ''].filter(Boolean).join(' · ');
  if (sub) pdf.text(L, 94, sub.charAt(0).toUpperCase() + sub.slice(1), { size: 11, color: MUTED });

  // tegels: duur, oefeningen, sets, rust
  const sets = ex.reduce((n, e) => n + (e.sets?.length || 0), 0);
  const rests = [...new Set(ex.flatMap((e) => (e.sets || []).map((s) => Number(s.rest) || 0)).filter((r) => r > 0))].sort((a, b) => a - b);
  const tiles = [
    [tr('ed.duration'), session.estMinutes ? `${session.estMinutes} min` : '—'],
    [tr('ed.exercises'), String(ex.length || '—')],
    [tr('ed.sets'), String(sets || '—')],
    [tr('gym.pdf.restTile'), rests.length ? (rests.length > 1 ? `${rests[0]}–${rests[rests.length - 1]} s` : `${rests[0]} s`) : '—'],
  ];
  const tw = (R - L - 3 * 8) / 4;
  tiles.forEach(([l, v], i) => {
    const x = L + i * (tw + 8);
    pdf.rect(x, 112, tw, 50, { fill: SOFT });
    pdf.text(x + 9, 129, String(l).toUpperCase(), { size: 7, bold: true, color: MUTED, maxWidth: tw - 14 });
    pdf.text(x + 9, 151, v, { size: 14, bold: true, maxWidth: tw - 14 });
  });

  // nodig: de toestellen en spullen, zodat je ze in de sportschool snel vindt
  let y = 190;
  const gear = gearList(ex);
  if (gear.length) {
    pdf.text(L, y, tr('gym.need').toUpperCase(), { size: 7.5, bold: true, color: MUTED });
    let gx = L, gy = y + 8;
    for (const g of gear) {
      const w = textWidth(g.label, 9) + 16;
      if (gx + w > R) { gx = L; gy += 22; }
      pdf.roundRect(gx, gy, w, 17, 8.5, { fill: SOFT });
      pdf.text(gx + 8, gy + 12, g.label, { size: 9, color: INK });
      gx += w + 6;
    }
    y = gy + 46;
  } else y = 192;

  // oefeningen, één blok per oefening: links nummer, naam en (als het een ander toestel is) toestel met voorschrift,
  // rechts per set een vak om in te vullen (het voorschrift klein in de hoek)
  const boxW = 80, boxH = 32, gap = 7, nameW = 205, bx0 = L + 30 + nameW + 10;
  const perRow = Math.max(1, Math.floor((R - bx0 + gap) / (boxW + gap)));
  ex.forEach((e, n) => {
    const rows = Math.ceil((e.sets?.length || 1) / perRow);
    const h = Math.max(30, rows * (boxH + 6) - 6);
    if (y + h + 16 > BOTTOM) { pdf.addPage(); pdf.rect(0, 0, 595, 6, { fill: ORANGE }); y = 48; }
    const top = y;
    pdf.roundRect(L, top, 20, 20, 10, { fill: ORANGE });
    pdf.text(L + 10, top + 14, String(n + 1), { size: 10, bold: true, color: '#ffffff', align: 'center' });
    pdf.text(L + 30, top + 12, e.title || '', { size: 11.5, bold: true, maxWidth: nameW });
    const gear = gearOf(e.id).map((g) => tr('gymgear.' + g)).filter((g) => !String(e.title || '').toLowerCase().includes(g.toLowerCase()));
    pdf.text(L + 30, top + 26, [gear.join(' + '), `${rxText(e.sets)}${e.first ? '*' : ''}`].filter(Boolean).join(' · '), { size: 8.5, color: MUTED, maxWidth: nameW });
    (e.sets || []).forEach((s, i) => {
      const bx = bx0 + (i % perRow) * (boxW + gap), by = top + Math.floor(i / perRow) * (boxH + 6);
      pdf.roundRect(bx, by, boxW, boxH, 5, { stroke: LINE, lineWidth: 0.8 });
      pdf.text(bx + 6, by + 10, tr('gym.pdf.set', { n: i + 1 }).toUpperCase(), { size: 6, bold: true, color: MUTED });
      pdf.text(bx + boxW - 6, by + 10, `${s.reps} × ${Number(s.weight) > 0 ? fmtNum(Number(s.weight), { maximumFractionDigits: 1 }) : '–'}`, { size: 7, color: MUTED, align: 'right' });
      pdf.line(bx + 6, by + boxH - 7, bx + boxW - 6, by + boxH - 7, { color: LINE, width: 0.6 });
    });
    y = top + h + 12;
    if (n < ex.length - 1) pdf.line(L, y - 6, R, y - 6, { color: '#ece9e3', width: 0.5 });
  });
  y += 14;

  // notities en voet
  if (y + 90 > BOTTOM) { pdf.addPage(); pdf.rect(0, 0, 595, 6, { fill: ORANGE }); y = 60; }
  pdf.text(L, y, tr('gym.pdf.notes').toUpperCase(), { size: 7.5, bold: true, color: MUTED });
  for (let i = 1; i <= 3; i++) pdf.line(L, y + i * 20, R, y + i * 20, { color: LINE, width: 0.6 });
  const foot = ex.some((e) => e.first) ? `* ${tr('gym.first')}  ·  ${tr('gym.pdf.foot')}` : tr('gym.pdf.foot');
  pdf.text(L, 812, foot, { size: 8, color: MUTED, maxWidth: R - L });
  return pdf.toBuffer({ title: `GymCoach ${session.name || ''}` });
}
