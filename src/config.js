// ECHOFALL — configuration centrale du jeu
export const VERSION = '2.6';
// Date de build lisible (heure de Paris), ex. « 14/12 20:41 »
export const BUILD = (() => {
  try {
    const d = new Date(__BUILD_TIME__);
    const f = d.toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '');
    return f + (__BUILD_SHA__ ? ' · ' + __BUILD_SHA__ : '');
  } catch (e) { return ''; }
})();
export const NET_PREFIX = 'echofall-v1-';

export const HEX_R = 60;          // rayon d'un secteur (hexagone) en mètres
export const GRID_RADIUS = 3;     // 37 secteurs

export const SHIP = { y: 190, speed: 30 };

export const P = {
  radius: 0.4, height: 1.8, crouchHeight: 1.15, eye: 1.62, crouchEye: 1.0,
  walk: 5.4, sprint: 8.2, crouch: 2.9, jump: 6.6, gravity: 20, step: 0.55,
  slideBoost: 11.5, slideTime: 0.95,
  voidY: -90, maxHp: 100,
};

// Zones de tir (hauteur du centre, rayon) calées sur les personnages (tête volumineuse)
export const HITBOX = { head: [1.37, 0.37], body: [0.72, 0.36], legs: [0.28, 0.3] };
export const GRAPPLE = { range: 60, speed: 30, charges: 2, recharge: 9, maxTime: 1.8 };
// Événements de secteur (battle royale et bac à sable) : un biome précis, une durée, une annonce
export const SECTOR_EVENTS = {
  lava: { name: 'Pluie de lave', biome: 'volcan', dur: 18, ico: '🌋', desc: 'Le volcan crache des bombes : surveille les cercles rouges' },
  blackout: { name: 'Panne de courant', biome: 'ville', biomes: ['ville', 'village', 'kasbah'], dur: 45, ico: '🌑', desc: 'Le quartier plonge dans le noir, la carte est brouillée' },
  tide: { name: 'Marée haute', biome: 'lagon', dur: 55, ico: '🌊', desc: "Le lagon déborde sur la plage" },
  blizzard: { name: 'Blizzard', biome: 'pics', biomes: ['pics', 'toundra', 'glacier', 'sapins'], dur: 50, ico: '❄️', desc: 'Tempête de neige : on n’y voit plus au-delà de 30 m', storm: '#e4ecfa' },
  sandstorm: { name: 'Tempête de sable', biome: 'dunes', biomes: ['dunes', 'salines', 'canyon'], dur: 50, ico: '🌪️', desc: 'Le sable masque tout au-delà de 30 m', storm: '#e2b27c' },
};
export const LAVA_BOMB = { fall: 2.2, r: 6, dmg: 55, min: 8 };
// Anomalies : une règle spéciale tirée au hasard à chaque partie (battle royale et classé ; au choix en bac à sable)
export const ANOMALIES = {
  lune: { name: 'Gravité lunaire', ico: '🌙', color: '#c9d4ff', desc: 'Gravité divisée par deux : sauts immenses, chutes lentes' },
  or: { name: "Ruée vers l'or", ico: '💰', color: '#ffd24a', desc: 'Butin au sol bien plus rare, coffres remplis d’épiques' },
  primes: { name: 'Chasseurs de primes', ico: '🎯', color: '#ff5a6e', desc: 'Le meilleur tueur est révélé sur la carte : abats-le pour un butin légendaire' },
  adrenaline: { name: 'Adrénaline', ico: '⚡', color: '#7dff9a', desc: 'Tout le monde court plus vite et régénère ses PV hors combat' },
  reliques: { name: 'Pluie de reliquaires', ico: '📦', color: '#ffb547', desc: 'Un reliquaire légendaire tombe chaque minute' },
  brume: { name: 'Brume épaisse', ico: '🌫️', color: '#d4dceb', desc: 'Visibilité réduite à 90 m : place aux embuscades' },
  festin: { name: 'Festin', ico: '🍖', color: '#ff9a5c', desc: 'Chaque élimination rend 50 PV et 25 de bouclier' },
  chaos: { name: 'Chaos', ico: '🌀', color: '#c78cff', desc: 'Les événements de secteur s’enchaînent sans répit' },
};
export const ANOMALY_KEYS = Object.keys(ANOMALIES);
// réglages des anomalies : prime (kills mini, révélation toutes les N s), régénération, gravité, vitesse, brume
export const ANOM = { bountyKills: 2, bountyEvery: 5, regen: 4, regenDelay: 5, moonG: 0.5, speedK: 1.16, fogFar: 92, visK: 0.55 };
// Contrats : petites missions personnelles en battle royale (récompense au sol + XP)
export const CONTRACTS = {
  chasse: { ico: '🗡️', name: 'Chasseur', text: 'Élimine N adversaire', plural: 'Élimine N adversaires', n: [1, 2] },
  pillage: { ico: '🗝️', name: 'Pilleur', text: 'Ouvre N coffres', n: [2, 3] },
  degats: { ico: '💥', name: 'Artilleur', text: 'Inflige N dégâts', n: [200, 350] },
  balise: { ico: '📡', name: 'Éclaireur', text: 'Active la balise', n: [1, 1] },
  route: { ico: '🏎️', name: 'Pilote', text: 'Parcours N m en véhicule', n: [400, 700] },
};
export const CONTRACT_KEYS = Object.keys(CONTRACTS);
export const CONTRACT = { first: 45, gap: 18, time: 150, beaconR: 7, xp: 70 };
// Arène : une règle par manche, puis une prolongation où la zone rétrécit
export const ARENA_RULES = {
  normal: { name: 'Classique', desc: 'Armes de la manche' },
  lowgrav: { name: 'Faible gravité', desc: 'Les sauts portent très loin' },
  anchor: { name: 'Ancre seulement', desc: 'Poings ×2 et Ancre illimitée' },
  snipers: { name: "Tireurs d'élite", desc: 'Lancier et Vigie uniquement' },
};
export const ARENA_OT = { after: 70, dur: 45, r0: 175, r1: 9, dps: 8 };
export const RESONANCE = { perKill: 40, perDmg: 0.2, passive: 0.35, radius: 75, duration: 6 };
export const ECHO = { time: 40, hp: 40, shards: 3, reviveHp: 50 };

