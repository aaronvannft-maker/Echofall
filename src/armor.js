// Armures des skins classés (Bronze → ECHOMASTER).
// Pièces modelées en code et ajustées à la morphologie du personnage (mesurée sur son maillage),
// métal poli « matcap » gravé (cartes de normales et incrustations générées), tissus brodés,
// cape animée, ailes, halo, aura au sol et particules animées entièrement sur la carte graphique.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2, PI = Math.PI;
const CACHE = new Map();
const once = (k, f) => { if (!CACHE.has(k)) CACHE.set(k, f()); return CACHE.get(k); };
const cnv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const now = () => performance.now() / 1000;

// ---------------------------------------------------------------- thèmes
export const ARMOR_THEMES = {
  bronze: {
    mc: 'bronze', dk: 'bronzeD', tr: 'copper', inlay: '#ffe2b4', glow: '#ff7a1a', glow2: '#ffd27a', gem: '#ff5a1a',
    cloth: { a: '#7c1610', b: '#3a0806', t: '#e0a458', e: '#ffd27a' }, emblem: 'anvil',
    helm: 'great', cape: 'cloth', tabard: true, parts: { pauldron: 'spike' },
    fx: [{ mode: 0, n: 110, size: 0.11, c1: '#fff0a0', c2: '#ff4a10' }], aura: 'forge', auraC: '#ff7a2a',
  },
  silver: {
    mc: 'silver', dk: 'steel', tr: 'gold', inlay: '#ffe7a8', glow: '#9fdcff', glow2: '#ffffff', gem: '#2f6bff',
    cloth: { a: '#1d409e', b: '#0b1a4c', t: '#f2d27a', e: '#ffffff' }, emblem: 'star',
    helm: 'circlet', cape: 'cloth', tabard: true, plume: true, parts: { pauldron: 'rosette' },
    fx: [{ mode: 1, n: 70, size: 0.11, c1: '#ffffff', c2: '#9fd8ff', flare: true }], aura: 'radiant', auraC: '#cfe6ff',
  },
  diamond: {
    mc: 'ice', dk: 'steel', tr: 'silver', inlay: '#c8f8ff', glow: '#5ff4ff', glow2: '#e8ffff', gem: '#7ff8ff',
    emblem: 'diamond', helm: 'crystal', wings: 'crystal', backplate: true, orbit: true, parts: { pauldron: 'crystal' },
    fx: [{ mode: 2, n: 110, size: 0.085, c1: '#bff8ff', flare: true }], aura: 'frost', auraC: '#6ff6ff',
  },
  echomaster: {
    mc: 'void', dk: 'void', tr: 'gold', inlay: '#ffd27a', glow: '#ff5ea8', glow2: '#b07aff', gem: '#ff3fd0',
    emblem: 'eye', helm: 'crown', cape: 'cosmic', wings: 'energy', halo: true, parts: { pauldron: 'horns' },
    fx: [{ mode: 3, n: 130, size: 0.12, c1: '#ffd0f0', c2: '#ff4fb0', c3: '#6a2cff' }, { mode: 4, n: 12, size: 0.17, c1: '#ffd27a', c2: '#ff7ad8' }],
    aura: 'runes', auraC: '#ff8ad8',
  },
  // ---- skins de la boutique (du plus sobre au plus spectaculaire)
  jade: {
    mc: 'jade', dk: 'steel', tr: 'gold', inlay: '#fff2b0', glow: '#5fffb0', glow2: '#d0ffe8', gem: '#2affa0',
    cloth: { a: '#0f6a46', b: '#04301e', t: '#f2d27a', e: '#ffffff' }, emblem: 'star',
    helm: 'circlet', tabard: true, parts: { pauldron: 'rosette' }, fx: [],
  },
  obsidian: {
    mc: 'obsidian', dk: 'void', tr: 'ruby', inlay: '#ff6a6a', glow: '#ff3a3a', glow2: '#ffb0b0', gem: '#ff2a4a',
    cloth: { a: '#3a0a14', b: '#0a0206', t: '#ff4d4d', e: '#ffd0d0' }, emblem: 'eye',
    helm: 'great', cape: 'cloth', parts: { pauldron: 'horns' },
    fx: [{ mode: 0, n: 70, size: 0.09, c1: '#ffc0a0', c2: '#ff2a1a' }],
  },
  sapphire: {
    mc: 'sapphire', dk: 'steel', tr: 'silver', inlay: '#bfe4ff', glow: '#4fa8ff', glow2: '#ffffff', gem: '#2a6bff',
    cloth: { a: '#0d2a6e', b: '#05112e', t: '#cfe6ff', e: '#ffffff' }, emblem: 'diamond',
    helm: 'winged', cape: 'cloth', plume: true, parts: { pauldron: 'rosette' },
    fx: [{ mode: 1, n: 55, size: 0.1, c1: '#ffffff', c2: '#8fd0ff', flare: true }],
  },
  ruby: {
    mc: 'ruby', dk: 'rubyD', tr: 'gold', inlay: '#ffe08a', glow: '#ff3a2a', glow2: '#ffb347', gem: '#ff1a3a',
    cloth: { a: '#7a0a14', b: '#2a0206', t: '#ffc94d', e: '#fff0b0' }, emblem: 'anvil',
    helm: 'great', cape: 'cloth', wings: 'energy', wingC: '#ff7a4a', parts: { pauldron: 'spike' },
    fx: [{ mode: 0, n: 130, size: 0.12, c1: '#fff0a0', c2: '#ff3a10' }], aura: 'forge', auraC: '#ff5a2a',
  },
  sun: {
    mc: 'sun', dk: 'gold', tr: 'gold', inlay: '#ffffff', glow: '#ffd84a', glow2: '#ffffff', gem: '#ffb000',
    cloth: { a: '#f4ecd8', b: '#c9b48a', t: '#d4a020', e: '#ffffff' }, emblem: 'star',
    helm: 'winged', cape: 'cloth', tabard: true, plume: true, wings: 'crystal', parts: { pauldron: 'rosette' },
    fx: [{ mode: 1, n: 90, size: 0.11, c1: '#fffbe0', c2: '#ffd84a', flare: true }], aura: 'radiant', auraC: '#ffe38a',
  },
  nebula: {
    mc: 'void', dk: 'void', tr: 'crystal', inlay: '#9ff6ff', glow: '#5ef2ff', glow2: '#b07aff', gem: '#7ff8ff',
    emblem: 'eye', helm: 'crystal', cape: 'cosmic', wings: 'energy', wingC: '#7ff6ff', halo: true, orbit: true, parts: { pauldron: 'crystal' },
    fx: [{ mode: 3, n: 140, size: 0.12, c1: '#d0f8ff', c2: '#5ef2ff', c3: '#6a2cff' }, { mode: 2, n: 90, size: 0.08, c1: '#bff8ff', flare: true }],
    aura: 'runes', auraC: '#7ff6ff',
  },
  rose: {
    mc: 'rose', dk: 'silver', tr: 'gold', inlay: '#ffffff', glow: '#ff7ae0', glow2: '#ffe0f6', gem: '#ff4fd8',
    cloth: { a: '#ffd6ec', b: '#b0508a', t: '#ffd27a', e: '#ffffff' }, emblem: 'star',
    helm: 'crown', cape: 'cloth', wings: 'crystal', halo: true, backplate: true, parts: { pauldron: 'crystal' },
    fx: [{ mode: 1, n: 80, size: 0.11, c1: '#ffffff', c2: '#ff9ae8', flare: true }, { mode: 4, n: 12, size: 0.17, c1: '#ffd27a', c2: '#ff7ad8' }],
    aura: 'radiant', auraC: '#ffb0ec',
  },
  // ---- héros exclusifs aux caisses
  perle: {
    mc: 'pearl', dk: 'silver', tr: 'gold', inlay: '#ffffff', glow: '#ffe6f4', glow2: '#ffffff', gem: '#c8b8ff',
    cloth: { a: '#f6f0ea', b: '#b8a8a0', t: '#d4a020', e: '#ffffff' }, emblem: 'star',
    helm: 'circlet', tabard: true, plume: true, parts: { pauldron: 'rosette' },
    fx: [{ mode: 1, n: 45, size: 0.09, c1: '#ffffff', c2: '#ffd6f0', flare: true }],
  },
  sang: {
    mc: 'blood', dk: 'void', tr: 'silver', inlay: '#ffd0d0', glow: '#ff2a3a', glow2: '#ff9a9a', gem: '#ff0a2a',
    cloth: { a: '#5a0610', b: '#120104', t: '#d8dde8', e: '#ffb0b0' }, emblem: 'eye',
    helm: 'crown', cape: 'cloth', parts: { pauldron: 'spike' },
    fx: [{ mode: 0, n: 60, size: 0.08, c1: '#ff9a9a', c2: '#8a0010' }],
  },
  givre: {
    mc: 'ice', dk: 'silver', tr: 'crystal', inlay: '#e8ffff', glow: '#8ff6ff', glow2: '#ffffff', gem: '#5ff4ff',
    cloth: { a: '#e8f6ff', b: '#6a9ac8', t: '#9ff6ff', e: '#ffffff' }, emblem: 'diamond',
    helm: 'winged', cape: 'cloth', plume: true, wings: 'crystal', parts: { pauldron: 'crystal' },
    fx: [{ mode: 2, n: 90, size: 0.08, c1: '#e8ffff', flare: true }, { mode: 1, n: 40, size: 0.09, c1: '#ffffff', c2: '#9ff6ff', flare: true }],
    aura: 'frost', auraC: '#9ff6ff',
  },
  cendre: {
    mc: 'ash', dk: 'void', tr: 'copper', inlay: '#ffb070', glow: '#ff6a1a', glow2: '#ffd27a', gem: '#ff4a0a',
    cloth: { a: '#2a2422', b: '#0a0806', t: '#ff8a3a', e: '#ffd27a' }, emblem: 'anvil',
    helm: 'crown', cape: 'cloth', wings: 'energy', wingC: '#ff6a2a', parts: { pauldron: 'horns' },
    fx: [{ mode: 0, n: 150, size: 0.12, c1: '#ffe0a0', c2: '#ff3a00' }], aura: 'forge', auraC: '#ff6a1a',
  },
  emeraude: {
    mc: 'emerald', dk: 'steel', tr: 'gold', inlay: '#fff2b0', glow: '#3affa0', glow2: '#e0ffe8', gem: '#10ff8a',
    cloth: { a: '#0a5a34', b: '#02200f', t: '#ffd27a', e: '#ffffff' }, emblem: 'star',
    helm: 'crown', cape: 'cloth', tabard: true, wings: 'crystal', halo: true, parts: { pauldron: 'rosette' },
    fx: [{ mode: 1, n: 80, size: 0.1, c1: '#ffffff', c2: '#6affb8', flare: true }], aura: 'radiant', auraC: '#8affc8',
  },
  toxique: {
    mc: 'toxic', dk: 'void', tr: 'jade', inlay: '#c8ff5a', glow: '#9aff2a', glow2: '#e8ffb0', gem: '#7aff00',
    cloth: { a: '#1e3a08', b: '#050c02', t: '#9aff2a', e: '#e8ffb0' }, emblem: 'eye',
    helm: 'great', cape: 'cloth', wings: 'energy', wingC: '#9aff2a', parts: { pauldron: 'horns' },
    fx: [{ mode: 0, n: 120, size: 0.11, c1: '#e8ffb0', c2: '#4aff00' }], aura: 'runes', auraC: '#9aff2a',
  },
  amethyste: {
    mc: 'amethyst', dk: 'void', tr: 'crystal', inlay: '#f0d8ff', glow: '#c77dff', glow2: '#ffffff', gem: '#b04dff',
    emblem: 'eye', helm: 'crystal', cape: 'cosmic', wings: 'crystal', halo: true, orbit: true, backplate: true, parts: { pauldron: 'crystal' },
    fx: [{ mode: 3, n: 140, size: 0.12, c1: '#f0d8ff', c2: '#c77dff', c3: '#4a1aaa' }, { mode: 4, n: 12, size: 0.17, c1: '#ffd6ff', c2: '#b07aff' }],
    aura: 'runes', auraC: '#d8a8ff',
  },
  abysse: {
    mc: 'abyss', dk: 'void', tr: 'crystal', inlay: '#9ffff0', glow: '#2affe0', glow2: '#c8fff8', gem: '#00ffd0',
    cloth: { a: '#06323a', b: '#000a0e', t: '#2affe0', e: '#c8fff8' }, emblem: 'diamond', helm: 'great', cape: 'cosmic', wings: 'energy', wingC: '#2affe0', halo: true, orbit: true, parts: { pauldron: 'crystal' },
    fx: [{ mode: 3, n: 140, size: 0.12, c1: '#c8fff8', c2: '#2affe0', c3: '#0a3aff' }, { mode: 2, n: 80, size: 0.08, c1: '#9ffff0', flare: true }],
    aura: 'frost', auraC: '#2affe0',
  },
};

