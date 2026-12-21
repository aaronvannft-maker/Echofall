// Cosmétiques : monnaie (Éclats), finitions d'armes, skins d'armes, couteaux, caisses et boutique.
// Données pures (aucun rendu ici). Les identifiants sont stables : ne jamais les renuméroter.
import { SKINS } from './skins.js';

export const CURRENCY = { name: 'Éclats', ico: '◆' };
// gains de monnaie : uniquement par les défis
export const COINS = { daily: 60, weekly: 250, allDaily: 60 };

// Raretés des cosmétiques (du plus simple au plus travaillé : détails, animation, particules)
export const COS_RAR = {
  commun: { label: 'Commun', color: '#b9c2d0', n: 0 },
  rare: { label: 'Rare', color: '#5ec8ff', n: 1 },
  epique: { label: 'Épique', color: '#c77dff', n: 2 },
  legendaire: { label: 'Légendaire', color: '#ffc94d', n: 3 },
  mythique: { label: 'Mythique', color: '#ff4d6d', n: 4 },
  couteau: { label: '★ Exceptionnel', color: '#ffd27a', n: 5 },
  ultra: { label: 'Ultra', color: '#ff3df0', n: 6 },
};
export const RAR_ORDER = ['commun', 'rare', 'epique', 'legendaire', 'mythique', 'couteau'];

