// Tenues des héros (skins classés, boutique, caisses) : opérateurs, cyber-ninjas, oni, pilotes de mécha,
// androïdes, faucheurs, scaphandriers, hackers, démons, rōnins…
// Pièces modelées en code et ajustées à la morphologie du personnage (mesurée sur son maillage),
// métaux « matcap » avec reliefs générés, tissus techniques, éléments animés (écharpes, capes, drones,
// œil de mécha, écran-visage, flammes de réacteur, tentacules) et particules calculées sur la carte graphique.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2, PI = Math.PI;
const CACHE = new Map();
const once = (k, f) => { if (!CACHE.has(k)) CACHE.set(k, f()); return CACHE.get(k); };
const cnv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const now = () => performance.now() / 1000;
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const UP = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------- tenues
// head : nvg (opérateur), ninja, oni, mono (pilote de mécha), android, reaper (faucheur), gasmask, diver (scaphandre), screen (hacker), demon, ronin
// torso : vest, jacket, harness, mech, robe, hazmat, chrome, demon, diver
// arms : tac, wraps, mech, chrome, claws — legs : tac, wraps, mech, chrome, robe
// back : pack, katana, twin, scythe, jet, tanks, reactor, tank1, tentacles
// x (éléments animés) : scarf, tails, cloak, drone, holo, halo, wings, orbit, blades, mane, flames
// suit / suit2 : tissus, shell : [matcap, teinte, relief] des coques, trim : métal des détails, glow / eye : lueurs
export const OUTFITS = {
  // ---- exclusifs classés
  bronze: {
    head: 'nvg', torso: 'vest', arms: 'tac', legs: 'tac', back: 'pack', x: ['scarf'],
    suit: '#6b5a42', suit2: '#3b3128', shell: ['bronze', '#ffffff', 'panel'], trim: 'copper', glow: '#ff8a2a', glow2: '#ffd27a', eye: '#ffb347', scarf: '#c9a66e',
    fx: [{ mode: 0, n: 70, size: 0.09, c1: '#fff0a0', c2: '#ff4a10' }], aura: 'forge',
  },
  silver: {
    head: 'ninja', torso: 'harness', arms: 'wraps', legs: 'wraps', back: 'katana', x: ['tails'],
    suit: '#262c3a', suit2: '#d8e0ee', shell: ['chrome', '#eef3ff'], trim: 'silver', glow: '#7fd0ff', glow2: '#ffffff', eye: '#9fe8ff', scarf: '#e8eef8',
    fx: [{ mode: 1, n: 60, size: 0.1, c1: '#ffffff', c2: '#9fd8ff', flare: true }], aura: 'radiant',
  },
  diamond: {
    head: 'android', torso: 'chrome', arms: 'chrome', legs: 'chrome', back: 'reactor', x: ['holo', 'orbit'],
    suit: '#1a2c3c', suit2: '#0e1824', shell: ['ice', '#ffffff', 'panel'], trim: 'crystal', glow: '#5ff4ff', glow2: '#e8ffff', eye: '#7ff8ff',
    fx: [{ mode: 2, n: 100, size: 0.085, c1: '#bff8ff', flare: true }], aura: 'frost',
  },
  echomaster: {
    head: 'oni', torso: 'jacket', arms: 'claws', legs: 'tac', back: 'twin', x: ['mane', 'wings', 'blades'],
    suit: '#17111f', suit2: '#2c1a3a', shell: ['lacquerB', '#ffffff'], trim: 'gold', horn: 'gold', glow: '#ff5ea8', glow2: '#b07aff', eye: '#ff4fd0', hair: '#f6ecff', wingC: '#ff7ad8',
    fx: [{ mode: 3, n: 130, size: 0.12, c1: '#ffd0f0', c2: '#ff4fb0', c3: '#6a2cff' }, { mode: 4, n: 12, size: 0.17, c1: '#ffd27a', c2: '#ff7ad8' }], aura: 'runes',
  },
  // ---- boutique
  jade: {
    head: 'ronin', torso: 'harness', arms: 'wraps', legs: 'wraps', back: 'katana', x: ['scarf'],
    suit: '#1f3a2f', suit2: '#14241d', shell: ['jade'], trim: 'gold', glow: '#5fffb0', eye: '#7affc0', scarf: '#3fd08a', fx: [],
  },
  obsidian: {
    head: 'oni', torso: 'jacket', arms: 'wraps', legs: 'tac', back: 'katana', x: ['tails'],
    suit: '#141218', suit2: '#2a1416', shell: ['obsidian'], trim: 'ruby', horn: 'bone', glow: '#ff3a3a', eye: '#ff2a2a', scarf: '#c81e2a',
    fx: [{ mode: 0, n: 60, size: 0.08, c1: '#ffc0a0', c2: '#ff2a1a' }],
  },
  sapphire: {
    head: 'nvg', torso: 'vest', arms: 'tac', legs: 'tac', back: 'pack', x: ['drone'],
    suit: '#22324e', suit2: '#141e30', shell: ['sapphire', '#ffffff', 'panel'], trim: 'silver', glow: '#4fa8ff', glow2: '#bfe4ff', eye: '#5fd0ff',
    fx: [{ mode: 1, n: 45, size: 0.09, c1: '#ffffff', c2: '#8fd0ff', flare: true }],
  },
  ruby: {
    head: 'mono', torso: 'mech', arms: 'mech', legs: 'mech', back: 'jet', x: [],
    suit: '#2a2226', suit2: '#1a1418', shell: ['paint', '#e8343a', 'panel'], trim: 'gunmetal', glow: '#ff3a2a', glow2: '#ffb347', eye: '#ff2a1a', stripe: '#ffcf3a',
    fx: [{ mode: 0, n: 110, size: 0.11, c1: '#fff0a0', c2: '#ff3a10' }], aura: 'forge',
  },
  sun: {
    head: 'android', torso: 'chrome', arms: 'chrome', legs: 'chrome', back: 'reactor', x: ['holo', 'wings'],
    suit: '#3a3020', suit2: '#1e180e', shell: ['sun', '#ffffff', 'panel'], trim: 'gold', glow: '#ffd84a', glow2: '#ffffff', eye: '#ffe680', wingC: '#ffd27a', wings: 'crystal',
    fx: [{ mode: 1, n: 80, size: 0.11, c1: '#fffbe0', c2: '#ffd84a', flare: true }], aura: 'radiant',
  },
  nebula: {
    head: 'reaper', torso: 'robe', arms: 'claws', legs: 'robe', back: 'scythe', x: ['cloak', 'halo'],
    suit: '#0e0a1c', suit2: '#241a3e', shell: ['void'], trim: 'crystal', horn: 'void', glow: '#5ef2ff', glow2: '#b07aff', eye: '#7ff6ff', cloak: ['#0a0620', '#2a1a6a', '#7ff6ff', '#5ef2ff'],
    fx: [{ mode: 3, n: 140, size: 0.12, c1: '#d0f8ff', c2: '#5ef2ff', c3: '#6a2cff' }, { mode: 2, n: 80, size: 0.08, c1: '#bff8ff', flare: true }], aura: 'runes',
  },
  rose: {
    head: 'screen', torso: 'jacket', arms: 'tac', legs: 'tac', back: 'reactor', x: ['drone', 'wings'],
    suit: '#f2e6ee', suit2: '#2a1a2e', shell: ['paint', '#ffd6ec', 'hex'], trim: 'rose', glow: '#ff4fd8', glow2: '#7ff6ff', eye: '#ff7ae0', wingC: '#ff7ae0',
    fx: [{ mode: 5, n: 90, size: 0.07, c1: '#ff7ae0', c2: '#7ff6ff' }, { mode: 1, n: 50, size: 0.1, c1: '#ffffff', c2: '#ff9ae8', flare: true }], aura: 'hex',
  },
  // ---- exclusifs caisses
  perle: {
    head: 'android', torso: 'chrome', arms: 'chrome', legs: 'chrome', back: null, x: ['holo'],
    suit: '#e8e0e8', suit2: '#b8a8b8', shell: ['pearl', '#ffffff', 'panel'], trim: 'rose', glow: '#ff9ad8', glow2: '#ffffff', eye: '#ff7ad0',
    fx: [{ mode: 1, n: 45, size: 0.09, c1: '#ffffff', c2: '#ffd6f0', flare: true }],
  },
  sang: {
    head: 'ninja', torso: 'harness', arms: 'wraps', legs: 'wraps', back: 'twin', x: ['tails'],
    suit: '#1a0c10', suit2: '#5a0a14', shell: ['blood'], trim: 'gunmetal', glow: '#ff2a3a', glow2: '#ff9a9a', eye: '#ff3a3a', scarf: '#d01a2a',
    fx: [{ mode: 0, n: 60, size: 0.08, c1: '#ff9a9a', c2: '#8a0010' }],
  },
  givre: {
    head: 'diver', torso: 'diver', arms: 'tac', legs: 'mech', back: 'tank1', x: [],
    suit: '#c8d8e8', suit2: '#5a6a80', shell: ['ice', '#e8f6ff'], trim: 'silver', glow: '#8ff6ff', glow2: '#ffffff', eye: '#9ff8ff',
    fx: [{ mode: 2, n: 90, size: 0.08, c1: '#e8ffff', flare: true }, { mode: 1, n: 40, size: 0.09, c1: '#ffffff', c2: '#9ff6ff', flare: true }], aura: 'frost',
  },
  cendre: {
    head: 'demon', torso: 'demon', arms: 'claws', legs: 'tac', back: null, x: ['wings', 'flames'],
    suit: '#1c1816', suit2: '#2e2622', shell: ['ash'], trim: 'ash', horn: 'ash', glow: '#ff6a1a', glow2: '#ffd27a', eye: '#ffb020', wingC: '#ff6a2a', rock: '#3a3430',
    fx: [{ mode: 0, n: 150, size: 0.12, c1: '#ffe0a0', c2: '#ff3a00' }], aura: 'forge',
  },
  emeraude: {
    head: 'mono', torso: 'mech', arms: 'mech', legs: 'mech', back: 'jet', x: ['drone'],
    suit: '#1a2420', suit2: '#0e1612', shell: ['paint', '#2ec07a', 'panel'], trim: 'gunmetal', glow: '#3affa0', glow2: '#e0ffe8', eye: '#3aff9a', stripe: '#f2e23a',
    fx: [{ mode: 1, n: 60, size: 0.1, c1: '#ffffff', c2: '#6affb8', flare: true }], aura: 'hex',
  },
  toxique: {
    head: 'gasmask', torso: 'hazmat', arms: 'tac', legs: 'tac', back: 'tanks', x: [],
    suit: '#d8c43a', suit2: '#2a2a20', shell: ['paint', '#3a3e34'], trim: 'gunmetal', glow: '#9aff2a', glow2: '#e8ffb0', eye: '#b8ff4a', stripe: '#d8c43a',
    fx: [{ mode: 0, n: 120, size: 0.11, c1: '#e8ffb0', c2: '#4aff00' }], aura: 'toxic',
  },
  amethyste: {
    head: 'demon', torso: 'demon', arms: 'claws', legs: 'robe', back: null, x: ['cloak', 'wings', 'flames', 'orbit'],
    suit: '#1a0e28', suit2: '#2e1a44', shell: ['amethyst'], trim: 'amethyst', horn: 'void', glow: '#c77dff', glow2: '#ffffff', eye: '#e0a8ff', wingC: '#c77dff', wings: 'crystal', rock: '#2a1e3a', cloak: ['#10041e', '#4a1a8a', '#e0a8ff', '#c77dff'],
    fx: [{ mode: 3, n: 140, size: 0.12, c1: '#f0d8ff', c2: '#c77dff', c3: '#4a1aaa' }, { mode: 4, n: 12, size: 0.17, c1: '#ffd6ff', c2: '#b07aff' }], aura: 'runes',
  },
  abysse: {
    head: 'diver', torso: 'diver', arms: 'claws', legs: 'mech', back: 'tentacles', x: ['orbit'],
    suit: '#0a2a32', suit2: '#04161c', shell: ['abyss', '#ffffff', 'hex'], trim: 'abyss', horn: 'abyss', glow: '#2affe0', glow2: '#c8fff8', eye: '#2affe0',
    fx: [{ mode: 3, n: 140, size: 0.12, c1: '#c8fff8', c2: '#2affe0', c3: '#0a3aff' }, { mode: 2, n: 80, size: 0.08, c1: '#9ffff0', flare: true }], aura: 'frost',
  },
  // ---- nouvelles tenues
  nuit: {
    head: 'nvg', torso: 'vest', arms: 'tac', legs: 'tac', back: 'pack', x: [],
    suit: '#2a2e2a', suit2: '#1a1d1a', shell: ['paint', '#3a4036', 'panel'], trim: 'gunmetal', glow: '#5aff6a', eye: '#6aff5a', fx: [],
  },
  neon: {
    head: 'ninja', torso: 'jacket', arms: 'wraps', legs: 'tac', back: 'katana', x: ['tails'],
    suit: '#14121e', suit2: '#ff3fd0', shell: ['carbon', '#ffffff', 'hex'], trim: 'gunmetal', glow: '#3ff6ff', glow2: '#ff3fd0', eye: '#3ff6ff', scarf: '#ff3fd0',
    fx: [{ mode: 5, n: 60, size: 0.06, c1: '#3ff6ff', c2: '#ff3fd0' }],
  },
  ecarlate: {
    head: 'oni', torso: 'harness', arms: 'wraps', legs: 'wraps', back: 'katana', x: ['mane', 'scarf'],
    suit: '#1a1414', suit2: '#e8e0d0', shell: ['lacquerR'], trim: 'gold', horn: 'bone', glow: '#ffcf4d', eye: '#ffd84a', hair: '#f4f0e8', scarf: '#c81e2a',
    fx: [{ mode: 0, n: 60, size: 0.08, c1: '#ffd27a', c2: '#ff3a10' }],
  },
  sanglant: {
    head: 'reaper', torso: 'robe', arms: 'claws', legs: 'robe', back: 'scythe', x: ['cloak'],
    suit: '#140c0e', suit2: '#3a0a10', shell: ['blood'], trim: 'gunmetal', horn: 'blood', glow: '#ff2a2a', eye: '#ff3a2a', cloakC: '#1a0a0c',
    fx: [{ mode: 0, n: 80, size: 0.09, c1: '#ff9a8a', c2: '#6a0008' }],
  },
  fantome: {
    head: 'mono', torso: 'mech', arms: 'mech', legs: 'mech', back: 'jet', x: [],
    suit: '#1c1e26', suit2: '#0e1016', shell: ['paint', '#eef0f6', 'panel'], trim: 'gunmetal', glow: '#4fb8ff', glow2: '#dff4ff', eye: '#5fc8ff', stripe: '#1c1e26', fx: [],
  },
  biohazard: {
    head: 'gasmask', torso: 'hazmat', arms: 'tac', legs: 'tac', back: 'tanks', x: [],
    suit: '#26282c', suit2: '#141518', shell: ['paint', '#ff7a1a'], trim: 'gunmetal', glow: '#ff8a1a', glow2: '#ffd0a0', eye: '#ffa040', stripe: '#ff7a1a',
    fx: [{ mode: 0, n: 70, size: 0.09, c1: '#ffd0a0', c2: '#ff5a00' }],
  },
  chrome: {
    head: 'android', torso: 'chrome', arms: 'chrome', legs: 'chrome', back: 'reactor', x: ['holo'],
    suit: '#2a2c34', suit2: '#14161c', shell: ['chrome', '#ffffff', 'panel'], trim: 'gunmetal', glow: '#ff2a2a', glow2: '#ffb0a0', eye: '#ff2a1a',
    fx: [{ mode: 2, n: 60, size: 0.07, c1: '#ffb0a0', flare: true }],
  },
  hacker: {
    head: 'screen', torso: 'jacket', arms: 'tac', legs: 'tac', back: 'pack', x: ['drone'],
    suit: '#16181c', suit2: '#0c0e10', shell: ['carbon', '#ffffff', 'hex'], trim: 'gunmetal', glow: '#3aff6a', glow2: '#b0ffc0', eye: '#3aff6a',
    fx: [{ mode: 5, n: 80, size: 0.06, c1: '#3aff6a', c2: '#b0ffc0' }],
  },
  pourpre: {
    head: 'ronin', torso: 'harness', arms: 'wraps', legs: 'wraps', back: 'katana', x: ['scarf'],
    suit: '#2a1420', suit2: '#160a10', shell: ['lacquerR'], trim: 'gold', glow: '#ff4a6a', eye: '#ff5a7a', scarf: '#9a1a3a', fx: [],
  },
  infernal: {
    head: 'demon', torso: 'demon', arms: 'claws', legs: 'tac', back: 'scythe', x: ['wings', 'flames', 'halo'],
    suit: '#1a0e0c', suit2: '#2a1210', shell: ['blood'], trim: 'blood', horn: 'obsidian', glow: '#ff3a10', glow2: '#ffcf4d', eye: '#ffd040', wingC: '#ff4a1a', rock: '#2a1612',
    fx: [{ mode: 0, n: 160, size: 0.13, c1: '#fff0a0', c2: '#ff2a00' }, { mode: 4, n: 12, size: 0.17, c1: '#ffcf4d', c2: '#ff4a1a' }], aura: 'forge',
  },
  rouille: {
    head: 'diver', torso: 'diver', arms: 'tac', legs: 'mech', back: 'tank1', x: [],
    suit: '#5a4634', suit2: '#2e241a', shell: ['rust', '#ffffff', 'panel'], trim: 'brass', glow: '#ffb84a', glow2: '#fff0c0', eye: '#ffc860', fx: [],
  },
  sables: {
    head: 'gasmask', torso: 'robe', arms: 'wraps', legs: 'robe', back: 'katana', x: ['cloak', 'scarf'],
    suit: '#b09670', suit2: '#6a5434', shell: ['paint', '#8a7a5a'], trim: 'brass', glow: '#ffb03a', eye: '#ffc04a', scarf: '#d8c49a', cloakC: '#a08660',
    fx: [],
  },
  cyberoni: {
    head: 'oni', torso: 'chrome', arms: 'chrome', legs: 'chrome', back: 'twin', x: ['mane', 'drone', 'holo'],
    suit: '#141a24', suit2: '#0a0e16', shell: ['chrome', '#e8f4ff', 'panel'], trim: 'crystal', horn: 'crystal', glow: '#3ff6ff', glow2: '#ffffff', eye: '#3ff6ff', hair: '#7ff6ff',
    fx: [{ mode: 2, n: 100, size: 0.085, c1: '#bff8ff', flare: true }, { mode: 5, n: 50, size: 0.06, c1: '#3ff6ff', c2: '#ffffff' }], aura: 'hex',
  },
  glitch: {
    head: 'ninja', torso: 'jacket', arms: 'tac', legs: 'tac', back: 'twin', x: ['tails', 'blades'],
    suit: '#0e0e14', suit2: '#6a3aff', shell: ['carbon', '#ffffff', 'hex'], trim: 'gunmetal', glow: '#9a6aff', glow2: '#3ff6ff', eye: '#c0a0ff', scarf: '#6a3aff',
    fx: [{ mode: 5, n: 110, size: 0.07, c1: '#9a6aff', c2: '#3ff6ff' }], aura: 'hex',
  },
};