// ---------------------------------------------------------------- matcaps (métaux polis)
const MC = {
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

// ---------------------------------------------------------------- gravures (relief + incrustations)
// pat : plate (bordure rivetée + volutes), flute (cannelures gothiques), mail (cotte de mailles)
function drawPattern(x, N, pat, C) {
  // C(h, couleur) : hauteur en gris, ou couleur d'incrustation
  x.fillStyle = C(128, 'base'); x.fillRect(0, 0, N, N);
  x.lineCap = 'round'; x.lineJoin = 'round';
  const rivet = (px, py, r) => { const g = x.createRadialGradient(px - r * 0.3, py - r * 0.3, r * 0.1, px, py, r); g.addColorStop(0, C(255, 'trim')); g.addColorStop(0.7, C(200, 'trim')); g.addColorStop(1, C(90, 'groove')); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); };
  if (pat === 'plate') {
    const b = N * 0.07;
    x.strokeStyle = C(205, 'trim'); x.lineWidth = b; x.strokeRect(b / 2, b / 2, N - b, N - b);
    x.strokeStyle = C(70, 'groove'); x.lineWidth = N * 0.012; x.strokeRect(b * 1.3, b * 1.3, N - b * 2.6, N - b * 2.6);
    for (let k = 0; k <= 6; k++) { const p = b / 2 + ((N - b) * k) / 6; for (const [px, py] of [[p, b / 2], [p, N - b / 2], [b / 2, p], [N - b / 2, p]]) rivet(px, py, b * 0.3); }
    x.strokeStyle = C(195, 'trim'); x.lineWidth = N * 0.02;
    for (const sx of [-1, 1]) {
      x.save(); x.translate(N / 2, N / 2); x.scale(sx, 1);
      x.beginPath(); x.moveTo(0, -N * 0.3); x.bezierCurveTo(N * 0.2, -N * 0.3, N * 0.3, -N * 0.12, N * 0.14, -N * 0.01); x.bezierCurveTo(N * 0.02, N * 0.08, N * 0.08, N * 0.27, N * 0.27, N * 0.25); x.stroke();
      x.beginPath(); x.arc(N * 0.23, N * 0.19, N * 0.055, -0.3, PI * 1.5); x.stroke();
      x.beginPath(); x.arc(N * 0.21, -N * 0.2, N * 0.05, PI * 0.6, PI * 2.3); x.stroke();
      x.beginPath(); x.moveTo(N * 0.06, -N * 0.12); x.quadraticCurveTo(N * 0.2, -N * 0.06, N * 0.3, N * 0.02); x.stroke();
      x.fillStyle = C(200, 'trim');
      for (const [lx, ly, r] of [[0.31, 0.03, 0.03], [0.12, 0.33, 0.025], [0.34, -0.3, 0.025]]) { x.beginPath(); x.ellipse(N * lx, N * ly, N * r * 1.6, N * r * 0.8, 0.6, 0, TAU); x.fill(); }
      x.restore();
    }
    x.fillStyle = C(220, 'trim'); x.beginPath(); x.moveTo(N / 2, N * 0.4); x.lineTo(N * 0.56, N / 2); x.lineTo(N / 2, N * 0.6); x.lineTo(N * 0.44, N / 2); x.closePath(); x.fill();
  } else if (pat === 'flute') {
    const n = 7, w = N / n;
    for (let k = 0; k < n; k++) {
      const g = x.createLinearGradient(k * w, 0, (k + 1) * w, 0);
      g.addColorStop(0, C(70, 'groove')); g.addColorStop(0.18, C(120, 'base')); g.addColorStop(0.5, C(215, 'base')); g.addColorStop(0.82, C(120, 'base')); g.addColorStop(1, C(70, 'groove'));
      x.fillStyle = g; x.fillRect(k * w, 0, w, N);
    }
    const b = N * 0.09;
    for (const y of [0, N - b]) { x.fillStyle = C(205, 'trim'); x.fillRect(0, y, N, b); x.fillStyle = C(70, 'groove'); x.fillRect(0, y === 0 ? b : y - N * 0.012, N, N * 0.012); }
    for (let k = 0; k < n; k++) { rivet((k + 0.5) * w, b / 2, b * 0.3); rivet((k + 0.5) * w, N - b / 2, b * 0.3); }
  } else if (pat === 'mail') {
    const n = 8, s = N / n;
    x.lineWidth = s * 0.16;
    for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) {
      const cx = (i + (j & 1 ? 0.5 : 0)) * s, cy = j * s * 0.9;
      x.strokeStyle = C(70, 'groove'); x.beginPath(); x.arc(cx + s * 0.04, cy + s * 0.05, s * 0.42, 0, TAU); x.stroke();
      x.strokeStyle = C(225, 'trim'); x.beginPath(); x.arc(cx, cy, s * 0.42, 0, TAU); x.stroke();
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

// ---------------------------------------------------------------- matériaux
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

function themeMats(key) {
  return once('tm:' + key, () => {
    const T = ARMOR_THEMES[key];
    return {
      plate: metal(T.mc, 'plate', T.inlay, 0.9), flute: metal(T.mc, 'flute', T.inlay, 0.8), smooth: metal(T.mc),
      dark: metal(T.dk), trim: metal(T.tr), trimP: metal(T.tr, 'plate', '#ffffff', 0.6),
      mail: metal('steel', 'mail', '#d8dee8', 1.1, [5, 2]), mailS: metal('steel', 'mail', '#d8dee8', 1.1, [3, 1]),
      glow: basic(T.glow), glow2: basic(T.glow2), glowA: basic(T.glow, true, 0.6),
      gem: metal('crystal', null, null, 1, [1, 1], T.gem), crystal: metal('crystal', null, null, 1, [1, 1], '#ffffff', 0.82),
      leather: lambert('#3a2216'), leather2: lambert('#5a3622'),
      cloth: T.cloth ? lambert(T.cloth.a) : null, manes: T.cloth ? lambert(T.cloth.t) : null,
    };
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

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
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
  add(bone, mat, geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], mirror = false) {
    const g = prep(geo.clone());
    _m.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(r[0], r[1], r[2])), typeof s === 'number' ? _s.setScalar(s) : _s.set(s[0], s[1], s[2]));
    if (mirror) _m.premultiply(MIRROR);
    g.applyMatrix4(_m);
    if (_m.determinant() < 0) flip(g);
    const k = bone + '|' + mat.uuid;
    if (!this.parts.has(k)) this.parts.set(k, { bone, mat, geos: [] });
    this.parts.get(k).geos.push(g);
  }
  // pièce paire : côté +x sur boneR, son reflet sur boneL
  sym(boneR, boneL, mat, geo, p, r, s) { this.add(boneR, mat, geo, p, r, s); this.add(boneL, mat, geo, p, r, s, true); }
  build() { return [...this.parts.values()].map(({ bone, mat, geos }) => { const g = mergeGeometries(geos); g.computeBoundingSphere(); return { bone, mat, geo: g }; }); }
}

// ---------------------------------------------------------------- morphologie (mesurée sur le maillage au repos)
function measure(model, bones) {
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
  const H = bx(P.head), T = bx(P.torso), A = bx(P['arm-right']), L = bx(P['leg-right']);
  const top = H[4];
  const face = bx(P.head, (x, y) => y > hb.y + 0.3 && y < Math.min(top, hb.y + 0.92) - 0.05);
  const tb = bx(P.torso, (x, y) => y < T[1] + 0.15), tt = bx(P.torso, (x, y) => y > T[4] - 0.14);
  const sl = bx(P['arm-right'], (x) => x > A[0] + 0.15 && x < A[3] - 0.26), hd = bx(P['arm-right'], (x) => x > A[3] - 0.17);
  const th = bx(P['leg-right'], (x, y) => y > L[4] * 0.45), sh = bx(P['leg-right'], (x, y) => y < L[4] * 0.3);
  return {
    hb: hb.y,
    h: { x: Math.min(0.66, Math.max(-face[0], face[3])), y0: H[1], y1: top, zf: face[2], zb: Math.min(face[5], face[2] + 1.0) },
    t: { y0: T[1], y1: T[4], w: Math.max(-tb[0], tb[3]), wTop: Math.max(-tt[0], tt[3]), zf: tb[2], zfTop: tt[2], zb: tb[5], zbTop: tt[5], zbMax: T[5] },
    a: { x0: A[0], x1: A[3], y0: sl[1], y1: sl[4], z0: sl[2], z1: sl[5], hy0: hd[1], hy1: hd[4], hz0: hd[2], hz1: hd[5] },
    l: { x0: L[0], x1: L[3], y1: L[4], tz0: th[2], tz1: th[5], sz0: sh[2], sz1: sh[5] },
  };
}

// ---------------------------------------------------------------- pièces d'armure
function buildTorso(K, T, F, M) {
  const t = F.t, yb = t.y0 + 0.11, yt = Math.max(yb + 0.25, Math.min(t.y1 + 0.03, F.h.y0 + 0.08)), h = yt - yb;
  const wb = t.w + 0.05, wt = t.wTop + 0.1;
  const sh = new THREE.Shape();
  sh.moveTo(-wb + 0.07, 0); sh.lineTo(wb - 0.07, 0); sh.quadraticCurveTo(wb, 0, wb, 0.07);
  sh.lineTo(wt, h - 0.05); sh.quadraticCurveTo(wt, h, wt - 0.06, h); sh.lineTo(0.17, h); sh.quadraticCurveTo(0, h - 0.1, -0.17, h);
  sh.lineTo(-wt + 0.06, h); sh.quadraticCurveTo(-wt, h, -wt, h - 0.05); sh.lineTo(-wb, 0.07); sh.quadraticCurveTo(-wb, 0, -wb + 0.07, 0);
  const tilt = Math.atan2(t.zfTop - t.zf, h), zf = t.zf - 0.08;
  const at = (k, dz = 0) => [yb + k * h * Math.cos(tilt), zf + k * h * Math.sin(tilt) + dz];
  K.add('torso', M.plate, bend(extrude(sh, 0.04, 0.024), 1.15), [0, yb, zf], [tilt, 0, 0]);
  // arête centrale et lames du ventre
  const [ry, rz] = at(0.38, -0.028);
  K.add('torso', M.trim, box(0.045, h * 0.62, 0.045), [0, ry, rz], [tilt, PI / 4, 0]);
  for (let k = 0; k < 2; k++) {
    const w = wb * 2 + 0.04 - k * 0.04, g = bend(extrude(rrect(w, 0.07, 0.03), 0.025, 0.012), 1.1);
    K.add('torso', M.flute, g, [0, t.y0 + 0.035 + k * 0.06 - 0.06, t.zf - 0.06 - k * 0.012], [0.05, 0, 0]);
  }
  // emblème de rang sur la poitrine
  const [ey, ez] = at(0.56, -0.045);
  if (T.emblem === 'anvil') {
    K.add('torso', M.trim, extrude(shield(0.26, 0.3), 0.025, 0.012), [0, ey - 0.15, ez - 0.01], [tilt, 0, 0]);
    const ch = new THREE.Shape(); ch.moveTo(-0.09, 0); ch.lineTo(0, 0.07); ch.lineTo(0.09, 0); ch.lineTo(0.09, 0.035); ch.lineTo(0, 0.105); ch.lineTo(-0.09, 0.035); ch.closePath();
    K.add('torso', M.glow, extrude(ch, 0.01, 0.005, 1), [0, ey - 0.07, ez - 0.045], [tilt, 0, 0]);
    K.add('torso', M.glow, extrude(ch, 0.01, 0.005, 1), [0, ey - 0.0, ez - 0.045], [tilt, 0, 0]);
  } else if (T.emblem === 'star') {
    K.add('torso', M.trim, extrude(star(8, 0.15, 0.07), 0.02, 0.01), [0, ey, ez - 0.01], [tilt, 0, 0]);
    K.add('torso', M.gem, sph(0.05, 14, 10), [0, ey, ez - 0.045], [0, 0, 0], [1, 1, 0.6]);
  } else if (T.emblem === 'diamond') {
    K.add('torso', M.trim, tor(0.15, 0.018, 6, 4), [0, ey, ez - 0.01], [tilt, 0, PI / 4], [0.8, 1.15, 1]);
    K.add('torso', M.gem, oct(1), [0, ey, ez - 0.04], [tilt, 0, 0], [0.1, 0.15, 0.05]);
    K.add('torso', M.glow, oct(1), [0, ey, ez - 0.05], [tilt, 0, 0], [0.04, 0.07, 0.04]);
  } else if (T.emblem === 'eye') {
    K.add('torso', M.trim, tor(0.11, 0.018, 6, 24), [0, ey, ez - 0.015], [tilt, 0, 0]);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, l = i % 3 ? 0.07 : 0.12; K.add('torso', M.trim, cone(0.018, l, 4), [Math.cos(a) * (0.13 + l / 2), ey + Math.sin(a) * (0.13 + l / 2), ez - 0.01], [tilt, 0, a - PI / 2]); }
    K.add('torso', M.gem, sph(0.07, 16, 12), [0, ey, ez - 0.03], [0, 0, 0], [1, 1, 0.5]);
    K.add('torso', M.glow, sph(0.03, 10, 8), [0, ey, ez - 0.065]);
  }
  // ceinture de cuir, boucle, rivets, sacoches
  const bw = t.w + 0.035, bd = (t.zb - t.zf) / 2 + 0.035, bz = (t.zb + t.zf) / 2, by = t.y0 + 0.04;
  const belt = cyl(1, 1, 0.085, 4, true); belt.rotateY(PI / 4);
  K.add('torso', M.leather, belt, [0, by, bz], [0, 0, 0], [bw * 1.414, 1, bd * 1.414]);
  K.add('torso', M.trim, rbox(0.17, 0.12, 0.03, 0.012), [0, by, t.zf - 0.05]);
  K.add('torso', M.gem, oct(1), [0, by, t.zf - 0.07], [0, 0, 0], [0.035, 0.045, 0.02]);
  for (let i = -3; i <= 3; i++) if (Math.abs(i) > 1) K.add('torso', M.trim, sph(0.016, 8, 6), [i * bw * 0.27, by, t.zf - 0.04]);
  K.sym('torso', 'torso', M.leather2, rbox(0.1, 0.13, 0.13, 0.025), [bw + 0.02, by - 0.06, bz - 0.06]);
  K.sym('torso', 'torso', M.trim, sph(0.016, 8, 6), [bw + 0.075, by - 0.03, bz - 0.06]);
  // jupe de mailles
  const skirt = cyl(1, 1.12, 0.16, 12, true);
  K.add('torso', M.mail, skirt, [0, t.y0 - 0.04, bz], [0, 0, 0], [bw + 0.01, 1, bd + 0.01]);
  // dossière (sous les ailes)
  if (T.backplate) {
    K.add('torso', M.plate, bend(extrude(sh, 0.04, 0.024), 0.9), [0, yb + 0.02, t.zbMax + 0.1], [0, PI, 0], [1, 0.9, 1]);
    K.add('torso', M.trim, box(0.045, h * 0.7, 0.045), [0, yb + h * 0.42, t.zbMax + 0.125], [0, PI / 4, 0]);
  }
  // agrafes de cape sur les épaules
  if (T.cape) for (const s of [-1, 1]) {
    K.add('torso', M.trim, cyl(0.07, 0.07, 0.03, 16), [s * (t.wTop + 0.02), t.y1 - 0.04, t.zbTop - 0.02], [PI / 2, 0, 0]);
    K.add('torso', M.gem, sph(0.035, 12, 8), [s * (t.wTop + 0.02), t.y1 - 0.04, t.zbTop - 0.045], [0, 0, 0], [1, 1, 0.6]);
  }
}