// Finitions (shader procédural, projeté sur n'importe quel modèle) :
// pat = motif, cols = teintes, metal = reflets, glow = parties lumineuses, anim = motif animé, fx = particules
export const FINISHES = {
  acier: { name: 'Acier', pat: 'anodise', cols: ['#c9ced8', '#8a93a6'], metal: 0.95, rar: 'commun' },
  foret: { name: 'Forêt', pat: 'camo', cols: ['#4f6b3a', '#2e3f22', '#8a7a4a', '#1c2416'], metal: 0.1, rar: 'commun' },
  desert: { name: 'Désert', pat: 'camo', cols: ['#c8a46a', '#9a7444', '#e6cf9a', '#6a4e2c'], metal: 0.1, rar: 'commun' },
  neige: { name: 'Neige', pat: 'digital', cols: ['#eef2f8', '#b8c2d2', '#7f8aa0', '#ffffff'], metal: 0.15, rar: 'commun' },
  cobalt: { name: 'Anodisé cobalt', pat: 'anodise', cols: ['#2f6bff', '#123a9a'], metal: 0.85, rar: 'commun' },
  cerise: { name: 'Anodisé cerise', pat: 'anodise', cols: ['#ff2f5e', '#8a0f2a'], metal: 0.85, rar: 'commun' },
  carbone: { name: 'Carbone', pat: 'carbone', cols: ['#1a1d24', '#3a404c', '#5ef2ff'], metal: 0.5, rar: 'rare' },
  tigre: { name: "Tigre d'ambre", pat: 'tigre', cols: ['#ff9a1f', '#1a0f08', '#ffd27a'], metal: 0.45, rar: 'rare' },
  urbain: { name: 'Urbain', pat: 'digital', cols: ['#5a6478', '#2a3040', '#8aa0c8', '#1a1d26'], metal: 0.2, rar: 'rare' },
  marbre: { name: 'Marbre blanc', pat: 'marbre', cols: ['#f4f2ee', '#9aa0aa', '#d8c08a'], metal: 0.35, rar: 'rare' },
  sakura: { name: 'Sakura', pat: 'sakura', cols: ['#ffd6e6', '#ff7aa8', '#ffffff', '#5a2a3a'], metal: 0.25, rar: 'rare' },
  fondu: { name: 'Fondu', pat: 'degrade', cols: ['#ff4fb0', '#ffd23d', '#7a4dff'], metal: 0.9, rar: 'epique' },
  damas: { name: 'Damas', pat: 'damas', cols: ['#d8dde8', '#4a5264', '#9aa4b8'], metal: 1, rar: 'epique' },
  neon: { name: 'Grille néon', pat: 'neon', cols: ['#0c0a1c', '#5ef2ff', '#ff4fd8'], metal: 0.4, glow: 1, anim: true, rar: 'epique' },
  onyx: { name: 'Onyx & or', pat: 'marbre', cols: ['#121018', '#3a3448', '#ffc94d'], metal: 0.7, rar: 'epique' },
  holo: { name: 'Hologramme', pat: 'holo', cols: ['#5ef2ff', '#ff4fd8', '#ffe27a'], metal: 0.8, glow: 0.8, anim: true, fx: 'glint', rar: 'legendaire' },
  lave: { name: 'Lave en fusion', pat: 'lave', cols: ['#1a0a06', '#ff5a10', '#ffd27a'], metal: 0.3, glow: 1.2, anim: true, fx: 'ember', rar: 'legendaire' },
  royal: { name: 'Or royal', pat: 'or', cols: ['#ffd36a', '#a8740f', '#fff4c8'], metal: 1, fx: 'glint', rar: 'legendaire' },
  doppler: { name: 'Doppler', pat: 'doppler', cols: ['#ff3fa0', '#4a2aff', '#1affc8', '#0a0618'], metal: 1, anim: true, rar: 'legendaire' },
  galaxie: { name: 'Galaxie', pat: 'galaxie', cols: ['#08041a', '#6a2cff', '#ff4fb0', '#7ff6ff'], metal: 0.6, glow: 1.3, anim: true, fx: 'star', rar: 'mythique' },
  foudre: { name: 'Foudre', pat: 'foudre', cols: ['#0a0c18', '#7ff6ff', '#b48aff'], metal: 0.6, glow: 1.6, anim: true, fx: 'spark', rar: 'mythique' },
  cristal: { name: 'Cristal du Vide', pat: 'cristal', cols: ['#9ff6ff', '#3a6aff', '#ffffff', '#ff7ae0'], metal: 1, glow: 0.9, anim: true, fx: 'glint', rar: 'mythique' },
  // Ultra : finitions « motion design » qui coulent le long de la lame (couteaux exclusifs caisse)
  surcharge: { name: 'Surcharge', pat: 'surcharge', cols: ['#0b0f16', '#22f0ff', '#ff2fd0'], metal: 0.8, glow: 1.4, anim: true, fx: 'spark', rar: 'ultra' },
  phenix: { name: 'Phénix', pat: 'phenix', cols: ['#140504', '#ff2a00', '#ffae00', '#fff3b0'], metal: 0.5, glow: 1.5, anim: true, fx: 'ember', rar: 'ultra' },
  corruption: { name: 'Corruption', pat: 'corruption', cols: ['#07080a', '#39ff7a', '#ff2bd6', '#2be0ff'], metal: 0.6, glow: 1.3, anim: true, fx: 'spark', rar: 'ultra' },
  abysse: { name: 'Abysse vivant', pat: 'abysse', cols: ['#02060e', '#0a3a6a', '#2affd5', '#9a7aff'], metal: 0.7, glow: 1.4, anim: true, fx: 'glint', rar: 'ultra' },
  aurore: { name: 'Aurore boréale', pat: 'aurore', cols: ['#040a1a', '#2affa0', '#b04aff', '#ffffff'], metal: 0.7, glow: 1.2, anim: true, fx: 'star', rar: 'ultra' },
  runes: { name: 'Néant runique', pat: 'runes', cols: ['#08060c', '#b26bff', '#ffcf6a', '#ffffff'], metal: 0.6, glow: 1.5, anim: true, fx: 'star', rar: 'ultra' },
  plasma: { name: 'Plasma', pat: 'plasma', cols: ['#0a0418', '#b23cff', '#7fd8ff', '#4a7aff'], metal: 0.6, glow: 1.1, anim: true, fx: 'spark', rar: 'ultra' },
  hyper: { name: 'Hyperpropulsion', pat: 'hyper', cols: ['#05030f', '#3ad0ff', '#ff3db8', '#ffffff'], metal: 0.7, glow: 1.4, anim: true, fx: 'star', rar: 'ultra' },
};
export const finishOf = (k) => FINISHES[k] || FINISHES.acier;