export const RARITY = [
  { key: 'C', name: 'Commun', color: '#c3cad6', mult: 1.0 },
  { key: 'R', name: 'Rare', color: '#4aa8ff', mult: 1.12 },
  { key: 'É', name: 'Épique', color: '#c06cff', mult: 1.25 },
  { key: 'L', name: 'Légendaire', color: '#ffb547', mult: 1.4 },
];

export const AMMO = {
  light: { name: 'Munitions légères', short: 'Légères', color: '#ffd76a', pack: 30, max: 210 },
  heavy: { name: 'Munitions lourdes', short: 'Lourdes', color: '#7ef0a8', pack: 20, max: 120 },
  shells: { name: 'Cartouches', short: 'Cartouches', color: '#ff7b6b', pack: 8, max: 40 },
  energy: { name: "Cellules d'énergie", short: 'Énergie', color: '#7ae7ff', pack: 30, max: 150 },
};
export const AMMO_KEYS = Object.keys(AMMO);

export const WEAPONS = {
  fists: { name: 'Poings', cls: 'Mêlée', ammo: null, dmg: 28, rpm: 110, auto: true, mag: 0, reload: 0, hip: 0, ads: 0, range: 2.6, head: 1, recoil: 0, zoom: 1, melee: true, move: 1.05,
    desc: 'Toujours disponibles. Rapides, mais il faut être au contact.' },
  aiguille: { name: 'Pistolet tactique', cls: 'Pistolet', ammo: 'light', dmg: 19, rpm: 380, auto: false, mag: 14, reload: 1.3, hip: 0.02, ads: 0.006, range: 90, head: 1.8, recoil: 0.012, zoom: 1.3, move: 1,
    desc: 'Pistolet semi-automatique précis. Idéal pour survivre aux premières secondes.' },
  ruche: { name: 'Pistolet-mitrailleur', cls: 'Mitraillette', ammo: 'light', dmg: 12, rpm: 880, auto: true, mag: 30, reload: 1.7, hip: 0.035, ads: 0.02, range: 55, head: 1.6, recoil: 0.006, zoom: 1.3, move: 1.05,
    desc: 'Cadence infernale. Domine les combats en intérieur.' },
  strate: { name: "Fusil d'assaut", cls: "Fusil d'assaut", ammo: 'heavy', dmg: 19, rpm: 600, auto: true, mag: 28, reload: 2.1, hip: 0.032, ads: 0.007, range: 160, head: 1.8, recoil: 0.01, zoom: 1.7, move: 0.95,
    desc: 'Polyvalent et stable à moyenne distance.' },
  eventail: { name: 'Fusil à pompe', cls: 'Fusil à pompe', ammo: 'shells', dmg: 11, pellets: 9, rpm: 72, auto: false, mag: 6, reload: 2.6, hip: 0.09, ads: 0.065, range: 28, head: 1.5, recoil: 0.05, zoom: 1.15, move: 0.95,
    desc: '9 plombs en éventail. Dévastateur à bout portant.' },
  lancier: { name: 'Fusil de précision', cls: 'Fusil de précision', ammo: 'heavy', dmg: 92, rpm: 44, auto: false, mag: 4, reload: 2.9, hip: 0.09, ads: 0.0006, range: 420, head: 2.0, recoil: 0.07, zoom: 4.5, scope: true, move: 0.85,
    desc: 'Lunette x4.5. Un tir à la tête brise presque tout.' },
  refracteur: { name: 'Fusil laser', cls: 'Arme à énergie', ammo: 'energy', dmg: 7, rpm: 620, auto: true, mag: 45, reload: 2.3, hip: 0.012, ads: 0.006, range: 48, head: 1.3, recoil: 0.002, zoom: 1.4, beam: true, ramp: 1.9, move: 1,
    desc: 'Rayon continu : plus tu restes sur ta cible, plus il chauffe (jusqu’à x1.9).' },
  orage: { name: 'Lance-grenades', cls: 'Lance-grenades', ammo: 'energy', ammoPer: 5, dmg: 80, splash: 5, rpm: 55, auto: false, mag: 3, reload: 3.0, hip: 0.01, ads: 0.004, range: 200, head: 1, recoil: 0.08, zoom: 1.3, proj: { speed: 55, grav: 6 }, move: 0.9, special: true,
    desc: 'Arme de Reliquaire. Grenade explosive à zone d’effet (5 m).' },
  tonnerre: { name: 'Pistolet lourd', cls: 'Pistolet', ammo: 'light', dmg: 44, rpm: 150, auto: false, mag: 6, reload: 2.0, hip: 0.03, ads: 0.004, range: 120, head: 2.0, recoil: 0.05, zoom: 1.35, move: 1,
    desc: 'Six coups lourds. Deux balles bien placées suffisent.' },
  faucheuse: { name: 'Mitrailleuse légère', cls: 'Mitrailleuse', ammo: 'heavy', dmg: 16, rpm: 760, auto: true, mag: 60, reload: 3.6, hip: 0.05, ads: 0.013, range: 140, head: 1.5, recoil: 0.008, zoom: 1.5, move: 0.85,
    desc: 'Chargeur de 60. Lente à recharger, impossible à arrêter en rafale.' },
  vigie: { name: 'Carabine spéciale', cls: 'Fusil de tireur', ammo: 'heavy', dmg: 41, rpm: 210, auto: false, mag: 10, reload: 2.4, hip: 0.05, ads: 0.0025, range: 260, head: 1.9, recoil: 0.03, zoom: 2.6, move: 0.92,
    desc: 'Semi-automatique à longue portée, viseur x2,6. Punit ceux qui restent à découvert.' },
  bullpup: { name: 'Fusil bullpup', cls: "Fusil d'assaut", ammo: 'heavy', dmg: 17, rpm: 720, auto: true, mag: 30, reload: 2.3, hip: 0.028, ads: 0.008, range: 140, head: 1.7, recoil: 0.009, zoom: 1.8, move: 0.98,
    desc: 'Chargeur derrière la poignée : long canon dans un corps court. Rapide et précis.' },
};
// (nouvelles armes ajoutées à la fin : les numéros des anciennes ne changent pas sur le réseau)
export const WEAPON_KEYS = ['aiguille', 'tonnerre', 'ruche', 'strate', 'bullpup', 'faucheuse', 'eventail', 'vigie', 'lancier', 'refracteur', 'orage'];
export const WEAPON_IDS = ['fists', 'aiguille', 'ruche', 'strate', 'eventail', 'lancier', 'refracteur', 'orage', 'tonnerre', 'faucheuse', 'vigie', 'bullpup'];