function buildArms(K, T, F, M) {
  const a = F.a, AR = 'arm-right', AL = 'arm-left';
  const yc = (a.y0 + a.y1) / 2, zc = (a.z0 + a.z1) / 2;
  // spalière : calotte bombée posée sur l'épaule + deux lames bordées
  const R = 0.2, sx = a.x0 + 0.1, sy = a.y1 - 0.08;
  K.sym(AR, AL, M.flute, sph(R, 22, 10, 0, TAU, 0, PI * 0.5), [sx, sy, zc], [0, 0, -0.32], [1.1, 0.85, 1.25]);
  K.sym(AR, AL, M.trim, tor(R, 0.016, 6, 32), [sx, sy, zc], [PI / 2, 0.32 * 0, -0.32], [1.1, 1.25, 0.85]);
  for (let k = 0; k < 2; k++) {
    const r = R - 0.015 - k * 0.02, L = 0.09, x = sx + 0.14 + k * 0.075, y = sy - 0.035 - k * 0.025;
    const shell = cyl(r - 0.01, r, L, 20, true, 1.5 * PI - 1.75, 3.5); shell.rotateZ(-PI / 2);
    K.sym(AR, AL, M.flute, shell, [x, y, zc], [0, 0, -0.32], [1, 0.85, 1.25]);
    const edge = tor(r - 0.005, 0.012, 5, 28, 3.5); edge.rotateZ(PI / 2 - 1.75); edge.rotateY(PI / 2);
    K.sym(AR, AL, M.trim, edge, [x + L / 2, y - 0.015, zc], [0, 0, -0.32], [1, 0.85, 1.25]);
  }
  // ornement de spalière selon le rang
  const top = [sx + Math.sin(0.32) * R * 0.85, sy + Math.cos(0.32) * R * 0.85, zc];
  const P = T.parts.pauldron;
  if (P === 'spike') {
    K.sym(AR, AL, M.trim, cone(0.045, 0.17, 10), [top[0] + 0.02, top[1] + 0.06, zc], [0, 0, -0.45]);
    for (const dz of [-0.13, 0.13]) K.sym(AR, AL, M.trim, sph(0.022, 8, 6), [top[0] - 0.02, top[1] - 0.02, zc + dz]);
  } else if (P === 'rosette') {
    K.sym(AR, AL, M.trim, extrude(star(8, 0.085, 0.045), 0.018, 0.008), [top[0], top[1] + 0.005, zc], [-PI / 2, 0, 0.32]);
    K.sym(AR, AL, M.gem, sph(0.035, 12, 8), [top[0] + 0.008, top[1] + 0.03, zc], [0, 0, 0], [1, 0.6, 1]);
  } else if (P === 'crystal') {
    for (const [dx, dz, l, rz] of [[0, 0, 0.3, -0.25], [-0.05, 0.09, 0.2, 0.05], [-0.03, -0.1, 0.19, -0.1], [0.06, 0.06, 0.15, -0.7]]) {
      K.sym(AR, AL, M.crystal, oct(1), [top[0] + dx, top[1] + l * 0.32, zc + dz], [0.1, 0, rz], [0.055, l / 2, 0.055]);
      K.sym(AR, AL, M.glowA, oct(1), [top[0] + dx, top[1] + l * 0.32, zc + dz], [0.1, 0, rz], [0.022, l * 0.4, 0.022]);
    }
  } else if (P === 'horns') {
    for (let k = 0; k < 3; k++) K.sym(AR, AL, M.trim, cone(0.042 - k * 0.008, 0.26 - k * 0.06, 10), [top[0] - 0.04 + k * 0.06, top[1] + 0.08 - k * 0.025, zc + (k - 1) * 0.05], [0, 0, -0.3 - k * 0.3]);
    K.sym(AR, AL, M.gem, oct(1), [sx, sy, zc - R * 1.2], [0, 0, 0], [0.04, 0.06, 0.03]);
  }
  // gantelet : la main est entièrement recouverte de plates
  const hx0 = a.x1 - 0.25, hl = a.x1 - hx0 + 0.03, hy = (a.hy0 + a.hy1) / 2, hz = (a.hz0 + a.hz1) / 2;
  const gh = a.hy1 - a.hy0 + 0.03, gd = a.hz1 - a.hz0 + 0.03;
  K.sym(AR, AL, M.plate, rbox(hl, gh, gd, 0.08, 3), [hx0 + hl / 2 - 0.01, hy, hz]);
  const cuff = cyl(1.12, 1, 0.09, 16, true); cuff.rotateZ(PI / 2);
  K.sym(AR, AL, M.flute, cuff, [hx0 - 0.02, hy, hz], [0, 0, 0], [1, gh * 0.55, gd * 0.55]);
  const ring = tor(1, 0.03, 6, 28); ring.rotateY(PI / 2);
  K.sym(AR, AL, M.trim, ring, [hx0 - 0.065, hy, hz], [0, 0, 0], [1, gh * 0.6, gd * 0.6]);
  for (let k = 0; k < 3; k++) K.sym(AR, AL, M.trim, rbox(0.035, 0.03, gd * 0.85, 0.012), [hx0 + 0.06 + k * 0.065, a.hy1 + 0.03, hz]);
  K.sym(AR, AL, M.gem, oct(1), [hx0 + hl * 0.45, hy, hz - gd / 2 - 0.01], [0, 0, 0], [0.035, 0.05, 0.025]);
  void yc;
}