const MC = {
  rust: { sky: '#f0b080', hor: '#b0602e', gh: '#5a2810', gnd: '#1e0a04', spec: '#ffd8b0', rim: '#e08048', rk: 0.35, sk: 0.7 },
  bronze: { sky: '#ffe2b4', hor: '#d08a4a', gh: '#6a3418', gnd: '#241006', spec: '#fff4e0', rim: '#ff9a4a', rk: 0.75 },
  bronzeD: { sky: '#a86a3c', hor: '#6e3c1c', gh: '#2e1406', gnd: '#100602', spec: '#ffc890', rim: '#ff7a2a', rk: 0.5, sk: 0.8 },
  copper: { sky: '#ffe8c8', hor: '#f0a050', gh: '#7a3a14', gnd: '#2a1004', spec: '#ffffff', rim: '#ffc27a', rk: 0.8 },
  silver: { sky: '#f8fbff', hor: '#b4c0d6', gh: '#4a5670', gnd: '#161c2a', spec: '#ffffff', rim: '#dce8ff', rk: 0.6 },
  gold: { sky: '#fff6c8', hor: '#f2b640', gh: '#7a4a10', gnd: '#2a1804', spec: '#fffbe8', rim: '#ffd27a', rk: 0.75 },
  ice: { sky: '#ffffff', hor: '#cdeefe', gh: '#5f9ec4', gnd: '#1e3a58', spec: '#ffffff', rim: '#bff8ff', rk: 0.9 },
  crystal: { sky: '#f4ffff', hor: '#8eeaff', gh: '#1f7a9a', gnd: '#08243a', spec: '#ffffff', rim: '#d0fcff', rk: 1.1 },
  void: { sky: '#9a78c8', hor: '#3c2660', gh: '#150a28', gnd: '#04020a', spec: '#ffd6ff', rim: '#ff5ea8', rk: 1.2 },
  steel: { sky: '#aab4c6', hor: '#5a6478', gh: '#22283a', gnd: '#0b0e16', spec: '#e8f0ff', rim: '#8a9ab8', rk: 0.4, sk: 0.9 },
  jade: { sky: '#e8fff4', hor: '#5fd6a0', gh: '#11603e', gnd: '#03200f', spec: '#ffffff', rim: '#8affc8', rk: 0.8 },
  ruby: { sky: '#ffd0d0', hor: '#e0303a', gh: '#6a0610', gnd: '#1c0204', spec: '#fff0f0', rim: '#ff7a6a', rk: 0.9 },
  rubyD: { sky: '#a83a3a', hor: '#5a0a12', gh: '#240206', gnd: '#0a0002', spec: '#ffb0a0', rim: '#ff4a3a', rk: 0.6, sk: 0.8 },
  obsidian: { sky: '#5a5470', hor: '#1e1a2a', gh: '#08060e', gnd: '#020104', spec: '#e8e0ff', rim: '#ff4a5a', rk: 1.0, sk: 1.8 },
  sapphire: { sky: '#e0f0ff', hor: '#3a7aff', gh: '#0a2470', gnd: '#020a24', spec: '#ffffff', rim: '#9fd0ff', rk: 0.9 },
  sun: { sky: '#ffffff', hor: '#ffe7a0', gh: '#c08a20', gnd: '#4a3008', spec: '#ffffff', rim: '#fff0b0', rk: 0.9 },
  rose: { sky: '#fff0f6', hor: '#f4a8c4', gh: '#8a3a5a', gnd: '#2a0c18', spec: '#ffffff', rim: '#ffd0e8', rk: 0.8 },
  pearl: { sky: '#ffffff', hor: '#f2e8f0', gh: '#a898b8', gnd: '#3a3048', spec: '#ffffff', rim: '#ffe0f4', rk: 1.0 },
  blood: { sky: '#ff9a9a', hor: '#a0101c', gh: '#3a0206', gnd: '#0c0002', spec: '#ffe0e0', rim: '#ff3a4a', rk: 0.9, sk: 1.2 },
  ash: { sky: '#8a8480', hor: '#3a3634', gh: '#141210', gnd: '#060504', spec: '#ffd0a0', rim: '#ff6a1a', rk: 1.1, sk: 0.9 },
  emerald: { sky: '#e8fff0', hor: '#20c070', gh: '#03501e', gnd: '#011a08', spec: '#ffffff', rim: '#7affb8', rk: 0.9 },
  toxic: { sky: '#c8ff7a', hor: '#3a6a10', gh: '#0e1e04', gnd: '#030800', spec: '#f0ffc0', rim: '#9aff2a', rk: 1.2, sk: 1.1 },
  amethyst: { sky: '#f4e0ff', hor: '#9a4adf', gh: '#3a0a6a', gnd: '#10021e', spec: '#ffffff', rim: '#d8a8ff', rk: 1.0 },
  gunmetal: { sky: '#a4adbe', hor: '#4e5666', gh: '#1c2028', gnd: '#08090c', spec: '#ffffff', rim: '#8090b0', rk: 0.5, sk: 1.0 },
  carbon: { sky: '#5c606c', hor: '#26282f', gh: '#0d0e11', gnd: '#040405', spec: '#c8d8ff', rim: '#4a5a7a', rk: 0.6, sk: 0.7 },
  chrome: { sky: '#ffffff', hor: '#9aa4b8', gh: '#262c38', gnd: '#080a0e', spec: '#ffffff', rim: '#e0e8ff', rk: 1.0, sk: 1.8 },
  bone: { sky: '#fffaf0', hor: '#e4d8bc', gh: '#8a7a60', gnd: '#3a3024', spec: '#ffffff', rim: '#fff0d0', rk: 0.5, sk: 0.5 },
  lacquerR: { sky: '#ffb8a8', hor: '#c8101c', gh: '#4a0206', gnd: '#120002', spec: '#ffffff', rim: '#ff5a4a', rk: 0.8, sk: 1.7 },
  lacquerB: { sky: '#70707e', hor: '#1a1a20', gh: '#060608', gnd: '#020203', spec: '#ffffff', rim: '#9a8ab0', rk: 0.8, sk: 1.9 },
  rubber: { sky: '#4c4e56', hor: '#26282e', gh: '#111216', gnd: '#050506', spec: '#7a7e8a', rim: '#3a3e48', rk: 0.3, sk: 0.25 },
  paint: { sky: '#ffffff', hor: '#d8dde8', gh: '#7a8294', gnd: '#2e3240', spec: '#ffffff', rim: '#ffffff', rk: 0.45, sk: 0.9 },
  brass: { sky: '#fff0c0', hor: '#d0a040', gh: '#6a4810', gnd: '#241804', spec: '#ffffff', rim: '#ffd080', rk: 0.8 },
  visor: { sky: '#3a4458', hor: '#10141c', gh: '#04060a', gnd: '#000000', spec: '#ffffff', rim: '#4a6a9a', rk: 0.9, sk: 2.2 },
  abyss: { sky: '#7affe8', hor: '#0a5a6a', gh: '#021a24', gnd: '#00060a', spec: '#d0fff8', rim: '#2affe0', rk: 1.2, sk: 1.3 },
};
function matcap(k) {
  return once('mc:' + k, () => {
    const P = MC[k], N = 256, c = cnv(N), x = c.getContext('2d'), img = x.createImageData(N, N), d = img.data;
    const sky = rgb(P.sky), hor = rgb(P.hor), gh = rgb(P.gh), gnd = rgb(P.gnd), sp = rgb(P.spec), rim = rgb(P.rim);
    const L = [-0.42, 0.68, 0.6], L2 = [0.72, -0.12, 0.68];
    const sk = P.sk ?? 1.5, rk = P.rk ?? 0.6;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let nx = ((i + 0.5) / N) * 2 - 1, ny = 1 - ((j + 0.5) / N) * 2, r2 = nx * nx + ny * ny;
      if (r2 > 0.998) { const s = Math.sqrt(0.998 / r2); nx *= s; ny *= s; r2 = 0.998; }
      const nz = Math.sqrt(1 - r2);
      const rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1;
      let a, b, t;
      if (ry >= 0) { t = Math.min(1, ry / 0.75); t = t * t * (3 - 2 * t); a = hor; b = sky; } else { t = Math.sqrt(Math.min(1, -ry / 0.45)); a = gh; b = gnd; }
      const l1 = Math.max(0, rx * L[0] + ry * L[1] + rz * L[2]) / 1.006, l2 = Math.max(0, (rx * L2[0] + ry * L2[1] + rz * L2[2]) / 1.0);
      const s = Math.pow(l1, 70) * sk + Math.pow(l1, 7) * 0.16 + Math.pow(l2, 26) * 0.4;
      const fr = Math.pow(1 - nz, 3) * rk;
      const o = (j * N + i) * 4;
      for (let q = 0; q < 3; q++) d[o + q] = Math.min(255, (a[q] + (b[q] - a[q]) * t + sp[q] * s + rim[q] * fr) * 255);
      d[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace;
    return T;
  });
}

// ---------------------------------------------------------------- reliefs (cartes de normales + incrustations)
// panel : panneaux techniques (rainures, vis, grilles d'aération) — hex : maillage hexagonal
function drawPattern(x, N, pat, C) {
  x.fillStyle = C(150, 'base'); x.fillRect(0, 0, N, N);
  x.lineCap = 'round'; x.lineJoin = 'round';
  const screw = (px, py, r) => { x.fillStyle = C(90, 'groove'); x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); x.fillStyle = C(210, 'base'); x.beginPath(); x.arc(px - r * 0.15, py - r * 0.15, r * 0.7, 0, TAU); x.fill(); x.strokeStyle = C(90, 'groove'); x.lineWidth = r * 0.3; x.beginPath(); x.moveTo(px - r * 0.5, py); x.lineTo(px + r * 0.5, py); x.stroke(); };
  if (pat === 'panel') {
    const g = (x0, y0, x1, y1) => { x.strokeStyle = C(60, 'groove'); x.lineWidth = N * 0.012; x.strokeRect(x0, y0, x1 - x0, y1 - y0); x.strokeStyle = C(200, 'base'); x.lineWidth = N * 0.004; x.strokeRect(x0 + N * 0.008, y0 + N * 0.008, x1 - x0 - N * 0.016, y1 - y0 - N * 0.016); };
    g(N * 0.04, N * 0.04, N * 0.62, N * 0.46); g(N * 0.66, N * 0.04, N * 0.96, N * 0.46); g(N * 0.04, N * 0.5, N * 0.4, N * 0.96); g(N * 0.44, N * 0.5, N * 0.96, N * 0.96);
    // grilles d'aération
    for (let i = 0; i < 3; i++) { x.fillStyle = C(55, 'groove'); x.fillRect(N * 0.72, N * (0.3 + i * 0.04), N * 0.16, N * 0.014); }
    for (const [px, py] of [[0.08, 0.08], [0.58, 0.08], [0.08, 0.42], [0.58, 0.42], [0.7, 0.42], [0.92, 0.42], [0.48, 0.54], [0.92, 0.92], [0.48, 0.92]]) screw(N * px, N * py, N * 0.018);
    // voyants (couleur de lueur)
    x.fillStyle = C(235, 'trim'); x.fillRect(N * 0.12, N * 0.2, N * 0.12, N * 0.03); x.fillRect(N * 0.52, N * 0.74, N * 0.3, N * 0.02);
  } else if (pat === 'hex') {
    const r = N / 10, w = r * Math.sqrt(3);
    for (let j = -1; j < 12; j++) for (let i = -1; i < 7; i++) {
      const cx = i * w + (j & 1 ? w / 2 : 0), cy = j * r * 1.5;
      x.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + PI / 6; x.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9); } x.closePath();
      x.fillStyle = C(175, 'base'); x.fill(); x.strokeStyle = C(70, 'groove'); x.lineWidth = N * 0.012; x.stroke();
      if ((i * 7 + j * 3) % 11 === 0) { x.fillStyle = C(230, 'trim'); x.fill(); }
    }
  }
}
function patHeight(pat) {
  return once('ph:' + pat, () => {
    const N = 512, c = cnv(N), x = c.getContext('2d');
    drawPattern(x, N, pat, (h) => `rgb(${h},${h},${h})`);
    const src = x.getImageData(0, 0, N, N).data;
    let h = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) h[i] = src[i * 4] / 255;
    for (let pass = 0; pass < 2; pass++) {
      const o = new Float32Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        let s = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) s += h[((j + dj + N) % N) * N + ((i + di + N) % N)];
        o[j * N + i] = s / 9;
      }
      h = o;
    }
    return h;
  });
}
function patNormal(pat, rep = [1, 1]) {
  const base = once('pn:' + pat, () => {
    const N = 512, h = patHeight(pat), c = cnv(N), x = c.getContext('2d'), img = x.createImageData(N, N), d = img.data, k = pat === 'mail' ? 7 : 5;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const l = h[j * N + ((i - 1 + N) % N)], r = h[j * N + ((i + 1) % N)], u = h[((j - 1 + N) % N) * N + i], dn = h[((j + 1) % N) * N + i];
      let nx = (l - r) * k, ny = (dn - u) * k, nz = 1; const m = Math.hypot(nx, ny, nz); nx /= m; ny /= m; nz /= m;
      const o = (j * N + i) * 4; d[o] = (nx * 0.5 + 0.5) * 255; d[o + 1] = (ny * 0.5 + 0.5) * 255; d[o + 2] = (nz * 0.5 + 0.5) * 255; d[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    const T = new THREE.CanvasTexture(c); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.anisotropy = 4; return T;
  });
  return once('pn:' + pat + rep, () => { const T = base.clone(); T.repeat.set(rep[0], rep[1]); T.needsUpdate = true; return T; });
}
function patColor(pat, inlay, rep = [1, 1]) {
  const base = once('pc:' + pat + inlay, () => {
    const N = 512, c = cnv(N), x = c.getContext('2d');
    const col = { base: '#ffffff', trim: inlay, groove: '#6a6a72' };
    drawPattern(x, N, pat, (h, k) => col[k] || '#ffffff');
    const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.anisotropy = 4; return T;
  });
  return once('pc:' + pat + inlay + rep, () => { const T = base.clone(); T.repeat.set(rep[0], rep[1]); T.needsUpdate = true; return T; });
}
function metal(mc, pat = null, inlay = null, ns = 1, rep = [1, 1], color = '#ffffff', opacity = 1) {
  return once(['m', mc, pat, inlay, ns, rep, color, opacity].join('|'), () => new THREE.MeshMatcapMaterial({
    matcap: matcap(mc), color, map: pat && inlay ? patColor(pat, inlay, rep) : null,
    normalMap: pat ? patNormal(pat, rep) : null, normalScale: new THREE.Vector2(ns, ns),
    transparent: opacity < 1, opacity, depthWrite: opacity >= 1,
  }));
}
const basic = (color, add = false, opacity = 1) => once(['b', color, add, opacity].join('|'), () => new THREE.MeshBasicMaterial({
  color, toneMapped: false, transparent: add || opacity < 1, opacity, depthWrite: !add && opacity >= 1,
  blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, side: add ? THREE.DoubleSide : THREE.FrontSide,
}));
const lambert = (color, map = null) => once(['l', color, map && map.uuid].join('|'), () => new THREE.MeshLambertMaterial({ color, map, side: THREE.DoubleSide }));

// ---------------------------------------------------------------- textures (tissu, danger, paille, roche en fusion, écran)
function fabricTex() {
  return once('fabric', () => {
    const N = 256, c = cnv(N), x = c.getContext('2d');
    x.fillStyle = '#d6d6d6'; x.fillRect(0, 0, N, N);
    let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2600; i++) { const v = 190 + rnd() * 60; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(rnd() * N, rnd() * N, 2, 1); }
    x.strokeStyle = 'rgba(0,0,0,0.13)'; x.lineWidth = 1.5;
    for (let i = 0; i <= N; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, N); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(N, i); x.stroke(); }
    const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.repeat.set(3, 3); T.anisotropy = 4; return T;
  });
}
function hazardTex(col) {
  return once('hz:' + col, () => {
    const N = 128, c = cnv(N), x = c.getContext('2d');
    x.fillStyle = '#16161a'; x.fillRect(0, 0, N, N); x.fillStyle = col;
    for (let i = -N; i < N * 2; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 16, 0); x.lineTo(i + 16 - N, N); x.lineTo(i - N, N); x.closePath(); x.fill(); }
    const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.repeat.set(3, 1); return T;
  });
}
function strawTex() {
  return once('straw', () => {
    const N = 256, c = cnv(N), x = c.getContext('2d');
    x.fillStyle = '#c8a868'; x.fillRect(0, 0, N, N);
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 520; i++) { const px = rnd() * N, l = 20 + rnd() * 60, v = rnd(); x.strokeStyle = v > 0.5 ? 'rgba(255,240,190,0.5)' : 'rgba(90,60,20,0.45)'; x.lineWidth = 1 + rnd() * 1.5; x.beginPath(); x.moveTo(px, rnd() * N); x.lineTo(px + (rnd() - 0.5) * 4, rnd() * N + l); x.stroke(); }
    for (let y = 0; y < N; y += 32) { x.fillStyle = 'rgba(70,40,10,0.35)'; x.fillRect(0, y, N, 3); }
    const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.repeat.set(6, 1); return T;
  });
}
// roche calcinée + fissures incandescentes (carte d'émission)
function magmaMat(key) {
  return once('magma:' + key, () => {
    const T = OUTFITS[key], N = 512, c = cnv(N), e = cnv(N), x = c.getContext('2d'), y = e.getContext('2d');
    x.fillStyle = T.rock || '#3a3430'; x.fillRect(0, 0, N, N); y.fillStyle = '#000'; y.fillRect(0, 0, N, N);
    let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${rnd() * 0.25})`; const r = 3 + rnd() * 14; x.beginPath(); x.arc(rnd() * N, rnd() * N, r, 0, TAU); x.fill(); }
    const crack = (px, py, a, len, w) => {
      if (len < 8 || w < 0.8) return;
      const nx = px + Math.cos(a) * len, ny = py + Math.sin(a) * len;
      for (const [ctx, col, k] of [[y, '#ffffff', 1], [x, '#120804', 1.6]]) { ctx.strokeStyle = col; ctx.lineWidth = w * k; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny); ctx.stroke(); }
      crack(nx, ny, a + (rnd() - 0.5) * 1.1, len * 0.82, w * 0.82);
      if (rnd() < 0.4) crack(nx, ny, a + (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.6), len * 0.6, w * 0.6);
    };
    for (let i = 0; i < 16; i++) crack(rnd() * N, rnd() * N, rnd() * TAU, 30 + rnd() * 30, 5 + rnd() * 3);
    y.filter = 'blur(3px)'; y.globalCompositeOperation = 'lighter'; y.drawImage(e, 0, 0); y.filter = 'none';
    const map = new THREE.CanvasTexture(c), em = new THREE.CanvasTexture(e); map.colorSpace = em.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = em.wrapS = em.wrapT = THREE.RepeatWrapping; map.repeat.set(2, 2); em.repeat.set(2, 2);
    return new THREE.MeshLambertMaterial({ map, emissiveMap: em, emissive: new THREE.Color(T.glow), emissiveIntensity: 1.6 });
  });
}
// visage-écran pixelisé animé (regards, crâne, glitchs)
function screenMat(key) {
  return once('scr:' + key, () => {
    const T = OUTFITS[key], c = cnv(64, 48), x = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    const FACES = [
      ['..........................', '...######..........######.', '.....######......######...', '.......#####....#####.....', '..........................', '..........................', '.........##########.......', '........#..#..#..#.#......'],
      ['.........########.........', '.......############.......', '......###..####..###......', '......##....##....##......', '......###..####..###......', '.......######.######......', '........#.#.#.#.#.#.......', '.........#.#.#.#.#........'],
      ['..........................', '...##....##....##....##...', '....##..##......##..##....', '.....####........####.....', '....##..##......##..##....', '...##....##....##....##...', '..........................', '.........##########.......'],
      ['..........................', '....#######....#######....', '...#########..#########...', '....#######....#######....', '..........................', '..........................', '..........######..........', '.........#......#.........'],
    ];
    let face = 0, last = -1, swap = 0;
    mat.userData.tick = () => {
      const t = now(); if (t - last < 0.08) return; last = t;
      if (t > swap) { face = (face + 1 + Math.floor(Math.random() * 3)) % FACES.length; swap = t + 2.2 + Math.random() * 2; }
      const glitch = swap - t > 1.9 || Math.random() < 0.04, blink = Math.sin(t * 1.3) > 0.985;
      x.fillStyle = '#04060a'; x.fillRect(0, 0, 64, 48);
      x.fillStyle = 'rgba(255,255,255,0.05)'; for (let j = 0; j < 48; j += 2) x.fillRect(0, j, 64, 1);
      const F = FACES[face], ox = 6, oy = 10, px = 2;
      for (const [col, dx] of glitch ? [[T.glow2 || '#ffffff', -1], [T.eye || T.glow, 1]] : [[T.eye || T.glow, 0]]) {
        x.fillStyle = col; x.globalAlpha = glitch ? 0.8 : 1;
        F.forEach((row, j) => { if (blink && j < 5 && face !== 1) return; const sh = glitch && Math.random() < 0.3 ? Math.round((Math.random() - 0.5) * 6) : 0; for (let i = 0; i < row.length; i++) if (row[i] === '#') x.fillRect(ox + i * px + dx + sh, oy + j * px * 1.5, px, px * 1.5); });
        if (blink && face !== 1) x.fillRect(ox + 6, oy + 4 * px * 1.5, 40, 2);
      }
      x.globalAlpha = 1;
      if (glitch) for (let k = 0; k < 5; k++) { x.fillStyle = Math.random() < 0.5 ? T.glow : '#ffffff'; x.fillRect(Math.random() * 64, Math.random() * 48, 4 + Math.random() * 20, 1 + Math.random() * 3); }
      x.fillStyle = T.glow; for (let i = 0; i < 64; i += 4) if (Math.random() < 0.5) x.fillRect(i, 44, 2, 2);
      tex.needsUpdate = true;
    };
    mat.userData.tick();
    return mat;
  });
}
// cape en lambeaux (bord déchiré, trous)
function tatterTex(col) {
  return once('tat:' + col, () => {
    const W = 256, H = 512, c = cnv(W, H), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, col); g.addColorStop(1, '#050406'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    let seed = 9; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    x.strokeStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 40; i++) { x.lineWidth = 1 + rnd() * 3; const px = rnd() * W; x.beginPath(); x.moveTo(px, 0); x.lineTo(px + (rnd() - 0.5) * 30, H); x.stroke(); }
    x.globalCompositeOperation = 'destination-out';
    x.beginPath(); x.moveTo(0, H);
    for (let i = 0; i <= 14; i++) { const px = (i / 14) * W; x.lineTo(px - W / 28, H - 40 - rnd() * 150); x.lineTo(px, H - 10 - rnd() * 40); }
    x.lineTo(W, H); x.closePath(); x.fill();
    for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(rnd() * W, H * 0.35 + rnd() * H * 0.45, 4 + rnd() * 10, 10 + rnd() * 26, rnd(), 0, TAU); x.fill(); }
    const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; return T;
  });
}

// ---------------------------------------------------------------- géométrie
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rbox = (w, h, d, r = 0.03, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
const cyl = (rt, rb, h, n = 16, open = false, ts = 0, tl = TAU) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open, ts, tl);
const sph = (r, ws = 18, hs = 12, ps = 0, pl = TAU, ts = 0, tl = PI) => new THREE.SphereGeometry(r, ws, hs, ps, pl, ts, tl);
const tor = (r, t, rs = 6, ts = 28, arc = TAU) => new THREE.TorusGeometry(r, t, rs, ts, arc);
const oct = (r = 1) => new THREE.OctahedronGeometry(r, 0);
const cone = (r, h, n = 10) => new THREE.ConeGeometry(r, h, n);
// pièce extrudée biseautée, UV projetées sur sa silhouette (motif entier sur chaque plaque)
function extrude(shape, depth, bev = 0.02, seg = 2) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: seg, curveSegments: 12 });
  g.computeBoundingBox(); const bb = g.boundingBox, p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (p.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
  return g;
}
// courbe une plaque (z += kx·x² + ky·(y-cy)²) en corrigeant ses normales
function bend(g, kx, ky = 0, cy = 0) {
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) - cy;
    p.setZ(i, p.getZ(i) + kx * x * x + ky * y * y);
    const nz = n.getZ(i), v = new THREE.Vector3(n.getX(i) - 2 * kx * x * nz, n.getY(i) - 2 * ky * y * nz, nz).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
// rétrécit le haut (et un peu le bas) d'une pièce : casques en forme de dôme
function taper(g, cy, hh, kTop, kBot = 0) {
  const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = (y - cy) / hh, kk = u > 0 ? kTop : kBot;
    const k = 1 - kk * u * u, dk = (-2 * kk * u) / hh;
    p.setXYZ(i, x * k, y, z * k);
    v.set(n.getX(i) / k, -(x * dk * n.getX(i)) / k + n.getY(i) - (z * dk * n.getZ(i)) / k, n.getZ(i) / k).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
function rrect(w, h, r) { const s = new THREE.Shape(), x = -w / 2; s.moveTo(x + r, 0); s.lineTo(x + w - r, 0); s.quadraticCurveTo(x + w, 0, x + w, r); s.lineTo(x + w, h - r); s.quadraticCurveTo(x + w, h, x + w - r, h); s.lineTo(x + r, h); s.quadraticCurveTo(x, h, x, h - r); s.lineTo(x, r); s.quadraticCurveTo(x, 0, x + r, 0); return s; }
function shield(w, h) { const s = new THREE.Shape(); s.moveTo(-w / 2, h); s.lineTo(w / 2, h); s.lineTo(w / 2, h * 0.45); s.quadraticCurveTo(w / 2, h * 0.1, 0, 0); s.quadraticCurveTo(-w / 2, h * 0.1, -w / 2, h * 0.45); s.closePath(); return s; }
function star(n, r1, r2) { const s = new THREE.Shape(); for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * TAU + PI / 2, r = i % 2 ? r2 : r1; if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r); } return s; }
function leaf(w, l) { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(w, l * 0.3, w * 0.35, l * 0.8); s.lineTo(0, l); s.lineTo(-w * 0.35, l * 0.8); s.quadraticCurveTo(-w, l * 0.3, 0, 0); return s; }
// superellipsoïde (boîte aux coins très arrondis), éventuellement partielle (capuches, calottes)
function sbox(w, h, d, e = 0.6, ws = 28, hs = 16, ps = 0, pl = TAU, ts = 0, tl = PI) {
  const g = new THREE.SphereGeometry(1, ws, hs, ps, pl, ts, tl), p = g.attributes.position;
  const f = (v) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, (f(p.getX(i)) * w) / 2, (f(p.getY(i)) * h) / 2, (f(p.getZ(i)) * d) / 2);
  g.computeVertexNormals(); return g;
}
// géométrie dont l'axe Y local suit le segment A→B, centrée à la fraction u
function onAxis(geo, A, B, u = 0.5) {
  const a = v3(A), d = v3(B).sub(a);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()));
  geo.translate(a.x + d.x * u, a.y + d.y * u, a.z + d.z * u); return geo;
}
const len3 = (A, B) => v3(B).sub(v3(A)).length();
const lerp3 = (A, B, u) => [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u];
const rod = (A, B, r0, r1 = r0, n = 8) => onAxis(cyl(r1, r0, len3(A, B), n), A, B);
const beam = (A, B, w, d) => onAxis(box(w, len3(A, B), d), A, B);
const hose = (pts, r, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v3)), n, r, 7);
// coque épousant le torse (trapèze arrondi mesuré), entre les hauteurs ya et yb
function torsoAt(t, y, pad = 0) {
  const u = Math.min(1, Math.max(0, (y - t.y0) / (t.y1 - t.y0)));
  return { hw: t.w + (t.wTop - t.w) * u + pad, zf: t.zf + (t.zfTop - t.zf) * u - pad, zb: t.zb + (t.zbTop - t.zb) * u + pad };
}
function tshell(t, pad = 0.04, ya = t.y0, yb = t.y1, e = 0.45) {
  const g = new THREE.SphereGeometry(1, 28, 16), p = g.attributes.position;
  const f = (v) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < p.count; i++) {
    const y = ya + (f(p.getY(i)) * 0.5 + 0.5) * (yb - ya), s = torsoAt(t, y, pad);
    p.setXYZ(i, f(p.getX(i)) * s.hw, y, (s.zf + s.zb) / 2 + (f(p.getZ(i)) * (s.zb - s.zf)) / 2);
  }
  g.computeVertexNormals(); return g;
}
// contour symétrique lissé : points de la moitié droite, du bas (x = 0) au haut (x = 0)
function symShape(half) {
  const pts = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => new THREE.Vector2(x, y));
  const s = new THREE.Shape(); s.moveTo(pts[0].x, pts[0].y); s.splineThru([...pts.slice(1), pts[0]]); return s;
}
const poly = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
// regard incliné (œil droit ; le gauche est son reflet)
const EYE = () => once('eyeS', () => { const s = new THREE.Shape(); s.moveTo(-0.1, -0.012); s.quadraticCurveTo(0.0, 0.045, 0.115, 0.022); s.quadraticCurveTo(0.05, -0.045, -0.1, -0.012); return extrude(s, 0.012, 0.004, 1); });
const KUNAI = () => once('kunaiS', () => extrude(poly([[0, 0.18], [0.035, 0.05], [0.012, 0.0], [0.012, -0.1], [-0.012, -0.1], [-0.012, 0.0], [-0.035, 0.05]]), 0.008, 0.004, 1));

const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);
function prep(g) {
  if (g.index) g = g.toNonIndexed();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
function flip(g) {
  for (const k of ['position', 'normal', 'uv']) {
    const a = g.attributes[k], s = a.itemSize, arr = a.array;
    for (let i = 0; i < a.count; i += 3) for (let c = 0; c < s; c++) { const t = arr[(i + 1) * s + c]; arr[(i + 1) * s + c] = arr[(i + 2) * s + c]; arr[(i + 2) * s + c] = t; }
  }
}
// Regroupe toutes les pièces par (os, matériau) : quelques appels de dessin seulement par armure
class Kit {
  constructor() { this.parts = new Map(); }
  add(bone, mat, geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], mirror = false, fr = null) {
    const g = prep(geo.clone());
    _m.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(r[0], r[1], r[2])), typeof s === 'number' ? _s.setScalar(s) : _s.set(s[0], s[1], s[2]));
    if (fr) { _m2.compose(_p.set(fr[0][0], fr[0][1], fr[0][2]), _q.setFromEuler(_e.set(fr[1][0], fr[1][1], fr[1][2])), _s.set(1, 1, 1)); _m.premultiply(_m2); }
    if (mirror) _m.premultiply(MIRROR);
    g.applyMatrix4(_m);
    if (_m.determinant() < 0) flip(g);
    const k = bone + '|' + mat.uuid;
    if (!this.parts.has(k)) this.parts.set(k, { bone, mat, geos: [] });
    this.parts.get(k).geos.push(g);
  }
  // pièce paire : côté +x sur boneR, son reflet sur boneL
  sym(boneR, boneL, mat, geo, p, r, s, fr = null) { this.add(boneR, mat, geo, p, r, s, false, fr); this.add(boneL, mat, geo, p, r, s, true, fr); }
  build() { return [...this.parts.values()].map(({ bone, mat, geos }) => { const g = mergeGeometries(geos); g.computeBoundingSphere(); return { bone, mat, geo: g }; }); }
}

// ---------------------------------------------------------------- morphologie (mesurée sur le maillage au repos)
export function measure(model, bones) {
  const v = new THREE.Vector3(), P = {};
  model.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const pos = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
    for (let i = 0; i < pos.count; i++) {
      let best = 0, bw = -1;
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      const n = o.skeleton.bones[best].name; o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld);
      (P[n] ||= []).push(v.x, v.y, v.z);
    }
  });
  const bx = (arr, f) => { const b = [9, 9, 9, -9, -9, -9]; if (!arr) return [0, 0, 0, 0, 0, 0]; for (let i = 0; i < arr.length; i += 3) { const x = arr[i], y = arr[i + 1], z = arr[i + 2]; if (f && !f(x, y, z)) continue; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], x); b[4] = Math.max(b[4], y); b[5] = Math.max(b[5], z); } return b[0] > b[3] ? bx(arr) : b; };
  const hb = new THREE.Vector3(); (bones.head || model).getWorldPosition(hb);
  const H = bx(P.head), H2 = bx(P.head, (x, y) => y > hb.y + 0.02), T = bx(P.torso), A = bx(P['arm-right']), L = bx(P['leg-right']);
  const top = H[4];
  const face = bx(P.head, (x, y) => y > hb.y + 0.3 && y < Math.min(top, hb.y + 0.92) - 0.05);
  const tb = bx(P.torso, (x, y) => y < T[1] + 0.15), tt = bx(P.torso, (x, y) => y > T[4] - 0.14);
  const sl = bx(P['arm-right'], (x) => x > A[0] + 0.15 && x < A[3] - 0.26), hd = bx(P['arm-right'], (x) => x > A[3] - 0.17);
  const th = bx(P['leg-right'], (x, y) => y > L[4] * 0.45), sh = bx(P['leg-right'], (x, y) => y < L[4] * 0.3);
  // axe du bras : du centre de l'épaule au poignet, épaisseurs mesurées perpendiculairement à cet axe
  const ar = P['arm-right'] || [], cS = [0, 0, 0, 0], cE = [0, 0, 0, 0];
  for (let i = 0; i < ar.length; i += 3) { const c = ar[i] < A[0] + 0.12 ? cS : ar[i] > A[3] - 0.12 ? cE : null; if (c) { c[0] += ar[i]; c[1] += ar[i + 1]; c[2] += ar[i + 2]; c[3]++; } }
  const S = new THREE.Vector3(cS[0], cS[1], cS[2]).divideScalar(Math.max(1, cS[3])), E = new THREE.Vector3(cE[0], cE[1], cE[2]).divideScalar(Math.max(1, cE[3]));
  const ax = E.clone().sub(S).normalize(), up = new THREE.Vector3(-ax.y, ax.x, 0).normalize(), sd = ax.clone().cross(up), d = new THREE.Vector3();
  const tw = Math.max(0.2, (A[3] - 0.25 - S.x) / Math.max(0.3, ax.x));
  const RY = [], RZ = [], pc = (a, k) => (a.length ? a.sort((x, y) => x - y)[Math.floor(a.length * k)] : 0.12);
  for (let i = 0; i < ar.length; i += 3) { d.set(ar[i] - S.x, ar[i + 1] - S.y, ar[i + 2] - S.z); const u = d.dot(ax); if (u < tw * 0.25 || u > tw) continue; RY.push(Math.abs(d.dot(up))); RZ.push(Math.abs(d.dot(sd))); }
  const ry = Math.max(0.08, pc(RY, 0.9)), rz = Math.max(0.08, pc(RZ, 0.9));
  const Wr = S.clone().addScaledVector(ax, tw);
  return {
    hb: hb.y,
    h: { x: Math.min(0.66, Math.max(-face[0], face[3])), y0: H[1], y1: top, zf: Math.min(face[2], H2[2] + 0.02), zb: Math.min(face[5], face[2] + 1.0), X: Math.max(-H2[0], H2[3]), Z0: H2[2], Z1: H2[5] },
    t: { y0: T[1], y1: T[4], w: Math.max(-tb[0], tb[3]), wTop: Math.max(-tt[0], tt[3]), zf: tb[2], zfTop: tt[2], zb: tb[5], zbTop: tt[5], zbMax: T[5] },
    a: { x0: A[0], x1: A[3], y0: sl[1], y1: sl[4], z0: sl[2], z1: sl[5], hy0: hd[1], hy1: hd[4], hz0: hd[2], hz1: hd[5], S: S.toArray(), W: Wr.toArray(), ry, rz },
    l: { x0: L[0], x1: L[3], y1: L[4], tz0: th[2], tz1: th[5], sz0: sh[2], sz1: sh[5] },
  };
}

// ---------------------------------------------------------------- matériaux d'une tenue
function mats(key) {
  return once('om:' + key, () => {
    const T = OUTFITS[key], [smc, scol = '#ffffff', spat = null] = T.shell, fab = fabricTex();
    return {
      suit: lambert(T.suit, fab), suit2: lambert(T.suit2, fab), strap: lambert('#1c1d22', fab), scarf: lambert(T.scarf || T.suit2, fab),
      shell: metal(smc, spat, T.glow, 0.7, [3, 2], scol), shellS: metal(smc, null, null, 1, [1, 1], scol),
      trim: metal(T.trim || 'gunmetal'), dark: metal('carbon'), rubber: metal('rubber'), chrome: metal('chrome'), visor: metal('visor'),
      bone: metal('bone'), horn: metal(T.horn || 'bone'), brass: metal('brass'),
      void: basic('#000000'), glow: basic(T.glow), glow2: basic(T.glow2 || T.glow), glowA: basic(T.glow, true, 0.6), eye: basic(T.eye || T.glow), lens: basic(T.eye || T.glow, true, 0.9),
      gem: metal('crystal', null, null, 1, [1, 1], T.glow), crystal: metal('crystal', null, null, 1, [1, 1], '#ffffff', 0.82),
      hazard: lambert('#ffffff', hazardTex(T.stripe || '#f2c21a')), straw: lambert('#ffffff', strawTex()),
      magma: T.head === 'demon' || T.torso === 'demon' ? magmaMat(key) : null,
      screen: T.head === 'screen' ? screenMat(key) : null,
    };
  });
}

// ---------------------------------------------------------------- repères du corps
const HEAD = 'head', TORSO = 'torso', AR = 'arm-right', AL = 'arm-left', LR = 'leg-right', LL = 'leg-left';
function HD(F) {
  const h = F.h, W = h.x * 2, top = h.y1, hb = F.hb, zf = h.zf, zb = h.zb, HH = top - hb;
  const Wc = Math.max(W, 2 * Math.min(h.X, 0.76)), zbc = Math.max(zb, Math.min(h.Z1, zb + 0.26));
  return { W, top, hb, zf, zb, D: zb - zf, cz: (zf + zb) / 2, HH, eye: hb + 0.39, Wc, Dc: zbc - zf, czc: (zf + zbc) / 2 };
}
const backZ = (F) => Math.max(F.t.zbMax, F.h.zb) + 0.08;
function armDims(F) {
  const a = F.a, hx0 = a.x1 - 0.25, hy = (a.hy0 + a.hy1) / 2, hz = (a.hz0 + a.hz1) / 2, gh = a.hy1 - a.hy0, gd = a.hz1 - a.hz0;
  const S = lerp3(a.W, a.S, 1.28), E = a.W;
  return { a, hx0, hy, hz, gh, gd, hl: a.x1 - hx0 + 0.03, S, E, at: (u) => lerp3(S, E, u) };
}
// manche : superellipsoïde effilée, épaisse à l'épaule, ajustée au poignet
function tsleeve(S, E, ry0, rz0, ry1, rz1) {
  const L = len3(S, E) + 0.08, g = sbox(1, L, 1, 0.5, 20, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getY(i) / L + 0.5; p.setX(i, p.getX(i) * 2 * (ry0 + (ry1 - ry0) * u)); p.setZ(i, p.getZ(i) * 2 * (rz0 + (rz1 - rz0) * u)); }
  g.computeVertexNormals(); return onAxis(g, S, E);
}
function legDims(F) {
  const l = F.l, xc = (l.x0 + l.x1) / 2, lw = (l.x1 - l.x0) / 2;
  return { l, xc, lw, ly: l.y1, ky: l.y1 * 0.44, zc: (l.sz0 + l.sz1) / 2, ld: Math.min(l.sz1 - l.sz0, 0.5) };
}

// ---------------------------------------------------------------- têtes
const HEADS = {
  // opérateur : casque, jumelles de vision nocturne à 4 tubes, cagoule, casque audio
  nvg(K, T, F, M) {
    const { W, top, hb, zf, D, cz, eye } = HD(F);
    const capB = eye + 0.15, capH = top + 0.07 - capB, fz = cz - (D + 0.16) / 2;
    K.add(HEAD, M.shell, sbox(W + 0.16, capH * 2, D + 0.16, 0.72, 32, 16, 0, TAU, 0, PI / 2), [0, capB, cz]);
    K.add(HEAD, M.dark, sbox(W + 0.2, 0.07, D + 0.2, 0.5, 32, 6), [0, capB + 0.01, cz]);
    K.sym(HEAD, HEAD, M.dark, rbox(0.05, 0.07, D * 0.55, 0.015), [W / 2 + 0.1, capB + 0.1, cz + 0.03]);
    for (const k of [-0.18, 0.02, 0.22]) K.sym(HEAD, HEAD, M.trim, sph(0.018, 8, 6), [W / 2 + 0.125, capB + 0.1, cz + k * D]);
    K.add(HEAD, M.suit2, rbox(0.3, 0.16, 0.1, 0.03), [0, capB + 0.13, cz + (D + 0.16) / 2 - 0.02]);
    K.add(HEAD, M.glow, box(0.06, 0.04, 0.04), [0.08, capB + capH * 0.82, cz + 0.12]);
    // jumelles de vision nocturne rabattues devant les yeux
    K.add(HEAD, M.dark, rbox(0.22, 0.12, 0.08, 0.02), [0, capB + 0.1, fz - 0.02]);
    K.add(HEAD, M.trim, rbox(0.08, 0.22, 0.06, 0.02), [0, eye + 0.13, fz - 0.08], [0.3, 0, 0]);
    K.add(HEAD, M.dark, rbox(0.6, 0.15, 0.14, 0.04), [0, eye + 0.03, fz - 0.15]);
    for (const [x, ry] of [[0.095, 0], [0.275, -0.22]]) {
      const fr = [[x, eye + 0.01, fz - 0.27], [0, ry, 0]], tube = cyl(0.066, 0.072, 0.26, 18); tube.rotateX(PI / 2);
      for (const m of [false, true]) {
        K.add(HEAD, M.dark, tube, [0, 0, 0], [0, 0, 0], 1, m, fr);
        K.add(HEAD, M.trim, tor(0.068, 0.014, 6, 22), [0, 0, -0.13], [0, 0, 0], 1, m, fr);
        const lens = cyl(0.056, 0.056, 0.012, 18); lens.rotateX(PI / 2);
        K.add(HEAD, M.lens, lens, [0, 0, -0.125], [0, 0, 0], 1, m, fr);
        K.add(HEAD, M.trim, tor(0.07, 0.01, 6, 22), [0, 0, 0.08], [0, 0, 0], 1, m, fr);
      }
    }
    // cagoule (bas du visage) et casque audio
    const lowT = eye - 0.1, lowH = lowT - hb + 0.06;
    K.add(HEAD, M.suit2, sbox(W + 0.08, lowH, D + 0.08, 0.45, 28, 10), [0, hb - 0.06 + lowH / 2, cz]);
    for (const s of [-1, 1]) {
      const cup = cyl(0.15, 0.15, 0.1, 22); cup.rotateZ(PI / 2);
      K.add(HEAD, M.dark, cup, [s * (W / 2 + 0.08), eye - 0.03, cz + 0.02]);
      const rim = tor(0.13, 0.018, 6, 24); rim.rotateY(PI / 2);
      K.add(HEAD, M.trim, rim, [s * (W / 2 + 0.135), eye - 0.03, cz + 0.02]);
    }
    K.add(HEAD, M.dark, hose([[W / 2 + 0.1, eye - 0.1, cz - 0.05], [W / 2 + 0.04, eye - 0.24, zf + 0.05], [0.12, eye - 0.27, zf - 0.07]], 0.013, 14));
    K.add(HEAD, M.dark, sph(0.035, 10, 8), [0.1, eye - 0.27, zf - 0.08]);
    K.add(HEAD, M.dark, rod([W / 2 - 0.1, capB + 0.15, cz + D / 2], [W / 2 + 0.05, capB + 0.8, cz + D / 2 + 0.28], 0.012, 0.006));
    K.add(HEAD, M.glow, sph(0.022, 8, 6), [W / 2 + 0.05, capB + 0.8, cz + D / 2 + 0.28]);
  },
  // cyber-ninja : cagoule intégrale, fente des yeux, regard lumineux, masque facial métallique, bandeau
  ninja(K, T, F, M) {
    const { W, hb, D, cz, eye, HH } = HD(F), fz = cz - (D + 0.08) / 2;
    K.add(HEAD, M.suit, sbox(W + 0.08, HH + 0.08, D + 0.08, 0.45), [0, hb + HH / 2, cz]);
    K.add(HEAD, M.void, sbox(W * 0.8, 0.19, 0.08, 0.4, 20, 8), [0, eye + 0.03, fz + 0.01]);
    K.sym(HEAD, HEAD, M.eye, EYE(), [0.19, eye + 0.03, fz - 0.04], [0, 0, 0.2], [1.1, 1.1, 1]);
    // masque facial (mempo) : plaque courbée, aérations, arête centrale
    const mw = W * 0.38, mh = eye - 0.09 - (hb + 0.05), k = 0.55;
    const ms = symShape([[0, -mh * 1.06], [mw * 0.55, -mh * 0.9], [mw * 0.95, -mh * 0.45], [mw, -0.02], [mw * 0.5, 0.01], [0, -0.03]]);
    K.add(HEAD, M.shell, bend(extrude(ms, 0.05, 0.016), k), [0, eye - 0.09, fz - 0.035]);
    for (let i = 0; i < 3; i++) K.sym(HEAD, HEAD, M.dark, box(0.11, 0.018, 0.02), [0.17, eye - 0.17 - i * 0.045, fz - 0.05 + k * 0.17 * 0.17], [0, -0.3, -0.12]);
    K.add(HEAD, M.trim, box(0.03, mh * 0.8, 0.03), [0, eye - 0.09 - mh * 0.45, fz - 0.06], [0, PI / 4, 0]);
    K.sym(HEAD, HEAD, M.glow, box(0.05, 0.012, 0.012), [0.3, eye - 0.13, fz - 0.0], [0, -0.55, 0.3]);
    // bandeau et plaque frontale
    K.add(HEAD, M.suit2, sbox(W + 0.14, 0.08, D + 0.14, 0.45, 28, 6), [0, eye + 0.21, cz]);
    K.add(HEAD, M.shell, rbox(0.38, 0.13, 0.04, 0.02), [0, eye + 0.21, fz - 0.06]);
    K.add(HEAD, M.glow, box(0.22, 0.02, 0.012), [0, eye + 0.21, fz - 0.085], [0, 0, 0.45]);
    const ear = cyl(0.12, 0.12, 0.05, 20); ear.rotateZ(PI / 2);
    K.sym(HEAD, HEAD, M.shell, ear, [W / 2 + 0.06, eye - 0.02, cz]);
    const er = tor(0.085, 0.012, 6, 20); er.rotateY(PI / 2);
    K.sym(HEAD, HEAD, M.glow, er, [W / 2 + 0.09, eye - 0.02, cz]);
  },
  // masque d'oni laqué : sourcils furieux, regard de braise, crocs, cornes
  oni(K, T, F, M) {
    const { W, top, hb, zf, cz, eye } = HD(F), mw = W / 2 + 0.03, y0 = hb - 0.05, mh = top - 0.08 - y0, k = 0.5, mz = zf - 0.08;
    const zs = (x) => mz - 0.02 + k * x * x; // surface avant du masque à l'abscisse x
    const ms = symShape([[0, 0], [mw * 0.62, mh * 0.04], [mw * 0.9, mh * 0.22], [mw * 1.02, mh * 0.5], [mw * 0.98, mh * 0.8], [mw * 0.7, mh * 1.0], [mw * 0.3, mh * 1.02], [0, mh * 0.94]]);
    K.add(HEAD, M.shell, bend(extrude(ms, 0.07, 0.022, 3), k), [0, y0, mz]);
    // sourcils, orbites, regard
    const brow = poly([[-0.17, -0.035], [0.13, 0.02], [0.19, 0.09], [0.05, 0.04], [-0.17, 0.02]]);
    K.sym(HEAD, HEAD, M.trim, extrude(brow, 0.07, 0.015), [0.2, eye + 0.12, zs(0.2) - 0.07], [0, -0.35, 0.1]);
    K.sym(HEAD, HEAD, M.void, EYE(), [0.21, eye + 0.02, zs(0.21) - 0.012], [0, -0.3, 0.22], [1.6, 2.4, 1]);
    K.sym(HEAD, HEAD, M.eye, EYE(), [0.21, eye + 0.02, zs(0.21) - 0.03], [0, -0.3, 0.22], [1.25, 1.2, 1]);
    // nez, pommettes, gueule hurlante et crocs
    K.add(HEAD, M.shell, sbox(0.17, 0.17, 0.13, 0.5), [0, eye - 0.12, mz - 0.07]);
    K.sym(HEAD, HEAD, M.void, sph(0.025, 8, 6), [0.04, eye - 0.17, mz - 0.11]);
    const cheek = new THREE.Shape(); cheek.moveTo(0, 0); cheek.quadraticCurveTo(0.12, 0.05, 0.16, 0.16); cheek.quadraticCurveTo(0.07, 0.07, 0, 0.03); cheek.closePath();
    K.sym(HEAD, HEAD, M.trim, extrude(cheek, 0.04, 0.01), [0.26, eye - 0.3, zs(0.3) - 0.03], [0, -0.5, 0]);
    const mouth = symShape([[0, -0.08], [0.16, -0.06], [0.27, 0.0], [0.2, 0.05], [0, 0.03]]);
    K.add(HEAD, M.void, bend(extrude(mouth, 0.01, 0.004, 1), k), [0, eye - 0.33, mz - 0.035]);
    for (let i = -3; i <= 3; i++) K.add(HEAD, M.bone, rbox(0.05, 0.045, 0.03, 0.01), [i * 0.055, eye - 0.31, zs(i * 0.055) - 0.05]);
    for (const [x, y, rz, l] of [[0.15, eye - 0.32, PI, 0.13], [0.24, eye - 0.39, 0, 0.1]]) K.sym(HEAD, HEAD, M.bone, cone(0.03, l, 8), [x, y + (rz ? -l / 2 : l / 2), zs(x) - 0.06], [0, 0, rz]);
    // cornes
    const horn = strand([[0, 0, 0], [0.1, 0.22, -0.04], [0.16, 0.5, 0.06], [0.08, 0.74, 0.3]].map(v3), 0.095, 0.01, 1, 22, 10);
    K.sym(HEAD, HEAD, M.horn, horn, [0.3, top - 0.16, zf + 0.1]);
    K.sym(HEAD, HEAD, M.trim, tor(0.1, 0.02, 6, 20), [0.31, top - 0.12, zf + 0.1], [PI / 2 - 0.25, 0, -0.3]);
  },
  // pilote de mécha : casque intégral, visière noire où glisse un œil unique, garde-menton, capteurs
  mono(K, T, F, M) {
    const { W, top, hb, D, cz, eye, HH } = HD(F), fz = cz - (D + 0.16) / 2;
    K.add(HEAD, M.shell, sbox(W + 0.16, HH + 0.14, D + 0.16, 0.42), [0, hb + HH / 2 + 0.02, cz]);
    K.add(HEAD, M.visor, sbox(W * 0.92, 0.24, 0.14, 0.35, 24, 8), [0, eye + 0.03, fz + 0.03]);
    K.add(HEAD, M.trim, sbox(W * 0.98, 0.055, 0.12, 0.4, 24, 6), [0, eye + 0.16, fz + 0.02]);
    K.add(HEAD, M.dark, sbox(W * 0.64, 0.26, 0.18, 0.4), [0, hb + 0.14, fz + 0.04]);
    for (let i = 0; i < 4; i++) K.sym(HEAD, HEAD, M.trim, box(0.14, 0.022, 0.03), [0.1, hb + 0.07 + i * 0.048, fz - 0.05]);
    for (const s of [-1, 1]) {
      const c = cyl(0.18, 0.18, 0.11, 24); c.rotateZ(PI / 2);
      K.add(HEAD, M.dark, c, [s * (W / 2 + 0.1), eye, cz]);
      const r = tor(0.125, 0.02, 6, 24); r.rotateY(PI / 2);
      K.add(HEAD, M.glow, r, [s * (W / 2 + 0.16), eye, cz]);
      const cap = cyl(0.08, 0.08, 0.04, 16); cap.rotateZ(PI / 2);
      K.add(HEAD, M.trim, cap, [s * (W / 2 + 0.17), eye, cz]);
    }
    const fin = poly([[-0.14, 0], [0.12, 0], [-0.02, 0.12], [-0.4, 0.5], [-0.24, 0.1]]);
    K.add(HEAD, M.trim, extrude(fin, 0.035, 0.01), [W / 2 - 0.12, top + 0.02, cz - 0.05], [0, -PI / 2, 0.1]);
    K.add(HEAD, M.trim, sph(0.11, 16, 8, 0, TAU, 0, PI / 2), [0, top + 0.06, cz + 0.12]);
    K.add(HEAD, M.glow, tor(0.1, 0.012, 6, 20), [0, top + 0.07, cz + 0.12], [PI / 2, 0, 0]);
    K.add(HEAD, M.hazard, rbox(W * 0.62, 0.1, 0.04, 0.015), [0, eye + 0.2, cz + (D + 0.16) / 2 - 0.035]);
    K.add(HEAD, M.dark, hose([[-0.2, hb + 0.06, fz + 0.06], [-0.34, hb - 0.08, fz + 0.12], [-0.3, hb - 0.16, fz + 0.3]], 0.03, 14));
    K.add(HEAD, M.dark, hose([[0.2, hb + 0.06, fz + 0.06], [0.34, hb - 0.08, fz + 0.12], [0.3, hb - 0.16, fz + 0.3]], 0.03, 14));
  },
  // androïde : tête de métal lisse, visage de verre noir, regard et circuits lumineux, crête
  android(K, T, F, M) {
    const { W, top, hb, zf, D, cz, eye, HH } = HD(F), fz = cz - (D + 0.06) / 2, sx = (W + 0.06) / 2 + 0.004;
    K.add(HEAD, M.shell, sbox(W + 0.06, HH + 0.06, D + 0.06, 0.5), [0, hb + HH / 2, cz]);
    K.add(HEAD, M.visor, sbox(W * 0.84, HH * 0.58, 0.14, 0.5), [0, eye - 0.05, fz + 0.045]);
    K.sym(HEAD, HEAD, M.eye, EYE(), [0.19, eye + 0.03, fz - 0.035], [0, 0, 0.12], [1.15, 0.9, 1]);
    for (let i = 0; i < 5; i++) K.add(HEAD, M.glow2, box(0.04, 0.018, 0.01), [(i - 2) * 0.065, eye - 0.25, fz - 0.03]);
    // circuits gravés de lumière sur les tempes
    const tr = [[[0.12, -0.12], [0.3, -0.12], [0.38, -0.04], [0.6, -0.04]], [[0.12, 0.02], [0.26, 0.02], [0.34, 0.1], [0.52, 0.1]], [[0.18, -0.26], [0.42, -0.26], [0.5, -0.18]], [[0.2, 0.2], [0.36, 0.2], [0.44, 0.28], [0.7, 0.28]]];
    for (const p of tr) {
      for (let i = 1; i < p.length; i++) K.sym(HEAD, HEAD, M.glowA, rod([sx, eye + p[i - 1][1], zf + p[i - 1][0]], [sx, eye + p[i][1], zf + p[i][0]], 0.008, 0.008, 4));
      const e = p[p.length - 1]; K.sym(HEAD, HEAD, M.glow, sph(0.018, 8, 6), [sx, eye + e[1], zf + e[0]]);
    }
    const ring = tor(0.13, 0.018, 8, 28); ring.rotateY(PI / 2);
    K.sym(HEAD, HEAD, M.glow, ring, [sx + 0.01, eye, cz + 0.06]);
    const disc = cyl(0.11, 0.11, 0.05, 24); disc.rotateZ(PI / 2);
    K.sym(HEAD, HEAD, M.trim, disc, [sx + 0.012, eye, cz + 0.06]);
    for (let i = 0; i < 5; i++) K.add(HEAD, M.trim, rbox(0.07, 0.06, 0.13, 0.02), [0, top + 0.035 - Math.abs(i - 1.5) * 0.008, zf + 0.2 + i * D * 0.15]);
  },
  // faucheur : capuche profonde, ténèbres, crâne aux pupilles lumineuses
  reaper(K, T, F, M) {
    const { W: Wf, Wc: W, top, hb, zf, zb, Dc: D, czc: cz, eye, HH } = HD(F), open = 0.78;
    K.add(HEAD, M.suit, sbox(W + 0.3, HH + 0.3, D + 0.34, 0.6, 36, 20, 1.5 * PI + open, TAU - 2 * open, 0, PI * 0.8), [0, hb + HH / 2 + 0.07, cz + 0.05]);
    K.add(HEAD, M.suit, strand([[0, 0, 0], [0, 0.06, 0.2], [0, -0.04, 0.38], [0, -0.2, 0.46]].map(v3), 0.17, 0.02, 0.55, 14, 8), [0, top + 0.05, zb - 0.12]);
    K.add(HEAD, M.void, sbox(Wf * 0.92, HH * 0.86, 0.12, 0.5), [0, hb + HH * 0.47, zf + 0.0]);
    const sz = zf - 0.06;
    K.add(HEAD, M.bone, sbox(Wf * 0.6, HH * 0.5, 0.26, 0.62), [0, eye + 0.04, sz + 0.05]);
    K.add(HEAD, M.bone, sbox(Wf * 0.42, 0.18, 0.2, 0.6), [0, eye - 0.21, sz + 0.06]);
    K.sym(HEAD, HEAD, M.void, sbox(0.18, 0.16, 0.06, 0.6), [0.13, eye + 0.03, sz - 0.07], [0, 0, 0.25]);
    K.sym(HEAD, HEAD, M.eye, sph(0.034, 10, 8), [0.13, eye + 0.025, sz - 0.1]);
    K.sym(HEAD, HEAD, M.glowA, sph(0.06, 10, 8), [0.13, eye + 0.025, sz - 0.09]);
    K.add(HEAD, M.void, extrude(poly([[0, 0.05], [0.035, -0.03], [-0.035, -0.03]]), 0.01, 0.003, 1), [0, eye - 0.08, sz - 0.08]);
    K.add(HEAD, M.void, box(0.36, 0.085, 0.02), [0, eye - 0.19, sz - 0.04]);
    for (let i = -3; i <= 3; i++) K.add(HEAD, M.bone, rbox(0.044, 0.07, 0.04, 0.01), [i * 0.051, eye - 0.19, sz - 0.05]);
    // liseré de la capuche
    const rim = [];
    for (let i = 0; i <= 16; i++) {
      const th = (i / 16) * PI * 0.8, ph = 1.5 * PI + open, f = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.6);
      const x = -Math.cos(ph) * Math.sin(th), y = Math.cos(th), z = Math.sin(ph) * Math.sin(th);
      rim.push([(f(x) * (W + 0.3)) / 2, hb + HH / 2 + 0.07 + (f(y) * (HH + 0.3)) / 2, cz + 0.05 + (f(z) * (D + 0.34)) / 2]);
    }
    const rimG = hose(rim, 0.022, 32);
    K.add(HEAD, M.suit2, rimG); K.add(HEAD, M.suit2, rimG, [0, 0, 0], [0, 0, 0], 1, true);
  },
  // masque à gaz : cagoule étanche, masque de caoutchouc, oculaires lumineux, cartouches
  gasmask(K, T, F, M) {
    const { W, Wc, hb, D, cz, Dc, czc, eye, HH } = HD(F), fz = cz - (D + 0.12) / 2, mz = fz + 0.06 - 0.12;
    K.add(HEAD, M.suit, sbox(Wc + 0.12, HH + 0.12, Dc + 0.12, 0.62), [0, hb + HH / 2 + 0.02, czc]);
    K.add(HEAD, M.rubber, sbox(W * 0.84, HH * 0.64, 0.24, 0.55), [0, eye - 0.1, fz + 0.06]);
    for (const s of [-1, 1]) {
      const back = cyl(0.14, 0.14, 0.03, 24); back.rotateX(PI / 2);
      K.add(HEAD, M.void, back, [s * 0.21, eye + 0.02, mz + 0.005]);
      const lens = cyl(0.13, 0.13, 0.02, 24); lens.rotateX(PI / 2);
      K.add(HEAD, M.lens, lens, [s * 0.21, eye + 0.02, mz - 0.015]);
      K.add(HEAD, M.trim, tor(0.14, 0.028, 8, 28), [s * 0.21, eye + 0.02, mz - 0.02]);
      const fr = [[s * 0.33, eye - 0.27, mz + 0.06], [0, s * -0.75, 0]];
      const can = cyl(0.12, 0.12, 0.17, 22); can.rotateX(PI / 2);
      K.add(HEAD, M.shell, can, [0, 0, -0.06], [0, 0, 0], 1, false, fr);
      K.add(HEAD, M.trim, tor(0.11, 0.02, 6, 22), [0, 0, -0.15], [0, 0, 0], 1, false, fr);
      for (let i = -2; i <= 2; i++) K.add(HEAD, M.dark, box(0.16, 0.018, 0.02), [0, i * 0.035, -0.152], [0, 0, 0], 1, false, fr);
    }
    const v = cyl(0.09, 0.11, 0.12, 22); v.rotateX(PI / 2);
    K.add(HEAD, M.trim, v, [0, eye - 0.29, mz - 0.03]);
    for (let i = -1; i <= 1; i++) K.add(HEAD, M.dark, box(0.12, 0.016, 0.02), [0, eye - 0.29 + i * 0.03, mz - 0.095]);
    K.add(HEAD, M.strap, sbox(W + 0.16, 0.05, D + 0.16, 0.5, 28, 4), [0, eye + 0.1, cz + 0.04], [0.32, 0, 0]);
    K.add(HEAD, M.strap, sbox(W + 0.15, 0.05, D + 0.15, 0.5, 28, 4), [0, eye - 0.12, cz + 0.02], [-0.1, 0, 0]);
  },
  // scaphandre : casque rond, hublots lumineux, boulons, collerette
  diver(K, T, F, M) {
    const { W, hb, D, cz, eye, HH } = HD(F), R = [W + 0.3, HH + 0.26, D + 0.3], yc = hb + HH / 2 + 0.03, fz = cz - R[2] / 2;
    K.add(HEAD, M.shell, sbox(R[0], R[1], R[2], 0.78, 36, 22), [0, yc, cz]);
    const port = (fr, r) => {
      const back = cyl(r, r, 0.04, 28); back.rotateX(PI / 2);
      K.add(HEAD, M.void, back, [0, 0, 0.02], [0, 0, 0], 1, false, fr);
      const glass = cyl(r * 0.94, r * 0.94, 0.02, 28); glass.rotateX(PI / 2);
      K.add(HEAD, M.lens, glass, [0, 0, -0.005], [0, 0, 0], 1, false, fr);
      K.add(HEAD, M.trim, tor(r, r * 0.17, 8, 32), [0, 0, -0.01], [0, 0, 0], 1, false, fr);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + PI / 8; K.add(HEAD, M.trim, sph(r * 0.08, 8, 6), [Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12, -0.03], [0, 0, 0], 1, false, fr); }
      K.add(HEAD, M.trim, box(r * 2, r * 0.1, 0.025), [0, 0, -0.03], [0, 0, 0], 1, false, fr);
      K.add(HEAD, M.trim, box(r * 0.1, r * 2, 0.025), [0, 0, -0.03], [0, 0, 0], 1, false, fr);
    };
    port([[0, eye + 0.02, fz + 0.03], [0, 0, 0]], 0.27);
    for (const s of [-1, 1]) port([[s * (R[0] / 2 - 0.03), eye + 0.02, cz - 0.04], [0, s * -PI / 2, 0]], 0.15);
    port([[0, yc + R[1] / 2 - 0.08, cz - 0.08], [-PI / 2 + 0.3, 0, 0]], 0.1);
    K.add(HEAD, M.trim, cyl(0.05, 0.05, 0.16, 12), [0.26, yc + R[1] / 2 - 0.04, cz + 0.2], [0, 0, -0.3]);
    K.add(HEAD, M.trim, tor(0.09, 0.016, 6, 18), [0.29, yc + R[1] / 2 + 0.04, cz + 0.2], [PI / 2, 0, -0.3]);
    K.add(HEAD, M.trim, cyl(0.07, 0.08, 0.14, 14), [0, yc - 0.05, cz + R[2] / 2 + 0.02], [PI / 2, 0, 0]);
    // collerette boulonnée posée sur les épaules
    const t = F.t, cy = hb - 0.04;
    K.add(TORSO, M.shell, sbox(W + 0.5, 0.18, D + 0.42, 0.7, 32, 10), [0, cy, cz]);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; K.add(TORSO, M.trim, sph(0.035, 8, 6), [Math.cos(a) * (W + 0.44) / 2, cy + 0.06, cz + Math.sin(a) * (D + 0.36) / 2]); }
    void t;
  },
  // hacker : capuche technique, visage-écran animé, écouteurs lumineux
  screen(K, T, F, M) {
    const { W, Wc, top, hb, zf, zb, Dc, czc, D, cz, eye, HH } = HD(F), open = 0.86;
    K.add(HEAD, M.suit, sbox(Wc + 0.2, HH + 0.24, Dc + 0.24, 0.55, 36, 20, 1.5 * PI + open, TAU - 2 * open, 0, PI * 0.82), [0, hb + HH / 2 + 0.07, czc + 0.04]);
    K.add(HEAD, M.suit2, sbox(Wc + 0.08, HH * 0.9, Dc + 0.08, 0.55, 32, 12, 0, TAU, 0, PI / 2), [0, eye + 0.12, czc]);
    K.add(HEAD, M.visor, sbox(W * 0.86, HH * 0.62, 0.18, 0.42), [0, eye - 0.02, zf + 0.02]);
    const sc = new THREE.PlaneGeometry(W * 0.74, HH * 0.52); sc.rotateY(PI);
    K.add(HEAD, M.screen, sc, [0, eye - 0.02, zf - 0.072]);
    K.add(HEAD, M.trim, rbox(W * 0.88, 0.035, 0.05, 0.012), [0, eye - 0.02 + HH * 0.31, zf - 0.04]);
    for (const s of [-1, 1]) {
      const cup = cyl(0.17, 0.17, 0.12, 24); cup.rotateZ(PI / 2);
      K.add(HEAD, M.dark, cup, [s * (W / 2 + 0.1), eye - 0.02, cz + 0.02]);
      const r = tor(0.15, 0.02, 6, 26); r.rotateY(PI / 2);
      K.add(HEAD, M.glow, r, [s * (W / 2 + 0.165), eye - 0.02, cz + 0.02]);
    }
    K.add(HEAD, M.dark, sbox(W + 0.42, 0.05, 0.12, 0.5, 28, 4, 0, TAU, 0, PI), [0, top + 0.1, cz + 0.02], [0, 0, 0], [1, 1, 1]);
    void zb;
  },
  // démon : peau de roche fendue de magma, cornes de bélier, regard et gueule de braise
  demon(K, T, F, M) {
    const { W, top, hb, D, cz, eye, HH } = HD(F), fz = cz - (D + 0.06) / 2;
    K.add(HEAD, M.magma, sbox(W + 0.06, HH + 0.06, D + 0.06, 0.5), [0, hb + HH / 2, cz]);
    K.add(HEAD, M.dark, sbox(W * 0.9, 0.11, 0.16, 0.5), [0, eye + 0.13, fz + 0.03], [0.15, 0, 0]);
    K.sym(HEAD, HEAD, M.dark, extrude(poly([[-0.2, -0.03], [0.14, 0.03], [0.22, 0.12], [-0.2, 0.04]]), 0.08, 0.02), [0.2, eye + 0.1, fz - 0.06], [0, 0, 0.12]);
    K.sym(HEAD, HEAD, M.void, EYE(), [0.2, eye + 0.02, fz - 0.01], [0, 0, 0.25], [1.5, 2.2, 1]);
    K.sym(HEAD, HEAD, M.eye, EYE(), [0.2, eye + 0.02, fz - 0.03], [0, 0, 0.25], [1.25, 1.3, 1]);
    const jag = [[-0.26, 0.02]]; for (let i = 0; i <= 10; i++) jag.push([-0.24 + i * 0.048, i % 2 ? -0.02 : 0.05]);
    jag.push([0.26, 0.02]); for (let i = 10; i >= 0; i--) jag.push([-0.22 + i * 0.044, i % 2 ? -0.03 : -0.1]);
    K.add(HEAD, M.void, extrude(poly(jag), 0.02, 0.004, 1), [0, eye - 0.27, fz - 0.005], [0, 0, 0], [1.1, 1.3, 1]);
    K.add(HEAD, M.eye, extrude(poly(jag), 0.01, 0.003, 1), [0, eye - 0.27, fz - 0.02]);
    // cornes de bélier enroulées
    const pts = [];
    for (let i = 0; i <= 14; i++) { const k = i / 14, a = k * 1.7 * PI, r = 0.3 * (1 - k * 0.42); pts.push(new THREE.Vector3(k * 0.36, r * Math.cos(a) - 0.3, r * Math.sin(a))); }
    K.sym(HEAD, HEAD, M.horn, strand(pts, 0.11, 0.02, 1, 40, 10), [W / 2 - 0.08, top - 0.02, cz - 0.02]);
    for (let i = 0; i < 4; i++) K.sym(HEAD, HEAD, M.dark, cone(0.04, 0.14, 6), [0.12 + i * 0.1, top + 0.02 - Math.abs(i - 1.5) * 0.02, cz + 0.25], [-0.5, 0, -0.2 - i * 0.12]);
  },
  // rōnin : chapeau de paille conique, voile sur le bas du visage, regard lumineux
  ronin(K, T, F, M) {
    const { W, top, hb, zf, D, cz, eye } = HD(F), R = Math.max(W, D) / 2 + 0.42;
    const hat = new THREE.ConeGeometry(R, 0.42, 44, 1, true);
    K.add(HEAD, M.straw, hat, [0, top + 0.11, cz], [-0.1, 0, 0]);
    K.add(HEAD, M.dark, tor(R, 0.02, 6, 56), [0, top - 0.1, cz + 0.02], [PI / 2 - 0.1, 0, 0]);
    K.add(HEAD, M.trim, sph(0.04, 10, 8), [0, top + 0.32, cz - 0.02]);
    const lowT = eye - 0.1, lowH = lowT - hb + 0.06;
    K.add(HEAD, M.suit2, sbox(W + 0.08, lowH, D + 0.08, 0.45, 28, 10), [0, hb - 0.06 + lowH / 2, cz]);
    K.add(HEAD, M.suit2, sbox(0.3, 0.3, 0.04, 0.6), [0, lowT - 0.18, zf - 0.04], [0.1, 0, 0]);
    K.add(HEAD, M.void, sbox(W * 0.86, 0.16, 0.05, 0.4, 20, 8), [0, eye + 0.03, zf + 0.0]);
    K.sym(HEAD, HEAD, M.eye, EYE(), [0.18, eye + 0.03, zf - 0.03], [0, 0, 0.18]);
    for (const s of [-1, 1]) K.add(HEAD, M.strap, hose([[s * (R * 0.7), top - 0.06, cz], [s * (W / 2 + 0.04), eye - 0.05, cz - 0.05], [s * 0.15, hb + 0.02, zf + 0.05]], 0.012, 12));
  },
};

// ---------------------------------------------------------------- torses
const TORSOS = {
  vest(K, T, F, M) {
    const t = F.t, h = t.y1 - t.y0;
    K.add(TORSO, M.suit, tshell(t, 0.025));
    K.add(TORSO, M.suit2, tshell(t, 0.075, t.y0 + 0.06, t.y1 - 0.02, 0.38));
    const y = t.y0 + h * 0.36, s = torsoAt(t, y, 0.075);
    for (let i = -1; i <= 1; i++) {
      K.add(TORSO, M.suit2, rbox(0.15, 0.2, 0.1, 0.03), [i * 0.17, y, s.zf - 0.04]);
      K.add(TORSO, M.strap, rbox(0.155, 0.05, 0.11, 0.015), [i * 0.17, y + 0.08, s.zf - 0.045]);
      K.add(TORSO, M.trim, box(0.05, 0.025, 0.02), [i * 0.17, y + 0.075, s.zf - 0.1]);
    }
    const y2 = t.y0 + h * 0.72, s2 = torsoAt(t, y2, 0.075);
    K.add(TORSO, M.suit2, rbox(0.32, 0.13, 0.06, 0.02), [0, y2, s2.zf - 0.025]);
    K.add(TORSO, M.glow, box(0.17, 0.035, 0.012), [0, y2, s2.zf - 0.058]);
    for (const sx of [-1, 1]) K.add(TORSO, M.strap, rbox(0.13, 0.07, s2.zb - s2.zf + 0.06, 0.02), [sx * (t.wTop - 0.03), t.y1 - 0.02, (s2.zf + s2.zb) / 2]);
    K.add(TORSO, M.strap, tshell(t, 0.1, t.y0 - 0.03, t.y0 + 0.06, 0.3));
    K.add(TORSO, M.trim, rbox(0.13, 0.08, 0.04, 0.015), [0, t.y0 + 0.015, torsoAt(t, t.y0, 0.1).zf - 0.01]);
    const sb = torsoAt(t, t.y0 + h * 0.5, 0.075);
    K.add(TORSO, M.suit2, rbox(0.26, 0.26, 0.1, 0.04), [0, t.y0 + h * 0.5, sb.zb + 0.04]);
  },
  jacket(K, T, F, M) {
    const t = F.t, h = t.y1 - t.y0, tilt = Math.atan2(t.zfTop - t.zf, h);
    K.add(TORSO, M.suit, tshell(t, 0.035, t.y0 - 0.04, t.y1));
    const top = torsoAt(t, t.y1, 0.05);
    const col = cyl(1, 1.08, 0.17, 24, true);
    K.add(TORSO, M.suit2, col, [0, t.y1 - 0.02, (top.zf + top.zb) / 2], [0, 0, 0], [top.hw + 0.02, 1, (top.zb - top.zf) / 2 + 0.02]);
    // fermeture asymétrique lumineuse, sangles croisées, coutures d'énergie
    const zA = torsoAt(t, t.y1 - 0.04, 0.04).zf, zB = torsoAt(t, t.y0, 0.04).zf;
    K.add(TORSO, M.glow, rod([0.07, t.y1 - 0.04, zA - 0.005], [-0.1, t.y0 + 0.02, zB - 0.005], 0.009, 0.009, 4));
    for (const s of [-1, 1]) {
      const yc = t.y0 + h * 0.5, z = torsoAt(t, yc, 0.045).zf;
      K.add(TORSO, M.strap, box(0.07, h * 1.15, 0.025), [0, yc, z], [tilt, 0, s * 0.72]);
      K.add(TORSO, M.trim, rbox(0.06, 0.06, 0.035, 0.012), [s * 0.17, yc + 0.13, torsoAt(t, yc + 0.13, 0.05).zf - 0.01], [tilt, 0, 0]);
      const zb = torsoAt(t, yc, 0.045).zb;
      K.add(TORSO, M.strap, box(0.07, h * 1.15, 0.025), [0, yc, zb], [-tilt, 0, s * 0.72]);
      const sd = torsoAt(t, yc, 0.04);
      K.add(TORSO, M.glowA, box(0.012, h * 0.8, 0.012), [s * (sd.hw + 0.003), yc, (sd.zf + sd.zb) / 2]);
      K.add(TORSO, M.suit2, rbox(0.1, 0.14, 0.2, 0.03), [s * (sd.hw + 0.03), t.y0 + 0.08, (sd.zf + sd.zb) / 2 - 0.05]);
    }
    K.add(TORSO, M.strap, tshell(t, 0.07, t.y0 - 0.05, t.y0 + 0.03, 0.3));
  },
  harness(K, T, F, M) {
    const t = F.t, h = t.y1 - t.y0, tilt = Math.atan2(t.zfTop - t.zf, h);
    K.add(TORSO, M.suit, tshell(t, 0.03));
    K.add(TORSO, M.suit2, tshell(t, 0.065, t.y0 - 0.03, t.y0 + 0.12, 0.3));
    const kz = torsoAt(t, t.y0 + 0.05, 0.07).zf;
    K.add(TORSO, M.suit2, sbox(0.14, 0.12, 0.08, 0.5), [-0.2, t.y0 + 0.05, kz - 0.02]);
    K.add(TORSO, M.suit2, box(0.08, 0.2, 0.02), [-0.24, t.y0 - 0.06, kz - 0.01], [0, 0, 0.3]);
    const yc = t.y0 + h * 0.55, z = torsoAt(t, yc, 0.05).zf;
    K.add(TORSO, M.strap, box(0.075, h * 1.2, 0.025), [0, yc, z], [tilt, 0, -0.75]);
    K.add(TORSO, M.strap, box(0.075, h * 1.2, 0.025), [0, yc, torsoAt(t, yc, 0.05).zb], [-tilt, 0, 0.75]);
    for (let i = 0; i < 3; i++) {
      const u = -0.12 + i * 0.12, x = Math.sin(0.75) * u * 1.2, y = yc + Math.cos(0.75) * u * 1.2;
      K.add(TORSO, M.chrome, KUNAI(), [x, y, torsoAt(t, y, 0.05).zf - 0.03], [tilt, 0, -0.75], 0.9);
    }
    const sh = sbox(0.38, 0.12, 0.42, 0.5);
    K.add(TORSO, M.shell, sh, [-(t.wTop + 0.12), t.y1 - 0.03, (t.zfTop + t.zbTop) / 2], [0, 0, 0.42]);
    K.add(TORSO, M.glow, box(0.3, 0.012, 0.012), [-(t.wTop + 0.12), t.y1 + 0.005, (t.zfTop + t.zbTop) / 2 - 0.2], [0, 0, 0.42]);
  },
  mech(K, T, F, M) {
    const t = F.t, h = t.y1 - t.y0;
    K.add(TORSO, M.suit, tshell(t, 0.03));
    K.add(TORSO, M.shell, tshell(t, 0.085, t.y0 + h * 0.32, t.y1 + 0.03, 0.32));
    const yc = t.y0 + h * 0.66, s = torsoAt(t, yc, 0.085), fz = s.zf - 0.02;
    const ring = cyl(0.15, 0.17, 0.07, 26); ring.rotateX(PI / 2);
    K.add(TORSO, M.dark, ring, [0, yc, fz]);
    K.add(TORSO, M.trim, tor(0.13, 0.028, 8, 28), [0, yc, fz - 0.04]);
    K.add(TORSO, M.glow, sph(0.09, 18, 12), [0, yc, fz - 0.03], [0, 0, 0], [1, 1, 0.55]);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.add(TORSO, M.trim, box(0.035, 0.07, 0.03), [Math.cos(a) * 0.19, yc + Math.sin(a) * 0.19, fz - 0.02], [0, 0, a + PI / 2]); }
    for (let k = 0; k < 3; k++) { const y = t.y0 + 0.04 + k * 0.075, z = torsoAt(t, y, 0.05).zf; K.add(TORSO, M.dark, rbox(0.36 - k * 0.04, 0.06, 0.06, 0.02), [0, y, z - 0.01]); }
    K.add(TORSO, M.hazard, tshell(t, 0.07, t.y0 - 0.04, t.y0 + 0.02, 0.3));
    const tp = torsoAt(t, t.y1, 0.09);
    K.add(TORSO, M.trim, tor(1, 0.06, 8, 28), [0, t.y1 + 0.02, (tp.zf + tp.zb) / 2], [PI / 2, 0, 0], [tp.hw, (tp.zb - tp.zf) / 2, 1]);
    for (const sx of [-1, 1]) K.add(TORSO, M.dark, rod([sx * 0.18, yc + 0.05, fz + 0.02], [sx * 0.32, t.y1 + 0.02, (tp.zf + tp.zb) / 2], 0.03, 0.03, 10));
  },
  robe(K, T, F, M) {
    const t = F.t, h = t.y1 - t.y0, tilt = Math.atan2(t.zfTop - t.zf, h);
    K.add(TORSO, M.suit, tshell(t, 0.05));
    const b = torsoAt(t, t.y0, 0.07), sk = cyl(1, 1.28, t.y0 + 0.02, 22, true);
    K.add(TORSO, M.suit, sk, [0, (t.y0 + 0.02) / 2, (b.zf + b.zb) / 2], [0, 0, 0], [b.hw, 1, (b.zb - b.zf) / 2]);
    K.add(TORSO, M.suit2, tshell(t, 0.075, t.y0 - 0.02, t.y0 + 0.05, 0.3));
    const yc = t.y0 + h * 0.55;
    for (let i = 0; i < 11; i++) {
      const u = (i / 10 - 0.5) * h * 1.25, x = Math.sin(-0.7) * u, y = yc + Math.cos(-0.7) * u, z = torsoAt(t, y, 0.06).zf;
      K.add(TORSO, M.trim, tor(0.032, 0.01, 5, 12), [x, y, z], [tilt + (i % 2 ? PI / 2 : 0), 0, -0.7 + (i % 2 ? 0 : PI / 2)]);
    }
    const bz = torsoAt(t, t.y0 + 0.01, 0.08).zf;
    K.add(TORSO, M.bone, sbox(0.13, 0.13, 0.08, 0.65), [0, t.y0 + 0.02, bz - 0.03]);
    K.sym(TORSO, TORSO, M.eye, sph(0.016, 8, 6), [0.03, t.y0 + 0.035, bz - 0.075]);
  },
  hazmat(K, T, F, M) {
    const t = F.t, h = t.y1 - t.y0, tilt = Math.atan2(t.zfTop - t.zf, h);
    K.add(TORSO, M.suit, tshell(t, 0.05, t.y0 - 0.04, t.y1 + 0.02, 0.5));
    for (const sx of [-1, 1]) {
      K.add(TORSO, M.strap, box(0.07, h * 1.05, 0.03), [sx * 0.16, t.y0 + h * 0.5, torsoAt(t, t.y0 + h * 0.5, 0.06).zf], [tilt, 0, 0]);
      K.add(TORSO, M.strap, box(0.07, h * 1.05, 0.03), [sx * 0.16, t.y0 + h * 0.5, torsoAt(t, t.y0 + h * 0.5, 0.06).zb], [-tilt, 0, 0]);
    }
    const yc = t.y0 + h * 0.62, zc = torsoAt(t, yc, 0.07).zf;
    K.add(TORSO, M.strap, box(0.44, 0.06, 0.03), [0, yc, zc + 0.005], [tilt, 0, 0]);
    K.add(TORSO, M.dark, rbox(0.12, 0.1, 0.07, 0.02), [0.16, yc + 0.1, zc - 0.02]);
    const lamp = cyl(0.035, 0.035, 0.02, 14); lamp.rotateX(PI / 2);
    K.add(TORSO, M.eye, lamp, [0.16, yc + 0.1, zc - 0.06]);
    K.add(TORSO, M.hazard, rbox(0.13, 0.11, 0.02, 0.01), [-0.16, yc + 0.1, zc - 0.005], [tilt, 0, 0]);
    K.add(TORSO, M.trim, box(0.025, h * 0.85, 0.02), [0.02, t.y0 + h * 0.45, torsoAt(t, t.y0 + h * 0.45, 0.055).zf], [tilt, 0, 0]);
    K.add(TORSO, M.strap, tshell(t, 0.085, t.y0 - 0.05, t.y0 + 0.03, 0.3));
    for (const sx of [-1, 1]) K.add(TORSO, M.suit2, rbox(0.12, 0.13, 0.12, 0.03), [sx * 0.26, t.y0 - 0.04, torsoAt(t, t.y0, 0.1).zf + 0.02]);
  },
  chrome(K, T, F, M) {
    const t = F.t, h = t.y1 - t.y0, tilt = Math.atan2(t.zfTop - t.zf, h);
    K.add(TORSO, M.shell, tshell(t, 0.025));
    const yp = t.y0 + h * 0.72, zp = torsoAt(t, yp, 0.03).zf;
    K.sym(TORSO, TORSO, M.shell, sbox(0.3, 0.2, 0.1, 0.5), [0.13, yp, zp - 0.01], [tilt, 0.15, 0]);
    K.add(TORSO, M.gem, oct(1), [0, yp - 0.03, zp - 0.05], [0, 0, 0], [0.06, 0.09, 0.04]);
    K.add(TORSO, M.glow, oct(1), [0, yp - 0.03, zp - 0.07], [0, 0, 0], [0.025, 0.04, 0.02]);
    for (let k = 0; k < 3; k++) { const y = t.y0 + 0.07 + k * 0.08, z = torsoAt(t, y, 0.03).zf; K.add(TORSO, M.dark, box(0.3, 0.012, 0.02), [0, y, z], [tilt, 0, 0]); K.add(TORSO, M.dark, box(0.012, 0.07, 0.02), [0, y + 0.04, z], [tilt, 0, 0]); }
    for (const s of [-1, 1]) { const sd = torsoAt(t, t.y0 + h * 0.5, 0.03); K.add(TORSO, M.glowA, box(0.012, h * 0.85, 0.012), [s * (sd.hw + 0.002), t.y0 + h * 0.5, (sd.zf + sd.zb) / 2]); }
    const tp = torsoAt(t, t.y1, 0.05);
    K.add(TORSO, M.trim, tor(1, 0.05, 8, 28), [0, t.y1, (tp.zf + tp.zb) / 2], [PI / 2, 0, 0], [tp.hw, (tp.zb - tp.zf) / 2, 1]);
    K.add(TORSO, M.dark, tshell(t, 0.05, t.y0 - 0.04, t.y0 + 0.03, 0.3));
  },
  demon(K, T, F, M) {
    const t = F.t, h = t.y1 - t.y0, tilt = Math.atan2(t.zfTop - t.zf, h);
    K.add(TORSO, M.magma, tshell(t, 0.03));
    const tp = torsoAt(t, t.y1 - 0.03, 0.06), cz = (tp.zf + tp.zb) / 2;
    K.add(TORSO, M.dark, tor(1, 0.06, 8, 28), [0, t.y1 - 0.03, cz], [PI / 2, 0, 0], [tp.hw, (tp.zb - tp.zf) / 2, 1]);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.add(TORSO, M.horn, cone(0.035, 0.16, 8), [Math.cos(a) * (tp.hw + 0.08), t.y1 - 0.03, cz + Math.sin(a) * ((tp.zb - tp.zf) / 2 + 0.08)], [Math.sin(a) * PI / 2, 0, -Math.cos(a) * PI / 2]); }
    const yc = t.y0 + h * 0.5;
    for (const s of [-1, 1]) for (let i = 0; i < 10; i++) {
      const u = (i / 9 - 0.5) * h * 1.2, x = Math.sin(s * 0.7) * u, y = yc + Math.cos(s * 0.7) * u, z = torsoAt(t, y, 0.045).zf;
      K.add(TORSO, M.trim, tor(0.03, 0.01, 5, 12), [x, y, z], [tilt + (i % 2 ? PI / 2 : 0), 0, s * 0.7 + (i % 2 ? 0 : PI / 2)]);
    }
    K.add(TORSO, M.strap, tshell(t, 0.07, t.y0 - 0.04, t.y0 + 0.04, 0.3));
    const bz = torsoAt(t, t.y0, 0.08).zf;
    K.add(TORSO, M.horn, sbox(0.14, 0.14, 0.08, 0.65), [0, t.y0, bz - 0.03]);
    K.sym(TORSO, TORSO, M.eye, sph(0.018, 8, 6), [0.035, t.y0 + 0.015, bz - 0.075]);
  },
  diver(K, T, F, M) {
    const t = F.t, h = t.y1 - t.y0;
    K.add(TORSO, M.suit, tshell(t, 0.05));
    K.add(TORSO, M.strap, tshell(t, 0.08, t.y0 - 0.03, t.y0 + 0.06, 0.3));
    for (let i = -2; i <= 2; i++) { const a = i * 0.42, s = torsoAt(t, t.y0 + 0.01, 0.1); K.add(TORSO, M.dark, rbox(0.12, 0.13, 0.07, 0.02), [Math.sin(a) * s.hw, t.y0 + 0.01, (s.zf + s.zb) / 2 - Math.cos(a) * (s.zb - s.zf) / 2], [0, -a, 0]); }
    const yc = t.y0 + h * 0.5, z = torsoAt(t, yc, 0.06).zf;
    const lamp = cyl(0.07, 0.08, 0.08, 18); lamp.rotateX(PI / 2);
    K.add(TORSO, M.trim, lamp, [0.14, yc, z - 0.03]);
    const gl = cyl(0.06, 0.06, 0.01, 18); gl.rotateX(PI / 2);
    K.add(TORSO, M.eye, gl, [0.14, yc, z - 0.075]);
  },
};

// ---------------------------------------------------------------- bras
function sleeve(K, M, A, mat, pad = 0.05) {
  const d = armDims(A), a = d.a;
  K.sym(AR, AL, mat, tsleeve(d.S, d.E, a.ry + pad / 2, a.rz + pad / 2, d.gh / 2 + pad / 2, d.gd / 2 + pad / 2));
  return d;
}
const ARMS = {
  tac(K, T, F, M) {
    const d = sleeve(K, M, F, M.suit), { a, hx0, hy, hz, gh, gd, hl } = d;
    K.sym(AR, AL, M.rubber, rbox(hl, gh + 0.05, gd + 0.05, 0.07, 3), [hx0 + hl / 2 - 0.01, hy, hz]);
    K.sym(AR, AL, M.trim, rbox(hl * 0.55, 0.035, gd * 0.8, 0.012), [hx0 + hl * 0.62, hy + gh / 2 + 0.035, hz]);
    const c = cyl(1.1, 1, 0.08, 18, true); c.rotateZ(PI / 2);
    K.sym(AR, AL, M.suit2, c, [hx0 - 0.03, hy, hz], [0, 0, 0], [1, gh * 0.62, gd * 0.62]);
    const e = d.at(0.55);
    K.sym(AR, AL, M.rubber, sbox(0.2, 0.09, gd * 0.82, 0.5), [e[0], e[1] + gh * 0.5, e[2]]);
    const p = d.at(0.12);
    K.sym(AR, AL, M.glow, box(0.1, 0.012, 0.012), [p[0] + 0.02, p[1] + 0.02, p[2] - gd / 2 - 0.03]);
    void a;
  },
  wraps(K, T, F, M) {
    const d = sleeve(K, M, F, M.suit, 0.03), { hx0, hy, hz, gh, gd, hl } = d;
    K.sym(AR, AL, M.suit2, rbox(hl * 0.75, gh + 0.03, gd + 0.03, 0.06, 3), [hx0 + hl * 0.38, hy, hz]);
    for (let k = 0; k < 5; k++) {
      const c = cyl(1, 1, 0.045, 16, true); c.rotateZ(PI / 2);
      K.sym(AR, AL, M.suit2, c, [hx0 - 0.02 - k * 0.055, hy + k * 0.012, hz], [0.15 * (k % 2 ? 1 : -1), 0, 0], [1, gh * 0.6, gd * 0.6]);
    }
    const c2 = cyl(1, 1, 0.1, 18, true); c2.rotateZ(PI / 2);
    K.sym(AR, AL, M.shell, c2, [hx0 - 0.33, hy + 0.04, hz], [0, 0, -0.1], [1, gh * 0.64, gd * 0.64]);
  },
  mech(K, T, F, M) {
    const d = sleeve(K, M, F, M.suit2, 0.02), { a, hx0, hy, hz, gh, gd, hl } = d;
    K.sym(AR, AL, M.shell, sbox(hl + 0.1, gh + 0.16, gd + 0.16, 0.45), [hx0 + hl / 2, hy, hz]);
    for (let k = 0; k < 4; k++) K.sym(AR, AL, M.trim, rbox(0.035, 0.05, gd * 0.24, 0.01), [a.x1 + 0.07, hy + gh / 2 - 0.02, hz - gd * 0.36 + k * gd * 0.24]);
    const fa = cyl(1, 1.15, 0.26, 20); fa.rotateZ(PI / 2);
    K.sym(AR, AL, M.shell, fa, [hx0 - 0.15, hy + 0.02, hz], [0, 0, -0.1], [1, gh * 0.72, gd * 0.72]);
    const gr = tor(1, 0.08, 6, 26); gr.rotateY(PI / 2);
    K.sym(AR, AL, M.glow, gr, [hx0 - 0.01, hy, hz], [0, 0, 0], [1, gh * 0.62, gd * 0.62]);
    const sh = [a.x0 + 0.14, a.y1 - 0.02, (a.z0 + a.z1) / 2];
    K.sym(AR, AL, M.shell, sbox(0.42, 0.32, 0.46, 0.4), sh, [0, 0, -0.32]);
    K.sym(AR, AL, M.hazard, rbox(0.3, 0.07, 0.47, 0.015), [sh[0] + 0.03, sh[1] + 0.06, sh[2]], [0, 0, -0.32]);
    for (let i = 0; i < 3; i++) K.sym(AR, AL, M.dark, box(0.2, 0.018, 0.02), [sh[0] + 0.02, sh[1] - 0.03 - i * 0.04, sh[2] - 0.235], [0, 0, -0.32]);
    K.sym(AR, AL, M.trim, rod([sh[0] + 0.08, sh[1] - 0.12, sh[2] + 0.12], [hx0 - 0.18, hy + gh * 0.4, hz + 0.08], 0.022, 0.022, 8));
  },
  chrome(K, T, F, M) {
    const d = sleeve(K, M, F, M.shell, 0.02), { hx0, hy, hz, gh, gd, hl } = d;
    K.sym(AR, AL, M.shell, rbox(hl + 0.02, gh + 0.04, gd + 0.04, 0.08, 3), [hx0 + hl / 2, hy, hz]);
    for (const u of [0.45, 0.98]) { const p = d.at(u), r = tor(1, 0.07, 6, 26); r.rotateY(PI / 2); K.sym(AR, AL, M.glow, r, p, [0, 0, -0.15], [1, gh * 0.56, gd * 0.56]); }
    const sh = d.at(0.06);
    K.sym(AR, AL, M.shell, sbox(0.3, 0.26, gd + 0.12, 0.5), [sh[0] + 0.04, sh[1] + 0.06, sh[2]], [0, 0, -0.3]);
    K.sym(AR, AL, M.glowA, box(0.22, 0.012, 0.012), [sh[0] + 0.05, sh[1] + 0.11, sh[2] - gd / 2 - 0.07], [0, 0, -0.3]);
  },
  claws(K, T, F, M) {
    const d = sleeve(K, M, F, M.suit, 0.03), { a, hx0, hy, hz, gh, gd, hl } = d;
    K.sym(AR, AL, M.magma || M.dark, rbox(hl, gh + 0.04, gd + 0.04, 0.07, 3), [hx0 + hl / 2 - 0.01, hy, hz]);
    for (let k = 0; k < 4; k++) {
      const z = hz - gd * 0.36 + k * gd * 0.24, cl = new THREE.ConeGeometry(0.03, 0.24, 7); cl.translate(0, 0.12, 0);
      K.sym(AR, AL, M.horn, cl, [a.x1 + 0.0, hy + gh * 0.2, z], [0, 0, -PI / 2 - 0.35]);
    }
    for (let k = 0; k < 3; k++) { const p = d.at(0.5 + k * 0.17); K.sym(AR, AL, M.horn, cone(0.035, 0.16, 7), [p[0], p[1] + gh * 0.5, p[2] + 0.04], [-0.4, 0, 0.6]); }
    const c = cyl(1.1, 1, 0.12, 18, true); c.rotateZ(PI / 2);
    K.sym(AR, AL, M.trim, c, [hx0 - 0.06, hy, hz], [0, 0, 0], [1, gh * 0.64, gd * 0.64]);
  },
};

// ---------------------------------------------------------------- jambes
function pants(K, L, mat, pad = 0.04) {
  const { l, xc, lw, ly, zc, ld } = L;
  K.sym(LR, LL, mat, sbox(lw * 2 + pad, ly * 0.82, ld + pad - 0.04, 0.45), [xc, ly * 0.59, zc - 0.02]);
  void l;
}
const LEGS = {
  tac(K, T, F, M) {
    const L = legDims(F), { l, xc, lw, ly, ky, zc, ld } = L;
    pants(K, L, M.suit);
    K.sym(LR, LL, M.rubber, sbox(lw * 2 + 0.02, 0.14, 0.12, 0.5), [xc, ky + 0.02, zc - ld / 2 - 0.02]);
    K.sym(LR, LL, M.trim, box(lw * 1.2, 0.02, 0.02), [xc, ky + 0.02, zc - ld / 2 - 0.085]);
    K.sym(LR, LL, M.dark, rbox(lw * 2 + 0.08, 0.15, l.sz1 - l.sz0 + 0.06, 0.04), [xc, 0.07, (l.sz0 + l.sz1) / 2]);
    K.sym(LR, LL, M.rubber, rbox(lw * 2 + 0.1, 0.04, l.sz1 - l.sz0 + 0.08, 0.015), [xc, 0.02, (l.sz0 + l.sz1) / 2]);
    K.add(LR, M.suit2, rbox(0.1, 0.17, 0.2, 0.03), [l.x1 + 0.05, ly * 0.72, zc]);
    K.add(LR, M.dark, rbox(0.06, 0.12, 0.05, 0.015), [l.x1 + 0.06, ly * 0.86, zc - 0.05], [0.3, 0, 0]);
    K.add(LR, M.strap, sbox(lw * 2 + 0.08, 0.04, ld + 0.04, 0.4, 20, 4), [xc, ly * 0.62, zc]);
  },
  wraps(K, T, F, M) {
    const L = legDims(F), { l, xc, lw, ly, zc, ld } = L;
    pants(K, L, M.suit);
    for (let k = 0; k < 4; k++) K.sym(LR, LL, M.suit2, sbox(lw * 2 + 0.06, 0.045, ld + 0.02, 0.4, 20, 4), [xc, 0.17 + k * 0.05, zc - 0.02], [0.12 * (k % 2 ? 1 : -1), 0, 0]);
    K.sym(LR, LL, M.dark, rbox(lw * 2 + 0.06, 0.13, l.sz1 - l.sz0 + 0.05, 0.04), [xc, 0.065, (l.sz0 + l.sz1) / 2]);
    K.sym(LR, LL, M.void, box(0.012, 0.1, 0.05), [xc, 0.07, l.sz0 - 0.005]);
    void ly;
  },
  mech(K, T, F, M) {
    const L = legDims(F), { l, xc, lw, ly, ky, zc, ld } = L;
    pants(K, L, M.suit2);
    K.sym(LR, LL, M.shell, sbox(lw * 2 + 0.1, ly * 0.42, ld + 0.08, 0.42), [xc, ly * 0.3, zc - 0.02]);
    K.sym(LR, LL, M.trim, sbox(0.18, 0.16, 0.1, 0.5), [xc, ky + 0.03, zc - ld / 2 - 0.05]);
    K.sym(LR, LL, M.glow, box(lw * 1.2, 0.018, 0.012), [xc, ly * 0.22, zc - ld / 2 - 0.065]);
    K.sym(LR, LL, M.dark, rbox(lw * 2 + 0.14, 0.12, l.sz1 - l.sz0 + 0.12, 0.04), [xc, 0.06, (l.sz0 + l.sz1) / 2]);
    K.sym(LR, LL, M.hazard, rbox(lw * 2 + 0.15, 0.04, 0.03, 0.01), [xc, 0.08, l.sz0 - 0.06]);
    K.sym(LR, LL, M.trim, rod([l.x1 + 0.03, ly * 0.85, zc + 0.05], [l.x1 + 0.03, ly * 0.3, zc + 0.05], 0.022, 0.022, 8));
  },
  chrome(K, T, F, M) {
    const L = legDims(F), { l, xc, lw, ly, ky, zc, ld } = L;
    pants(K, L, M.shell, 0.03);
    K.sym(LR, LL, M.glow, tor(1, 0.06, 6, 24), [xc, ky + 0.02, zc - 0.02], [PI / 2, 0, 0], [lw + 0.035, ld / 2 + 0.005, 1]);
    K.sym(LR, LL, M.shell, rbox(lw * 2 + 0.08, 0.14, l.sz1 - l.sz0 + 0.06, 0.05), [xc, 0.07, (l.sz0 + l.sz1) / 2]);
    K.sym(LR, LL, M.glowA, box(lw * 1.6, 0.012, 0.012), [xc, 0.11, l.sz0 - 0.03]);
    void ly;
  },
  robe(K, T, F, M) {
    const L = legDims(F), { l, xc, lw } = L;
    K.sym(LR, LL, M.dark, rbox(lw * 2 + 0.06, 0.12, l.sz1 - l.sz0 + 0.05, 0.04), [xc, 0.06, (l.sz0 + l.sz1) / 2]);
  },
};

// ---------------------------------------------------------------- dans le dos
function katana(K, F, M, s) {
  // fourreau en diagonale dans le dos, poignée au-dessus de l'épaule côté s
  const t = F.t, bz = backZ(F) + (s > 0 ? 0 : 0.07);
  const A = [-s * 0.42, t.y0 + 0.0, bz], B = [s * (F.h.x + 0.04), F.hb + 0.3, bz + 0.03];
  const dir = v3(B).sub(v3(A)).normalize(), C = v3(B).addScaledVector(dir, 0.42).toArray();
  K.add(TORSO, M.dark, beam(A, B, 0.075, 0.05));
  K.add(TORSO, M.glow, beam(lerp3(A, B, 0.05), lerp3(A, B, 0.9), 0.012, 0.056));
  K.add(TORSO, M.trim, onAxis(cyl(0.05, 0.045, 0.07, 10), A, B, 0.02));
  K.add(TORSO, M.trim, onAxis(cyl(0.05, 0.05, 0.05, 10), A, B, 0.97));
  for (const u of [0.8, 0.86]) K.add(TORSO, M.scarf, onAxis(cyl(0.05, 0.05, 0.03, 10), A, B, u));
  K.add(TORSO, M.trim, onAxis(cyl(0.11, 0.11, 0.02, 20), B, C, 0.0));
  K.add(TORSO, M.suit2, onAxis(cyl(0.035, 0.035, len3(B, C), 10), B, C));
  for (let i = 0; i < 6; i++) K.add(TORSO, M.trim, onAxis(new THREE.OctahedronGeometry(0.03, 0), B, C, 0.12 + i * 0.15));
  K.add(TORSO, M.trim, onAxis(cyl(0.04, 0.035, 0.04, 10), B, C, 1.0));
  K.add(TORSO, M.strap, beam([-s * 0.32, t.y1 - 0.02, F.t.zbTop + 0.04], [s * 0.3, t.y0 + 0.06, F.t.zb + 0.05], 0.06, 0.02));
}
const BACKS = {
  katana(K, T, F, M) { katana(K, F, M, 1); },
  twin(K, T, F, M) { katana(K, F, M, 1); katana(K, F, M, -1); },
  scythe(K, T, F, M) {
    const t = F.t, bz = backZ(F) + 0.1;
    const A = [0.58, 0.12, bz], B = [-0.62, F.h.y1 + 0.5, bz];
    K.add(TORSO, M.dark, rod(A, B, 0.035, 0.035, 10));
    for (const u of [0.0, 0.3, 0.34, 0.97]) K.add(TORSO, M.trim, onAxis(cyl(0.048, 0.048, 0.05, 10), A, B, u));
    K.add(TORSO, M.suit2, onAxis(cyl(0.042, 0.042, 0.2, 10), A, B, 0.2));
    const bl = new THREE.Shape(); bl.moveTo(0, 0.1); bl.quadraticCurveTo(0.7, 0.32, 1.25, -0.5); bl.quadraticCurveTo(0.62, 0.0, 0, -0.1); bl.closePath();
    const top = v3(B), fr = [[top.x + 0.02, top.y - 0.06, bz], [0, 0, -0.05]];
    K.add(TORSO, M.chrome, extrude(bl, 0.022, 0.008, 2), [0, 0, -0.011], [0, 0, 0], 1, false, fr);
    const edge = new THREE.Shape(); edge.moveTo(1.25, -0.5); edge.quadraticCurveTo(0.62, 0.0, 0, -0.1); edge.lineTo(0, -0.05); edge.quadraticCurveTo(0.64, 0.06, 1.25, -0.5);
    for (const dz of [-0.022, 0.022]) K.add(TORSO, M.glow, extrude(edge, 0.004, 0, 1), [0, 0, dz - 0.002], [0, 0, 0], 1, false, fr);
    K.add(TORSO, M.horn, cone(0.04, 0.26, 8), [top.x - 0.1, top.y + 0.12, bz], [0, 0, 0.75]);
    K.add(TORSO, M.bone, sbox(0.14, 0.14, 0.12, 0.65), [top.x + 0.0, top.y - 0.06, bz - 0.06]);
    K.sym(TORSO, TORSO, M.eye, sph(0.016, 8, 6), [0.035, top.y - 0.05, bz - 0.12], [0, 0, 0], 1, null);
    void t;
  },
  jet(K, T, F, M) {
    const t = F.t, bz = t.zbMax + 0.12, yc = t.y0 + (t.y1 - t.y0) * 0.55;
    K.add(TORSO, M.dark, rbox(0.44, 0.42, 0.16, 0.05), [0, yc, bz]);
    for (const s of [-1, 1]) {
      K.add(TORSO, M.shell, cyl(0.13, 0.13, 0.5, 22), [s * 0.25, yc, bz + 0.13]);
      K.add(TORSO, M.shell, sph(0.13, 18, 8, 0, TAU, 0, PI / 2), [s * 0.25, yc + 0.25, bz + 0.13]);
      K.add(TORSO, M.hazard, cyl(0.135, 0.135, 0.07, 22, true), [s * 0.25, yc + 0.12, bz + 0.13]);
      K.add(TORSO, M.dark, cyl(0.09, 0.13, 0.16, 18), [s * 0.25, yc - 0.32, bz + 0.13]);
      K.add(TORSO, M.glow, tor(0.095, 0.014, 6, 22), [s * 0.25, yc - 0.4, bz + 0.13], [PI / 2, 0, 0]);
      K.add(TORSO, M.trim, extrude(poly([[0, 0], [0.16, -0.1], [0.16, -0.26], [0, -0.12]]), 0.02, 0.006), [s * 0.37, yc + 0.06, bz + 0.12], [0, s > 0 ? 0 : PI, 0]);
    }
    K.add(TORSO, M.glow, box(0.2, 0.03, 0.02), [0, yc + 0.1, bz - 0.085]);
  },
  tanks(K, T, F, M) {
    const t = F.t, bz = t.zbMax + 0.14, yc = t.y0 + (t.y1 - t.y0) * 0.5;
    K.add(TORSO, M.dark, rbox(0.5, 0.12, 0.1, 0.03), [0, yc + 0.18, bz - 0.06]);
    K.add(TORSO, M.dark, rbox(0.5, 0.12, 0.1, 0.03), [0, yc - 0.18, bz - 0.06]);
    for (const s of [-1, 1]) {
      K.add(TORSO, M.crystal, cyl(0.13, 0.13, 0.46, 20), [s * 0.17, yc, bz + 0.06]);
      K.add(TORSO, M.glowA, cyl(0.1, 0.1, 0.4, 16), [s * 0.17, yc - 0.01, bz + 0.06]);
      for (const dy of [-0.25, 0.25]) K.add(TORSO, M.shell, cyl(0.14, 0.14, 0.07, 20), [s * 0.17, yc + dy, bz + 0.06]);
      K.add(TORSO, M.trim, cyl(0.05, 0.05, 0.08, 12), [s * 0.17, yc + 0.31, bz + 0.06]);
      const tp = torsoAt(t, t.y1 - 0.04, 0.05);
      K.add(TORSO, M.rubber, hose([[s * 0.17, yc + 0.34, bz + 0.06], [s * 0.3, t.y1 + 0.05, bz - 0.05], [s * (tp.hw + 0.06), t.y1 - 0.05, (tp.zf + tp.zb) / 2], [s * 0.2, t.y1 - 0.06, tp.zf - 0.05]], 0.03, 28));
    }
  },
  reactor(K, T, F, M) {
    const t = F.t, bz = t.zbMax + 0.1, yc = t.y0 + (t.y1 - t.y0) * 0.58;
    K.add(TORSO, M.shell, sbox(0.5, 0.46, 0.2, 0.45), [0, yc, bz]);
    K.add(TORSO, M.trim, tor(0.24, 0.035, 8, 36), [0, yc, bz + 0.13]);
    K.add(TORSO, M.glow, sph(0.1, 18, 12), [0, yc, bz + 0.13]);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.add(TORSO, M.dark, box(0.04, 0.09, 0.05), [Math.cos(a) * 0.27, yc + Math.sin(a) * 0.27, bz + 0.13], [0, 0, a + PI / 2]); }
    for (const s of [-1, 1]) K.add(TORSO, M.glowA, box(0.02, 0.3, 0.02), [s * 0.26, yc, bz - 0.02]);
  },
  pack(K, T, F, M) {
    const t = F.t, bz = t.zbMax + 0.1, yc = t.y0 + (t.y1 - t.y0) * 0.5;
    K.add(TORSO, M.suit2, rbox(0.5, 0.48, 0.22, 0.06), [0, yc, bz]);
    K.add(TORSO, M.suit2, rbox(0.52, 0.12, 0.24, 0.04), [0, yc + 0.24, bz + 0.01]);
    for (const s of [-1, 1]) K.add(TORSO, M.suit2, rbox(0.12, 0.22, 0.16, 0.03), [s * 0.3, yc - 0.04, bz]);
    for (let i = 0; i < 3; i++) K.add(TORSO, M.strap, box(0.44, 0.025, 0.012), [0, yc - 0.12 + i * 0.09, bz + 0.115]);
    K.add(TORSO, M.dark, rod([0.18, yc + 0.28, bz + 0.05], [0.26, yc + 1.25, bz + 0.18], 0.012, 0.006));
    K.add(TORSO, M.glow, box(0.05, 0.03, 0.02), [-0.14, yc + 0.18, bz + 0.12]);
  },
  tank1(K, T, F, M) {
    const t = F.t, bz = t.zbMax + 0.14, yc = t.y0 + (t.y1 - t.y0) * 0.45;
    K.add(TORSO, M.shell, cyl(0.17, 0.17, 0.55, 24), [0, yc, bz]);
    K.add(TORSO, M.shell, sph(0.17, 22, 10, 0, TAU, 0, PI / 2), [0, yc + 0.275, bz]);
    K.add(TORSO, M.shell, sph(0.17, 22, 10, 0, TAU, PI / 2, PI / 2), [0, yc - 0.275, bz]);
    K.add(TORSO, M.trim, cyl(0.04, 0.04, 0.1, 12), [0, yc + 0.48, bz]);
    K.add(TORSO, M.trim, tor(0.07, 0.014, 6, 18), [0, yc + 0.53, bz], [PI / 2, 0, 0]);
    for (const dy of [-0.15, 0.15]) K.add(TORSO, M.strap, cyl(0.178, 0.178, 0.05, 24, true), [0, yc + dy, bz]);
    K.add(TORSO, M.rubber, hose([[0, yc + 0.5, bz], [0.12, yc + 0.75, bz + 0.05], [0.05, F.hb + 0.2, F.h.zb + 0.04]], 0.035, 20));
  },
  tentacles() {},
};

function featherTex() {
  return once('feather', () => {
    const W = 128, Hh = 512, c = cnv(W, Hh), x = c.getContext('2d');
    const path = () => { x.beginPath(); x.moveTo(W / 2, Hh - 6); x.bezierCurveTo(W * 0.02, Hh * 0.7, W * 0.12, Hh * 0.18, W / 2, 4); x.bezierCurveTo(W * 0.88, Hh * 0.18, W * 0.98, Hh * 0.7, W / 2, Hh - 6); x.closePath(); };
    x.save(); path(); x.clip();
    const g = x.createLinearGradient(0, Hh, 0, 0); g.addColorStop(0, '#ffd27a'); g.addColorStop(0.25, '#ff5ea8'); g.addColorStop(0.65, '#9a4aff'); g.addColorStop(1, '#7ff6ff');
    x.fillStyle = g; x.fillRect(0, 0, W, Hh);
    x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 2;
    for (let y = 20; y < Hh; y += 9) { x.beginPath(); x.moveTo(W / 2, y + 14); x.lineTo(0, y - 20); x.moveTo(W / 2, y + 14); x.lineTo(W, y - 20); x.stroke(); }
    // bords fondus (transparence, pas de noir : les vignettes restent propres)
    x.globalCompositeOperation = 'destination-out';
    const e = x.createLinearGradient(0, 0, W, 0); e.addColorStop(0, 'rgba(0,0,0,0.9)'); e.addColorStop(0.3, 'rgba(0,0,0,0)'); e.addColorStop(0.7, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,0.9)');
    x.fillStyle = e; x.fillRect(0, 0, W, Hh);
    x.restore();
    x.strokeStyle = '#ffffff'; x.lineWidth = 4; x.beginPath(); x.moveTo(W / 2, Hh - 4); x.lineTo(W / 2, 30); x.stroke();
    const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; return T;
  });
}
const GLYPHS = [
  (x, s) => { x.moveTo(-s, -s); x.lineTo(0, s); x.lineTo(s, -s); x.moveTo(-s * 0.5, 0); x.lineTo(s * 0.5, 0); },
  (x, s) => { x.moveTo(0, -s); x.lineTo(0, s); x.moveTo(-s, -s * 0.3); x.lineTo(s, s * 0.3); x.moveTo(-s, s * 0.3); x.lineTo(s, -s * 0.3); },
  (x, s) => { x.moveTo(s, -s); x.arc(0, 0, s, -PI / 4, PI * 1.25); x.moveTo(0, -s * 0.5); x.lineTo(0, s * 0.5); },
  (x, s) => { x.moveTo(-s, s); x.lineTo(-s, -s); x.lineTo(s, s); x.lineTo(s, -s); },
  (x, s) => { x.moveTo(0, -s); x.lineTo(s, 0); x.lineTo(0, s); x.lineTo(-s, 0); x.closePath(); x.moveTo(0, -s * 0.3); x.lineTo(0, s * 0.3); },
  (x, s) => { x.moveTo(-s, -s); x.lineTo(s, -s); x.moveTo(0, -s); x.lineTo(0, s); x.moveTo(-s * 0.6, s); x.lineTo(s * 0.6, s * 0.2); },
  (x, s) => { x.arc(0, -s * 0.4, s * 0.5, 0, TAU); x.moveTo(0, s * 0.1); x.lineTo(0, s); x.moveTo(-s * 0.6, s * 0.55); x.lineTo(s * 0.6, s * 0.55); },
  (x, s) => { x.moveTo(-s, 0); x.lineTo(s, 0); x.moveTo(-s * 0.6, -s); x.lineTo(s * 0.6, s); x.moveTo(s * 0.6, -s); x.lineTo(-s * 0.6, s); },
];
function runeAtlas() {
  return once('runes', () => {
    const c = cnv(512, 256), x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, 512, 256);
    x.strokeStyle = '#fff'; x.lineWidth = 9; x.lineCap = 'round'; x.lineJoin = 'round'; x.shadowColor = '#fff'; x.shadowBlur = 14;
    GLYPHS.forEach((f, i) => { x.save(); x.translate((i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 64); x.beginPath(); f(x, 34); x.stroke(); x.restore(); });
    return new THREE.CanvasTexture(c);
  });
}
// sceaux au sol (et halo) : dessinés en clair sur fond noir, rendus en mélange additif
function sigilTex(kind) {
  return once('sigil:' + kind, () => {
    const N = 1024, c = cnv(N), x = c.getContext('2d'), C = N / 2;
    x.translate(C, C);
    x.lineCap = 'round'; x.lineJoin = 'round';
    const ring = (r, w, col, blur = 18) => { x.strokeStyle = col; x.lineWidth = w; x.shadowColor = col; x.shadowBlur = blur; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); };
    const poly = (n, r, col, w, rot = 0, step = 1) => { x.strokeStyle = col; x.lineWidth = w; x.shadowColor = col; x.shadowBlur = 16; x.beginPath(); for (let i = 0; i <= n; i++) { const a = ((i * step) / n) * TAU + rot; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.stroke(); };
    if (kind === 'runes') {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, C); g.addColorStop(0, 'rgba(255,80,190,0.45)'); g.addColorStop(0.6, 'rgba(120,40,255,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-C, -C, N, N);
      ring(C * 0.94, 10, '#ffd27a'); ring(C * 0.9, 3, '#ffd27a'); ring(C * 0.7, 6, '#ff7ad8'); ring(C * 0.66, 2, '#ff7ad8');
      x.strokeStyle = '#ffe6a8'; x.lineWidth = 7; x.shadowColor = '#ff7ad8'; x.shadowBlur = 16;
      for (let i = 0; i < 16; i++) { x.save(); x.rotate((i / 16) * TAU); x.translate(0, -C * 0.8); x.beginPath(); GLYPHS[i % 8](x, 22); x.stroke(); x.restore(); }
      poly(6, C * 0.66, '#ff9ae0', 4, -PI / 2, 2); poly(6, C * 0.66, '#ff9ae0', 4, PI / 2, 2);
      ring(C * 0.33, 5, '#ffd27a'); poly(8, C * 0.33, '#ffd27a', 3, 0, 3);
      ring(C * 0.12, 8, '#ffffff');
    } else if (kind === 'frost') {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, C); g.addColorStop(0, 'rgba(120,240,255,0.4)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-C, -C, N, N);
      poly(6, C * 0.93, '#bff8ff', 8, 0); poly(6, C * 0.86, '#6ff6ff', 3, PI / 6); ring(C * 0.62, 4, '#9ff4ff');
      x.strokeStyle = '#dffcff'; x.lineWidth = 7; x.shadowColor = '#6ff6ff'; x.shadowBlur = 20;
      for (let i = 0; i < 6; i++) { x.save(); x.rotate((i / 6) * TAU); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -C * 0.84); for (const [d, l] of [[0.3, 0.16], [0.5, 0.2], [0.68, 0.13]]) { x.moveTo(0, -C * d); x.lineTo(C * l, -C * (d + l)); x.moveTo(0, -C * d); x.lineTo(-C * l, -C * (d + l)); } x.stroke(); x.restore(); }
      ring(C * 0.2, 6, '#ffffff');
    } else if (kind === 'forge') {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, C); g.addColorStop(0, 'rgba(255,150,40,0.55)'); g.addColorStop(0.5, 'rgba(255,70,10,0.2)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-C, -C, N, N);
      ring(C * 0.9, 7, '#ffb050'); ring(C * 0.84, 2, '#ff7a2a');
      // fissures de lave
      let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      x.strokeStyle = '#ffcf70'; x.shadowColor = '#ff6a10'; x.shadowBlur = 18;
      const crack = (px, py, a, len, w) => { if (len < 14 || w < 1) return; const nx = px + Math.cos(a) * len, ny = py + Math.sin(a) * len; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); crack(nx, ny, a + (rnd() - 0.5) * 0.9, len * 0.8, w * 0.8); if (rnd() < 0.45) crack(nx, ny, a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5), len * 0.6, w * 0.65); };
      for (let i = 0; i < 9; i++) crack(Math.cos((i / 9) * TAU) * 60, Math.sin((i / 9) * TAU) * 60, (i / 9) * TAU + (rnd() - 0.5) * 0.4, 70, 9);
      ring(C * 0.14, 9, '#fff0c0');
    } else if (kind === 'radiant') {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, C); g.addColorStop(0, 'rgba(200,230,255,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-C, -C, N, N);
      ring(C * 0.92, 6, '#e8f2ff'); ring(C * 0.87, 2, '#ffe7a8');
      for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU, l = i % 2 ? 0.55 : 0.8; x.strokeStyle = i % 2 ? '#9fd8ff' : '#ffffff'; x.lineWidth = i % 2 ? 3 : 6; x.shadowColor = '#9fd8ff'; x.shadowBlur = 14; x.beginPath(); x.moveTo(Math.cos(a) * C * 0.2, Math.sin(a) * C * 0.2); x.lineTo(Math.cos(a) * C * l, Math.sin(a) * C * l); x.stroke(); }
      poly(8, C * 0.45, '#ffe7a8', 4, 0, 3); ring(C * 0.18, 7, '#ffffff');
    } else if (kind === 'hex') { // grille tactique + balayage radar (teintée par la couleur de la tenue)
      const g = x.createRadialGradient(0, 0, 0, 0, 0, C); g.addColorStop(0, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-C, -C, N, N);
      const r = 46, w = r * Math.sqrt(3);
      x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 3; x.shadowColor = '#fff'; x.shadowBlur = 8;
      for (let j = -12; j <= 12; j++) for (let i = -8; i <= 8; i++) {
        const cx = i * w + (j & 1 ? w / 2 : 0), cy = j * r * 1.5, d = Math.hypot(cx, cy);
        if (d > C * 0.84) continue;
        x.globalAlpha = 1 - d / (C * 0.9); x.beginPath(); for (let k = 0; k <= 6; k++) { const a = (k / 6) * TAU + PI / 6; x.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92); } x.stroke();
      }
      x.globalAlpha = 1; ring(C * 0.9, 6, '#ffffff'); ring(C * 0.86, 2, '#ffffff');
      for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; x.lineWidth = i % 5 ? 2 : 6; x.beginPath(); x.moveTo(Math.cos(a) * C * 0.9, Math.sin(a) * C * 0.9); x.lineTo(Math.cos(a) * C * (i % 5 ? 0.86 : 0.8), Math.sin(a) * C * (i % 5 ? 0.86 : 0.8)); x.stroke(); }
      const sw = x.createLinearGradient(0, 0, C * 0.9, 0); sw.addColorStop(0, 'rgba(255,255,255,0)'); sw.addColorStop(1, 'rgba(255,255,255,0.5)');
      x.fillStyle = sw; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, C * 0.86, -0.5, 0); x.closePath(); x.fill();
      ring(C * 0.16, 6, '#ffffff');
    } else if (kind === 'toxic') { // flaque toxique bouillonnante
      let seed = 21; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      x.fillStyle = 'rgba(255,255,255,0.35)'; x.shadowColor = '#fff'; x.shadowBlur = 30;
      x.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, rr = C * (0.62 + 0.2 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 7)); x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 5; x.stroke();
      for (let i = 0; i < 26; i++) { const a = rnd() * TAU, d = rnd() * C * 0.6, rr = 8 + rnd() * 26; x.lineWidth = 3; x.beginPath(); x.arc(Math.cos(a) * d, Math.sin(a) * d, rr, 0, TAU); x.stroke(); x.fillStyle = 'rgba(255,255,255,0.25)'; x.fill(); }
      x.lineWidth = 10; x.beginPath(); x.arc(0, 0, C * 0.16, 0, TAU); x.stroke();
      for (let i = 0; i < 3; i++) { x.save(); x.rotate((i / 3) * TAU); x.beginPath(); x.arc(0, -C * 0.27, C * 0.15, 0, TAU); x.lineWidth = 9; x.stroke(); x.restore(); }
    }
    const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 4; return T;
  });
}
const PV = `
uniform float uTime, uPx, uSize, uS; uniform vec3 uC1, uC2, uC3, uO;
attribute vec4 aR;
varying vec3 vC; varying float vA; varying float vCell;
vec3 hue(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
void main() {
  vec3 p; float a = 1.0, s = 1.0; vCell = 0.0; vC = uC1;
#if MODE == 0
  float life = fract(uTime * (0.2 + aR.x * 0.22) + aR.y);
  float ang = aR.z * 6.2832 + uTime * 0.5;
  float r = 0.3 + aR.w * 0.55;
  p = vec3(cos(ang) * r, 0.02 + life * (1.7 + aR.x), sin(ang) * r);
  p.xz += vec2(sin(uTime * 2.3 + aR.y * 31.0), cos(uTime * 1.9 + aR.z * 17.0)) * 0.14 * life;
  a = smoothstep(0.0, 0.08, life) * (1.0 - life) * (0.55 + 0.45 * sin(uTime * 18.0 + aR.x * 60.0));
  vC = mix(uC1, uC2, smoothstep(0.0, 0.75, life));
  s = (1.15 - life * 0.7) * (0.5 + aR.w * 0.8);
#elif MODE == 1
  float ang = aR.x * 6.2832 + uTime * (0.12 + aR.w * 0.1);
  float y = 0.1 + aR.y * 2.25;
  float r = 0.62 + aR.z * 0.45;
  p = vec3(cos(ang) * r, y + sin(uTime * 0.7 + aR.x * 9.0) * 0.06, sin(ang) * r);
  float tw = pow(max(0.0, sin(uTime * (1.3 + aR.w * 2.2) + aR.x * 40.0)), 6.0);
  a = tw; vC = mix(uC1, uC2, aR.z); s = 0.5 + tw * 1.0 + aR.w * 0.3;
#elif MODE == 2
  float dir = aR.z > 0.5 ? 1.0 : -1.0;
  float ang = aR.x * 6.2832 + uTime * (0.35 + aR.w * 0.5) * dir;
  float f = fract(aR.y + uTime * (0.03 + aR.w * 0.04));
  float y = 0.15 + f * 2.1;
  float r = 0.62 + aR.w * 0.5 - y * 0.05;
  p = vec3(cos(ang) * r, y, sin(ang) * r);
  float tw = 0.3 + 0.7 * pow(max(0.0, sin(uTime * (2.0 + aR.x * 3.0) + aR.y * 50.0)), 4.0);
  a = tw * smoothstep(0.0, 0.08, f) * smoothstep(1.0, 0.85, f);
  vC = mix(uC1, hue(fract(aR.w + uTime * 0.12)) * 0.8 + 0.25, 0.6); s = 0.6 + tw * 0.8;
#elif MODE == 3
  float life = fract(uTime * (0.3 + aR.x * 0.3) + aR.y);
  float ang = aR.z * 6.2832 + life * 3.5 + uTime * 0.7;
  float r = (0.32 + aR.w * 0.5) * (1.0 - life * 0.55);
  p = vec3(cos(ang) * r, life * (2.2 + aR.w * 0.7), sin(ang) * r);
  a = smoothstep(0.0, 0.1, life) * pow(1.0 - life, 1.3);
  vC = life < 0.45 ? mix(uC1, uC2, life / 0.45) : mix(uC2, uC3, (life - 0.45) / 0.55);
  s = (1.3 - life * 0.8) * (0.6 + aR.x * 0.8);
#elif MODE == 4
  float ang = aR.x * 6.2832 + uTime * 0.45;
  p = vec3(cos(ang) * 1.2, 0.42 + sin(uTime * 1.2 + aR.x * 12.566) * 0.08, sin(ang) * 1.2);
  a = 0.75 + 0.25 * sin(uTime * 3.0 + aR.y * 20.0); vC = mix(uC1, uC2, 0.5 + 0.5 * sin(uTime * 1.5 + aR.x * 12.0));
  vCell = floor(aR.y * 7.99);
#elif MODE == 5
  float ang = floor(aR.x * 24.0) / 24.0 * 6.2832;
  float f = fract(aR.y + uTime * (0.25 + aR.w * 0.35));
  float r = 0.62 + aR.z * 0.4;
  p = vec3(cos(ang) * r, 0.1 + f * 2.3, sin(ang) * r);
  float bl = step(0.5, fract(uTime * (2.0 + aR.w * 5.0) + aR.z * 7.0));
  a = (0.35 + 0.65 * bl) * smoothstep(0.0, 0.08, f) * smoothstep(1.0, 0.8, f);
  vC = mix(uC1, uC2, step(0.7, aR.w)); s = 0.6 + aR.z * 0.6;
#endif
  p = p * uS + uO;
  vA = a;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(uSize * s * uPx * projectionMatrix[1][1] / max(0.2, -mv.z), 256.0);
}`;
const PF = `
uniform sampler2D uMap;
varying vec3 vC; varying float vA; varying float vCell;
void main() {
  vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0;
#if MODE == 4
  vec2 uv = vec2((mod(vCell, 4.0) + gl_PointCoord.x) / 4.0, 1.0 - (floor(vCell / 4.0) + gl_PointCoord.y) / 2.0);
  float g = texture2D(uMap, uv).r * 1.4;
#elif MODE == 5
  float g = step(max(abs(q.x), abs(q.y)), 0.32) * 1.2 + exp(-d * d * 6.0) * 0.25;
#else
  float g = exp(-d * d * 5.0);
#ifdef FLARE
  g += (exp(-abs(q.x) * 44.0) * exp(-abs(q.y) * 5.0) + exp(-abs(q.y) * 44.0) * exp(-abs(q.x) * 5.0)) * 0.9;
#endif
  g *= step(d, 1.0);
#endif
  gl_FragColor = vec4(vC, g * vA);
  #include <colorspace_fragment>
}`;
const _v2 = new THREE.Vector2();
function particles(T, k, P) {
  const { mat, geo } = once(`pt:${T}:${k}`, () => {
    const n = P.n, a = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) a[i] = Math.random();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aR', new THREE.BufferAttribute(a, 4));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 2.6);
    const mat = new THREE.ShaderMaterial({
      defines: { MODE: P.mode, ...(P.flare ? { FLARE: 1 } : {}) }, vertexShader: PV, fragmentShader: PF,
      uniforms: { uTime: { value: 0 }, uPx: { value: 400 }, uSize: { value: P.size }, uS: { value: P.s || 1 }, uO: { value: new THREE.Vector3(...(P.o || [0, 0, 0])) }, uC1: { value: new THREE.Color(P.c1) }, uC2: { value: new THREE.Color(P.c2 || P.c1) }, uC3: { value: new THREE.Color(P.c3 || P.c2 || P.c1) }, uMap: { value: P.mode === 4 ? runeAtlas() : null } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    return { mat, geo };
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = true; pts.renderOrder = 5;
  pts.onBeforeRender = (r) => { const rt = r.getRenderTarget(); if (rt) _v2.set(rt.width, rt.height); else r.getDrawingBufferSize(_v2); mat.uniforms.uPx.value = _v2.y * 0.5; mat.uniforms.uTime.value = now(); };
  return pts;
}

function cosmicMat(key, C) {
  return once('cosmic:' + key, () => new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uA: { value: new THREE.Color(C[0]) }, uB: { value: new THREE.Color(C[1]) }, uGold: { value: new THREE.Color(C[2]) }, uEdge: { value: new THREE.Color(C[3]) } }]),
    vertexShader: `varying vec2 vUv;
#include <fog_pars_vertex>
void main() { vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform float uTime; uniform vec3 uA, uB, uGold, uEdge; varying vec2 vUv;
#include <fog_pars_fragment>
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * nz(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
void main() {
  vec2 uv = vUv; float t = uTime;
  float rag = 0.04 + 0.16 * nz(vec2(uv.x * 9.0, 3.1)) + 0.06 * nz(vec2(uv.x * 31.0, 7.7));
  if (uv.y < rag || nz(uv * vec2(7.0, 11.0) + 5.0) > 0.86 && uv.y < 0.6) discard;
  vec2 q = uv * vec2(2.2, 3.0) + vec2(0.0, t * 0.05);
  float n = fbm(q + fbm(q * 1.5 + t * 0.04));
  vec3 col = mix(uA, uB, smoothstep(0.3, 0.8, n));
  col += vec3(1.0, 0.3, 0.75) * pow(smoothstep(0.55, 0.95, n), 2.0) * 0.9;
  col += vec3(0.3, 0.8, 1.0) * pow(smoothstep(0.62, 1.0, fbm(q * 0.7 - t * 0.03)), 3.0) * 0.6;
  vec2 g = uv * vec2(22.0, 34.0) + vec2(0.0, t * 0.35); vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  float r = h21(id); vec2 o = vec2(h21(id + 3.1), h21(id + 7.7)) - 0.5;
  float d = length(f - o * 0.6);
  col += vec3(1.0) * smoothstep(0.09, 0.0, d) * step(0.8, r) * (0.5 + 0.5 * sin(t * 3.0 + r * 40.0)) * 1.6;
  float e = min(min(uv.x, 1.0 - uv.x), uv.y - rag + 0.02);
  float band = smoothstep(0.072, 0.066, e);
  float pat = 0.5 + 0.5 * sin((uv.x * 3.0 + uv.y) * 90.0);
  col = mix(col, uGold * (0.7 + 0.4 * pat), band);
  col += uEdge * smoothstep(0.1, 0.08, e) * smoothstep(0.066, 0.078, e) * 2.2;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
    side: THREE.DoubleSide, fog: true,
  }));
}
function strand(pts, r0, r1, flat = 0.35, n = 18, radial = 6) {
  const curve = new THREE.CatmullRomCurve3(pts), fr = curve.computeFrenetFrames(n, false);
  const pos = [], nor = [], uv = [], idx = [], v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n, P = curve.getPointAt(t), r = r0 + (r1 - r0) * Math.pow(t, 1.4), N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * TAU, c = Math.cos(a), sn = Math.sin(a);
      v.copy(N).multiplyScalar(c * r).addScaledVector(B, sn * r * flat).add(P);
      w.copy(N).multiplyScalar(c * flat).addScaledVector(B, sn).normalize();
      pos.push(v.x, v.y, v.z); nor.push(w.x, w.y, w.z); uv.push(j / radial, t);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------- éléments animés (un par avatar)
const run01 = (s) => Math.min(1, (s.spd || 0) / 7), air01 = (s) => (s.fall || s.glide ? 1 : 0);
// ruban souple (écharpe, bandeau) : colonne vertébrale intégrée segment par segment, ondulation et torsion
function makeRibbon(bone, anchor, o) {
  const n = o.n || 14, geo = new THREE.PlaneGeometry(1, 1, 1, n), p = geo.attributes.position, uv = geo.attributes.uv;
  const m = new THREE.Mesh(geo, o.mat); m.frustumCulled = false; m.castShadow = true;
  const SP = new Float32Array((n + 1) * 3), TW = new Float32Array(n + 1), ds = o.L / n;
  let tt = Math.random() * 9, lift = 0.3;
  const tick = (dt, s) => {
    tt += dt;
    const run = run01(s), air = air01(s);
    lift += (0.2 + run * 0.95 + air * 1.15 - lift) * Math.min(1, dt * 3);
    let x = 0, y = 0, z = 0;
    for (let j = 0; j <= n; j++) {
      const v = j / n, th = 0.12 + lift * Math.min(1, 0.35 + v) + Math.sin(tt * (3 + run * 6) - j * 0.55 + o.ph) * (0.1 + 0.32 * (run + air)) * v;
      if (j) { y -= Math.cos(th) * ds; z += Math.sin(th) * ds; x += (o.dx || 0) * ds + Math.sin(tt * 2.1 - j * 0.4 + o.ph) * 0.01 * v * (1 + run); }
      SP[j * 3] = x; SP[j * 3 + 1] = y; SP[j * 3 + 2] = z; TW[j] = Math.sin(tt * 2.6 - j * 0.5 + o.ph) * 0.55 * v;
    }
    for (let i = 0; i < p.count; i++) {
      const j = Math.round((1 - uv.getY(i)) * n), u = uv.getX(i) - 0.5, w = o.w * (1 - 0.3 * (j / n));
      p.setXYZ(i, anchor[0] + SP[j * 3] + u * w * Math.cos(TW[j]), anchor[1] + SP[j * 3 + 1], anchor[2] + SP[j * 3 + 2] + u * w * Math.sin(TW[j]));
    }
    p.needsUpdate = true; geo.computeVertexNormals();
  };
  tick(0, {});
  return { obj: m, bone, tick };
}
function makeScarf(T, F, M) {
  const t = F.t, z = t.zbTop + 0.06, g = new THREE.Group(), parts = [];
  for (const [dx, L, w, ph] of [[0.09, 1.0, 0.17, 0], [-0.06, 0.78, 0.15, 1.7]]) { const r = makeRibbon(TORSO, [dx, t.y1 - 0.03, z], { mat: M.scarf, L, w, ph, dx: dx * 0.25 }); g.add(r.obj); parts.push(r.tick); }
  return { obj: g, bone: TORSO, tick: (dt, s) => parts.forEach((f) => f(dt, s)) };
}
function makeTails(T, F, M) {
  const { zb, eye } = HD(F), g = new THREE.Group(), parts = [];
  for (const [dx, L, ph] of [[0.06, 0.95, 0], [-0.06, 0.8, 2.1]]) { const r = makeRibbon(HEAD, [dx, eye + 0.2, zb + 0.07], { mat: M.scarf, L, w: 0.085, ph, dx: dx * 0.6 }); g.add(r.obj); parts.push(r.tick); }
  return { obj: g, bone: HEAD, tick: (dt, s) => parts.forEach((f) => f(dt, s)) };
}
// grande cape déchirée (tissu ou nébuleuse animée)
function makeCloak(T, F, M, key) {
  const t = F.t, Wt = (t.wTop + 0.14) * 2, Wb = Wt * 1.7, L = Math.max(0.62, t.y1 - 0.02);
  const geo = new THREE.PlaneGeometry(1, 1, 8, 12), p = geo.attributes.position, uv = geo.attributes.uv;
  const mat = T.cloak ? cosmicMat(key, T.cloak) : once('cloakM:' + key, () => new THREE.MeshLambertMaterial({ map: tatterTex(T.cloakC || T.suit), side: THREE.DoubleSide, alphaTest: 0.5 }));
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.frustumCulled = false;
  const y0 = t.y1 - 0.03, z0 = t.zbTop + 0.04;
  let tt = Math.random() * 9, lift = 0;
  const tick = (dt, s) => {
    tt += dt;
    const run = run01(s), air = air01(s);
    lift += (0.12 + run * 0.75 + air * 1.0 - lift) * Math.min(1, dt * 4);
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i) - 0.5, v = 1 - uv.getY(i), w = Wt + (Wb - Wt) * v, a = lift * v * 0.9 + 0.1;
      const wave = Math.sin(tt * (4 + run * 5) - v * 6 + u * 3) * 0.04 * v * (0.5 + run + air);
      const bulge = Math.max(0, t.zb - t.zbTop) * Math.min(1, v * 1.6) + 0.03;
      p.setXYZ(i, u * w, y0 - Math.cos(a) * v * L, z0 + Math.sin(a) * v * L + wave - u * u * 0.25 + bulge);
    }
    p.needsUpdate = true; geo.computeVertexNormals();
    if (mat.uniforms) mat.uniforms.uTime.value = now();
  };
  tick(0, {});
  return { obj: m, bone: TORSO, tick };
}
// crinière (oni) : mèches qui ondulent
function makeMane(T, F) {
  const { top, cz } = HD(F), g = new THREE.Group(); g.position.set(0, top - 0.1, cz + 0.12);
  const geos = once('maneG', () => {
    const sets = [[], []];
    for (let L = 0; L < 2; L++) for (let k = 0; k < 19; k++) {
      const j = ((Math.sin(k * 12.9898 + L * 78.233) * 43758.5453) % 1 + 1) % 1, d = Math.abs(k - 9);
      const x = (k - 9) * 0.05 + L * 0.025, Ln = (1 - d * 0.028) * (0.82 + j * 0.3) * (L ? 0.86 : 1), sp = 1 + d * 0.045, z = L ? -0.05 : 0;
      const pts = [[x * 0.8, 0, -0.1 + z], [x * sp, 0.14 - L * 0.03, 0.2 + z], [x * sp * 1.15, -0.04, 0.52 + z], [x * sp * 1.25, -0.48 * Ln, 0.72 + z], [x * sp * 1.25, -0.95 * Ln, 0.72 + z], [x * sp * 1.4 + (j - 0.5) * 0.08, -1.3 * Ln, 0.62 + z]].map(v3);
      sets[L].push(strand(pts, 0.075, 0.006, 0.42, 20, 6));
    }
    return sets.map((a) => mergeGeometries(a));
  });
  const sway = new THREE.Group(); g.add(sway);
  const c = new THREE.Color(T.hair || '#f0f0f0');
  geos.forEach((geo, i) => { const m = new THREE.Mesh(geo, lambert('#' + c.clone().multiplyScalar(i ? 0.62 : 1).getHexString())); m.castShadow = true; sway.add(m); });
  let tt = Math.random() * 9;
  return { obj: g, bone: HEAD, tick: (dt, s) => { tt += dt; const run = run01(s), air = air01(s); sway.rotation.x = run * 0.4 + air * 0.6 + Math.sin(tt * 2.2) * 0.05 * (1 + run * 2); sway.rotation.z = Math.sin(tt * 1.5) * 0.05; } };
}
// drone compagnon en orbite
function makeDrone(T, F, M) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const add = (geo, mat, p, r = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); body.add(m); return m; };
  add(sbox(0.24, 0.1, 0.24, 0.5, 16, 8), M.dark, [0, 0, 0]);
  add(sbox(0.14, 0.06, 0.14, 0.5, 12, 6), M.shell, [0, 0.06, 0]);
  const eyeM = add(sph(0.035, 10, 8), M.eye, [0, -0.01, -0.12]);
  add(cone(0.09, 0.5, 14, true), M.glowA, [0, -0.3, -0.05], [0, 0, 0]).material = once('droneBeam:' + T.glow, () => new THREE.MeshBasicMaterial({ color: T.glow, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const rotors = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + PI / 4, x = Math.cos(a) * 0.19, z = Math.sin(a) * 0.19;
    add(box(0.16, 0.02, 0.03), M.dark, [x / 2, 0.02, z / 2], [0, -a, 0]);
    add(cyl(0.03, 0.03, 0.04, 8), M.trim, [x, 0.03, z]);
    const r = add(box(0.17, 0.006, 0.025), M.trim, [x, 0.055, z]); rotors.push(r);
    add(cyl(0.085, 0.085, 0.003, 18), once('blur', () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, depthWrite: false })), [x, 0.055, z]);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  let tt = Math.random() * 20;
  return { obj: g, bone: null, tick: (dt) => {
    tt += dt;
    const a = tt * 0.55;
    body.position.set(Math.cos(a) * 1.05, 2.1 + Math.sin(tt * 1.7) * 0.08, Math.sin(a) * 0.8 + 0.1);
    body.rotation.y = -a - PI / 2 + Math.sin(tt * 0.7) * 0.4; body.rotation.z = Math.sin(tt * 1.7) * 0.08;
    rotors.forEach((r, i) => (r.rotation.y = tt * 40 + i));
    eyeM.scale.setScalar(0.85 + 0.25 * Math.sin(tt * 6));
  } };
}
// halo technologique : arcs concentriques qui tournent derrière la tête
function makeHolo(T, F) {
  const { top, hb, zb } = HD(F), g = new THREE.Group(); g.position.set(0, (hb + top) / 2 + 0.12, zb + 0.14);
  const A = basic(T.glow, true, 0.85), B = basic(T.glow2 || T.glow, true, 0.6);
  g.add(new THREE.Mesh(tor(0.66, 0.008, 4, 64), A));
  const arcs = [];
  for (const [r, w, arc, mat] of [[0.74, 0.03, 1.4, A], [0.74, 0.03, 0.6, B], [0.58, 0.02, 2.2, B], [0.84, 0.012, 3.6, A]]) { const m = new THREE.Mesh(tor(r, w, 4, 40, arc), mat); g.add(m); arcs.push(m); }
  const ticks = new THREE.Group(); g.add(ticks);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, m = new THREE.Mesh(box(i % 6 ? 0.012 : 0.03, 0.06, 0.01), A); m.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0); m.rotation.z = a + PI / 2; ticks.add(m); }
  return { obj: g, bone: HEAD, tick: () => { const t = now(); arcs.forEach((m, i) => (m.rotation.z = t * (i % 2 ? -0.8 : 0.5) * (1 + i * 0.3) + i)); ticks.rotation.z = -t * 0.2; g.position.y = (hb + top) / 2 + 0.12 + Math.sin(t * 1.6) * 0.02; } };
}
// œil unique du mécha qui balaie la visière
function makeMonoEye(T, F) {
  const { W, D, cz, eye } = HD(F), fz = cz - (D + 0.16) / 2 - 0.045, g = new THREE.Group();
  const core = new THREE.Mesh(sph(0.05, 14, 10), basic(T.eye || T.glow)); core.scale.z = 0.5;
  const halo = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), once('monoH:' + T.eye, () => new THREE.MeshBasicMaterial({ map: glowDot(), color: T.eye || T.glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
  halo.rotation.y = PI; halo.position.z = -0.01;
  g.add(core, halo); g.position.set(0, eye + 0.03, fz);
  let tt = Math.random() * 9;
  return { obj: g, bone: HEAD, tick: (dt) => { tt += dt; const c = Math.sin(tt * 0.9), x = Math.sign(c) * Math.pow(Math.abs(c), 0.35); g.position.x = x * W * 0.34; halo.scale.setScalar(0.8 + 0.3 * Math.sin(tt * 9)); } };
}
function glowDot() {
  return once('glowDot', () => { const c = cnv(64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); });
}
// flammes de réacteur (plus longues en chute et en vol plané)
function makeJetFx(T, F) {
  const t = F.t, bz = t.zbMax + 0.12 + 0.13, yc = t.y0 + (t.y1 - t.y0) * 0.55 - 0.4, g = new THREE.Group(), fl = [];
  const outer = once('jetO:' + T.glow, () => new THREE.MeshBasicMaterial({ color: T.glow, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const inner = once('jetI:' + T.glow2, () => new THREE.MeshBasicMaterial({ color: T.glow2 || '#ffffff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * 0.25, yc, bz); g.add(piv);
    const o = new THREE.Mesh(cone(0.085, 0.5, 14), outer); o.rotation.x = PI; o.position.y = -0.25;
    const i = new THREE.Mesh(cone(0.045, 0.3, 10), inner); i.rotation.x = PI; i.position.y = -0.15;
    piv.add(o, i); fl.push(piv);
  }
  let k = 0.4;
  return { obj: g, bone: TORSO, tick: (dt, s) => { k += ((air01(s) ? 1.6 : run01(s) * 0.5 + 0.35) - k) * Math.min(1, dt * 5); fl.forEach((p, i) => { p.scale.set(1, k * (0.85 + Math.random() * 0.3), 1); p.children[0].material.opacity = 0.5 + Math.random() * 0.3; void i; }); } };
}
// anneaux du réacteur dorsal
function makeReactorFx(T, F) {
  const t = F.t, g = new THREE.Group(); g.position.set(0, t.y0 + (t.y1 - t.y0) * 0.58, t.zbMax + 0.1 + 0.13);
  const A = basic(T.glow, true, 0.8), r1 = new THREE.Mesh(tor(0.18, 0.012, 4, 36), A), r2 = new THREE.Mesh(tor(0.15, 0.01, 4, 36), A);
  g.add(r1, r2);
  return { obj: g, bone: TORSO, tick: () => { const tm = now(); r1.rotation.set(tm * 1.7, tm * 0.9, 0); r2.rotation.set(-tm * 1.2, 0, tm * 1.5); } };
}
// tentacules des abysses : chaînes de segments qui ondulent
function makeTentacles(T, F, M) {
  const t = F.t, root = new THREE.Group(); root.position.set(0, t.y0 + (t.y1 - t.y0) * 0.6, t.zbMax + 0.08);
  const chains = [], segG = once('tentG', () => cyl(1, 1, 1, 8)), tip = basic(T.glow);
  for (let k = 0; k < 6; k++) {
    const a = -0.9 + (k / 5) * 1.8, base = new THREE.Group(); base.rotation.set(0.5 + Math.abs(a) * 0.3, 0, a); root.add(base);
    let parent = base; const segs = [];
    for (let i = 0; i < 10; i++) {
      const r = 0.07 * (1 - i / 11) + 0.012, l = 0.1, j = new THREE.Group(); j.position.y = i ? l : 0; parent.add(j);
      const m = new THREE.Mesh(segG, i % 3 === 2 ? M.glowA : M.shellS); m.scale.set(r, l, r); m.position.y = l / 2; m.castShadow = true; j.add(m);
      segs.push(j); parent = j;
    }
    const e = new THREE.Mesh(sph(0.025, 8, 6), tip); e.position.y = 0.1; parent.add(e);
    chains.push(segs);
  }
  let tt = Math.random() * 9;
  return { obj: root, bone: TORSO, tick: (dt, s) => { tt += dt; const amp = 0.16 + run01(s) * 0.12; chains.forEach((segs, k) => segs.forEach((j, i) => { j.rotation.x = Math.sin(tt * 2.2 - i * 0.6 + k * 1.3) * amp; j.rotation.z = Math.cos(tt * 1.7 - i * 0.5 + k) * amp * 0.7; })); } };
}
// lames en orbite autour du corps
function makeBlades(T, F, M) {
  const g = new THREE.Group(), bl = [];
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Group(), b = new THREE.Mesh(KUNAI(), M.chrome), e = new THREE.Mesh(KUNAI(), basic(T.glow, true, 0.7));
    b.scale.setScalar(1.6); e.scale.set(1.9, 1.75, 0.5); p.add(b, e); g.add(p); bl.push(p);
  }
  return { obj: g, bone: null, tick: () => { const t = now(); bl.forEach((p, i) => { const a = (i / 6) * TAU + t * 1.1; p.position.set(Math.cos(a) * 1.0, 0.95 + Math.sin(a * 2 + t) * 0.12, Math.sin(a) * 1.0); p.rotation.set(0, -a, PI / 2 + Math.sin(t * 3 + i) * 0.2); }); } };
}
function makeWings(T, F, M) {
  const t = F.t, root = new THREE.Group(); root.position.set(0, t.y1 - 0.04, Math.max(t.zbTop + 0.16, F.h.zb + 0.14));
  const sides = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.x = s * 0.1; root.add(piv); sides.push([s, piv]);
    if (T.wings === 'crystal') {
      const K = [[0.05, 0.7], [0.3, 1.05], [0.55, 1.25], [0.8, 1.15], [1.05, 0.95], [1.3, 0.75], [1.55, 0.55]];
      for (const [ang, len] of K) {
        const d = new THREE.Vector3(Math.cos(ang) * s, Math.sin(ang), 0);
        const sh = new THREE.Mesh(oct(1), M.crystal); sh.scale.set(0.075, len / 2, 0.03); sh.position.copy(d).multiplyScalar(len / 2 + 0.06); sh.rotation.z = ang * s - PI / 2 * s; sh.castShadow = true;
        const core = new THREE.Mesh(oct(1), M.glowA); core.scale.set(0.028, len * 0.45, 0.014); core.position.copy(sh.position); core.rotation.copy(sh.rotation);
        piv.add(sh, core);
      }
      const hub = new THREE.Mesh(oct(1), M.gem); hub.scale.set(0.07, 0.1, 0.05); piv.add(hub);
    } else {
      const ft = featherTex(), fm = once('feathM:' + (T.wingC || ''), () => new THREE.MeshBasicMaterial({ map: ft, color: T.wingC || '#c9b4ff', opacity: 0.85, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      const fg = once('feathG', () => { const g = new THREE.PlaneGeometry(0.2, 1); g.translate(0, 0.5, 0); return g; });
      const rows = [[9, 0.95, 0.05, 1.6, 0], [7, 0.62, 0.12, 1.45, 0.02], [5, 0.36, 0.2, 1.3, 0.04]];
      for (const [n, len, a0, a1, dz] of rows) for (let i = 0; i < n; i++) {
        const u = i / (n - 1), ang = a0 + (a1 - a0) * u, l = len * (0.75 + 0.35 * Math.sin(u * PI));
        const f = new THREE.Mesh(fg, fm); f.scale.set(1 + (1 - u) * 0.4, l, 1);
        const base = 0.1 + u * 0.35;
        f.position.set(s * Math.cos(1.25) * base, Math.sin(1.25) * base * 0.6, dz);
        f.rotation.z = -s * (PI / 2 - ang) * 1.0; f.renderOrder = 4;
        piv.add(f);
      }
      const arm = new THREE.Mesh(cyl(0.025, 0.012, 0.6, 8), M.trim); arm.position.set(s * 0.24, 0.24, 0.0); arm.rotation.z = -s * 0.85; piv.add(arm);
      const gem = new THREE.Mesh(oct(1), M.gem); gem.scale.set(0.05, 0.07, 0.04); piv.add(gem);
    }
  }
  let tt = Math.random() * 9;
  return { obj: root, bone: 'torso', tick: (dt, s) => { tt += dt; const air = s.fall || s.glide; const f = air ? 0.05 : 0.42 + Math.sin(tt * 1.8) * 0.13; for (const [sd, piv] of sides) { piv.rotation.y = -sd * f; piv.rotation.z = sd * Math.sin(tt * 1.8 + 0.6) * 0.05; } } };
}
function makeHalo(F, M) {
  const h = F.h, g = new THREE.Group(); g.position.set(0, (h.y0 + h.y1) / 2 + 0.22, h.zb + 0.2);
  const disc = new THREE.Mesh(once('haloG', () => new THREE.PlaneGeometry(0.98, 0.98)), once('haloM', () => new THREE.MeshBasicMaterial({ map: sigilTex('runes'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, opacity: 0.95 })));
  const ring = new THREE.Mesh(tor(0.52, 0.014, 6, 48), basic('#ffd27a'));
  g.add(disc, ring);
  const gems = [];
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(oct(1), M.gem); m.scale.set(0.04, 0.06, 0.03); g.add(m); gems.push(m); }
  return { obj: g, bone: 'head', tick: () => { const t = now(); disc.rotation.z = t * 0.35; gems.forEach((m, i) => { const a = (i / 8) * TAU - t * 0.6; m.position.set(Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0); m.rotation.y = t * 2; }); g.position.y = (h.y0 + h.y1) / 2 + 0.22 + Math.sin(t * 1.6) * 0.03; } };
}
function makeOrbit(M) {
  const g = new THREE.Group(); const gems = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(oct(1), M.crystal); m.scale.set(0.06, 0.1, 0.06);
    const c = new THREE.Mesh(oct(1), M.glowA); c.scale.set(0.03, 0.05, 0.03); m.add(c); c.scale.set(0.5, 0.5, 0.5);
    g.add(m); gems.push(m);
  }
  return { obj: g, bone: null, tick: () => { const t = now(); gems.forEach((m, i) => { const a = (i / 6) * TAU + t * 0.9; m.position.set(Math.cos(a) * 1.0, 1.05 + Math.sin(a * 2 + t) * 0.12 + Math.sin(a) * 0.18, Math.sin(a) * 1.0); m.rotation.y = t * 2.5 + i; }); } };
}
function makeAura(T) {
  const tint = T.aura === 'hex' || T.aura === 'toxic';
  const m = new THREE.Mesh(once('auraG', () => { const g = new THREE.PlaneGeometry(2.5, 2.5); g.rotateX(-PI / 2); return g; }), once('auraM:' + T.aura + (tint ? T.glow : ''), () => new THREE.MeshBasicMaterial({ map: sigilTex(T.aura), color: tint ? T.glow : '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 })).clone());
  m.position.y = 0.035; m.renderOrder = 3;
  let vis = 1;
  return { obj: m, bone: null, tick: (dt, s) => { const t = now(); m.rotation.y = t * 0.25; const on = s.lodFar || s.fall || s.glide || s.dead || Math.abs(s.vy || 0) > 1.5 ? 0 : 1; vis += (on - vis) * Math.min(1, dt * 6); m.visible = vis > 0.02; m.material.opacity = (0.75 + 0.25 * Math.sin(t * 2.2)) * vis; m.scale.setScalar(0.96 + 0.04 * Math.sin(t * 1.3)); } };
}

// ---------------------------------------------------------------- assemblage
// masque les triangles de la tête sous le menton (barbes) et, sous un casque, ceux qui dépassent derrière (queues de cheval)
const TRIM = new Map(), FULL_HEADS = new Set(['ninja', 'mono', 'android', 'gasmask', 'diver', 'demon']);
function trimHead(model, F, full) {
  const v = new THREE.Vector3();
  model.traverse((o) => {
    if (!o.isSkinnedMesh || !/head/i.test(o.name)) return;
    const k = o.geometry.uuid + (full ? ':f' : ':b');
    if (!TRIM.has(k)) {
      const g = o.geometry, idx = g.index ? g.index.array : null, n = idx ? idx.length : g.attributes.position.count, cut = new Uint8Array(g.attributes.position.count);
      for (let i = 0; i < cut.length; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); cut[i] = v.y < F.hb - 0.03 || (full && v.y > F.hb && v.z > F.h.zb + 0.06) ? 1 : 0; }
      const keep = [];
      for (let t = 0; t < n; t += 3) { const a = idx ? idx[t] : t, b = idx ? idx[t + 1] : t + 1, c = idx ? idx[t + 2] : t + 2; if (!(cut[a] || cut[b] || cut[c])) keep.push(a, b, c); }
      const ng = g.clone(); ng.setIndex(keep); TRIM.set(k, ng);
    }
    o.geometry = TRIM.get(k);
  });
}
const KITS = new Map();
export function addOutfit(group, model, bones, skin) {
  const key = skin.outfit, T = OUTFITS[key];
  if (!T) return [];
  group.updateMatrixWorld(true);
  const M = mats(key);
  const kk = skin.id + ':' + skin.base;
  let F, parts;
  if (KITS.has(kk)) ({ F, parts } = KITS.get(kk));
  else {
    F = measure(model, bones);
    const K = new Kit();
    HEADS[T.head]?.(K, T, F, M); TORSOS[T.torso]?.(K, T, F, M); ARMS[T.arms]?.(K, T, F, M); LEGS[T.legs]?.(K, T, F, M);
    if (T.back) BACKS[T.back]?.(K, T, F, M);
    if (T.x.includes('scarf')) { const tp = torsoAt(F.t, F.t.y1 - 0.04, 0.07); K.add(TORSO, M.scarf, tshell(F.t, 0.085, F.t.y1 - 0.14, F.t.y1 + 0.04, 0.35)); void tp; }
    parts = K.build();
    KITS.set(kk, { F, parts });
  }
  trimHead(model, F, FULL_HEADS.has(T.head));
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), inv = new THREE.Matrix4();
  const holders = new Map();
  const holder = (name) => {
    if (!name) return group;
    if (holders.has(name)) return holders.get(name);
    const b = bones[name] || model;
    b.matrixWorld.decompose(p, q, sc); inv.copy(b.matrixWorld).invert();
    const h = new THREE.Group(); h.position.set(0, 0, 0).applyMatrix4(inv); h.quaternion.copy(q).invert(); h.scale.set(1 / sc.x, 1 / sc.y, 1 / sc.z);
    b.add(h); holders.set(name, h); return h;
  };
  // niveau de détail : de loin, seules les grandes pièces restent (et elles seules projettent une ombre)
  const major = new Set([M.suit, M.suit2, M.shell, M.magma, M.rubber].filter(Boolean));
  const detail = [];
  for (const pt of parts) { const m = new THREE.Mesh(pt.geo, pt.mat); m.castShadow = major.has(pt.mat); holder(pt.bone).add(m); if (!major.has(pt.mat)) detail.push(m); }
  const ticks = [], extra = [], X = T.x;
  if (X.includes('scarf')) extra.push(makeScarf(T, F, M));
  if (X.includes('tails')) extra.push(makeTails(T, F, M));
  if (X.includes('cloak')) extra.push(makeCloak(T, F, M, key));
  if (X.includes('mane')) extra.push(makeMane(T, F));
  if (X.includes('wings')) extra.push(makeWings(T, F, M));
  if (X.includes('halo')) extra.push(makeHalo(F, M));
  if (X.includes('holo')) extra.push(makeHolo(T, F));
  if (X.includes('drone')) { const o = makeDrone(T, F, M); detail.push(o.obj); extra.push(o); }
  if (X.includes('orbit')) { const o = makeOrbit(M); detail.push(o.obj); extra.push(o); }
  if (X.includes('blades')) { const o = makeBlades(T, F, M); detail.push(o.obj); extra.push(o); }
  if (T.head === 'mono') extra.push(makeMonoEye(T, F));
  if (T.back === 'jet') extra.push(makeJetFx(T, F));
  if (T.back === 'reactor') extra.push(makeReactorFx(T, F));
  if (T.back === 'tentacles') extra.push(makeTentacles(T, F, M));
  if (T.aura) { const o = makeAura(T); o.obj.userData.lod = true; extra.push(o); }
  for (const e of extra) { holder(e.bone).add(e.obj); ticks.push(e.tick); }
  T.fx.forEach((P, k) => { const pts = particles(key, k, P); group.add(pts); detail.push(pts); });
  if (X.includes('flames')) { const { top, cz } = HD(F), pts = particles(key, 'fl', { mode: 0, n: 70, size: 0.1, c1: T.glow2 || '#fff0a0', c2: T.glow, o: [0, top - 0.3, cz + 0.05], s: 0.42 }); holder(HEAD).add(pts); detail.push(pts); }
  let far = false;
  ticks.unshift((dt, s) => {
    const f = (s.dist || 0) > 42;
    if (f !== far) { far = f; for (const o of detail) o.visible = !far; }
    s.lodFar = far;
  });
  // les lueurs pulsent doucement ; l'écran-visage s'anime
  ticks.push(() => {
    const t = now(), k = 0.82 + 0.18 * Math.sin(t * 2.6);
    M.glow.color.set(T.glow).multiplyScalar(k + 0.2); M.glowA.opacity = 0.45 + 0.25 * Math.sin(t * 3.1);
    if (M.magma) M.magma.emissiveIntensity = 1.3 + 0.5 * Math.sin(t * 2.1);
    if (M.screen) M.screen.userData.tick();
  });
  return ticks;
}