export const ITEMS = {
  pansement: { name: 'Pansement', kind: 'heal', hp: 20, time: 2.2, max: 8, color: '#ff8fa3', icon: '✚', desc: '+20 PV (2,2 s)' },
  kit: { name: 'Kit de soin', kind: 'heal', hp: 100, time: 5.5, max: 3, color: '#ff4d6d', icon: '✚', desc: 'PV au maximum (5,5 s)' },
  cellule: { name: 'Cellule de bouclier', kind: 'shield', sh: 25, time: 2.2, max: 8, color: '#6ad8ff', icon: '⬢', desc: '+25 bouclier (2,2 s)' },
  batterie: { name: 'Batterie de bouclier', kind: 'shield', sh: 125, time: 4.5, max: 3, color: '#2f8bff', icon: '⬢', desc: 'Bouclier au maximum (4,5 s)' },
  onde: { name: 'Grenade à onde', kind: 'throw', max: 4, color: '#ffcf5a', icon: '◉', desc: 'Onde de choc : 35 dégâts et projection.' },
  brume: { name: 'Grenade brume', kind: 'throw', max: 4, color: '#c9d3e6', icon: '☁', desc: 'Nuage opaque pendant 12 s.' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

// Plaques d'armure : bouclier max par rareté
export const ARMOR_MAX = [50, 75, 100, 125];

export const BIOMES = {
  verdance: { name: 'Verdance', ground: ['#62c9a0', '#55b994', '#79d6ac'], rock: '#8b80ad', trees: [10, 16], rocks: [3, 6], crystals: [0, 2], buildings: [1, 2], ruin: 0.2,
    leaf: ['#2fb89a', '#7be0b0', '#1f9e8a', '#5fd38e'], trunk: '#6b4a5e', crystal: ['#7af0ff'] },
  cristaux: { name: 'Champs de Cristal', ground: ['#9d8fe0', '#8d7fd6', '#b0a3ec'], rock: '#6e62a8', trees: [2, 4], rocks: [3, 5], crystals: [9, 14], buildings: [1, 2], ruin: 0.5,
    leaf: ['#e08ad8', '#c86fe0', '#f2a6e6'], trunk: '#5d4a7e', crystal: ['#7af0ff', '#ff7ae0', '#b7a0ff'] },
  ruines: { name: "Ruines d'Aube", ground: ['#e8c590', '#dcb47f', '#f0d3a3'], rock: '#b59a86', trees: [2, 5], rocks: [4, 8], crystals: [0, 2], buildings: [3, 5], ruin: 0.85,
    leaf: ['#f0a05a', '#e0784f', '#f6c46b'], trunk: '#7a5a52', crystal: ['#ffd27a'] },
  cite: { name: 'Cité Suspendue', ground: ['#cfc7e0', '#c0b7d6', '#ddd6ec'], rock: '#9a92b8', trees: [3, 6], rocks: [0, 2], crystals: [1, 3], buildings: [4, 6], ruin: 0.0, tall: true,
    leaf: ['#7be0b0', '#5fc9a0'], trunk: '#6b4a5e', crystal: ['#7af0ff'] },
  braise: { name: 'Plaines de Braise', ground: ['#e88a6a', '#d9775c', '#f09b7a'], rock: '#9c5f62', trees: [1, 3], rocks: [8, 13], crystals: [2, 5], buildings: [1, 3], ruin: 0.6,
    leaf: ['#ffcf6a', '#ff9f5a'], trunk: '#6b4048', crystal: ['#ffb35a', '#ff6a6a'] },
  montagne: { name: 'Hautes Cimes', ground: ['#7fb08e', '#6fa080', '#93c09e'], rock: '#8a8aa6', trees: [12, 18], rocks: [6, 10], crystals: [0, 1], buildings: [0, 1], ruin: 0.3, snow: '#f4f6ff',
    leaf: ['#2f8f78', '#3fa58a', '#257a6a'], trunk: '#5b4252', crystal: ['#bfe8ff'] },
  jungle: { name: 'Jungle Émeraude', ground: ['#3f9a62', '#358a56', '#4fae70'], rock: '#6f8a7a', trees: [34, 46], rocks: [3, 6], crystals: [0, 1], buildings: [0, 2], ruin: 0.9, style: 'temple',
    leaf: ['#1f9a5a', '#2fb86a', '#14804e', '#5fd06a'], trunk: '#5e4632', crystal: ['#8affb0'] },
  lagon: { name: 'Lagon Turquoise', ground: ['#eadba8', '#e0cf98', '#f2e6bc'], rock: '#b8a48e', trees: [6, 10], rocks: [2, 4], crystals: [0, 0], buildings: [1, 2], ruin: 0.1, style: 'cabin',
    leaf: ['#3fc48a', '#6ad89a'], trunk: '#8a6a4e', crystal: ['#7af0ff'] },
  ville: { name: 'Ville Basse', ground: ['#9a94ae', '#8f89a4', '#a59fb8'], rock: '#7a7490', trees: [0, 0], rocks: [0, 0], crystals: [0, 0], buildings: [0, 0], ruin: 0, style: 'hlm',
    leaf: ['#4fb88a', '#6ac89a', '#3fa07a'], trunk: '#6b4a5e', crystal: ['#7af0ff'] },
  volcan: { name: 'Volcan Ardent', ground: ['#5a4650', '#4e3c46', '#68525c'], rock: '#3a3038', trees: [2, 4], rocks: [12, 18], crystals: [2, 4], buildings: [0, 1], ruin: 1, lava: true,
    leaf: ['#5a4a4a', '#6a5050'], trunk: '#3a2a2a', crystal: ['#ff7a3a', '#ffb35a'] },

  // ---- Givrecime (carte enneigée) ----
  toundra: { name: 'Toundra Blanche', ground: ['#dde5f1', '#d0d9e8', '#e7edf7'], rock: '#8e98b6', trees: [7, 11], rocks: [4, 7], crystals: [0, 2], buildings: [1, 2], ruin: 0.2, style: 'chalet', snowy: true,
    leaf: ['#2f6f66', '#3a7f74', '#285f5a'], trunk: '#5b4a52', crystal: ['#bff4ff'] },
  sapins: { name: 'Forêt de Sapins', ground: ['#d6e0ec', '#c8d3e3', '#e2e9f4'], rock: '#7f8aa8', trees: [30, 40], rocks: [3, 6], crystals: [0, 1], buildings: [0, 2], ruin: 0.3, style: 'chalet', snowy: true,
    leaf: ['#25645a', '#2f7266', '#1f574f'], trunk: '#4f3e46', crystal: ['#bff4ff'] },
  pics: { name: 'Pics Gelés', ground: ['#cfd8e8', '#c2ccde', '#dbe3f0'], rock: '#7a84a4', trees: [8, 12], rocks: [7, 11], crystals: [1, 3], buildings: [0, 1], ruin: 0.3, snow: '#f4f7ff', snowy: true,
    leaf: ['#25645a', '#2f7266'], trunk: '#4f3e46', crystal: ['#bff4ff', '#9fe4ff'] },
  glacier: { name: 'Lac Gelé', ground: ['#b8daf0', '#a9cfea', '#c8e4f6'], rock: '#7fa4c4', trees: [0, 2], rocks: [2, 4], crystals: [8, 12], buildings: [1, 2], ruin: 0, style: 'chalet', ice: true, snowy: true,
    leaf: ['#25645a'], trunk: '#4f3e46', crystal: ['#c8f6ff', '#8fe0ff', '#e0f4ff'] },
  village: { name: 'Village des Neiges', ground: ['#d8e0ec', '#cbd4e4', '#e4eaf4'], rock: '#8a8ea8', trees: [4, 7], rocks: [1, 3], crystals: [0, 1], buildings: [4, 6], ruin: 0, style: 'chalet', tall: true, snowy: true,
    leaf: ['#2f6f66', '#3a7f74'], trunk: '#5b4a52', crystal: ['#ffd27a'] },
  sources: { name: 'Sources Chaudes', ground: ['#c9d2de', '#bcc6d4', '#d6dee8'], rock: '#6f7690', trees: [4, 7], rocks: [8, 12], crystals: [0, 2], buildings: [0, 1], ruin: 0.4, style: 'chalet', snowy: true,
    leaf: ['#2f6f66', '#3a7f74'], trunk: '#5b4a52', crystal: ['#9ff6e8'] },
  // ---- Mer de Dunes (carte désertique) ----
  dunes: { name: 'Mer de Dunes', ground: ['#efc78a', '#e4b876', '#f5d49c'], rock: '#c4926a', trees: [3, 6], rocks: [2, 4], crystals: [0, 1], buildings: [0, 1], ruin: 0.85, cactus: true,
    leaf: ['#5a9a5a', '#6aaa62'], trunk: '#8a6a4e', crystal: ['#ffd27a'] },
  canyon: { name: 'Canyon Rouge', ground: ['#d98c5c', '#cc7c4e', '#e49c6c'], rock: '#a4553c', trees: [4, 7], rocks: [6, 10], crystals: [0, 2], buildings: [0, 2], ruin: 0.5, cactus: true,
    leaf: ['#c89a4a', '#b8863e', '#a8a04a'], trunk: '#5e4030', crystal: ['#ffb35a'] },
  oasis: { name: 'Oasis', ground: ['#e9cf94', '#dfc282', '#f1dca8'], rock: '#b89a72', trees: [8, 12], rocks: [2, 4], crystals: [0, 0], buildings: [1, 2], ruin: 0.2, style: 'adobe',
    leaf: ['#3fae6a', '#5ac47a'], trunk: '#8a6a4e', crystal: ['#7af0ff'] },
  kasbah: { name: 'Kasbah', ground: ['#e2c08e', '#d6b27e', '#ebcc9c'], rock: '#b48a66', trees: [2, 4], rocks: [0, 2], crystals: [0, 1], buildings: [5, 7], ruin: 0.1, style: 'adobe', tall: true,
    leaf: ['#3fae6a', '#5ac47a'], trunk: '#8a6a4e', crystal: ['#ffd27a'] },
  salines: { name: 'Salines', ground: ['#f2ece2', '#e8e0d2', '#f8f4ec'], rock: '#c8b8a8', trees: [0, 0], rocks: [2, 4], crystals: [5, 9], buildings: [0, 1], ruin: 0.7, cactus: true,
    leaf: ['#5a9a5a'], trunk: '#8a6a4e', crystal: ['#ffc6dc', '#fff0f6', '#ffd8a8'] },
};

// ---------- Cartes : une tirée au hasard à chaque partie (ou choisie par l'hôte) ----------
// counts : nombre de secteurs par biome (complété au hasard) · center : biome du secteur central
// sky/fog/hemi/sun/clouds/isles/under : ambiance · weather : particules (lucioles, neige, sable)
export const MAPS = {
  archipel: {
    name: "L'Archipel", sub: 'Îles prismatiques au crépuscule', ico: '🏝️', color: '#ff9ec7',
    counts: { verdance: 6, montagne: 5, jungle: 5, lagon: 4, cristaux: 3, ruines: 3, braise: 3, ville: 3, cite: 2, volcan: 2 },
    center: 'cite', centerName: 'Le Prisme', prism: '#7af0ff', arena: 'montagne', events: ['lava', 'blackout', 'tide'],
    sky: { top: '#170f38', mid: '#5c3885', hor: '#ff9e8c', low: '#c48aa8', sun: '#ffbf80', stars: 1, aurora: 0 },
    fog: '#c48aa8', hemi: ['#d7c8ff', '#ffa58a', 2.1], sun: ['#ffd9b5', 2.4], clouds: ['#8c5c9e', '#ffd1d6'], isles: ['#a98fc4', '#5d4a86'], under: ['#4a3a78', '#2b2152'], weather: 'motes',
  },
  givre: {
    name: 'Givrecime', sub: 'Sommets enneigés sous les aurores', ico: '❄️', color: '#9fe4ff',
    counts: { toundra: 7, sapins: 8, pics: 6, glacier: 5, village: 5, sources: 4 },
    center: 'village', centerName: 'La Couronne de Givre', prism: '#bff4ff', arena: 'sapins', events: ['blizzard', 'blackout'],
    sky: { top: '#070b26', mid: '#22386e', hor: '#b4cff5', low: '#8ea6d0', sun: '#dfeaff', stars: 1, aurora: 1 },
    fog: '#9eb3d8', hemi: ['#d4e2ff', '#7d8fc0', 1.75], sun: ['#e6eeff', 1.9], clouds: ['#56669a', '#eef4ff'], isles: ['#e2eaf6', '#56668f'], under: ['#46557f', '#222a4c'], weather: 'snow',
  },
  dunes: {
    name: 'Mer de Dunes', sub: 'Désert brûlant et cités d’argile', ico: '🏜️', color: '#ffc46a',
    counts: { dunes: 8, canyon: 7, oasis: 5, kasbah: 5, salines: 4, ruines: 4 },
    center: 'kasbah', centerName: 'La Citadelle d’Or', prism: '#ffd27a', arena: 'canyon', events: ['sandstorm', 'blackout'],
    sky: { top: '#2a5aa0', mid: '#79a8d8', hor: '#ffe2b4', low: '#eec08e', sun: '#fff2c8', stars: 0, aurora: 0 },
    fog: '#eccb9c', hemi: ['#fff1dc', '#d8946a', 1.85], sun: ['#fff0d0', 2.5], clouds: ['#c4885e', '#fff2dc'], isles: ['#e6b070', '#93573a'], under: ['#8a4a36', '#4a2620'], weather: 'dust',
  },
};
export const MAP_KEYS = Object.keys(MAPS);

export const HEX_NAMES = [
  'Le Verger Suspendu', "Champs d'Opale", 'Faille de Nacre', 'Le Belvédère', 'Quartier Lumen',
  'Plaine Cendrée', 'Les Orgues', 'Bastion Ivoire', "Jardins d'Écume", "Récif d'Ambre",
  'Halle des Échos', 'Le Sanctuaire', 'Pointe Céleste', 'Les Terrasses', 'Mont Vesper',
  'Cratère Doux', 'Hameau Brisé', 'Port-Nuée', "L'Observatoire", 'Clairière Nova', 'Les Arches',
  'Pic Aurore', 'Les Lianes', 'Anse Cobalt', 'Quartier des Tours', 'Gueule de Feu', 'Col du Givre',
  'Temple Vert', 'Baie des Lucioles', 'Les Barres', 'Coulée Rouge', 'Crête Pâle', 'Marais Doré',
  'Atoll Perdu', 'Rue des Néons', 'Forge Noire', 'Vallon Secret', 'Grand Ensemble', 'Les Cascades',
];

export const MAP_NAMES = {
  archipel: HEX_NAMES,
  givre: ['Col des Loups', 'Combe Blanche', 'Le Grand Névé', 'Bois-Givré', 'Refuge du Cerf', 'Pic Boréal', 'Lac Miroir', 'Les Séracs',
    'Hameau des Lanternes', 'Val Glacé', 'Source Fumante', 'Crête de Cristal', 'Les Congères', 'Forêt du Silence', 'Moraine Bleue', 'Le Belvédère Polaire',
    'Chalets Perdus', 'Mont Frimas', 'Anse de Glace', 'Bains de Brume', 'Les Stalactites', 'Plateau Nordique', 'Clairière Aurore', 'Gorge du Vent',
    'Le Téléphérique', 'Pointe des Phoques', 'Les Igloos', 'Faille Azur', 'Vallon des Sapins', 'Mont Hiver', 'Lac aux Étoiles', 'La Scierie',
    'Plaine des Yacks', 'Combe aux Ours', 'Fjord Pâle', 'Grotte Bleue', 'Les Tourbières'],
  dunes: ['Erg Doré', 'Puits des Nomades', 'Canyon Écarlate', 'Médina Haute', 'Souk des Vents', 'Oued Sec', 'Les Mesas', 'Palmeraie',
    'Chott Blanc', 'Tombeau des Rois', 'Caravansérail', 'Arche du Soleil', 'Dune Chantante', 'Ksar Rouge', 'Lac de Sel', 'Les Cheminées',
    'Ravin du Scorpion', 'Fort de Sable', 'Source Cachée', 'Plateau Brûlé', 'Les Obélisques', 'Mirage', 'Vallée des Os', 'Porte du Désert',
    'Col des Chameaux', 'Les Greniers', 'Grande Mosaïque', 'Cuvette Rose', 'Pic Ocre', 'Les Jardins Suspendus', 'Aiguilles Rouges', 'Mer de Sel',
    'Bastion d’Argile', 'Les Tamaris', 'Canyon Bleu', 'Repos du Vent', 'La Dune Mère'],
};
export const BOT_NAMES = ['Vesper', 'Nox', 'Kaïro', 'Lumen', 'Orion_7', 'Sable', 'Zéphyr', 'Mirage', 'Astra', 'Brume',
  'Cobalt', 'Ember', 'Fenrir', 'Halo', 'Iris', 'Jinx', 'Kestrel', 'Lynx', 'Mistral', 'Nébula', 'Onyx', 'Pixel',
  'Quartz', 'Rook', 'Solstice', 'Talon', 'Umbra', 'Vortex', 'Wisp', 'Xéno', 'Yuki', 'Zénith', 'Ashkii', 'Corvo', 'Dune', 'Elara'];

export const PLAYER_COLORS = ['#5ef2ff', '#ff6b8b', '#ffd166', '#7cff9b', '#b388ff', '#ff9f43', '#4dabf7', '#f783ac',
  '#a9e34b', '#e599f7', '#63e6be', '#ffa8a8'];

// Flags d'état réseau
export const F = { crouch: 1, slide: 2, fall: 4, glide: 8, ship: 16, grapple: 32, fire: 64, ads: 128, heal: 256, veh: 512 };
export const ST = { alive: 0, echo: 1, dead: 2 };
export const ST_NAMES = ['alive', 'echo', 'dead'];

// Calendrier de « La Chute » (secondes, multiplié par la vitesse de partie)
export const COLLAPSE_PLAN = [
  { n: 12, warn: 90, fall: 120 },
  { n: 10, warn: 165, fall: 195 },
  { n: 7, warn: 235, fall: 260 },
  { n: 4, warn: 290, fall: 312 },
  { n: 2, warn: 335, fall: 355 },
  { n: 1, warn: 375, fall: 395 },
];
export const VOID_START = 415;
export const RELIC_TIMES = [170, 290];
// Arènes (1v1 … 4v4) : petite carte sans effondrement
export const ARENA_PLAN = [];

export function falloff(w, d) {
  const half = w.range * 0.5;
  if (d <= half) return 1;
  return Math.max(0.55, 1 - 0.45 * (d - half) / half);
}
