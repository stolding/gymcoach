// Onmogelijke wegingen herkennen: een gewicht dat ver afwijkt van de dagen eromheen
// (bijvoorbeeld iemand anders op de weegschaal). Zo'n meting telt nergens mee, tot de gebruiker kiest.

const WINDOW_DAYS = 21;   // buren binnen drie weken ervoor en erna
const MIN_NEIGHBOURS = 2;
const MIN_KG = 3;         // afwijking van minstens 3 kg …
const MIN_SHARE = 0.04;   // … én minstens 4% van het gewicht eromheen

const dayNum = (iso) => Math.round(Date.parse(String(iso).slice(0, 10) + 'T12:00:00Z') / 86400000);
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const r1 = (v) => Math.round(v * 10) / 10;

// Splitst de metingen in goede en afwijkende. keep: datums die de gebruiker toch wil meetellen.
export function splitBodyLog(log, keep = []) {
  const kept = new Set(Array.isArray(keep) ? keep : []);
  const rows = (log || []).filter((b) => b?.date && Number(b.kg) > 0);
  const suspects = [];
  for (const b of rows) {
    if (kept.has(b.date)) continue;
    const d = dayNum(b.date);
    const near = rows.filter((o) => o !== b && Math.abs(dayNum(o.date) - d) <= WINDOW_DAYS).map((o) => Number(o.kg));
    if (near.length < MIN_NEIGHBOURS) continue;
    const ref = median(near);
    const dev = Math.abs(Number(b.kg) - ref);
    if (dev >= MIN_KG && dev >= ref * MIN_SHARE) suspects.push({ ...b, suspect: { ref: r1(ref), diff: r1(Number(b.kg) - ref), neighbours: near.length } });
  }
  const bad = new Set(suspects.map((s) => s.date));
  return { clean: (log || []).filter((b) => !bad.has(b?.date)), suspects };
}