function buildLegs(K, T, F, M) {
  const l = F.l, xc = (l.x0 + l.x1) / 2, lw = (l.x1 - l.x0) / 2, ly = l.y1, LR = 'leg-right', LL = 'leg-left';
  // tassette (cuisse)
  const tz = l.tz0 - 0.07, th = ly * 0.36;
  K.sym(LR, LL, M.plate, bend(extrude(rrect(lw * 2 + 0.06, th, 0.04), 0.025, 0.014), 1.6), [xc, ly - th + 0.02, tz], [-0.12, 0, 0]);
  K.sym(LR, LL, M.trim, box(lw * 2 + 0.07, 0.025, 0.03), [xc, ly - th + 0.03, tz - 0.012]);
  // genouillère + ailette
  const ky = ly * 0.44;
  K.sym(LR, LL, M.flute, sph(0.12, 16, 8, 0, TAU, 0, PI / 2), [xc, ky, l.tz0 - 0.04], [-PI / 2, 0, 0], [1.05, 1, 0.75]);
  K.sym(LR, LL, M.gem, sph(0.028, 10, 6), [xc, ky, l.tz0 - 0.135]);
  K.sym(LR, LL, M.trim, extrude(leaf(0.11, 0.2), 0.015, 0.008), [l.x1 + 0.015, ky - 0.02, l.tz0 + 0.04], [0, PI / 2, -2.2]);
  // grève (tibia)
  const gh = ly * 0.26;
  K.sym(LR, LL, M.flute, bend(extrude(rrect(lw * 2 + 0.02, gh, 0.04), 0.025, 0.014), 1.8), [xc, ky - gh - 0.06, l.tz0 - 0.06], [0.06, 0, 0]);
  // solerets sur le dessus des chaussures
  const sz = l.sz0 + (l.sz1 - l.sz0) * 0.3;
  for (let k = 0; k < 2; k++) K.sym(LR, LL, k ? M.trim : M.smooth, rbox(lw * 2 + 0.06 - k * 0.02, 0.05, 0.16 - k * 0.06, 0.02), [xc, ly * 0.27 + k * 0.03, sz - 0.04 + k * 0.08]);
}

