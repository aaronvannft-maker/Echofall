// Classé : cote ELO, rangs et gains après une partie classée.
// Stocké dans le navigateur (profil local) : aucun serveur central, c'est un classement « de confiance ».
// La cote suit le principe ELO : on compare son classement final à celui attendu face à la cote
// des adversaires. Battre plus fort que soi rapporte beaucoup, perdre contre plus faible coûte cher.
export const PLACEMENT = 3; // parties de placement avant d'obtenir un rang
export const ELO0 = 1000;   // cote de départ

export const TIERS = [
  { id: 0, name: 'Non classé', color: '#9aa3b5', glow: '#5a6276', elo: -1 },
  { id: 1, name: 'Bronze', color: '#e09a5c', glow: '#8a4a22', elo: 0 },
  { id: 2, name: 'Argent', color: '#dfe6f2', glow: '#7a8aa6', elo: 1200 },
  { id: 3, name: 'Diamant', color: '#7af0ff', glow: '#2a8ac8', elo: 1500 },
  { id: 4, name: 'ECHOMASTER', color: '#ff5ea8', glow: '#9a2aff', elo: 1800 },
];
const DIV = ['III', 'II', 'I'];
const BRONZE_FLOOR = 800; // les divisions du Bronze se comptent à partir de 800

export function blankRanked() { return { elo: ELO0, peak: ELO0, played: 0, best: 0, wins: 0, history: [], season: seasonNow().n, past: [] }; }

// anciens profils (points de classement « PC ») : conversion vers une cote ELO équivalente
const RP_TO_ELO = [[0, 1000], [500, 1200], [1400, 1500], [2800, 1800]];
export function rpToElo(rp) {
  for (let i = 1; i < RP_TO_ELO.length; i++) {
    const [r0, e0] = RP_TO_ELO[i - 1], [r1, e1] = RP_TO_ELO[i];
    if (rp <= r1) return Math.round(e0 + (e1 - e0) * Math.max(0, rp - r0) / (r1 - r0));
  }
  return Math.round(1800 + (rp - 2800) * 0.2);
}
export function migrateRanked(r) {
  if (r.elo == null || !Number.isFinite(r.elo)) r.elo = r.played ? rpToElo(r.rp || 0) : ELO0;
  r.peak = Math.max(r.peak || 0, r.elo);
  for (const h of r.history || []) if (h.elo == null) h.old = 1; // anciennes lignes (en PC)
  return r;
}

// Saisons de 4 semaines
const SEASON_EPOCH = Date.UTC(2026, 11, 7), SEASON_LEN = 28 * 864e5;
export function seasonNow(now = Date.now()) {
  const n = Math.floor((now - SEASON_EPOCH) / SEASON_LEN) + 1, end = SEASON_EPOCH + n * SEASON_LEN;
  return { n, end, daysLeft: Math.max(0, Math.ceil((end - now) / 864e5)) };
}
// Changement de saison : on garde les skins (meilleur rang), on archive la saison, la cote se rapproche
// de 1000 (moitié de l'écart gardée) et 3 nouvelles parties de placement. Renvoie le résumé (ou null).
export function rollSeason(r, now = Date.now()) {
  const cur = seasonNow(now).n;
  if (!r.season) { r.season = cur; return null; }
  if (r.season >= cur) return null;
  const done = { n: r.season, tier: tierOf(r).id, elo: r.elo, wins: r.wins || 0, played: r.played };
  r.past = [done, ...(r.past || [])].slice(0, 12);
  r.elo = Math.round(ELO0 + (r.elo - ELO0) * 0.5); r.played = 0; r.wins = 0; r.history = []; r.season = cur;
  return done;
}

export function tierOf(r) {
  if (!r || r.played < PLACEMENT) return TIERS[0];
  let t = TIERS[1];
  for (const x of TIERS) if (x.id > 0 && r.elo >= x.elo) t = x;
  return t;
}
// libellé : « Argent II », « ECHOMASTER », « Non classé · placement 1/3 »
export function rankLabel(r) {
  const t = tierOf(r);
  if (t.id === 0) return `Non classé · placement ${Math.min(r ? r.played : 0, PLACEMENT)}/${PLACEMENT}`;
  if (t.id === 4) return 'ECHOMASTER';
  const lo = t.id === 1 ? BRONZE_FLOOR : t.elo, next = TIERS[t.id + 1];
  const k = Math.max(0, Math.min(2, Math.floor(((r.elo - lo) / (next.elo - lo)) * 3)));
  return `${t.name} ${DIV[k]}`;
}
// progression dans le rang (0..1) et points ELO restants avant le rang suivant
export function tierProgress(r) {
  const t = tierOf(r);
  if (t.id === 0) return { k: Math.min(1, (r ? r.played : 0) / PLACEMENT), left: PLACEMENT - (r ? r.played : 0), unit: 'partie(s)' };
  if (t.id === 4) return { k: 1, left: 0, unit: 'ELO' };
  const lo = t.id === 1 ? BRONZE_FLOOR : t.elo, next = TIERS[t.id + 1];
  return { k: Math.max(0, Math.min(1, (r.elo - lo) / (next.elo - lo))), left: next.elo - r.elo, unit: 'ELO' };
}

// probabilité de finir devant un adversaire de cote `o` quand on a la cote `me`
export const expectVs = (me, o) => 1 / (1 + Math.pow(10, (o - me) / 400));
// Variation de cote : K × (score réel − score attendu) + un petit bonus d'éliminations.
// score réel : part des équipes adverses finies derrière soi ; attendu : moyenne des duels face au champ.
export function eloDelta(r, place, total, kills, field) {
  const me = r.elo, opp = field && field.length ? field : [me];
  let E = 0; for (const o of opp) E += expectVs(me, o); E /= opp.length;
  const S = total > 1 ? (total - place) / (total - 1) : 1;
  const K = r.played < PLACEMENT ? 80 : r.played < PLACEMENT + 10 ? 48 : 32;
  let d = K * (S - E) + Math.min(kills, 6) * 2;
  if (place === 1) d = Math.max(d, 8); // une victoire rapporte toujours
  return { d: Math.round(d), E, S, K };
}
export function applyRanked(r, place, total, kills, field) {
  const before = { elo: r.elo, tier: tierOf(r).id, label: rankLabel(r) };
  const { d, E, S } = eloDelta(r, place, total, kills, field);
  const avg = field && field.length ? Math.round(field.reduce((a, b) => a + b, 0) / field.length) : r.elo;
  r.elo = Math.max(100, r.elo + d); r.played++;
  r.peak = Math.max(r.peak || 0, r.elo);
  if (place === 1) r.wins++;
  const tier = tierOf(r).id;
  r.best = Math.max(r.best || 0, tier);
  r.history = [{ d, place, total, kills, t: Date.now(), elo: r.elo, avg }, ...(r.history || [])].slice(0, 20);
  return { delta: d, before, avg, expected: E, score: S, after: { elo: r.elo, tier, label: rankLabel(r) }, promoted: tier > before.tier, demoted: tier < before.tier };
}
