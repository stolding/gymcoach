// Hulpmiddelen van de Gym Monster, afgeleid uit de oefeningnaam. Zelfde regels als de catalogusfilter.
// De browser en de engine delen dit, zodat de iconen op de kaart dezelfde set zijn als de instelling.

const ORDER = ['barbell', 'bench', 'handles', 'rope', 'belt', 'rowski', 'mat'];

const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ACCESSORY_ICON = {
  barbell: svg('<path d="M2 12h20"/><path d="M5 8v8M8 6v12M16 6v12M19 8v8"/>'),
  bench: svg('<path d="M2 15h13l6-7"/><path d="M6 15v5M14 15v5"/>'),
  handles: svg('<path d="M8 4v3a3.2 3.2 0 0 1-3.2 3.2h0A3.2 3.2 0 0 1 8 13.4V20"/><path d="M16 4v3a3.2 3.2 0 0 0 3.2 3.2h0A3.2 3.2 0 0 0 16 13.4V20"/>'),
  rope: svg('<path d="M7 4h10"/><path d="M9 4c.2 5-2.5 7-2.5 12"/><path d="M15 4c-.2 5 2.5 7 2.5 12"/>'),
  belt: svg('<rect x="4" y="8" width="16" height="8" rx="1.5"/><path d="M10 8v8M12.5 12h2"/>'),
  rowski: svg('<path d="M3 9h18"/><path d="M6 9v3h12V9"/><path d="M8 12v4M16 12v4"/>'),
  mat: svg('<rect x="3" y="7" width="18" height="10" rx="1.5"/><path d="M3 12h18"/>'),
};

// Sleutels in vaste volgorde. name of title; tab alleen waar de catalogus die heeft.
export function accessoryKeysOf(e) {
  const name = String(e?.name || e?.title || '');
  const tab = e?.tab || '';
  const keys = [];
  if (/barbell|\bbar\b/i.test(name)) keys.push('barbell');
  if (/bench|incline|decline|\bbox\b/i.test(name) || (tab === 'Training' && /seated/i.test(name))) keys.push('bench');
  if (/handle/i.test(name)) keys.push('handles');
  if (/\brope\b/i.test(name)) keys.push('rope');
  if (/\bbelt/i.test(name)) keys.push('belt');
  if (tab === 'Row & Ski') keys.push('rowski');
  if (tab === 'Pilates-Mat' || /\bmat\b/i.test(name)) keys.push('mat');
  return keys;
}

// Unieke hulpmiddelen van een training: de oefeningen, de kabel-warming-up en een verzwaarde cooldown.
export function sessionAccessoryKeys(s) {
  const seen = [];
  const add = (e, tab) => {
    if (!e) return;
    for (const k of accessoryKeysOf({ name: e.title || e.name, tab: e.tab || tab })) {
      if (!seen.includes(k)) seen.push(k);
    }
  };
  for (const e of s?.exercises || []) add(e, 'Training');
  for (const e of s?.warmup?.cable || []) add(e, 'Training');
  for (const e of s?.cooldown || []) {
    if (e.weighted || (e.sets || []).some((x) => Number(x.weight) > 0)) add(e, 'Training');
  }
  return ORDER.filter((k) => seen.includes(k));
}