// Skins d'armes : une finition sur une arme précise (« Pistolet-mitrailleur | Lave en fusion »)
const WS = [
  // id, arme, finition
  [1, 'aiguille', 'foret'], [2, 'aiguille', 'cobalt'], [3, 'aiguille', 'tigre'], [4, 'aiguille', 'fondu'], [5, 'aiguille', 'royal'], [6, 'aiguille', 'cristal'],
  [7, 'tonnerre', 'desert'], [8, 'tonnerre', 'marbre'], [9, 'tonnerre', 'onyx'], [10, 'tonnerre', 'lave'],
  [11, 'ruche', 'neige'], [12, 'ruche', 'carbone'], [13, 'ruche', 'neon'], [14, 'ruche', 'lave'], [15, 'ruche', 'galaxie'],
  [16, 'strate', 'foret'], [17, 'strate', 'urbain'], [18, 'strate', 'damas'], [19, 'strate', 'holo'], [20, 'strate', 'foudre'],
  [21, 'faucheuse', 'cerise'], [22, 'faucheuse', 'sakura'], [23, 'faucheuse', 'doppler'], [24, 'faucheuse', 'galaxie'],
  [25, 'eventail', 'desert'], [26, 'eventail', 'tigre'], [27, 'eventail', 'onyx'], [28, 'eventail', 'royal'],
  [29, 'vigie', 'neige'], [30, 'vigie', 'carbone'], [31, 'vigie', 'fondu'], [32, 'vigie', 'cristal'],
  [33, 'lancier', 'urbain'], [34, 'lancier', 'marbre'], [35, 'lancier', 'damas'], [36, 'lancier', 'doppler'], [37, 'lancier', 'foudre'],
  [38, 'refracteur', 'cobalt'], [39, 'refracteur', 'sakura'], [40, 'refracteur', 'neon'], [41, 'refracteur', 'holo'],
  [42, 'orage', 'cerise'], [43, 'orage', 'carbone'], [44, 'orage', 'fondu'], [45, 'orage', 'galaxie'],
  [46, 'bullpup', 'urbain'], [47, 'bullpup', 'carbone'], [48, 'bullpup', 'neon'], [49, 'bullpup', 'damas'], [50, 'bullpup', 'holo'],
];
// prix en boutique (seules les finitions commun → épique s'achètent ; légendaire et mythique : caisses uniquement)
const WS_PRICE = { commun: 150, rare: 300, epique: 600 };
export const WSKINS = WS.map(([id, w, f]) => { const F = FINISHES[f]; return { id, w, f, rar: F.rar, price: WS_PRICE[F.rar] || 0 }; });
export const wskinById = (id) => WSKINS.find((x) => x.id === id) || null;

// Couteaux : type (modèle + animation de sortie) × finition de lame
export const KNIFE_TYPES = {
  pliant: { name: 'Pliant', desc: 'La lame jaillit du manche d’un coup de pouce.' },
  chasse: { name: 'Couteau de chasse', desc: 'Lancé en l’air, rattrapé par le manche.' },
  baionnette: { name: 'Baïonnette', desc: 'Pirouette complète autour de la main.' },
  karambit: { name: 'Karambit', desc: 'Lame en griffe qui tournoie autour du doigt.' },
  papillon: { name: 'Papillon', desc: 'Les deux manches tournent autour de la lame.' },
  griffe: { name: 'Griffe du Vide', desc: 'Lame double courbée, ouverture en éventail.' },
};
export const KNIFE_KEYS = Object.keys(KNIFE_TYPES);
// lvl : débloqué au niveau ; sans lvl : uniquement dans les caisses
const KN = [
  [1, 'pliant', 'acier', 4], [2, 'chasse', 'acier', 10], [3, 'baionnette', 'acier', 16], [4, 'karambit', 'acier', 24], [5, 'papillon', 'acier', 32], [6, 'griffe', 'acier', 42],
  [7, 'pliant', 'fondu'], [8, 'pliant', 'lave'], [9, 'pliant', 'tigre'],
  [10, 'chasse', 'damas'], [11, 'chasse', 'foret'], [12, 'chasse', 'royal'],
  [13, 'baionnette', 'doppler'], [14, 'baionnette', 'marbre'], [15, 'baionnette', 'foudre'],
  [16, 'karambit', 'fondu'], [17, 'karambit', 'doppler'], [18, 'karambit', 'galaxie'], [19, 'karambit', 'cristal'],
  [20, 'papillon', 'fondu'], [21, 'papillon', 'damas'], [22, 'papillon', 'lave'], [23, 'papillon', 'galaxie'],
  [24, 'griffe', 'holo'], [25, 'griffe', 'foudre'], [26, 'griffe', 'cristal'],
  // finitions Ultra (motion design)
  [27, 'karambit', 'surcharge'], [28, 'papillon', 'surcharge'], [29, 'chasse', 'phenix'], [30, 'karambit', 'phenix'],
  [31, 'griffe', 'corruption'], [32, 'pliant', 'corruption'], [33, 'baionnette', 'abysse'], [34, 'karambit', 'abysse'],
  [35, 'papillon', 'aurore'], [36, 'griffe', 'aurore'], [37, 'chasse', 'runes'], [38, 'baionnette', 'runes'],
  [39, 'karambit', 'plasma'], [40, 'griffe', 'plasma'], [41, 'papillon', 'hyper'], [42, 'pliant', 'hyper'],
  // nouvelles combinaisons
  [43, 'karambit', 'lave'], [44, 'karambit', 'royal'], [45, 'pliant', 'galaxie'], [46, 'chasse', 'cristal'],
  [47, 'baionnette', 'holo'], [48, 'papillon', 'foudre'], [49, 'griffe', 'lave'], [50, 'pliant', 'carbone'],
  [51, 'karambit', 'tigre'], [52, 'baionnette', 'sakura'], [53, 'papillon', 'neon'], [54, 'chasse', 'onyx'],
  [55, 'griffe', 'neon'], [56, 'karambit', 'marbre'], [57, 'pliant', 'doppler'], [58, 'chasse', 'doppler'],
];
// prix en boutique selon la finition : Légendaire, Mythique et Ultra ne s'obtiennent que dans les caisses
const KNIFE_PRICE = { commun: 1500, rare: 2000, epique: 3000 };
export const KNIVES = KN.map(([id, type, f, lvl]) => {
  const grade = FINISHES[f].rar;
  return { id, type, f, lvl: lvl || 0, rar: 'couteau', grade, price: lvl ? 0 : KNIFE_PRICE[grade] || 0 };
});
export const knifeById = (id) => KNIVES.find((x) => x.id === id) || null;
export const knifeName = (k) => `★ ${KNIFE_TYPES[k.type].name}${k.f === 'acier' ? '' : ' | ' + FINISHES[k.f].name}`;
export const wskinName = (s, weapons) => `${weapons && weapons[s.w] ? weapons[s.w].name : s.w} | ${FINISHES[s.f].name}`;