function buildHelm(K, T, F, M) {
  const h = F.h, W = h.x * 2 + 0.12, top = h.y1 + 0.05, zf = h.zf - 0.06, zb = h.zb + 0.06, D = zb - zf, cz = (zf + zb) / 2;
  const eye = F.hb + 0.39, H = 'head';
  if (T.helm === 'great') {
    const y0 = F.hb + 0.02, HH = top - y0;
    K.add(H, M.plate, taper(rbox(W, HH, D, 0.3, 5), 0, HH / 2, 0.16, 0), [0, y0 + HH / 2, cz]);
    // fente des yeux en T (lueur de forge) et grille de respiration
    K.add(H, M.dark, rbox(W * 0.8, 0.15, 0.06, 0.02), [0, eye, zf + 0.01]);
    K.add(H, M.glow, box(W * 0.74, 0.055, 0.04), [0, eye, zf - 0.015]);
    K.add(H, M.dark, rbox(0.11, 0.3, 0.06, 0.02), [0, eye - 0.16, zf + 0.01]);
    K.add(H, M.glow, box(0.045, 0.25, 0.04), [0, eye - 0.16, zf - 0.015]);
    K.add(H, M.trim, rbox(W * 0.92, 0.07, 0.07, 0.025), [0, eye + 0.13, zf]);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) K.add(H, M.dark, cyl(0.022, 0.022, 0.06, 8), [s * (0.17 + i * 0.1), eye - 0.13 - j * 0.085, zf - 0.005], [PI / 2, 0, 0]);
    // rosaces latérales, rivets du bord inférieur
    for (const s of [-1, 1]) {
      K.add(H, M.trim, cyl(0.13, 0.13, 0.035, 20), [s * (W / 2 + 0.005), eye + 0.02, cz - 0.02], [0, 0, PI / 2]);
      K.add(H, M.trim, extrude(star(8, 0.1, 0.06), 0.02, 0.008), [s * (W / 2 + 0.025), eye + 0.02, cz - 0.02], [0, s * PI / 2, 0]);
      K.add(H, M.gem, sph(0.04, 12, 8), [s * (W / 2 + 0.05), eye + 0.02, cz - 0.02], [0, 0, 0], [0.6, 1, 1]);
    }
    // crête et crinière
    const fin = new THREE.Shape(); fin.moveTo(-D * 0.45, 0); fin.quadraticCurveTo(-D * 0.4, 0.24, 0, 0.26); fin.quadraticCurveTo(D * 0.42, 0.24, D * 0.5, -0.02); fin.lineTo(-D * 0.45, 0);
    K.add(H, M.trim, extrude(fin, 0.05, 0.015), [-0.025, top - 0.03, cz], [0, PI / 2, 0]);
    const mane = new THREE.Shape(); mane.moveTo(-D * 0.5, -0.02); mane.quadraticCurveTo(-D * 0.46, 0.36, 0.02, 0.4); mane.quadraticCurveTo(D * 0.5, 0.36, D * 0.66, -0.16); mane.quadraticCurveTo(D * 0.4, 0.12, -D * 0.5, -0.02);
    K.add(H, M.cloth, extrude(mane, 0.07, 0.03, 3), [-0.035, top - 0.03, cz], [0, PI / 2, 0]);
    K.add(H, M.manes, extrude(mane, 0.03, 0.02, 2), [-0.015, top - 0.0, cz + 0.02], [0, PI / 2, 0], [1, 1.04, 1.04]);
  } else if (T.helm === 'circlet') {
    const by = eye + 0.2, cw = h.x + 0.035, cd = (h.zb - h.zf) / 2 + 0.035, hz = (h.zf + h.zb) / 2;
    const band = cyl(1, 1, 0.1, 8, true); band.rotateY(PI / 8);
    K.add(H, M.trimP, band, [0, by, hz], [0, 0, 0], [cw * 1.083, 1, cd * 1.083]);
    const rim = tor(1, 0.016, 5, 8); rim.rotateX(PI / 2); rim.rotateY(PI / 8);
    for (const dy of [-0.05, 0.05]) K.add(H, M.smooth, rim, [0, by + dy, hz], [0, 0, 0], [cw * 1.1, 1, cd * 1.1]);
    const fz = hz - cd * 1.0 - 0.02;
    K.add(H, M.trim, extrude(star(8, 0.15, 0.07), 0.02, 0.01), [0, by + 0.02, fz - 0.01]);
    K.add(H, M.smooth, extrude(leaf(0.09, 0.26), 0.015, 0.006), [0, by + 0.08, fz - 0.005]);
    K.add(H, M.gem, sph(0.055, 16, 12), [0, by + 0.02, fz - 0.035], [0, 0, 0], [1, 1.15, 0.6]);
    for (const s of [-1, 1]) {
      K.add(H, M.trim, sph(0.06, 12, 8), [s * cw * 1.06, by, hz + 0.02], [0, 0, 0], [0.6, 1, 1]);
      for (let k = 0; k < 6; k++) {
        const ang = 0.2 + k * 0.26, len = 0.46 + Math.sin((k / 5) * PI) * 0.3;
        K.add(H, k % 2 ? M.trim : M.plate, extrude(leaf(0.1, len), 0.018, 0.008), [s * (cw * 1.06 + 0.02 + k * 0.005), by + 0.02, hz + 0.04], [ang, s * PI / 2, 0]);
      }
    }
  } else if (T.helm === 'winged' || T.helm === 'crystal') {
    const capB = eye + 0.15, capH = top - capB;
    K.add(H, M.plate, taper(rbox(W, capH, D, 0.26, 5), -capH / 2, capH, 0.14), [0, capB + capH / 2, cz]);
    const lowB = F.hb + 0.05, lowH = capB - lowB + 0.05;
    K.add(H, M.plate, rbox(W, lowH, 0.1, 0.04), [0, lowB + lowH / 2, zb - 0.05]);
    for (const s of [-1, 1]) {
      K.add(H, M.plate, rbox(0.1, lowH, D * 0.66, 0.04), [s * (W / 2 - 0.05), lowB + lowH / 2, zb - D * 0.33]);
      K.add(H, M.trim, sph(0.025, 8, 6), [s * (W / 2 - 0.1), lowB + lowH * 0.2, zf + 0.0]);
    }
    K.add(H, M.trim, rbox(W * 0.98, 0.08, 0.08, 0.03), [0, capB + 0.01, zf + 0.02]);
    K.add(H, M.trim, box(0.05, capH * 0.9, 0.05), [0, capB + capH * 0.5, zf - 0.005], [0, PI / 4, 0]);
    if (T.helm === 'winged') {
      K.add(H, M.gem, oct(1), [0, capB + 0.02, zf - 0.03], [0, 0, 0], [0.06, 0.08, 0.04]);
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) {
        const ang = 0.35 + k * 0.3, len = 0.5 + k * 0.08;
        K.add(H, k % 2 ? M.trim : M.plate, extrude(leaf(0.1, len), 0.018, 0.008), [s * (W / 2 + 0.03 + k * 0.004), capB + 0.04, cz + 0.12], [-ang, s * PI / 2, 0], [1, 1, 1]);
      }
    } else {
      // visière de cristal et couronne de pointes
      K.add(H, M.glowA, bend(box(W * 0.8, 0.13, 0.02), 0.5), [0, eye, zf - 0.01]);
      K.add(H, M.glow, box(W * 0.82, 0.016, 0.03), [0, eye + 0.07, zf - 0.01]);
      K.add(H, M.glow, box(W * 0.82, 0.016, 0.03), [0, eye - 0.07, zf - 0.01]);
      const spikes = [[0, 0.5, 0], [0.22, 0.34, -0.25], [-0.22, 0.34, 0.25], [0.4, 0.24, -0.5], [-0.4, 0.24, 0.5]];
      for (const [x, l, rz] of spikes) {
        K.add(H, M.crystal, oct(1), [x * W, top + l * 0.38, zf + 0.12], [-0.2, 0, rz], [0.075, l / 2, 0.06]);
        K.add(H, M.glowA, oct(1), [x * W, top + l * 0.38, zf + 0.12], [-0.2, 0, rz], [0.03, l * 0.42, 0.03]);
      }
      K.add(H, M.gem, oct(1), [0, capB + 0.03, zf - 0.03], [0, 0, 0], [0.07, 0.1, 0.05]);
    }
  } else if (T.helm === 'crown') {
    const cy = top - 0.16, cw = h.x * 0.86, cd = D / 2 - 0.1;
    const band = cyl(1, 1.04, 0.14, 8, true); band.rotateY(PI / 8);
    K.add(H, M.trimP, band, [0, cy, cz], [0, 0, 0], [cw * 1.08, 1, cd * 1.08]);
    const ring = tor(1, 0.02, 6, 8); ring.rotateX(PI / 2); ring.rotateY(PI / 8);
    K.add(H, M.trim, ring, [0, cy - 0.07, cz], [0, 0, 0], [cw * 1.12, 1, cd * 1.12]);
    K.add(H, M.trim, ring, [0, cy + 0.07, cz], [0, 0, 0], [cw * 1.08, 1, cd * 1.08]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + PI / 8, x = Math.sin(a) * cw * 1.06, z = cz - Math.cos(a) * cd * 1.06;
      const l = i % 2 ? 0.13 : 0.2;
      const p = i === 0 ? [0, cy, zf + 0.02] : [x, cy, z];
      if (i === 0) continue;
      K.add(H, M.trim, cone(0.05, l, 8), [p[0], cy + 0.07 + l / 2, p[2]]);
      K.add(H, M.gem, sph(0.03, 10, 8), [p[0], cy + 0.07 + l + 0.02, p[2]]);
      K.add(H, M.gem, oct(1), [p[0] * 1.04, cy, cz + (p[2] - cz) * 1.04], [0, -a, 0], [0.04, 0.05, 0.02]);
    }
    // grande pointe frontale
    K.add(H, M.trim, cone(0.06, 0.3, 8), [0, cy + 0.22, zf + 0.1]);
    K.add(H, M.gem, oct(1), [0, cy + 0.01, zf + 0.06], [0, 0, 0], [0.06, 0.085, 0.035]);
    K.add(H, M.glow, oct(1), [0, cy + 0.01, zf + 0.035], [0, 0, 0], [0.022, 0.035, 0.02]);
    K.add(H, M.gem, sph(0.045, 12, 10), [0, cy + 0.39, zf + 0.1]);
  }
}

