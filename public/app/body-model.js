// GymCoach — Lichaam: pure indeling van de metingen in groepen en de status per meting (getest in test/body-model.test.mjs).
// Geen DOM, geen vertalingen.

// Drie groepen. De eerste drie van Samenstelling staan groot.
export const COMP_GROUPS = [
  { id: 'comp', big: ['kg', 'fat', 'muscle'], keys: ['kg', 'fat', 'muscle', 'fatMass', 'fatFree', 'musclePct', 'bone', 'water', 'ecw', 'icw', 'visceral', 'bmi', 'ffmi', 'bmr'] },
  { id: 'heart', big: [], keys: ['restHr', 'pwv', 'vascAge', 'hrv'] },
  { id: 'fit', big: [], keys: ['vo2max', 'metAge', 'nerve', 'ecwTbw'] },
];

// Verdeel de beschikbare metingen over de groepen; een onbekende meting komt bij Samenstelling.
export function groupMetrics(avail) {
  const known = new Set(COMP_GROUPS.flatMap((g) => g.keys));
  return COMP_GROUPS.map((g) => {
    const keys = g.keys.filter((k) => avail.includes(k)).concat(g.id === 'comp' ? avail.filter((k) => !known.has(k)) : []);
    return { id: g.id, big: keys.filter((k) => g.big.includes(k)), small: keys.filter((k) => !g.big.includes(k)) };
  }).filter((g) => g.big.length || g.small.length);
}

// Van de band in de grafiek naar een status: ok (groen), attn (oranje), bad (rood) of level (FFMI: een niveau, geen oordeel).
const TONE = {
  ok: 'ok', pwvok: 'ok', vo2good: 'ok',
  warn: 'attn', pwvmid: 'attn', vo2avg: 'attn',
  bad: 'bad', pwvhigh: 'bad', vo2low: 'bad',
  ffmi1: 'level', ffmi2: 'level', ffmi3: 'level', ffmi4: 'level', ffmi5: 'level',
};
export function bandTone(cls) { return cls ? TONE[cls] || null : null; }
// FFMI-niveau als sleutel voor de korte naam.
export function ffmiLevel(cls) { return { ffmi1: 'low', ffmi2: 'avg', ffmi3: 'fit', ffmi4: 'high', ffmi5: 'exc' }[cls] || null; }