// Caisses : chaque caisse tire d'abord une catégorie (type d'objet + rareté) selon ses chances, puis un objet
// de cette catégorie. pools : [objet ('ws' skin d'arme, 'skin' skin de héros, 'knife' couteau), rareté, chance en %]
// Rareté d'un couteau = celle de sa finition (« base » = Commun à Épique, « * » = n'importe lequel).
export const CASES = {
  armes: { name: 'Caisse d’Arsenal', color: '#5ec8ff', desc: 'Skins d’armes de toutes raretés, et une infime chance de couteau ★.',
    pools: [['ws', 'commun', 52], ['ws', 'rare', 27], ['ws', 'epique', 13.5], ['ws', 'legendaire', 5.5], ['ws', 'mythique', 1.75], ['knife', '*', 0.25]] },
  perso: { name: 'Caisse de Héros', color: '#7dffb0', desc: 'Skins de personnage, dont des héros exclusifs aux caisses.',
    pools: [['skin', 'rare', 52], ['skin', 'epique', 31], ['skin', 'legendaire', 13], ['skin', 'mythique', 4]] },
  couteaux: { name: 'Caisse de Couteaux', color: '#ffd27a', desc: 'Un couteau ★ garanti, parfois une finition exclusive.',
    pools: [['knife', 'base', 60], ['knife', 'legendaire', 27], ['knife', 'mythique', 10], ['knife', 'ultra', 3]] },
  mixte: { name: 'Caisse Légendaire', color: '#ff5ea8', desc: 'La plus rare : héros et couteaux ★, avec de bien meilleures chances.',
    pools: [['skin', 'rare', 22], ['skin', 'epique', 26], ['skin', 'legendaire', 18], ['skin', 'mythique', 9], ['knife', 'base', 15], ['knife', 'legendaire', 7], ['knife', 'mythique', 2.4], ['knife', 'ultra', 0.6]] },
};
// anciennes caisses des profils existants → nouvelles caisses
export const CASE_RENAME = { rang: 'armes', bienvenue: 'armes', prestige: 'mixte' };
// un doublon est converti en Éclats
export const DUPE_REFUND = { commun: 30, rare: 60, epique: 120, legendaire: 250, mythique: 500, couteau: 1000 };
// skins de héros qu'une caisse peut donner : ceux de la boutique (sauf le cadeau gratuit) et les exclusifs caisse
const caseSkin = (s) => s.cas || (s.shop && s.price !== 0);
const knGrade = (k, r) => (r === '*' ? true : r === 'base' ? ['commun', 'rare', 'epique'].includes(k.grade) : k.grade === r);
function poolItems(t, r) {
  if (t === 'ws') return WSKINS.filter((w) => w.rar === r).map((w) => ({ kind: 'ws', id: w.id, rar: w.rar }));
  if (t === 'skin') return SKINS.filter((s) => caseSkin(s) && s.rar === r).map((s) => ({ kind: 'skin', id: s.id, rar: s.rar }));
  return KNIVES.filter((k) => !k.lvl && knGrade(k, r)).map((k) => ({ kind: 'knife', id: k.id, rar: 'couteau', grade: k.grade }));
}
// catégories non vides d'une caisse (les chances sont recalculées sur 100 % si l'une est vide)
function casePools(kind) {
  const C = CASES[kind] || CASES.armes;
  const L = C.pools.map(([t, r, p]) => ({ t, r, p, items: poolItems(t, r) })).filter((x) => x.items.length);
  const tot = L.reduce((a, x) => a + x.p, 0);
  for (const x of L) x.p = (x.p / tot) * 100;
  return L;
}
// tout ce qu'une caisse peut contenir (affichage, bande déroulante)
export function casePool(kind) { return casePools(kind).flatMap((x) => x.items); }
// chances affichées : [libellé, couleur, %]
export function caseOdds(kind) {
  return casePools(kind).map(({ t, r, p }) => {
    const R = COS_RAR[r === 'base' || r === '*' ? 'couteau' : r];
    const label = t === 'ws' ? `Skin d’arme ${R.label}` : t === 'skin' ? `Héros ${R.label}` : `★ Couteau${r === 'base' || r === '*' ? '' : ' ' + R.label}`;
    return [label, t === 'knife' && (r === 'base' || r === '*') ? COS_RAR.couteau.color : R.color, Math.round(p * 10) / 10];
  });
}
// probabilité d'obtenir un objet dans une caisse : sa catégorie (rareté) et l'objet exact, entre 0 et 1
export function dropOdds(kind, it) {
  const P = casePools(kind).find((x) => x.items.some((y) => y.kind === it.kind && y.id === it.id));
  return P ? { cat: P.p / 100, item: P.p / 100 / P.items.length } : null;
}
// tirage : d'abord la catégorie selon les chances, puis un objet de cette catégorie
export function rollCase(kind, rnd = Math.random) {
  const L = casePools(kind);
  let x = rnd() * 100;
  for (const P of L) { if (x < P.p) return P.items[Math.floor(rnd() * P.items.length)]; x -= P.p; }
  const P = L[L.length - 1]; return P.items[Math.floor(rnd() * P.items.length)];
}

