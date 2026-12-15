// Classé : cote ELO, rangs et gains après une partie classée.
// Stocké dans le navigateur (profil local) : aucun serveur central, c'est un classement « de confiance ».
// Chaque partie coûte une mise (selon sa cote et celle du salon) et rapporte des points de survie,
// d'éliminations et de placement (Top 20 / 15 / 10 / 1).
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
// Gains de cote après une partie classée :
//  - une mise d'entrée, plus chère quand on monte en rang, moins chère si le salon est plus fort que soi ;
//  - des points de survie (par tranche de 30 s en vie), d'éliminations et de placement (Top 20 / 15 / 10 / 1).
// En équipe, la place compte en joueurs : finir 4e équipe en trio = Top 10.
export const ELO_GAIN = {
  survive: 30, surviveMax: 16,   // +1 par tranche de 30 s en vie, 16 au plus (8 min)
  kill: 6, killMax: 10,          // +6 par élimination, 10 comptées au plus
  top: [[1, 45, 'Top 1'], [10, 22, 'Top 10'], [15, 13, 'Top 15'], [20, 6, 'Top 20']],
  minWin: 15,                    // une victoire rapporte toujours au moins ça
};
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
export function eloFee(me, avg) { return Math.round(clampN(18 + (me - ELO0) / 30, 8, 50) - clampN((avg - me) / 25, -10, 10)); }
// m : { place, total (équipes), teamSize, kills, seconds, field (cotes des adversaires) }
export function eloDelta(r, m) {
  const me = r.elo, opp = m.field && m.field.length ? m.field : [me];
  const avg = Math.round(opp.reduce((a, b) => a + b, 0) / opp.length);
  const ts = Math.max(1, m.teamSize | 0 || 1), pp = (Math.max(1, m.place) - 1) * ts + 1; // place en nombre de joueurs
  const G = ELO_GAIN, lines = [];
  const sv = Math.min(G.surviveMax, Math.floor(Math.max(0, m.seconds || 0) / G.survive));
  const min = Math.floor((m.seconds || 0) / 60), sec = String(Math.floor((m.seconds || 0) % 60)).padStart(2, '0');
  if (sv) lines.push([`Survie ${min} min ${sec}`, sv]);
  const k = Math.min(m.kills | 0, G.killMax);
  if (k) lines.push([`Éliminations ×${m.kills | 0}`, k * G.kill]);
  const top = G.top.find(([n]) => pp <= n);
  if (top) lines.push([`${top[2]} (#${m.place}${ts > 1 ? ' équipe' : ''})`, top[1]]);
  let gain = lines.reduce((a, l) => a + l[1], 0);
  if (r.played < PLACEMENT && gain > 0) { const b = Math.round(gain * 0.5); lines.push(['Bonus de placement', b]); gain += b; }
  const fee = eloFee(me, avg);
  lines.push([`Mise d'entrée (${me} ELO${Math.abs(avg - me) >= 25 ? `, salon ~${avg}` : ''})`, -fee]);
  let d = gain - fee;
  if (m.place === 1 && d < G.minWin) { lines.push(['Victoire garantie', G.minWin - d]); d = G.minWin; }
  // repères « ELO classique » gardés pour l'historique
  let E = 0; for (const o of opp) E += expectVs(me, o); E /= opp.length;
  const S = m.total > 1 ? (m.total - m.place) / (m.total - 1) : 1;
  return { d: Math.round(d), lines, fee, avg, E, S, top: top ? top[2] : '' };
}
export function applyRanked(r, m) {
  const before = { elo: r.elo, tier: tierOf(r).id, label: rankLabel(r) };
  const { d, E, S, lines, avg, top } = eloDelta(r, m);
  r.elo = Math.max(100, r.elo + d); r.played++;
  r.peak = Math.max(r.peak || 0, r.elo);
  if (m.place === 1) r.wins++;
  const tier = tierOf(r).id;
  r.best = Math.max(r.best || 0, tier);
  r.history = [{ d, place: m.place, total: m.total, kills: m.kills | 0, sec: Math.round(m.seconds || 0), top, t: Date.now(), elo: r.elo, avg }, ...(r.history || [])].slice(0, 20);
  return { delta: d, lines, before, avg, expected: E, score: S, after: { elo: r.elo, tier, label: rankLabel(r) }, promoted: tier > before.tier, demoted: tier < before.tier };
}