// ---------------------------------------------------------------- textures de tissu, plumes, sceaux
function clothTex(key) {
  return once('cloth:' + key, () => {
    const C = ARMOR_THEMES[key].cloth, N = 1024, c = cnv(N), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, N); g.addColorStop(0, C.a); g.addColorStop(1, C.b); x.fillStyle = g; x.fillRect(0, 0, N, N);
    // trame du tissu
    x.globalAlpha = 0.07; x.fillStyle = '#000';
    for (let i = 0; i < N; i += 4) { x.fillRect(i, 0, 1, N); x.fillRect(0, i, N, 1); }
    x.globalAlpha = 1;
    // semis d'étoiles / fleurons
    x.fillStyle = C.t; x.globalAlpha = 0.18;
    for (let j = 0; j < 9; j++) for (let i = 0; i < 7; i++) { const px = ((i + (j % 2) * 0.5) / 7) * N + 40, py = (j / 9) * N + 50; x.beginPath(); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, r = k % 2 ? 7 : 18; x.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); } x.fill(); }
    x.globalAlpha = 1;
    // bordure brodée
    const b = 70;
    x.strokeStyle = C.t; x.lineWidth = 16; x.strokeRect(b / 2, -20, N - b, N + 20 - b / 2);
    x.lineWidth = 4; x.strokeRect(b + 4, -20, N - b * 2 - 8, N - b - 4 + 20);
    x.strokeStyle = C.e; x.lineWidth = 3;
    for (let i = 0; i < N; i += 44) { x.beginPath(); x.arc(b / 2, i, 12, 0, TAU); x.stroke(); x.beginPath(); x.arc(N - b / 2, i, 12, 0, TAU); x.stroke(); x.beginPath(); x.arc(i, N - b / 2, 12, 0, TAU); x.stroke(); }
    // grand blason
    x.save(); x.translate(N / 2, N * 0.42);
    x.shadowColor = 'rgba(0,0,0,0.5)'; x.shadowBlur = 20;
    x.fillStyle = C.t; x.beginPath(); x.moveTo(-170, -190); x.lineTo(170, -190); x.lineTo(170, 20); x.quadraticCurveTo(170, 150, 0, 230); x.quadraticCurveTo(-170, 150, -170, 20); x.closePath(); x.fill();
    x.shadowBlur = 0; x.fillStyle = C.b; x.beginPath(); x.moveTo(-140, -162); x.lineTo(140, -162); x.lineTo(140, 15); x.quadraticCurveTo(140, 125, 0, 195); x.quadraticCurveTo(-140, 125, -140, 15); x.closePath(); x.fill();
    x.fillStyle = C.t; x.strokeStyle = C.t; x.lineWidth = 14;
    if (key === 'bronze') { // enclume et marteaux croisés
      x.fillRect(-90, 10, 180, 40); x.fillRect(-50, 50, 100, 30); x.fillRect(-80, 80, 160, 26); x.beginPath(); x.moveTo(-90, 10); x.lineTo(-140, 10); x.lineTo(-90, 40); x.fill();
      for (const s of [-1, 1]) { x.save(); x.rotate(s * 0.6); x.fillRect(-7, -150, 14, 150); x.fillRect(-35, -160, 70, 34); x.restore(); }
    } else { // étoile à huit branches et couronne
      x.beginPath(); for (let k = 0; k <= 16; k++) { const a = (k / 16) * TAU - PI / 2, r = k % 2 ? 45 : 110; x.lineTo(Math.cos(a) * r, 10 + Math.sin(a) * r); } x.fill();
      x.fillStyle = C.e; x.beginPath(); x.arc(0, 10, 26, 0, TAU); x.fill();
    }
    x.restore();
    // bas effrangé
    x.fillStyle = C.t; for (let i = 0; i < N; i += 24) x.fillRect(i, N - 22, 12, 22);
    const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 4; return T;
  });
}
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
    }
    const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 4; return T;
  });
}

