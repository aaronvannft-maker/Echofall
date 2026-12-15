// Cosmétiques : monnaie (Éclats), finitions d'armes, skins d'armes, couteaux, caisses et boutique.
// Données pures (aucun rendu ici). Les identifiants sont stables : ne jamais les renuméroter.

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
};
export const finishOf = (k) => FINISHES[k] || FINISHES.acier;

// Skins d'armes : une finition sur une arme précise (« Ruche | Lave en fusion »)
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
];
export const KNIVES = KN.map(([id, type, f, lvl]) => ({ id, type, f, lvl: lvl || 0, rar: 'couteau' }));
export const knifeById = (id) => KNIVES.find((x) => x.id === id) || null;
export const knifeName = (k) => `★ ${KNIFE_TYPES[k.type].name}${k.f === 'acier' ? '' : ' | ' + FINISHES[k.f].name}`;
export const wskinName = (s, weapons) => `${weapons && weapons[s.w] ? weapons[s.w].name : s.w} | ${FINISHES[s.f].name}`;

// Caisses : obtenues à chaque nouvelle division atteinte en classé (Prestige quand on change de rang)
export const CASES = {
  rang: { name: 'Caisse de rang', color: '#5ec8ff', odds: { commun: 52, rare: 26, epique: 13, legendaire: 6, mythique: 2.2, couteau: 0.8 } },
  prestige: { name: 'Caisse Prestige', color: '#ffc94d', odds: { commun: 25, rare: 33, epique: 22, legendaire: 12, mythique: 5.5, couteau: 2.5 } },
  bienvenue: { name: 'Caisse de bienvenue', color: '#c77dff', odds: { commun: 52, rare: 26, epique: 13, legendaire: 6, mythique: 2.2, couteau: 0.8 } },
};
// un doublon est converti en Éclats
export const DUPE_REFUND = { commun: 30, rare: 60, epique: 120, legendaire: 250, mythique: 500, couteau: 1000 };
// contenu possible d'une caisse (pour l'affichage et la roulette)
export function casePool() {
  return [...WSKINS.map((s) => ({ kind: 'ws', id: s.id, rar: s.rar })), ...KNIVES.filter((k) => !k.lvl).map((k) => ({ kind: 'knife', id: k.id, rar: 'couteau' }))];
}
// tirage : d'abord la rareté selon les chances, puis un objet de cette rareté
export function rollCase(kind, rnd = Math.random) {
  const C = CASES[kind] || CASES.rang, pool = casePool();
  let r = rnd() * 100, rar = 'commun';
  for (const k of RAR_ORDER) { const p = C.odds[k] || 0; if (r < p) { rar = k; break; } r -= p; }
  const list = pool.filter((x) => x.rar === rar);
  return list[Math.floor(rnd() * list.length)] || pool[0];
}

// Prix des skins de personnage en boutique, selon la rareté
export const SKIN_PRICE = { rare: 400, epique: 800, legendaire: 1500, mythique: 2500 };