// Caisses gagnées en montant de niveau (rares) : une Caisse d'Arsenal tous les 4 niveaux, des Héros tous les 10,
// des Couteaux tous les 30 et une Légendaire tous les 50
export function levelCaseKinds(L) {
  const k = [];
  if (L % 4 === 0) k.push('armes');
  if (L % 10 === 0) k.push('perso');
  if (L % 30 === 0) k.push('couteaux');
  if (L % 50 === 0) k.push('mixte');
  return k;
}
// Caisses gagnées à chaque nouvelle division en classé (step 1 = Bronze I … 9 = Diamant III, 10 = ECHOMASTER) :
// une Caisse d'Arsenal par division ; entrer dans un nouveau rang ajoute des Héros, le plus haut rang des Couteaux,
// et ECHOMASTER donne aussi une Légendaire
export function rankCaseKinds(step) {
  if (step >= 10) return ['mixte', 'couteaux', 'perso', 'armes', 'armes'];
  const T = Math.floor((step - 1) / 3) + 1, entry = step % 3 === 1;
  return [...(entry && T >= 3 ? ['couteaux'] : []), ...(entry && T >= 2 ? ['perso'] : []), 'armes'];
}

// Prix des skins de personnage en boutique, selon la rareté
export const SKIN_PRICE = { rare: 400, epique: 800, legendaire: 1500, mythique: 2500 };
