// Classé : rangs, points de classement (PC) et gains après une partie classée.
// Stocké dans le navigateur (profil local) : aucun serveur central, c'est un classement « de confiance ».
export const PLACEMENT = 3; // parties de placement avant d'obtenir un rang

export const TIERS = [
  { id: 0, name: 'Non classé', color: '#9aa3b5', glow: '#5a6276', rp: -1 },
  { id: 1, name: 'Bronze', color: '#e09a5c', glow: '#8a4a22', rp: 0 },
  { id: 2, name: 'Argent', color: '#dfe6f2', glow: '#7a8aa6', rp: 500 },
  { id: 3, name: 'Diamant', color: '#7af0ff', glow: '#2a8ac8', rp: 1400 },
  { id: 4, name: 'ECHOMASTER', color: '#ff5ea8', glow: '#9a2aff', rp: 2800 },
];
const DIV = ['III', 'II', 'I'];

export function blankRanked() { return { rp: 0, played: 0, best: 0, wins: 0, history: [] }; }

export function tierOf(r) {
  if (!r || r.played < PLACEMENT) return TIERS[0];
  let t = TIERS[1];
  for (const x of TIERS) if (x.id > 0 && r.rp >= x.rp) t = x;
  return t;
}
// libellé complet : « Argent II », « ECHOMASTER 3120 PC », « Non classé (placement 1/3) »
export function rankLabel(r) {
  const t = tierOf(r);
  if (t.id === 0) return `Non classé · placement ${Math.min(r ? r.played : 0, PLACEMENT)}/${PLACEMENT}`;
  if (t.id === 4) return `ECHOMASTER · ${r.rp} PC`;
  const next = TIERS[t.id + 1], span = next.rp - t.rp, k = Math.min(2, Math.floor(((r.rp - t.rp) / span) * 3));
  return `${t.name} ${DIV[k]}`;
}
// progression dans le rang (0..1) et PC restants avant le rang suivant
export function tierProgress(r) {
  const t = tierOf(r);
  if (t.id === 0) return { k: Math.min(1, (r ? r.played : 0) / PLACEMENT), left: PLACEMENT - (r ? r.played : 0), unit: 'partie(s)' };
  if (t.id === 4) return { k: 1, left: 0, unit: 'PC' };
  const next = TIERS[t.id + 1];
  return { k: (r.rp - t.rp) / (next.rp - t.rp), left: next.rp - r.rp, unit: 'PC' };
}

// Gains d'une partie classée : placement + éliminations − coût d'entrée (plus cher dans les rangs élevés)
export function rankedDelta(r, place, total, kills) {
  const t = tierOf(r).id;
  const q = place / Math.max(2, total);
  let pts = place === 1 ? 90 : q <= 0.1 ? 60 : q <= 0.2 ? 42 : q <= 0.35 ? 26 : q <= 0.5 ? 14 : 0;
  const perKill = [12, 12, 10, 8, 7][t];
  const entry = [0, 6, 22, 40, 60][t];
  return Math.round(pts + Math.min(kills, 12) * perKill - entry);
}
export function applyRanked(r, place, total, kills) {
  const before = { ...r, tier: tierOf(r).id, label: rankLabel(r) };
  const d = rankedDelta(r, place, total, kills);
  r.rp = Math.max(0, r.rp + d); r.played++;
  if (place === 1) r.wins++;
  const tier = tierOf(r).id;
  r.best = Math.max(r.best || 0, tier);
  r.history = [{ d, place, total, kills, t: Date.now() }, ...(r.history || [])].slice(0, 20);
  return { delta: d, before, after: { rp: r.rp, tier, label: rankLabel(r) }, promoted: tier > before.tier, demoted: tier < before.tier };
}