// ---------------------------------------------------------------- particules (tout le mouvement est calculé sur la carte graphique)
const PV = `
uniform float uTime, uPx, uSize; uniform vec3 uC1, uC2, uC3;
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
#endif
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
      uniforms: { uTime: { value: 0 }, uPx: { value: 400 }, uSize: { value: P.size }, uC1: { value: new THREE.Color(P.c1) }, uC2: { value: new THREE.Color(P.c2 || P.c1) }, uC3: { value: new THREE.Color(P.c3 || P.c2 || P.c1) }, uMap: { value: P.mode === 4 ? runeAtlas() : null } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    return { mat, geo };
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = true; pts.renderOrder = 5;
  pts.onBeforeRender = (r) => { const rt = r.getRenderTarget(); if (rt) _v2.set(rt.width, rt.height); else r.getDrawingBufferSize(_v2); mat.uniforms.uPx.value = _v2.y * 0.5; mat.uniforms.uTime.value = now(); };
  return pts;
}

// cape cosmique : nébuleuse animée, étoiles scintillantes, bordure dorée
function cosmicMat() {
  return once('cosmic', () => new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uA: { value: new THREE.Color('#12062a') }, uB: { value: new THREE.Color('#4a1a8a') }, uGold: { value: new THREE.Color('#ffc861') }, uEdge: { value: new THREE.Color('#ff5ea8') } }]),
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
  vec2 q = uv * vec2(2.2, 3.0) + vec2(0.0, t * 0.05);
  float n = fbm(q + fbm(q * 1.5 + t * 0.04));
  vec3 col = mix(uA, uB, smoothstep(0.3, 0.8, n));
  col += vec3(1.0, 0.3, 0.75) * pow(smoothstep(0.55, 0.95, n), 2.0) * 0.9;
  col += vec3(0.3, 0.8, 1.0) * pow(smoothstep(0.62, 1.0, fbm(q * 0.7 - t * 0.03)), 3.0) * 0.6;
  vec2 g = uv * vec2(22.0, 34.0) + vec2(0.0, t * 0.35); vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  float r = h21(id); vec2 o = vec2(h21(id + 3.1), h21(id + 7.7)) - 0.5;
  float d = length(f - o * 0.6);
  col += vec3(1.0) * smoothstep(0.09, 0.0, d) * step(0.8, r) * (0.5 + 0.5 * sin(t * 3.0 + r * 40.0)) * 1.6;
  float e = min(min(uv.x, 1.0 - uv.x), uv.y);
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

// ---------------------------------------------------------------- éléments animés (un par avatar)
function makeCape(T, F, key) {
  const t = F.t, Wt = (t.wTop + 0.1) * 2, Wb = Wt * 1.55, L = Math.max(0.6, t.y1 - 0.06);
  const geo = new THREE.PlaneGeometry(1, 1, 8, 12), p = geo.attributes.position, uv = geo.attributes.uv;
  const mat = T.cape === 'cosmic' ? cosmicMat() : lambert('#ffffff', clothTex(key));
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.frustumCulled = false;
  const y0 = t.y1 - 0.03, z0 = t.zbTop + 0.03;
  let tt = Math.random() * 9, lift = 0;
  const tick = (dt, s) => {
    tt += dt;
    const run = Math.min(1, (s.spd || 0) / 7), air = s.fall || s.glide ? 1 : 0;
    lift += (0.12 + run * 0.75 + air * 1.0 - lift) * Math.min(1, dt * 4);
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i) - 0.5, v = 1 - uv.getY(i);
      const w = Wt + (Wb - Wt) * v, a = lift * v * 0.9 + 0.08;
      const wave = Math.sin(tt * (4 + run * 5) - v * 6 + u * 3) * 0.035 * v * (0.5 + run + air);
      const bulge = Math.max(0, 0.06 - Math.abs(t.zb - t.zbTop) * 0.1) + (t.zb - t.zbTop) * Math.min(1, v * 1.6);
      p.setXYZ(i, u * w, y0 - Math.cos(a) * v * L, z0 + Math.sin(a) * v * L + wave - u * u * 0.22 + Math.max(0, bulge));
    }
    p.needsUpdate = true; geo.computeVertexNormals();
  };
  tick(0, {});
  return { obj: m, bone: 'torso', tick };
}
function makeTabard(T, F, key) {
  const t = F.t, w = t.w * 0.9, L = Math.max(0.3, t.y0 - 0.08);
  const geo = new THREE.PlaneGeometry(w, L, 1, 3); geo.translate(0, -L / 2, 0);
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.3 + uv.getX(i) * 0.4, 0.05 + uv.getY(i) * 0.6);
  const m = new THREE.Mesh(geo, lambert('#ffffff', clothTex(key))); m.castShadow = true;
  const piv = new THREE.Group(); piv.position.set(0, t.y0 + 0.0, t.zf - 0.06); piv.add(m);
  let a = 0;
  return { obj: piv, bone: 'torso', tick: (dt, s) => { const run = Math.min(1, (s.spd || 0) / 7); a += (-run * 0.6 - (s.fall || s.glide ? 0.9 : 0) - a) * Math.min(1, dt * 5); piv.rotation.x = a + Math.sin(now() * 6) * 0.04 * run; } };
}
// brin effilé et aplati le long d'une courbe (plumet, crinière)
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
function makePlume(T, F) {
  const h = F.h, g = new THREE.Group();
  g.position.set(0, h.y1 + 0.02, (h.zf + h.zb) / 2 + 0.12);
  const geos = once('plumeG', () => {
    const sets = [[], [], []];
    for (let k = 0; k < 11; k++) {
      const x = (k - 5) * 0.035, L = 1 - Math.abs(k - 5) * 0.06, lift = 0.05 * Math.cos((k - 5) * 0.4);
      const pts = [[0, 0, 0], [x * 0.4, 0.22 + lift, 0.03], [x * 0.9, 0.36 + lift, 0.26 * L], [x * 1.5, 0.3 + lift * 0.5, 0.56 * L], [x * 2.1, 0.06, 0.82 * L], [x * 2.5, -0.22 * L, 0.98 * L]].map((q) => new THREE.Vector3(...q));
      sets[k % 3].push(strand(pts, 0.055, 0.008, 0.3));
    }
    return sets.map((a) => mergeGeometries(a));
  });
  const mats = [lambert('#f4f7ff'), lambert('#5f8fff'), lambert('#c8dcff')];
  const sway = new THREE.Group(); g.add(sway);
  geos.forEach((geo, i) => { const m = new THREE.Mesh(geo, mats[i]); m.castShadow = true; sway.add(m); });
  const sock = new THREE.Mesh(cyl(0.07, 0.1, 0.12, 14), themeMats('silver').trim); sock.position.y = 0.02; g.add(sock);
  const gem = new THREE.Mesh(sph(0.04, 12, 8), themeMats('silver').gem); gem.position.set(0, 0.03, -0.09); g.add(gem);
  let tt = Math.random() * 9;
  return { obj: g, bone: 'head', tick: (dt, s) => { tt += dt; const run = Math.min(1, (s.spd || 0) / 7); sway.rotation.x = run * 0.35 + Math.sin(tt * 2.6) * 0.05 * (1 + run * 2); sway.rotation.z = Math.sin(tt * 1.7) * 0.06; } };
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
function makeHalo(F) {
  const h = F.h, g = new THREE.Group(); g.position.set(0, (h.y0 + h.y1) / 2 + 0.22, h.zb + 0.2);
  const disc = new THREE.Mesh(once('haloG', () => new THREE.PlaneGeometry(0.98, 0.98)), once('haloM', () => new THREE.MeshBasicMaterial({ map: sigilTex('runes'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, opacity: 0.95 })));
  const ring = new THREE.Mesh(tor(0.52, 0.014, 6, 48), basic('#ffd27a'));
  g.add(disc, ring);
  const gems = [];
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(oct(1), themeMats('echomaster').gem); m.scale.set(0.04, 0.06, 0.03); g.add(m); gems.push(m); }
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
  const m = new THREE.Mesh(once('auraG', () => { const g = new THREE.PlaneGeometry(2.5, 2.5); g.rotateX(-PI / 2); return g; }), once('auraM:' + T.aura, () => new THREE.MeshBasicMaterial({ map: sigilTex(T.aura), color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 })).clone());
  m.position.y = 0.035; m.renderOrder = 3;
  let vis = 1;
  return { obj: m, bone: null, tick: (dt, s) => { const t = now(); m.rotation.y = t * 0.25; const on = s.lodFar || s.fall || s.glide || s.dead || Math.abs(s.vy || 0) > 1.5 ? 0 : 1; vis += (on - vis) * Math.min(1, dt * 6); m.visible = vis > 0.02; m.material.opacity = (0.75 + 0.25 * Math.sin(t * 2.2)) * vis; m.scale.setScalar(0.96 + 0.04 * Math.sin(t * 1.3)); } };
}

// ---------------------------------------------------------------- assemblage
const KITS = new Map();
export function addArmor(group, model, bones, skin) {
  const key = skin.armor, T = ARMOR_THEMES[key];
  if (!T) return [];
  group.updateMatrixWorld(true);
  const M = themeMats(key);
  const kk = skin.id + ':' + skin.base;
  let F, parts;
  if (KITS.has(kk)) ({ F, parts } = KITS.get(kk));
  else {
    F = measure(model, bones);
    const K = new Kit();
    buildTorso(K, T, F, M); buildArms(K, T, F, M); buildLegs(K, T, F, M); buildHelm(K, T, F, M);
    parts = K.build();
    KITS.set(kk, { F, parts });
  }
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
  const major = new Set([M.plate, M.flute, M.trimP, M.cloth].filter(Boolean));
  const detail = [];
  for (const pt of parts) { const m = new THREE.Mesh(pt.geo, pt.mat); m.castShadow = major.has(pt.mat); holder(pt.bone).add(m); if (!major.has(pt.mat)) detail.push(m); }
  const ticks = [];
  const extra = [];
  if (T.cape) extra.push(makeCape(T, F, key));
  if (T.tabard) extra.push(makeTabard(T, F, key));
  if (T.plume) extra.push(makePlume(T, F));
  if (T.wings) extra.push(makeWings(T, F, M));
  if (T.halo) extra.push(makeHalo(F));
  if (T.orbit) { const o = makeOrbit(M); detail.push(o.obj); extra.push(o); }
  if (T.aura) { const o = makeAura(T); o.obj.userData.lod = true; extra.push(o); }
  for (const e of extra) { holder(e.bone).add(e.obj); ticks.push(e.tick); }
  T.fx.forEach((P, k) => { const pts = particles(key, k, P); group.add(pts); detail.push(pts); });
  let far = false;
  ticks.unshift((dt, s) => {
    const f = (s.dist || 0) > 42;
    if (f !== far) { far = f; for (const o of detail) o.visible = !far; }
    s.lodFar = far;
  });
  // les gemmes et lueurs pulsent doucement
  ticks.push(() => { const t = now(), k = 0.82 + 0.18 * Math.sin(t * 2.6); M.glow.color.set(T.glow).multiplyScalar(k + 0.2); M.glowA.opacity = 0.45 + 0.25 * Math.sin(t * 3.1); });
  return ticks;
}
