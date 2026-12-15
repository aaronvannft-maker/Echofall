// Génération procédurale de l'archipel + collisions + calendrier de La Chute
import { HEX_R, GRID_RADIUS, BIOMES, MAPS, MAP_NAMES, SHIP, COLLAPSE_PLAN, VOID_START } from './config.js';
import { RNG, makeNoise, rayAABB } from './util.js';
export const TIDE_H = 1.0, TIDE_R = 0.28; // marée haute : l'eau monte d'1 m et déborde sur la plage
// ---------- Constructions du bac à sable créatif ----------
// w : largeur, h : hauteur, d : profondeur (avant rotation). r : rotation par quarts de tour. La rampe monte vers l'avant (-Z local).
export const PIECES = {
  wall: { name: 'Mur', ico: '▮', w: 4, h: 3, d: 0.4 },
  floor: { name: 'Plateforme', ico: '▬', w: 4, h: 0.3, d: 4 },
  ramp: { name: 'Rampe', ico: '◢', w: 4, h: 3, d: 6 },
  boost: { name: 'Tremplin turbo', ico: '»', w: 3.4, h: 0.1, d: 6.5 },
  gate: { name: 'Porte de course', ico: '⛩', w: 7, h: 4.6, d: 0.6 },
};
export const PIECE_KEYS = Object.keys(PIECES);
export const PIECE_MAX = 400;
// hauteur du dessus d'une rampe en (x, z), ou null hors de son emprise
export function rampTop(c, x, z, m = 0) {
  const dx = x - c.x, dz = z - c.z, u = dx * c.fx + dz * c.fz, v = dx * c.fz - dz * c.fx;
  if (Math.abs(v) > c.hw + m || Math.abs(u) > c.hl + m) return null;
  const t = Math.max(0, Math.min(1, (u + c.hl) / (2 * c.hl)));
  return c.minY + (c.maxY - c.minY) * t;
}
// rayon contre une rampe : entrée dans sa boîte puis marche jusqu'à passer sous la pente
function rayRamp(c, o, ox, oy, oz, dx, dy, dz, max) {
  const t0 = rayAABB(ox, oy, oz, dx, dy, dz, c.minX, c.minY + o, c.minZ, c.maxX, c.maxY + o, c.maxZ);
  if (!(t0 < max)) return Infinity;
  for (let s = t0; s < Math.min(max, t0 + 9); s += 0.2) {
    const tp = rampTop(c, ox + dx * s, oz + dz * s, 0.02);
    if (tp != null && oy + dy * s - o <= tp + 0.02) return s;
  }
  return Infinity;
}
// rayon de la zone de prolongation de l'arène à l'instant t (Infinity avant la prolongation)
export function otRadius(ot, t, O) { if (!ot || t < ot) return Infinity; const k = Math.min(1, (t - ot) / O.dur); return O.r0 + (O.r1 - O.r0) * (1 - (1 - k) * (1 - k)); }

const SQ3 = Math.sqrt(3);
export const INR = HEX_R * SQ3 / 2;
const CELL = 8;

export function axialToWorld(q, r) { return { x: HEX_R * SQ3 * (q + r / 2), z: HEX_R * 1.5 * r }; }
export function worldToAxial(x, z) {
  const fq = (SQ3 / 3 * x - z / 3) / HEX_R, fr = (2 / 3 * z) / HEX_R;
  let rx = Math.round(fq), rz = Math.round(fr), ry = Math.round(-fq - fr);
  const dx = Math.abs(rx - fq), dz = Math.abs(rz - fr), dy = Math.abs(ry + fq + fr);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dy <= dz) rz = -rx - ry;
  return { q: rx, r: rz };
}
export function hexNorm(dx, dz) {
  return Math.max(Math.abs(dx), Math.abs(0.5 * dx + 0.8660254 * dz), Math.abs(-0.5 * dx + 0.8660254 * dz)) / INR;
}
export function hexCorners(cx, cz, R = HEX_R) {
  const out = [];
  for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i - 30); out.push([cx + R * Math.cos(a), cz + R * Math.sin(a)]); }
  return out;
}

const WALLS = ['#f1e9f7', '#f6e2cf', '#dfeaf3', '#efd9e6', '#e4e0f0', '#f3ecd9'];
const ROOFS = ['#ff7d8f', '#5cc8c0', '#7c6cdb', '#ffb35c', '#4f9ee8', '#e56fb5'];
const HLM_WALLS = ['#e8e2d6', '#d9d4e4', '#efe0cc', '#cfd8e0', '#e6d0d8', '#f0e8c8'];
// hachage entier déterministe (identique sur tous les navigateurs) : choix d'habillage sans toucher au tirage aléatoire
function hash01(x, z, k) {
  let n = Math.imul(Math.round(x * 8) | 0, 0x27d4eb2d) ^ Math.imul(Math.round(z * 8) | 0, 0x165667b1) ^ Math.imul(k + 1, 0x9e3779b9);
  n = Math.imul(n ^ (n >>> 15), 0x85ebca6b); n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35); n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}

export class World {
  // opts.arena : petite carte de 7 secteurs (modes arène) · opts.map : carte (archipel, givre, dunes)
  constructor(seed, opts = {}) {
    this.seed = seed >>> 0;
    this.arena = !!opts.arena;
    this.map = MAPS[opts.map] ? opts.map : 'archipel';
    const M = this.M = MAPS[this.map];
    this.noise = makeNoise(this.seed);
    this.hexes = []; this.hexMap = new Map();
    const rng = new RNG(this.seed ^ 0x51ed27);
    const GR = this.arena ? 1 : GRID_RADIUS;
    const n = 3 * GR * (GR + 1) + 1;
    // répartition équilibrée des biomes, puis mélange
    const COUNTS = M.counts;
    let pool = [];
    for (const k in COUNTS) for (let i = 0; i < COUNTS[k]; i++) pool.push(k);
    const keys = Object.keys(COUNTS);
    while (pool.length < n - 1) pool.push(rng.pick(keys));
    pool = rng.shuffle(pool).slice(0, n - 1);
    const names = rng.shuffle(MAP_NAMES[this.map].slice());
    let i = 0, bi = 0;
    for (let q = -GR; q <= GR; q++) {
      for (let r = Math.max(-GR, -q - GR); r <= Math.min(GR, -q + GR); r++) {
        const { x, z } = axialToWorld(q, r);
        const ring = (Math.abs(q) + Math.abs(r) + Math.abs(-q - r)) / 2;
        const biome = this.arena ? M.arena : ring === 0 ? M.center : pool[bi++];
        const h = { i, q, r, cx: x, cz: z, ring, biome, name: !this.arena && ring === 0 ? M.centerName : names[i % names.length], offsetY: 0, state: 'stable', warnAt: Infinity, fallAt: Infinity };
        this.hexes.push(h); this.hexMap.set(q + ',' + r, h); i++;
      }
    }
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const h of this.hexes) { minX = Math.min(minX, h.cx); maxX = Math.max(maxX, h.cx); minZ = Math.min(minZ, h.cz); maxZ = Math.max(maxZ, h.cz); }
    this.bounds = { minX: minX - HEX_R - 4, maxX: maxX + HEX_R + 4, minZ: minZ - HEX_R - 4, maxZ: maxZ + HEX_R + 4 };
    for (const h of this.hexes) { h.baseL = this.baseH(h.cx, h.cz); h.snowY = h.baseL + (h.biome === 'pics' ? 9 : 17); }
    this.fgrid = new Map(); // éléments qui modèlent le terrain (bassins, terrassements), par cellule
    this.ponds = []; this.sites = this.hexes.map(() => []); this.vehicleSpots = [];
    this.events = []; this.now = 0; this.gravK = 1; this.pieces = new Map(); this.pieceCols = new Map(); // événements de secteur et règle de gravité (arène)
    this._genPonds();
    this.iceN = this.ponds.filter((p) => p.kind === 3).length; this.springN = this.ponds.filter((p) => p.kind === 4).length;
    this._planSites();
    this._buildHeights();
    this.colliders = []; this.grid = new Map(); this._stamp = 1; this._q = []; this.boostPads = [];
    this.parts = this.hexes.map(() => ({ solid: [], glow: [] }));
    this.lootSpots = []; this.crates = []; this.updrafts = [];
    this.foot = this.hexes.map(() => []); // emprises au sol (pas d'herbe)
    for (const h of this.hexes) this._genHex(h);
    this._genUpdrafts();
  }

  // ---------- Hauteurs ----------
  baseH(x, z) {
    const n = this.noise;
    return n.fbm(x * 0.0075, z * 0.0075, 4) * 17 + n.fbm(x * 0.035 + 50, z * 0.035 - 20, 2) * 2.2 + 4;
  }
  _addFeat(f, x0, z0, x1, z1) {
    const C = 24;
    for (let ix = Math.floor(x0 / C); ix <= Math.floor(x1 / C); ix++)
      for (let iz = Math.floor(z0 / C); iz <= Math.floor(z1 / C); iz++) {
        const k = (ix + 512) * 1024 + (iz + 512);
        let l = this.fgrid.get(k); if (!l) { l = []; this.fgrid.set(k, l); } l.push(f);
      }
  }
  rawH(x, z) {
    let h = this.baseH(x, z);
    // relief propre au biome (s'efface vers les bords pour raccorder les secteurs voisins)
    const hx = this.hexAt(x, z);
    if (hx) {
      const dx = x - hx.cx, dz = z - hx.cz, hn = hexNorm(dx, dz);
      const t = Math.min(1, Math.max(0, (hn - 0.55) / 0.42)), w = 1 - t * t * (3 - 2 * t);
      const b = hx.biome;
      if (b === 'montagne' || b === 'pics') {
        const m = this.noise.fbm(x * 0.017 + 31, z * 0.017 - 17, 4);
        const ridge = Math.max(0, 1 - Math.abs(m) * 2.4);
        const d = Math.min(1, Math.hypot(dx, dz) / INR);
        h += (ridge * ridge * 24 + 12 * (1 - d) * (1 - d)) * w * (b === 'pics' ? 1.2 : 1);
      } else if (b === 'dunes') {
        // dunes en croissant : pente douce au vent, versant raide sous le vent
        const n = this.noise.fbm(x * 0.008 + 11, z * 0.008 - 7, 2);
        const u = (x * 0.8 + z * 0.55) * 0.04 + n * 3.2, f = u - Math.floor(u);
        const pr = f < 0.72 ? f / 0.72 : (1 - f) / 0.28, sd = pr * pr * (3 - 2 * pr);
        h += (sd * 5.2 + n * 5 + 1.5) * w;
      } else if (b === 'canyon') {
        // mesas en terrasses : plateaux plats séparés par des falaises
        const m = this.noise.fbm(x * 0.013 + 71, z * 0.013 + 23, 3);
        const v = Math.max(0, m + 0.12) * 26, k = Math.floor(v / 4.5), f = v / 4.5 - k;
        const tt = Math.min(1, Math.max(0, (f - 0.55) / 0.4));
        h += (k + tt * tt * (3 - 2 * tt)) * 4.5 * w;
      } else if (b === 'glacier' || b === 'salines' || b === 'kasbah' || b === 'village') {
        // terrains plats (lac gelé, croûte de sel, villes)
        const tf = Math.min(1, Math.max(0, (hn - 0.8) / 0.17)), wf = 1 - tf * tf * (3 - 2 * tf);
        const k = b === 'village' ? 0.75 : b === 'glacier' ? 0.9 : 1;
        h += (hx.baseL - h) * wf * k;
      } else if (b === 'volcan') {
        const d = Math.hypot(dx, dz) / INR;
        const cone = 36 * Math.pow(Math.max(0, 1 - d / 0.8), 1.5);
        const ct = Math.min(1, Math.max(0, (0.18 - d) / 0.09)), crater = ct * ct * (3 - 2 * ct) * 12;
        h += (cone - crater) * w;
      } else if (b === 'ville') {
        const tf = Math.min(1, Math.max(0, (hn - 0.8) / 0.17)), wf = 1 - tf * tf * (3 - 2 * tf);
        h += (hx.baseL - h) * wf;
      }
    }
    const l = this.fgrid.get((Math.floor(x / 24) + 512) * 1024 + (Math.floor(z / 24) + 512));
    if (l) for (let i = 0; i < l.length; i++) {
      const f = l[i];
      if (f.k === 'pond') {
        const dx = x - f.x, dz = z - f.z, d2 = dx * dx + dz * dz, bf = f.big ? 1.3 : 1.9, R = f.r * bf;
        if (d2 > R * R) continue;
        const d = Math.sqrt(d2) / f.r, bank = f.L - 0.15;
        let bottom = d < 1 ? bank - f.depth * (1 - d * d) : bank;
        if (f.islets) for (const it of f.islets) {
          const di = Math.hypot(x - it.x, z - it.z) / it.r;
          if (di < 1) { const ti = 1 - di; bottom += (f.L + 0.75 - bottom) * Math.min(1, ti * ti * (3 - 2 * ti) * 1.6); }
        }
        let k = 1;
        if (d > 1) { const tt = (bf - d) / (bf - 1); k = tt * tt * (3 - 2 * tt); }
        h = h * (1 - k) + bottom * k;
      } else if (f.k === 'pad') {
        const ddx = Math.max(f.x0 - x, 0, x - f.x1), ddz = Math.max(f.z0 - z, 0, z - f.z1);
        const d = Math.hypot(ddx, ddz);
        if (d >= f.blend) continue;
        const tt = d / f.blend, k = 1 - tt * tt * (3 - 2 * tt);
        h += (f.L - h) * k;
      }
    }
    return h;
  }
  _genPonds() {
    const rng = new RNG((this.seed ^ 0x9a7e5) >>> 0);
    const PR = { verdance: 0.9, cristaux: 0.75, ruines: 0.45, cite: 0.4, jungle: 0.85, montagne: 0.5, braise: 0, ville: 0, lagon: 1, volcan: 1,
      toundra: 0.55, sapins: 0.35, pics: 0.25, glacier: 1, village: 0.3, sources: 1, dunes: 0, canyon: 0.35, oasis: 1, kasbah: 0, salines: 0.45 };
    // kind : 0 eau, 1 eau de cristal, 2 lave, 3 glace (solide, glissante), 4 source chaude (soigne)
    const add = (p) => { p.k = 'pond'; p.y = p.L - 0.45; this.ponds.push(p); this._addFeat(p, p.x - p.r * 1.9, p.z - p.r * 1.9, p.x + p.r * 1.9, p.z + p.r * 1.9); return p; };
    for (const h of this.hexes) {
      const roll = rng.next(), a = rng.range(0, Math.PI * 2), dd = rng.range(0.18, 0.5), r = rng.range(6.5, 10.5), depth = rng.range(1.8, 2.6);
      if (h.ring === 0 && !this.arena) continue;
      if (roll > (PR[h.biome] || 0)) continue;
      if (h.biome === 'lagon') {
        // grand lagon avec des îlots
        const x = h.cx + Math.cos(a) * INR * 0.06, z = h.cz + Math.sin(a) * INR * 0.06, R = INR * 0.72;
        const islets = [];
        for (let k = rng.int(2, 3); k > 0; k--) { const b = rng.range(0, 6.28), dr = rng.range(0.25, 0.6) * R; islets.push({ x: x + Math.cos(b) * dr, z: z + Math.sin(b) * dr, r: rng.range(4.5, 7.5) }); }
        add({ x, z, r: R, L: this.rawH(x, z), depth: 3.4, hex: h.i, kind: 0, big: true, islets });
      } else if (h.biome === 'volcan') {
        add({ x: h.cx, z: h.cz, r: INR * 0.12, L: this.rawH(h.cx, h.cz), depth: 1.4, hex: h.i, kind: 2 });
      } else if (h.biome === 'oasis') {
        // oasis : bassin central bordé de palmiers, un ou deux îlots
        const x = h.cx + Math.cos(a) * INR * 0.05, z = h.cz + Math.sin(a) * INR * 0.05, R = INR * 0.4;
        const islets = [];
        for (let k = rng.int(1, 2); k > 0; k--) { const b = rng.range(0, 6.28), dr = rng.range(0.3, 0.55) * R; islets.push({ x: x + Math.cos(b) * dr, z: z + Math.sin(b) * dr, r: rng.range(3.5, 5) }); }
        add({ x, z, r: R, L: this.rawH(x, z), depth: 2.8, hex: h.i, kind: 0, big: true, islets });
      } else if (h.biome === 'glacier') {
        // grand lac gelé : une patinoire naturelle au milieu du secteur
        const x = h.cx + Math.cos(a) * INR * 0.08, z = h.cz + Math.sin(a) * INR * 0.08;
        add({ x, z, r: INR * 0.5, L: this.rawH(x, z), depth: 0.02, hex: h.i, kind: 3, big: true });
      } else if (h.biome === 'sources') {
        // sources chaudes : trois bassins fumants qui soignent
        for (let k = 0; k < 3; k++) {
          const b = a + k * 2.1 + rng.range(-0.35, 0.35), d2 = rng.range(0.25, 0.55), x = h.cx + Math.cos(b) * d2 * INR, z = h.cz + Math.sin(b) * d2 * INR;
          add({ x, z, r: rng.range(4.5, 6.5), L: this.rawH(x, z), depth: 1.3, hex: h.i, kind: 4 });
        }
      } else if (BIOMES[h.biome].snowy) {
        const x = h.cx + Math.cos(a) * dd * INR, z = h.cz + Math.sin(a) * dd * INR;
        add({ x, z, r: r * 1.15, L: this.rawH(x, z), depth: 0.02, hex: h.i, kind: 3 });
      } else {
        const x = h.cx + Math.cos(a) * dd * INR, z = h.cz + Math.sin(a) * dd * INR;
        add({ x, z, r, L: this.rawH(x, z), depth, hex: h.i, kind: h.biome === 'cristaux' ? 1 : 0 });
      }
    }
  }
  // Emplacements des bâtiments décidés avant le relief : le terrain est aplani dessous
  _planSites() {
    for (const h of this.hexes) {
      const B = BIOMES[h.biome];
      const rng = new RNG((this.seed * 17 + h.i * 104729 + 5) >>> 0);
      const list = this.sites[h.i];
      const occ = [];
      if (h.ring === 0 && !this.arena) occ.push({ x: h.cx, z: h.cz, r: 10 });
      for (const p of this.ponds) if (p.hex === h.i) occ.push({ x: p.x, z: p.z, r: p.r * 1.3 });
      const free = (x, z, r) => occ.every((o) => (o.x - x) ** 2 + (o.z - z) ** 2 >= (o.r + r) ** 2);
      const pad = (st) => {
        const m = 2.4;
        const f = { k: 'pad', x0: st.x - st.w / 2 - m, z0: st.z - st.d / 2 - m, x1: st.x + st.w / 2 + m, z1: st.z + st.d / 2 + m, L: this.rawH(st.x, st.z), blend: 7 };
        // terrassements voisins : même niveau, sinon le raccord de l'un mordrait sur l'autre
        for (const o of this.pads || []) if (f.x0 - 7.5 < o.x1 && f.x1 + 7.5 > o.x0 && f.z0 - 7.5 < o.z1 && f.z1 + 7.5 > o.z0) { f.L = o.L; break; }
        (this.pads = this.pads || []).push(f);
        const L = f.L;
        st.L = L; list.push(st);
        this._addFeat(f, f.x0 - 7, f.z0 - 7, f.x1 + 7, f.z1 + 7);
      };
      if (h.biome === 'ville') {
        // vraie ville : îlots d'immeubles (HLM) alignés sur une grille de rues
        const gx = [-28, 0, 28], gz = [-25, 0, 25];
        for (const ox of gx) for (const oz of gz) {
          const x = h.cx + ox, z = h.cz + oz;
          if (hexNorm(ox, oz) > 0.78) continue;
          const roll = rng.next();
          if (ox === 0 && oz === 0) { h.plaza = { x, z }; continue; }
          if (roll < 0.18) { (h.parks = h.parks || []).push({ x, z }); continue; }
          if (roll < 0.3) { (h.lots = h.lots || []).push({ x, z }); continue; }
          const w = rng.pick([12, 14]), d = rng.pick([16, 18]), rot = rng.chance(0.5);
          pad({ x, z, w: rot ? d : w, d: rot ? w : d, floors: rng.int(3, 4), ruin: false, style: 'hlm' });
          occ.push({ x, z, r: 11 });
        }
        continue;
      }
      const nb = rng.int(B.buildings[0], B.buildings[1]);
      for (let k = 0; k < nb; k++) {
        const ruin = rng.chance(B.ruin);
        const floors = ruin ? 1 : (B.tall && rng.chance(0.6)) ? rng.int(2, 3) : (rng.chance(0.35) ? 2 : 1);
        const w = floors > 1 ? rng.int(10, 13) : rng.int(7, 12), d = floors > 1 ? rng.int(10, 13) : rng.int(7, 12);
        const r = Math.hypot(w, d) / 2 + 3;
        for (let t = 0; t < 40; t++) {
          const x = Math.round(h.cx + rng.range(-HEX_R, HEX_R)), z = Math.round(h.cz + rng.range(-HEX_R, HEX_R));
          if (hexNorm(x - h.cx, z - h.cz) > 0.78 - r / INR || !free(x, z, r)) continue;
          occ.push({ x, z, r }); pad({ x, z, w, d, floors, ruin, style: B.style || '' }); break;
        }
      }
    }
  }
  // profondeur d'eau sous un point (0 si hors de l'eau) — la lave ne compte pas
  waterDepth(x, z, y) {
    for (const p of this.ponds) {
      if (p.kind === 2 || p.kind === 3) continue;
      const dx = x - p.x, dz = z - p.z, tk = p.big ? this.tideK(p) : 0, R = p.r * (1 + TIDE_R * tk);
      if (dx * dx + dz * dz > R * R) continue;
      const hx = this.hexes[p.hex]; if (hx.state === 'gone') return 0;
      const wy = p.y + hx.offsetY + TIDE_H * tk;
      return y < wy ? wy - y : 0;
    }
    return 0;
  }
  lavaAt(x, z, y) {
    for (const p of this.ponds) {
      if (p.kind !== 2) continue;
      const dx = x - p.x, dz = z - p.z;
      if (dx * dx + dz * dz > p.r * p.r) continue;
      const hx = this.hexes[p.hex];
      return hx.state !== 'gone' && y < p.y + hx.offsetY + 0.3;
    }
    return false;
  }
  // glace : on glisse (lacs gelés)
  slick(x, z) {
    if (!this.iceN) return false;
    for (const p of this.ponds) {
      if (p.kind !== 3) continue;
      const dx = x - p.x, dz = z - p.z;
      if (dx * dx + dz * dz < p.r * p.r) return this.hexes[p.hex].state !== 'gone';
    }
    return false;
  }
  // source chaude sous les pieds (soigne)
  springAt(x, z, y) {
    if (!this.springN) return false;
    for (const p of this.ponds) {
      if (p.kind !== 4) continue;
      const dx = x - p.x, dz = z - p.z;
      if (dx * dx + dz * dz > p.r * p.r) continue;
      const hx = this.hexes[p.hex];
      return hx.state !== 'gone' && y < p.y + hx.offsetY + 1.5; // debout dans l'eau ou en train de nager
    }
    return false;
  }
  // normale du terrain (pour poser les objets selon la pente)
  normalAt(x, z) {
    const e = 0.8, gx = (this.terrainH(x + e, z) - this.terrainH(x - e, z)) / (2 * e), gz = (this.terrainH(x, z + e) - this.terrainH(x, z - e)) / (2 * e);
    const l = Math.hypot(gx, 1, gz);
    return { x: -gx / l, y: 1 / l, z: -gz / l };
  }
  hiH(x, z, r) {
    let m = this.terrainH(x, z);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; m = Math.max(m, this.terrainH(x + Math.cos(a) * r, z + Math.sin(a) * r)); }
    return m;
  }
  // hauteur la plus basse sous une emprise (rien ne flotte sur une pente)
  lowH(x, z, r) {
    let m = this.terrainH(x, z);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; m = Math.min(m, this.terrainH(x + Math.cos(a) * r, z + Math.sin(a) * r)); }
    return m;
  }
  _buildHeights() {
    const b = this.bounds;
    this.hw = Math.ceil(b.maxX - b.minX) + 2; this.hd = Math.ceil(b.maxZ - b.minZ) + 2;
    this.H = new Float32Array(this.hw * this.hd);
    let mx = -1e9;
    for (let j = 0; j < this.hd; j++) for (let i = 0; i < this.hw; i++) {
      const v = this.rawH(b.minX + i, b.minZ + j); this.H[j * this.hw + i] = v; if (v > mx) mx = v;
    }
    this.maxTerrain = mx;
  }
  terrainH(x, z) {
    const fx = x - this.bounds.minX, fz = z - this.bounds.minZ;
    let i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0) i = 0; else if (i > this.hw - 2) i = this.hw - 2;
    if (j < 0) j = 0; else if (j > this.hd - 2) j = this.hd - 2;
    let u = fx - i, v = fz - j; u = u < 0 ? 0 : u > 1 ? 1 : u; v = v < 0 ? 0 : v > 1 ? 1 : v;
    const W = this.hw, H = this.H, k = j * W + i;
    const a = H[k], b = H[k + 1], c = H[k + W], d = H[k + W + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  hexAt(x, z) { const a = worldToAxial(x, z); return this.hexMap.get(a.q + ',' + a.r) || null; }
  groundAt(x, z) {
    const h = this.hexAt(x, z);
    if (!h || h.state === 'gone') return -Infinity;
    return this.terrainH(x, z) + h.offsetY;
  }

  // ---------- Collisions ----------
  _addCol(c) {
    this.colliders.push(c);
    this._cells(c, (k) => { let l = this.grid.get(k); if (!l) { l = []; this.grid.set(k, l); } l.push(c); });
  }
  query(x, z, rad) {
    const st = ++this._stamp, out = this._q; out.length = 0;
    for (let ix = Math.floor((x - rad) / CELL); ix <= Math.floor((x + rad) / CELL); ix++)
      for (let iz = Math.floor((z - rad) / CELL); iz <= Math.floor((z + rad) / CELL); iz++) {
        const l = this.grid.get((ix + 512) * 1024 + (iz + 512)); if (!l) continue;
        for (const c of l) {
          if (c._s === st) continue; c._s = st;
          if (this.hexes[c.hex].state === 'gone') continue;
          out.push(c);
        }
      }
    return out;
  }
  _cells(c, f) {
    const minX = c.type === 'box' || c.type === 'ramp' ? c.minX : c.x - c.r, maxX = c.type === 'box' || c.type === 'ramp' ? c.maxX : c.x + c.r;
    const minZ = c.type === 'box' || c.type === 'ramp' ? c.minZ : c.z - c.r, maxZ = c.type === 'box' || c.type === 'ramp' ? c.maxZ : c.z + c.r;
    for (let ix = Math.floor(minX / CELL); ix <= Math.floor(maxX / CELL); ix++)
      for (let iz = Math.floor(minZ / CELL); iz <= Math.floor(maxZ / CELL); iz++) f((ix + 512) * 1024 + (iz + 512));
  }
  _removeCol(c) {
    const i = this.colliders.indexOf(c); if (i >= 0) this.colliders.splice(i, 1);
    this._cells(c, (k) => { const l = this.grid.get(k); if (l) { const j = l.indexOf(c); if (j >= 0) l.splice(j, 1); } });
  }
  // ---------- Constructions (bac à sable) : partagées hôte / clients, ajoutées une seule fois par id ----------
  pieceBox(p) {
    const P = PIECES[p.k], odd = (p.r & 1) === 1, W = odd ? P.d : P.w, D = odd ? P.w : P.d;
    return { minX: p.x - W / 2, maxX: p.x + W / 2, minZ: p.z - D / 2, maxZ: p.z + D / 2, minY: p.y, maxY: p.y + P.h };
  }
  addPiece(p) {
    if (!PIECES[p.k] || this.pieces.has(p.id)) return false;
    const hx = this.hexAt(p.x, p.z); if (!hx) return false;
    const P = PIECES[p.k], b = this.pieceBox(p), cols = [], yaw = (p.r & 3) * Math.PI / 2;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (p.k === 'wall' || p.k === 'floor') cols.push({ type: 'box', ...b, hex: hx.i });
    else if (p.k === 'ramp') cols.push({ type: 'ramp', ...b, x: p.x, z: p.z, fx, fz, hl: P.d / 2, hw: P.w / 2, hex: hx.i });
    else if (p.k === 'gate') for (const s of [-1, 1]) cols.push({ type: 'cyl', x: p.x - fz * s * (P.w / 2 - 0.3), z: p.z + fx * s * (P.w / 2 - 0.3), r: 0.35, minY: p.y - 0.5, maxY: p.y + P.h, hex: hx.i });
    else if (p.k === 'boost') this.boostPads.push({ x: p.x, z: p.z, y: p.y, ry: yaw, hex: hx.i, piece: p.id });
    for (const c of cols) this._addCol(c);
    this.pieces.set(p.id, { ...p, hex: hx.i }); this.pieceCols.set(p.id, cols);
    return true;
  }
  removePiece(id) {
    const p = this.pieces.get(id); if (!p) return null;
    for (const c of this.pieceCols.get(id) || []) this._removeCol(c);
    if (p.k === 'boost') this.boostPads = this.boostPads.filter((b) => b.piece !== id);
    this.pieces.delete(id); this.pieceCols.delete(id);
    return p;
  }
  // rayon contre le monde (décor + terrain). dir normalisée. Renvoie distance (ou max)
  raycast(ox, oy, oz, dx, dy, dz, max, colOnly = false) {
    let best = max;
    const st = ++this._stamp;
    for (let s = 0; s <= best + CELL; s += CELL * 0.5) {
      const px = ox + dx * s, pz = oz + dz * s;
      const cx = Math.floor(px / CELL), cz = Math.floor(pz / CELL);
      for (let ix = cx - 1; ix <= cx + 1; ix++) for (let iz = cz - 1; iz <= cz + 1; iz++) {
        const l = this.grid.get((ix + 512) * 1024 + (iz + 512)); if (!l) continue;
        for (const c of l) {
          if (c._s === st) continue; c._s = st;
          const hx = this.hexes[c.hex]; if (hx.state === 'gone') continue;
          const o = hx.offsetY; let t;
          if (c.type === 'box') t = rayAABB(ox, oy, oz, dx, dy, dz, c.minX, c.minY + o, c.minZ, c.maxX, c.maxY + o, c.maxZ);
          else if (c.type === 'ramp') t = rayRamp(c, o, ox, oy, oz, dx, dy, dz, best);
          else t = rayAABB(ox, oy, oz, dx, dy, dz, c.x - c.r, c.minY + o, c.z - c.r, c.x + c.r, c.maxY + o, c.z + c.r);
          if (t < best) best = t;
        }
      }
      if (s > best) break;
    }
    if (colOnly) return best;
    const step = best < 80 ? 0.6 : 1.2;
    let prev = 0;
    const top = this.maxTerrain + 2;
    for (let s = 0; s < best; s += step) {
      const py = oy + dy * s;
      if (py > top && dy >= 0) break;
      const px = ox + dx * s, pz = oz + dz * s;
      if (py < this.groundAt(px, pz)) {
        let lo = prev, hi = s;
        for (let k = 0; k < 7; k++) {
          const m = (lo + hi) / 2;
          if (oy + dy * m < this.groundAt(ox + dx * m, oz + dz * m)) hi = m; else lo = m;
        }
        best = hi; break;
      }
      prev = s;
    }
    return best;
  }
  updraftAt(x, z, y) {
    for (const u of this.updrafts) {
      const h = this.hexes[u.hex]; if (h.state === 'gone') continue;
      const dx = x - u.x, dz = z - u.z;
      if (dx * dx + dz * dz < u.r * u.r && y < this.terrainH(u.x, u.z) + h.offsetY + u.h && y > this.terrainH(u.x, u.z) + h.offsetY - 3) return u;
    }
    return null;
  }

  // ---------- Génération ----------
  _box(h, x0, y0, z0, x1, y1, z1, color, opts) {
    if (!opts || !opts.noVis) this.parts[h.i].solid.push({ t: 'box', a: [x0, y0, z0, x1, y1, z1], c: color, m: opts && opts.m, o: opts && opts.o, bc: opts && opts.bc });
    if (!opts || !opts.noCol) this._addCol({ type: 'box', minX: x0, minY: y0, minZ: z0, maxX: x1, maxY: y1, maxZ: z1, hex: h.i });
  }
  _cyl(h, x, z, r, y0, y1) { this._addCol({ type: 'cyl', x, z, r, minY: y0, maxY: y1, hex: h.i }); }

  _genHex(h) {
    const B = BIOMES[h.biome];
    const rng = new RNG((this.seed * 31 + h.i * 7919 + 13) >>> 0);
    const occ = [];
    const free = (x, z, r) => { for (const o of occ) if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + r) ** 2) return false; return true; };
    const spot = (r, maxN = 0.86) => {
      for (let k = 0; k < 40; k++) {
        const x = h.cx + rng.range(-HEX_R, HEX_R), z = h.cz + rng.range(-HEX_R, HEX_R);
        if (hexNorm(x - h.cx, z - h.cz) > maxN - r / INR) continue;
        if (!free(x, z, r)) continue;
        return { x, z };
      }
      return null;
    };
    if (h.ring === 0 && !this.arena) this._landmark(h, occ);
    for (const p of this.ponds) if (p.hex === h.i) occ.push({ x: p.x, z: p.z, r: p.r * (p.big ? 1.05 : 1.25) });
    // Bâtiments (emplacements aplanis à l'avance)
    for (const st of this.sites[h.i]) {
      occ.push({ x: st.x, z: st.z, r: Math.hypot(st.w, st.d) / 2 + 2.6 });
      this._building(h, rng, st.x, st.z, st.w, st.d, st.floors, st.ruin, st.style);
    }
    if (h.biome === 'ville') this._city(h, rng, occ);
    if (h.biome === 'lagon' || h.biome === 'oasis') this._lagoon(h, rng, occ);
    // Caisses
    const nc = rng.int(1, 2);
    for (let k = 0; k < nc; k++) {
      const p = spot(1.5); if (!p) continue; occ.push({ x: p.x, z: p.z, r: 1.5 });
      this._crate(h, p.x, this.lowH(p.x, p.z, 0.7) + 0.02, p.z, rng.range(0, 6.28));
      this.crates[this.crates.length - 1].n = this.normalAt(p.x, p.z);
      if (h.biome !== 'ville' && rng.chance(0.75)) this._camp(h, rng, p.x, p.z, free, occ);
    }
    this._props(h, rng, B, spot, occ);
    // Arbres (enfoncés selon la pente : jamais de racines dans le vide)
    const nt = rng.int(B.trees[0], B.trees[1]);
    for (let k = 0; k < nt; k++) {
      const p = spot(1.2); if (!p) continue;
      const y = this.lowH(p.x, p.z, 0.6), s = h.biome === 'jungle' ? rng.range(1.1, 2.0) : rng.range(0.8, 1.5);
      if ((h.biome === 'montagne' || h.biome === 'pics') && y > h.snowY + 4) continue;
      occ.push({ x: p.x, z: p.z, r: 1.2 });
      if (B.cactus && (h.biome !== 'canyon' || rng.chance(0.55))) {
        // cactus (déserts) : tronc et bras, quelques-uns en fleurs
        const cs = rng.range(0.8, 1.35);
        this.parts[h.i].solid.push({ t: 'cactus', x: p.x, y, z: p.z, s: cs, ry: rng.range(0, 6.28), v: rng.int(0, 2), fl: rng.chance(0.3) });
        this._cyl(h, p.x, p.z, 0.4 * cs, y - 1, y + 3.4 * cs);
        continue;
      }
      if (h.biome === 'lagon' || h.biome === 'oasis' || h.biome === 'kasbah' || (h.biome === 'jungle' && rng.chance(0.2))) {
        this.parts[h.i].solid.push({ t: 'palm', x: p.x, y, z: p.z, s: rng.range(0.85, 1.3), ry: rng.range(0, 6.28) });
        this._cyl(h, p.x, p.z, 0.35, y - 1, y + 4.5);
        continue;
      }
      this.parts[h.i].solid.push({ t: 'tree', x: p.x, y, z: p.z, s, c1: rng.pick(B.leaf), c2: rng.pick(B.leaf), trunk: B.trunk, v: rng.int(0, 2), ry: rng.range(0, 6.28) });
      this._cyl(h, p.x, p.z, 0.35 * s, y - 1, y + 3.2 * s);
    }
    // Rochers
    const nr = rng.int(B.rocks[0], B.rocks[1]);
    for (let k = 0; k < nr; k++) {
      const s = rng.range(0.8, 2.2); const p = spot(s); if (!p) continue; occ.push({ x: p.x, z: p.z, r: s });
      const y = this.lowH(p.x, p.z, s * 0.6);
      this.parts[h.i].solid.push({ t: 'rock', x: p.x, y, z: p.z, s, c: B.rock, ry: rng.range(0, 6.28) });
      this._cyl(h, p.x, p.z, 0.85 * s, y - 1, y + 1.05 * s);
    }
    // Cristaux
    const ncr = rng.int(B.crystals[0], B.crystals[1]);
    for (let k = 0; k < ncr; k++) {
      const s = rng.range(0.7, 1.8); const p = spot(s); if (!p) continue; occ.push({ x: p.x, z: p.z, r: s });
      const y = this.lowH(p.x, p.z, s * 0.4);
      this.parts[h.i].glow.push({ t: 'crystal', x: p.x, y, z: p.z, s, c: rng.pick(B.crystal), n: rng.int(3, 5), seed: rng.int(0, 99999) });
      this._cyl(h, p.x, p.z, 0.6 * s, y - 1, y + 3 * s);
    }
    // Véhicules : voitures sur le plat, hélicoptère de temps en temps
    if (!this.arena && ['verdance', 'ruines', 'cite', 'braise', 'jungle', 'cristaux', 'toundra', 'village', 'glacier', 'dunes', 'salines', 'kasbah', 'oasis', 'canyon', 'sapins', 'sources'].includes(h.biome) && rng.chance(this.map === 'givre' ? 0.6 : 0.45)) {
      const p = spot(3.2, 0.8); if (p) { occ.push({ x: p.x, z: p.z, r: 3.2 }); this.vehicleSpots.push({ k: 'car', x: p.x, z: p.z, ry: rng.range(0, 6.28), hex: h.i }); }
    }
    if (!this.arena && ['montagne', 'cite', 'verdance', 'braise', 'pics', 'toundra', 'canyon', 'dunes', 'salines', 'village', 'glacier'].includes(h.biome) && rng.chance(0.3)) {
      let p = null;
      for (let t = 0; t < 6 && !p; t++) { const c = spot(5, 0.7); if (c && this.hiH(c.x, c.z, 3.6) - this.lowH(c.x, c.z, 3.6) < 1.1) p = c; }
      if (p) {
        occ.push({ x: p.x, z: p.z, r: 5 });
        const y = this.hiH(p.x, p.z, 3.6) + 0.05;
        this._box(h, p.x - 3.6, this.lowH(p.x, p.z, 3.6) - 1, p.z - 3.6, p.x + 3.6, y + 0.25, p.z + 3.6, '#5a5470', { m: 'heli', o: [p.x - 3.6, y + 0.25, p.z - 3.6] });
        this.parts[h.i].glow.push({ t: 'helipad', x: p.x, y: y + 0.27, z: p.z });
        this.foot[h.i].push([p.x - 4, p.z - 4, p.x + 4, p.z + 4]);
        this.vehicleSpots.push({ k: 'heli', x: p.x, z: p.z, y: y + 0.25, ry: rng.range(0, 6.28), hex: h.i });
      }
    }
    // Butin extérieur
    const nl = rng.int(4, 7);
    for (let k = 0; k < nl; k++) { const p = spot(0.6); if (!p) continue; this.lootSpots.push({ x: p.x, y: this.terrainH(p.x, p.z) + 0.05, z: p.z, hex: h.i, inside: false }); }
    this._occ = this._occ || []; this._occ[h.i] = { occ, spot };
    this.hexOcc = this.hexOcc || []; this.hexOcc[h.i] = occ;
  }
  // Ville : rues, lampadaires, parcs, parkings avec voitures, place centrale
  _city(h, rng, occ) {
    const L = h.baseL;
    // plaques turbo sur la chaussée (aucun tirage aléatoire : la génération reste identique)
    for (const [ox, oz, ry] of [[14, 8, 0], [-14, -8, 0], [14, -28, 0], [-14, 28, 0], [0, 12.5, Math.PI / 2], [0, -12.5, Math.PI / 2], [-28, 12.5, Math.PI / 2], [28, -12.5, Math.PI / 2]]) {
      if (hexNorm(ox, oz) > 0.74) continue;
      const x = h.cx + ox, z = h.cz + oz;
      this.boostPads.push({ x, z, y: this.terrainH(x, z), ry, hex: h.i });
    }
    const lamp = (x, z) => { this.parts[h.i].solid.push({ t: 'lamp', x, y: this.terrainH(x, z), z }); this._cyl(h, x, z, 0.15, this.terrainH(x, z) - 1, this.terrainH(x, z) + 4.2); };
    for (const ox of [-14, 14]) for (let oz = -36; oz <= 36; oz += 18) { const x = h.cx + ox, z = h.cz + oz; if (hexNorm(ox, oz) < 0.85) lamp(x, z); }
    for (const oz of [-12.5, 12.5]) for (let ox = -36; ox <= 36; ox += 24) { const x = h.cx + ox, z = h.cz + oz; if (hexNorm(ox, oz) < 0.85 && Math.abs(Math.abs(ox) - 14) > 3) lamp(x, z); }
    if (h.plaza) {
      const { x, z } = h.plaza;
      this._box(h, x - 2.4, L - 1, z - 2.4, x + 2.4, L + 0.6, z + 2.4, '#d8d0ec', { m: 'pave', o: [x, L + 0.6, z] });
      this.parts[h.i].glow.push({ t: 'fountain', x, y: L + 0.6, z });
      occ.push({ x, z, r: 4 });
      this.foot[h.i].push([x - 3, z - 3, x + 3, z + 3]);
    }
    for (const pk of h.parks || []) {
      for (let k = 0; k < 5; k++) {
        const x = pk.x + rng.range(-7, 7), z = pk.z + rng.range(-7, 7), y = this.lowH(x, z, 0.6);
        this.parts[h.i].solid.push({ t: 'tree', x, y, z, s: rng.range(0.9, 1.3), c1: rng.pick(BIOMES.ville.leaf), c2: rng.pick(BIOMES.ville.leaf), trunk: BIOMES.ville.trunk, v: rng.int(0, 2), ry: rng.range(0, 6.28) });
        this._cyl(h, x, z, 0.4, y - 1, y + 4);
      }
      occ.push({ x: pk.x, z: pk.z, r: 9 });
    }
    for (const lt of h.lots || []) {
      this.foot[h.i].push([lt.x - 8, lt.z - 7, lt.x + 8, lt.z + 7]);
      for (let k = 0; k < 2; k++) this.vehicleSpots.push({ k: 'car', x: lt.x + (k ? 3.2 : -3.2), z: lt.z + rng.range(-2, 2), ry: rng.chance(0.5) ? 0 : Math.PI, hex: h.i });
      occ.push({ x: lt.x, z: lt.z, r: 8 });
    }
  }
  // Lagon : palmiers sur les îlots, pontons et bateaux
  _lagoon(h, rng, occ) {
    const p = this.ponds.find((o) => o.hex === h.i && o.big); if (!p) return;
    for (const it of p.islets) {
      for (let k = rng.int(1, 3); k > 0; k--) {
        const x = it.x + rng.range(-1.5, 1.5), z = it.z + rng.range(-1.5, 1.5), y = this.lowH(x, z, 0.5);
        this.parts[h.i].solid.push({ t: 'palm', x, y, z, s: rng.range(0.8, 1.2), ry: rng.range(0, 6.28) });
        this._cyl(h, x, z, 0.35, y - 1, y + 4.5);
      }
      this.lootSpots.push({ x: it.x, y: this.terrainH(it.x, it.z) + 0.05, z: it.z, hex: h.i, inside: false });
    }
    const nd = rng.int(2, 3);
    for (let k = 0; k < nd; k++) {
      const a = rng.range(0, Math.PI * 2), sx = p.x + Math.cos(a) * p.r * 1.02, sz = p.z + Math.sin(a) * p.r * 1.02;
      const ex = p.x + Math.cos(a) * p.r * 0.8, ez = p.z + Math.sin(a) * p.r * 0.8, y = p.y + 0.35;
      // ponton : planches le long du rayon (boîtes de 1,8 m de large)
      const n = 6;
      for (let j = 0; j < n; j++) {
        const t0 = j / n, x = sx + (ex - sx) * (t0 + 0.5 / n), z = sz + (ez - sz) * (t0 + 0.5 / n);
        this._box(h, x - 0.9, y - 0.25, z - 0.9, x + 0.9, y, z + 0.9, '#a77b57', { m: 'deck', o: [sx, y, sz] });
      }
      this.vehicleSpots.push({ k: 'boat', x: p.x + Math.cos(a + 0.12) * p.r * 0.66, z: p.z + Math.sin(a + 0.12) * p.r * 0.66, ry: -a, hex: h.i });
    }
  }
  _landmark(h, occ) {
    const x = h.cx, z = h.cz, y = this.terrainH(x, z);
    occ.push({ x, z, r: 9 });
    this.foot[h.i].push([x - 6.5, z - 6.5, x + 6.5, z + 6.5]);
    // socle hexagonal
    const sand = this.map === 'dunes', ice = this.map === 'givre';
    this._box(h, x - 6, y - 2, z - 6, x + 6, y + 0.6, z + 6, sand ? '#d8b07c' : ice ? '#b8c4dc' : '#b9afd3', { m: 'pave', o: [x, y + 0.6, z] });
    this._box(h, x - 3.5, y + 0.6, z - 3.5, x + 3.5, y + 1.2, z + 3.5, sand ? '#ecd0a0' : ice ? '#dce6f4' : '#d8d0ec', { m: 'pave', o: [x, y + 1.2, z] });
    this.parts[h.i].glow.push({ t: 'crystal', x, y: y + 1.2, z, s: 5.5, c: this.M.prism, n: 5, seed: 4242, big: true });
    this._cyl(h, x, z, 2.6, y, y + 32);
  }

  // ry : 0 / ±π/2 / π (ouverture vers -z avant rotation). sx,sz : centre de dispersion du butin
  _crate(h, x, y, z, ry = 0, sx, sz) {
    const id = this.crates.length;
    const c = { id, x, y, z, hex: h.i, ry };
    if (sx != null) { c.sx = sx; c.sz = sz; c.tight = 1; }
    this.crates.push(c);
    const side = Math.abs(Math.sin(ry)) > 0.5, hx = side ? 0.45 : 0.7, hz = side ? 0.7 : 0.45;
    this._addCol({ type: 'box', minX: x - hx, minY: y - 0.5, minZ: z - hz, maxX: x + hx, maxY: y + 0.9, maxZ: z + hz, hex: h.i });
  }
  _prop(h, m, x, y, z, ry, s, col, flat, tint) {
    const part = { t: 'prop', m, x, y, z, ry, s };
    if (tint) part.tint = tint;
    if (!flat) { const n = this.normalAt(x, z); if (n.y < 0.995) part.n = n; }
    this.parts[h.i].solid.push(part);
    if (!col) return;
    if (col.r) this._cyl(h, x, z, col.r, y - 0.5, y + col.h);
    else {
      const c = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry));
      const hx = col.w / 2 * c + col.d / 2 * sn, hz = col.w / 2 * sn + col.d / 2 * c;
      this._addCol({ type: 'box', minX: x - hx, minY: y - 0.5, minZ: z - hz, maxX: x + hx, maxY: y + col.h, maxZ: z + hz, hex: h.i });
    }
  }
  // Accessoires de décor par biome (avec collisions)
  _props(h, rng, B, spot, occ) {
    const put = (r, fn) => { const p = spot(r); if (!p) return null; occ.push({ x: p.x, z: p.z, r }); fn(p.x, this.lowH(p.x, p.z, Math.min(r, 1.5) * 0.6) + 0.02, p.z); return p; };
    const barrels = (n) => { for (let k = 0; k < n; k++) put(1.4, (x, y, z) => {
      if (rng.chance(0.5)) this._prop(h, 'barrels', x, y, z, rng.range(0, 6.28), 3.2, { r: 1.0, h: 1.2 });
      else this._prop(h, 'barrel', x, y, z, rng.range(0, 6.28), 4.4, { r: 0.5, h: 1.15 });
    }); };
    const fences = (n) => { for (let k = 0; k < n; k++) {
      const ry = rng.range(0, Math.PI), len = rng.int(2, 4), sl = 3;
      put(len * sl / 2 + 0.6, (x, y, z) => {
        const dx = Math.cos(ry), dz = -Math.sin(ry);
        for (let i = 0; i < len; i++) {
          if (rng.chance(0.15)) continue;
          const o = (i - (len - 1) / 2) * sl, px = x + dx * o, pz = z + dz * o;
          this._prop(h, 'fence', px, this.terrainH(px, pz), pz, ry, 3, { w: 3, d: 0.3, h: 1.1 });
        }
      });
    } };
    // gros rochers teintés selon le biome
    const boulders = (n, a, b) => { for (let k = n; k > 0; k--) put(3.6, (x, y, z) => { const sc = rng.range(a, b); this._prop(h, 'rock_large', x, y - 0.4, z, rng.range(0, 6.28), sc, { w: 0.74 * sc, d: 0.98 * sc, h: 0.26 * sc - 0.4 }, false, B.rock); }); };
    const snowmen = (n) => { for (let k = n; k > 0; k--) put(0.9, (x, y, z) => { this.parts[h.i].solid.push({ t: 'snowman', x, y, z, ry: rng.range(0, 6.28), s: rng.range(0.9, 1.2) }); this._cyl(h, x, z, 0.55, y - 1, y + 1.9); }); };
    switch (h.biome) {
      case 'verdance': fences(rng.int(1, 2)); barrels(rng.int(0, 2)); break;
      case 'cite': barrels(rng.int(1, 3)); fences(rng.int(0, 1));
        for (let k = rng.int(1, 2); k > 0; k--) put(1.6, (x, y, z) => this._prop(h, 'generator', x, y, z, rng.range(0, 6.28), 2.6, { w: 1.9, d: 1.4, h: 1.1 }));
        break;
      case 'ruines': {
        // colonnade en ruine
        const n = rng.int(4, 6), R = rng.range(4.5, 6);
        put(R + 1.2, (x, y, z) => {
          const a0 = rng.range(0, 6.28);
          for (let i = 0; i < n; i++) {
            const a = a0 + i / n * Math.PI * 2, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R, py = this.terrainH(px, pz);
            const broken = rng.chance(0.45);
            this._prop(h, broken ? 'column_broken' : 'column', px, py - 0.1, pz, rng.range(0, 6.28), 4, { r: 0.55, h: broken ? 2.8 : 4 });
          }
        });
        barrels(rng.int(0, 1));
        for (let k = rng.int(2, 4); k > 0; k--) put(1.2, (x, y, z) => { this.parts[h.i].solid.push({ t: 'palm', x, y, z, s: rng.range(0.85, 1.25), ry: rng.range(0, 6.28) }); this._cyl(h, x, z, 0.35, y - 1, y + 4.5); });
        break;
      }
      case 'cristaux':
        for (let k = rng.int(1, 2); k > 0; k--) put(1.4, (x, y, z) => { this._prop(h, 'obelisk', x, y - 0.1, z, rng.range(0, 6.28), 5, { r: 0.75, h: 4.4 }); this.parts[h.i].glow.push({ t: 'orb', x, y: y + 5.2, z, c: rng.pick(B.crystal) }); });
        put(3, (x, y, z) => this._prop(h, 'rock_large', x, y - 0.3, z, rng.range(0, 6.28), 5, { w: 3.6, d: 4.8, h: 1.1 }));
        break;
      case 'braise':
        for (let k = rng.int(2, 3); k > 0; k--) put(3.6, (x, y, z) => { const sc = rng.range(5, 6.5); this._prop(h, 'rock_large', x, y - 0.3, z, rng.range(0, 6.28), sc, { w: 0.74 * sc, d: 0.98 * sc, h: 0.26 * sc - 0.3 }); });
        if (rng.chance(0.6)) put(1.4, (x, y, z) => { this._prop(h, 'obelisk', x, y - 0.1, z, rng.range(0, 6.28), 5, { r: 0.75, h: 4.4 }); this.parts[h.i].glow.push({ t: 'orb', x, y: y + 5.2, z, c: '#ffb35a' }); });
        barrels(rng.int(0, 2));
        break;
      case 'montagne':
        for (let k = rng.int(2, 3); k > 0; k--) put(3.6, (x, y, z) => { const sc = rng.range(5, 7); this._prop(h, 'rock_large', x, y - 0.4, z, rng.range(0, 6.28), sc, { w: 0.74 * sc, d: 0.98 * sc, h: 0.26 * sc - 0.4 }); });
        fences(rng.int(0, 1)); barrels(rng.int(0, 1));
        for (let k = rng.int(1, 3); k > 0; k--) put(1.2, (x, y, z) => this._prop(h, 'log', x, y, z, rng.range(0, 6.28), 2.3, { w: 2.3, d: 1.0, h: 0.9 }));
        break;
      case 'jungle': {
        // vestiges de temple envahis par la végétation
        const n = rng.int(5, 8), R = rng.range(5, 7);
        put(R + 1.2, (x, y, z) => {
          const a0 = rng.range(0, 6.28);
          for (let i = 0; i < n; i++) {
            const a = a0 + i / n * Math.PI * 2, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R, py = this.lowH(px, pz, 0.5);
            const broken = rng.chance(0.6);
            this._prop(h, broken ? 'column_broken' : 'column', px, py - 0.1, pz, rng.range(0, 6.28), 4, { r: 0.55, h: broken ? 2.8 : 4 }, true);
          }
        });
        for (let k = rng.int(3, 5); k > 0; k--) put(1.2, (x, y, z) => this._prop(h, 'log', x, y, z, rng.range(0, 6.28), 2.5, { w: 2.5, d: 1.0, h: 0.9 }));
        for (let k = rng.int(2, 4); k > 0; k--) put(0.8, (x, y, z) => this._prop(h, 'stump', x, y, z, rng.range(0, 6.28), 2.2, { r: 0.45, h: 0.6 }));
        break;
      }
      case 'lagon':
        barrels(rng.int(1, 3));
        for (let k = rng.int(1, 2); k > 0; k--) put(2.6, (x, y, z) => this._prop(h, 'tent', x, y, z, rng.range(0, 6.28), 4.5, { w: 3.8, d: 2.8, h: 2.4 }));
        break;
      case 'ville':
        barrels(rng.int(1, 2));
        for (let k = rng.int(1, 3); k > 0; k--) put(1.6, (x, y, z) => this._prop(h, 'generator', x, y, z, rng.range(0, 6.28), 2.6, { w: 1.9, d: 1.4, h: 1.1 }));
        break;
      case 'toundra':
        fences(rng.int(1, 2)); barrels(rng.int(0, 2)); boulders(rng.int(1, 2), 5, 6.5);
        for (let k = rng.int(1, 2); k > 0; k--) put(1.2, (x, y, z) => this._prop(h, 'log', x, y, z, rng.range(0, 6.28), 2.3, { w: 2.3, d: 1.0, h: 0.9 }));
        snowmen(rng.int(1, 2));
        break;
      case 'sapins':
        boulders(rng.int(1, 2), 5, 6.5); snowmen(rng.int(0, 1));
        for (let k = rng.int(3, 5); k > 0; k--) put(1.2, (x, y, z) => this._prop(h, 'log', x, y, z, rng.range(0, 6.28), 2.4, { w: 2.4, d: 1.0, h: 0.9 }));
        for (let k = rng.int(2, 4); k > 0; k--) put(0.8, (x, y, z) => this._prop(h, 'stump', x, y, z, rng.range(0, 6.28), 2.2, { r: 0.45, h: 0.6 }));
        break;
      case 'pics':
        boulders(rng.int(2, 4), 5, 7.5);
        for (let k = rng.int(1, 2); k > 0; k--) put(1.2, (x, y, z) => this._prop(h, 'log', x, y, z, rng.range(0, 6.28), 2.3, { w: 2.3, d: 1.0, h: 0.9 }));
        break;
      case 'glacier':
        for (let k = rng.int(2, 3); k > 0; k--) put(3, (x, y, z) => { this.parts[h.i].solid.push({ t: 'igloo', x, y, z, ry: rng.range(0, 6.28) }); this._cyl(h, x, z, 2.3, y - 1, y + 2.2); });
        snowmen(rng.int(0, 2)); barrels(rng.int(0, 1));
        break;
      case 'village':
        barrels(rng.int(1, 3)); fences(rng.int(0, 2)); snowmen(rng.int(2, 3));
        for (let k = rng.int(3, 5); k > 0; k--) put(0.6, (x, y, z) => { this.parts[h.i].solid.push({ t: 'lamp', x, y: this.terrainH(x, z), z }); this._cyl(h, x, z, 0.15, y - 1, y + 4.2); });
        for (let k = rng.int(1, 2); k > 0; k--) put(2.6, (x, y, z) => this._prop(h, 'tent', x, y, z, rng.range(0, 6.28), 4.5, { w: 3.8, d: 2.8, h: 2.4 }));
        break;
      case 'sources':
        boulders(rng.int(2, 3), 4.5, 6.5); barrels(rng.int(0, 1));
        for (let k = rng.int(1, 2); k > 0; k--) put(1.2, (x, y, z) => this._prop(h, 'log', x, y, z, rng.range(0, 6.28), 2.3, { w: 2.3, d: 1.0, h: 0.9 }));
        break;
      case 'dunes':
        boulders(rng.int(1, 2), 5, 7);
        if (rng.chance(0.6)) put(1.4, (x, y, z) => { this._prop(h, 'obelisk', x, y - 0.1, z, rng.range(0, 6.28), 5, { r: 0.75, h: 4.4 }, false, B.rock); this.parts[h.i].glow.push({ t: 'orb', x, y: y + 5.2, z, c: '#ffd27a' }); });
        for (let k = rng.int(0, 1); k > 0; k--) put(2.6, (x, y, z) => this._prop(h, 'tent', x, y, z, rng.range(0, 6.28), 4.5, { w: 3.8, d: 2.8, h: 2.4 }));
        barrels(rng.int(0, 1));
        break;
      case 'canyon':
        if (rng.chance(0.7)) put(9, (x, y, z) => this._arch(h, x, z, rng.range(0, Math.PI), rng.range(5.5, 7.5), B.rock));
        boulders(rng.int(2, 3), 5, 7); barrels(rng.int(0, 2));
        break;
      case 'oasis':
        barrels(rng.int(1, 2));
        for (let k = rng.int(2, 3); k > 0; k--) put(2.6, (x, y, z) => this._prop(h, 'tent', x, y, z, rng.range(0, 6.28), 4.5, { w: 3.8, d: 2.8, h: 2.4 }));
        break;
      case 'kasbah':
        // souk : étals (tentes), lanternes, tonneaux
        barrels(rng.int(1, 3));
        for (let k = rng.int(2, 4); k > 0; k--) put(2.6, (x, y, z) => this._prop(h, 'tent', x, y, z, rng.range(0, 6.28), 4.5, { w: 3.8, d: 2.8, h: 2.4 }));
        for (let k = rng.int(2, 4); k > 0; k--) put(0.6, (x, y, z) => { this.parts[h.i].solid.push({ t: 'lamp', x, y: this.terrainH(x, z), z }); this._cyl(h, x, z, 0.15, y - 1, y + 4.2); });
        break;
      case 'salines':
        boulders(rng.int(1, 3), 4, 6);
        for (let k = rng.int(1, 2); k > 0; k--) put(1.4, (x, y, z) => { this._prop(h, 'obelisk', x, y - 0.1, z, rng.range(0, 6.28), 5, { r: 0.75, h: 4.4 }, false, '#e8dccc'); this.parts[h.i].glow.push({ t: 'orb', x, y: y + 5.2, z, c: '#ffc6dc' }); });
        break;
      case 'volcan':
        for (let k = rng.int(3, 5); k > 0; k--) put(3.6, (x, y, z) => { const sc = rng.range(5, 7.5); this._prop(h, 'rock_large', x, y - 0.4, z, rng.range(0, 6.28), sc, { w: 0.74 * sc, d: 0.98 * sc, h: 0.26 * sc - 0.4 }); });
        for (let k = rng.int(1, 2); k > 0; k--) put(1.4, (x, y, z) => { this._prop(h, 'obelisk', x, y - 0.1, z, rng.range(0, 6.28), 5, { r: 0.75, h: 4.4 }); this.parts[h.i].glow.push({ t: 'orb', x, y: y + 5.2, z, c: '#ff7a3a' }); });
        barrels(rng.int(0, 1));
        break;
    }
  }
  // Campement autour d'une capsule extérieure : tente, feu de camp, rondins
  _camp(h, rng, x, z, free, occ) {
    const a = rng.range(0, Math.PI * 2);
    const tx = x + Math.cos(a) * 4.2, tz = z + Math.sin(a) * 4.2;
    if (free(tx, tz, 2.4)) {
      const ty = this.terrainH(tx, tz);
      this._prop(h, 'tent', tx, ty, tz, Math.atan2(x - tx, z - tz), 4.5, { w: 3.8, d: 2.8, h: 2.4 });
      occ.push({ x: tx, z: tz, r: 2.4 });
    }
    const b = a + rng.range(1.8, 2.6), fx = x + Math.cos(b) * 3.2, fz = z + Math.sin(b) * 3.2;
    if (!free(fx, fz, 1.6)) return;
    const fy = this.terrainH(fx, fz);
    this._prop(h, 'campfire', fx, fy, fz, rng.range(0, 6.28), 2.6, null);
    this.parts[h.i].glow.push({ t: 'fire', x: fx, y: fy, z: fz });
    occ.push({ x: fx, z: fz, r: 1.6 });
    const nl = rng.int(1, 2);
    for (let k = 0; k < nl; k++) {
      const c = b + Math.PI + (k ? 1.3 : -0.2) + rng.range(-0.2, 0.2);
      const lx = fx + Math.cos(c) * 2.1, lz = fz + Math.sin(c) * 2.1;
      if (!free(lx, lz, 1)) continue;
      this._prop(h, 'log', lx, this.terrainH(lx, lz), lz, -c - Math.PI / 2, 2.3, { w: 2.3, d: 1.0, h: 0.9 });
      occ.push({ x: lx, z: lz, r: 1 });
    }
  }

  // Arche de grès (canyon) : deux piliers et un arc, on passe dessous
  _arch(h, x, z, ry, R, color) {
    const dx = Math.cos(ry), dz = -Math.sin(ry), y = this.lowH(x, z, R);
    this.parts[h.i].solid.push({ t: 'arch', x, y, z, ry, R, c: color });
    for (const sg of [-1, 1]) { const px = x + dx * R * sg, pz = z + dz * R * sg; this._cyl(h, px, pz, 1.5, y - 2, y + R * 0.8); }
    // sommet de l'arc : boîte praticable (on peut monter dessus au grappin)
    const top = y + R + 0.2, hw = Math.abs(dx) * 2 + Math.abs(dz) * 1.1, hd = Math.abs(dz) * 2 + Math.abs(dx) * 1.1;
    this._addCol({ type: 'box', minX: x - hw, minY: top - 0.4, minZ: z - hd, maxX: x + hw, maxY: top + 1.2, maxZ: z + hd, hex: h.i });
    this.foot[h.i].push([x - 1.6, z - 1.6, x + 1.6, z + 1.6]);
  }
  _building(h, rng, cx, cz, w, d, floors, ruin, style = '') {
    const H = 3.6, t = 0.35;
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    let hi = -1e9, lo = 1e9;
    for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) {
      const y = this.terrainH(cx + a * (w / 2 + 1.5), cz + b * (d / 2 + 1.5)); if (y > hi) hi = y; if (y < lo) lo = y;
    }
    const base = hi + 0.2;
    const wall = style === 'hlm' ? rng.pick(HLM_WALLS) : style === 'temple' ? rng.pick(['#9fb59a', '#a8b08e', '#8fa894']) : style === 'cabin' ? rng.pick(['#c79a6e', '#b88a62', '#d4a878'])
      : style === 'chalet' ? rng.pick(['#a8744e', '#9a6a48', '#b8845a', '#8e5f42']) : style === 'adobe' ? rng.pick(['#e2b47e', '#d8a472', '#ecc492', '#d49c6a']) : rng.pick(WALLS);
    const roof = style === 'hlm' ? '#8a849c' : style === 'cabin' ? rng.pick(['#5cc8c0', '#e0b86a', '#ff7d8f']) : style === 'chalet' ? rng.pick(['#7a3a3a', '#3f5a4a', '#4a4a5e', '#5a3a2e'])
      : style === 'adobe' ? rng.pick(['#c88a58', '#b87a4c', '#d49a64']) : rng.pick(ROOFS);
    // habillage (matériaux texturés) : choisi par hachage, la génération aléatoire reste identique
    const hv = (k) => hash01(cx, cz, k);
    const set = style === 'hlm' ? 'hlm' : style === 'temple' ? 'stone' : style === 'cabin' || style === 'chalet' ? 'wood' : style === 'adobe' ? 'plaster' : ruin ? (hv(1) < 0.5 ? 'stone' : 'brick') : hv(1) < 0.42 ? 'brick' : 'plaster';
    const o = [x0, base, z0];
    const WV = { m: set, o, bc: [cx, cz] };
    const shutters = !ruin && (style === '' || style === 'cabin' || style === 'chalet') && hv(2) < 0.75;
    const trimC = style === 'temple' ? '#b4b8a6' : style === 'cabin' ? roof : style === 'chalet' ? '#f2ead8' : style === 'adobe' ? '#c08a58' : style === 'hlm' ? '#ece8f0' : set === 'brick' ? '#e6e0d6' : '#f4efe6';
    this._box(h, x0 - 0.4, lo - 3, z0 - 0.4, x1 + 0.4, base, z1 + 0.4, ruin ? '#a99ab8' : style === 'hlm' ? '#77718c' : '#8f84a8', { m: 'found', o });
    const doorSide = rng.int(0, 3);
    const stairSide = (f) => (doorSide + f) % 4;
    const doors = new Set();
    this.foot[h.i].push([x0 - 1.7, z0 - 1.7, x1 + 1.7, z1 + 1.7]);
    for (let f = 0; f < floors; f++) {
      const yb = base + f * H;
      for (let s = 0; s < 4; s++) {
        const len = s % 2 === 0 ? w : d;
        const ops = [];
        if (f === 0 && (s === doorSide || (floors < 3 && s === (doorSide + 2) % 4 && rng.chance(0.5)))) { ops.push({ c: len * rng.range(0.35, 0.65), w: style === 'hlm' ? 2.4 : 1.8, y0: 0, y1: 2.6 }); doors.add(s); }
        if (f > 0 && s === stairSide(f)) ops.push({ c: len - 1.6, w: 1.8, y0: 0, y1: 2.6 });
        const nw = Math.floor(len / 4.5);
        for (let k = 0; k < nw; k++) {
          const c = (k + 0.5) * len / nw;
          if (ops.some((o) => Math.abs(o.c - c) < 2.2)) continue;
          if (rng.chance(ruin ? 0.5 : 0.75)) ops.push({ c, w: 1.3, y0: 1.1, y1: 2.3 });
        }
        let topH = H;
        if (ruin) { if (rng.chance(0.18)) continue; topH = rng.chance(0.35) ? rng.range(1.0, 2.0) : rng.range(2.4, H); }
        this._wall(h, s, x0, x1, z0, z1, len, t, yb, yb + topH, ops, wall, WV);
        if (!ruin) this._trims(h, s, x0, x1, z0, z1, t, len, yb, ops, style, trimC, roof, o, shutters && !(f + 1 < floors && stairSide(f + 1) === s));
        // HLM : balcons sous les fenêtres des étages (décor)
        let hasStair = false; for (let k = 1; k < floors; k++) if (stairSide(k) === s) hasStair = true;
        if (style === 'hlm' && f > 0 && !hasStair) {
          for (const o of ops) {
            if (o.w > 1.5 || rng.chance(0.4)) continue;
            const b = this._segBox(s, x0, x1, z0, z1, t, o.c - 0.9, o.c + 0.9, yb, yb + 0.12);
            const nx = s === 1 ? 1 : s === 3 ? -1 : 0, nz = s === 0 ? -1 : s === 2 ? 1 : 0;
            const ox = nx * 0.75, oz = nz * 0.75;
            const bx0 = Math.min(b[0], b[0] + ox), bx1 = Math.max(b[3], b[3] + ox), bz0 = Math.min(b[2], b[2] + oz), bz1 = Math.max(b[5], b[5] + oz);
            this._box(h, bx0, yb - 0.1, bz0, bx1, yb + 0.08, bz1, '#cfc8dc', { noCol: true, m: 'trim', o });
            const rx0 = nx > 0 ? bx1 - 0.08 : nx < 0 ? bx0 : bx0, rx1 = nx > 0 ? bx1 : nx < 0 ? bx0 + 0.08 : bx1;
            const rz0 = nz > 0 ? bz1 - 0.08 : nz < 0 ? bz0 : bz0, rz1 = nz > 0 ? bz1 : nz < 0 ? bz0 + 0.08 : bz1;
            this._box(h, rx0, yb + 0.08, rz0, rx1, yb + 0.95, rz1, rng.pick(ROOFS), { noCol: true, m: 'metal', o });
          }
        }
      }
      if (f > 0) {
        this._box(h, x0 + t, yb - 0.3, z0 + t, x1 - t, yb, z1 - t, '#cbbfd9', { m: style === 'hlm' ? 'floorT' : style === 'temple' ? 'floorS' : 'floor', o });
        this._stairs(h, stairSide(f), x0, x1, z0, z1, stairSide(f) % 2 === 0 ? w : d, base, base + (f - 1) * H, yb, wall, { m: set, o });
        // bandeau d'étage sur la façade
        if (!ruin) for (let s = 0; s < 4; s++) {
          const len = s % 2 === 0 ? w : d;
          const b = this._extBox(s, x0, x1, z0, z1, t, -0.12, len + 0.12, yb - 0.26, yb, 0.1, 0.02);
          this._box(h, b[0], b[1], b[2], b[3], b[4], b[5], trimC, { noCol: true, m: style === 'temple' ? 'stone' : style === 'cabin' ? 'wood' : 'trim', o });
        }
      }
      // capsule contre un mur intérieur (jamais devant une porte ni l'accès à l'escalier)
      const blocked = [];
      if (rng.chance(f === 0 ? 0.55 : 0.35)) {
        const sides = [0, 1, 2, 3].filter((s) => (f === 0 ? !doors.has(s) : s !== stairSide(f)));
        const s = rng.pick(sides), len = s % 2 === 0 ? w : d;
        const c = Math.max(1.3, Math.min(len - 1.3, len * (rng.chance(0.5) ? 0.24 : 0.76)));
        const o = t + 0.5;
        let x, z, ry, nx = 0, nz = 0;
        if (s === 0) { x = x0 + c; z = z0 + o; ry = Math.PI; nz = 1; }
        else if (s === 1) { x = x1 - o; z = z0 + c; ry = Math.PI / 2; nx = -1; }
        else if (s === 2) { x = x1 - c; z = z1 - o; ry = 0; nz = -1; }
        else { x = x0 + o; z = z1 - c; ry = -Math.PI / 2; nx = 1; }
        this._crate(h, x, yb, z, ry, x + nx * 1.5, z + nz * 1.5);
        blocked.push([x, z]);
      }
      // tonneau dans un coin du rez-de-chaussée
      if (f === 0 && rng.chance(0.35)) {
        const cx2 = rng.chance(0.5) ? x0 + t + 0.6 : x1 - t - 0.6, cz2 = rng.chance(0.5) ? z0 + t + 0.6 : z1 - t - 0.6;
        if (!blocked.some(([bx, bz]) => Math.hypot(bx - cx2, bz - cz2) < 1.8)) { this._prop(h, 'barrel', cx2, yb, cz2, rng.range(0, 6.28), 4.4, { r: 0.45, h: 1.15 }, true); blocked.push([cx2, cz2]); }
      }
      const nl = rng.int(1, 2);
      for (let k = 0; k < nl; k++) {
        let lx = 0, lz = 0;
        for (let tr = 0; tr < 6; tr++) {
          lx = rng.range(x0 + 1.3, x1 - 1.3); lz = rng.range(z0 + 1.3, z1 - 1.3);
          if (!blocked.some(([bx, bz]) => Math.hypot(bx - lx, bz - lz) < 1.5)) break;
        }
        this.lootSpots.push({ x: lx, y: yb + 0.05, z: lz, hex: h.i, inside: true });
      }
    }
    if (!ruin && style === 'adobe') {
      // toit-terrasse à parapet et poutres de bois qui dépassent (vigas)
      const ry = base + floors * H;
      this._box(h, x0 - 0.15, ry, z0 - 0.15, x1 + 0.15, ry + 0.3, z1 + 0.15, roof, { m: 'flat', o });
      for (const [a0, b0, a1, b1] of [[x0 - 0.15, z0 - 0.15, x1 + 0.15, z0 + 0.2], [x0 - 0.15, z1 - 0.2, x1 + 0.15, z1 + 0.15], [x0 - 0.15, z0 + 0.2, x0 + 0.2, z1 - 0.2], [x1 - 0.2, z0 + 0.2, x1 + 0.15, z1 - 0.2]])
        this._box(h, a0, ry + 0.3, b0, a1, ry + 1.0, b1, wall, { m: set, o });
      for (let k = 0; k * 1.6 < w - 0.8; k++) for (const zz of [z0, z1]) {
        const vx = x0 + 0.8 + k * 1.6, s0 = zz === z0 ? -0.55 : 0.05;
        this._box(h, vx - 0.11, ry - 0.42, zz + s0, vx + 0.11, ry - 0.2, zz + s0 + 0.5, '#6e4a32', { noCol: true, m: 'wood', o });
      }
      if (floors > 1 && hv(6) < 0.5) {
        // petite tour de guet sur le toit
        const tx = hv(7) < 0.5 ? x0 + 1.6 : x1 - 1.6, tz = hv(8) < 0.5 ? z0 + 1.6 : z1 - 1.6;
        this._box(h, tx - 1.1, ry + 0.3, tz - 1.1, tx + 1.1, ry + 2.6, tz + 1.1, wall, { m: set, o });
        this._box(h, tx - 1.3, ry + 2.6, tz - 1.3, tx + 1.3, ry + 2.85, tz + 1.3, trimC, { noCol: true, m: 'trim', o });
      }
    } else if (!ruin && style === 'hlm') {
      const ry = base + floors * H;
      this._box(h, x0 - 0.3, ry, z0 - 0.3, x1 + 0.3, ry + 0.5, z1 + 0.3, roof, { m: 'flat', o });
      this._box(h, cx - 1.2, ry + 0.5, cz - 1.2, cx + 1.2, ry + 2.1, cz + 1.2, '#a8a2bc', { noCol: true, m: 'hlm', o });
      this._box(h, x0 + 1, ry + 0.5, z0 + 1, x0 + 2.4, ry + 1.3, z0 + 2, '#c8c2d8', { noCol: true, m: 'metal', o });
    } else if (!ruin) {
      const ry = base + floors * H;
      this._box(h, x0 - 0.5, ry, z0 - 0.5, x1 + 0.5, ry + 0.4, z1 + 0.5, roof, { m: 'roof', o });
      this._box(h, x0 - 0.5, ry + 0.4, z0 - 0.5, x1 + 0.5, ry + 0.9, z0, roof, { m: 'roof', o });
      this._box(h, x0 - 0.5, ry + 0.4, z1, x1 + 0.5, ry + 0.9, z1 + 0.5, roof, { m: 'roof', o });
      if (style === 'chalet') {
        // neige sur le toit, et rebords qui débordent
        this._box(h, x0 - 0.45, ry + 0.4, z0, x1 + 0.45, ry + 0.62, z1, '#f2f6ff', { noCol: true, m: 'snow', o });
        this._box(h, x0 - 0.6, ry + 0.9, z0 - 0.6, x1 + 0.6, ry + 1.12, z0 + 0.05, '#f2f6ff', { noCol: true, m: 'snow', o });
        this._box(h, x0 - 0.6, ry + 0.9, z1 - 0.05, x1 + 0.6, ry + 1.12, z1 + 0.6, '#f2f6ff', { noCol: true, m: 'snow', o });
      }
      // cheminée en briques
      if (style === '' && hv(3) < 0.55) {
        const chx = hv(4) < 0.5 ? x0 + 1.4 : x1 - 2.2, chz = hv(5) < 0.5 ? z0 + 1.4 : z1 - 2.2;
        this._box(h, chx, ry + 0.4, chz, chx + 0.8, ry + 2.0, chz + 0.8, '#e2c4b6', { m: 'brick', o });
        this._box(h, chx - 0.08, ry + 2.0, chz - 0.08, chx + 0.88, ry + 2.14, chz + 0.88, '#e6e0d6', { noCol: true, m: 'trim', o });
      }
    }
  }

  _segBox(s, x0, x1, z0, z1, t, a0, a1, yb, yt) {
    switch (s) {
      case 0: return [x0 + a0, yb, z0, x0 + a1, yt, z0 + t];
      case 1: return [x1 - t, yb, z0 + a0, x1, yt, z0 + a1];
      case 2: return [x1 - a1, yb, z1 - t, x1 - a0, yt, z1];
      default: return [x0, yb, z1 - a1, x0 + t, yt, z1 - a0];
    }
  }
  // boîte collée sur la face extérieure du mur s : de `out` devant la façade à `inn` dans le mur
  _extBox(s, x0, x1, z0, z1, t, a0, a1, y0, y1, out, inn) {
    const b = this._segBox(s, x0, x1, z0, z1, t, a0, a1, y0, y1);
    if (s === 0) { b[2] = z0 - out; b[5] = z0 + inn; }
    else if (s === 1) { b[0] = x1 - inn; b[3] = x1 + out; }
    else if (s === 2) { b[2] = z1 - inn; b[5] = z1 + out; }
    else { b[0] = x0 - out; b[3] = x0 + inn; }
    return b;
  }
  // encadrements (linteaux, appuis, montants) et volets : décor sans collision, aucun tirage aléatoire
  _trims(h, s, x0, x1, z0, z1, t, len, yb, ops, style, tc, roof, o, shutters) {
    const V = { noCol: true, m: style === 'temple' ? 'stone' : style === 'cabin' ? 'wood' : 'trim', o };
    const SH = { noCol: true, m: 'shutter', o };
    const B = (a0, a1, y0, y1, out, inn, c = tc, v = V) => { const b = this._extBox(s, x0, x1, z0, z1, t, a0, a1, y0, y1, out, inn); this._box(h, b[0], b[1], b[2], b[3], b[4], b[5], c, v); };
    for (const op of ops) {
      const a0 = op.c - op.w / 2, a1 = op.c + op.w / 2, top = yb + op.y1;
      B(a0 - 0.14, a1 + 0.14, top - 0.04, top + 0.2, 0.07, 0.02);
      if (op.y0 > 0) {
        const bot = yb + op.y0;
        B(a0 - 0.1, a1 + 0.1, bot - 0.1, bot + 0.03, 0.1, t + 0.02);
        if (!shutters) continue;
        const sw = 0.62;
        const free = (b0, b1) => b0 > 0.25 && b1 < len - 0.25 && ops.every((q) => q === op || b1 < q.c - q.w / 2 - 0.2 || b0 > q.c + q.w / 2 + 0.2);
        if (free(a0 - 0.06 - sw, a0 - 0.06)) B(a0 - 0.06 - sw, a0 - 0.06, bot - 0.02, top - 0.02, 0.07, 0.01, roof, SH);
        if (free(a1 + 0.06, a1 + 0.06 + sw)) B(a1 + 0.06, a1 + 0.06 + sw, bot - 0.02, top - 0.02, 0.07, 0.01, roof, SH);
      } else {
        B(a0 - 0.14, a0, yb, top, 0.05, 0.02);
        B(a1, a1 + 0.14, yb, top, 0.05, 0.02);
      }
    }
  }
  _wall(h, s, x0, x1, z0, z1, len, t, yb, yt, ops, color, vis) {
    ops.sort((a, b) => a.c - b.c);
    let cur = 0;
    const seg = (a0, a1, y0, y1) => { if (a1 - a0 < 0.05 || y1 - y0 < 0.05) return; const b = this._segBox(s, x0, x1, z0, z1, t, a0, a1, y0, y1); this._box(h, b[0], b[1], b[2], b[3], b[4], b[5], color, vis); };
    for (const o of ops) {
      const o0 = Math.max(cur, o.c - o.w / 2), o1 = Math.min(len, o.c + o.w / 2);
      if (o0 > cur) seg(cur, o0, yb, yt);
      if (o.y0 > 0) seg(o0, o1, yb, Math.min(yt, yb + o.y0));
      if (yb + o.y1 < yt) seg(o0, o1, yb + o.y1, yt);
      cur = o1;
    }
    if (cur < len) seg(cur, len, yb, yt);
  }
  _stairs(h, s, x0, x1, z0, z1, len, base, yFrom, yTo, color, vis) {
    const n = 8, run = 0.8, rise = (yTo - yFrom) / n, D = 1.3;
    const end = len - 2.5, start = end - n * run;
    const sb = (a0, a1, yt) => {
      let b;
      switch (s) {
        case 0: b = [x0 + a0, base - 0.2, z0 - D, x0 + a1, yt, z0]; break;
        case 1: b = [x1, base - 0.2, z0 + a0, x1 + D, yt, z0 + a1]; break;
        case 2: b = [x1 - a1, base - 0.2, z1, x1 - a0, yt, z1 + D]; break;
        default: b = [x0 - D, base - 0.2, z1 - a1, x0, yt, z1 - a0];
      }
      this._box(h, b[0], b[1], b[2], b[3], b[4], b[5], color, vis);
    };
    for (let k = 1; k <= n; k++) sb(start + (k - 1) * run, start + k * run, yFrom + k * rise);
    sb(end, len - 0.4, yTo);
  }

  _genUpdrafts() {
    const rng = new RNG(this.seed ^ 0xa11ce);
    const cands = rng.shuffle(this.hexes.filter((h) => h.ring > 0).slice()).slice(0, this.arena ? 2 : 12);
    for (const h of cands) {
      const o = this._occ[h.i]; const p = o.spot(4, 0.7); if (!p) continue;
      o.occ.push({ x: p.x, z: p.z, r: 4 });
      this.updrafts.push({ x: p.x, z: p.z, r: 3.4, h: 75, hex: h.i });
    }
    this._occ = null;
  }

  // ---------- Effondrement ----------
  applySchedule(sc) {
    this.schedule = sc;
    for (const p of sc.phases) for (const i of p.hexes) { this.hexes[i].warnAt = p.warn; this.hexes[i].fallAt = p.fall; }
  }
  // ---------- Événements de secteur (annoncés par l'hôte, appliqués par tous au même temps de partie) ----------
  addEvent(e) { if (!this.events.some((o) => o.id === e.id)) this.events.push(e); }
  eventIn(hex, k, t = this.now) { for (const e of this.events) if (e.hex === hex && e.k === k && t >= e.t0 && t < e.t1) return e; return null; }
  // intensité d'un événement : monte puis redescend en douceur (0 → 1 → 0)
  eventK(e, t = this.now, ramp = 8) { if (t <= e.t0 || t >= e.t1) return 0; const k = Math.min(1, (t - e.t0) / ramp, (e.t1 - t) / ramp); return k * k * (3 - 2 * k); }
  // marée du lagon : 0 = normale, 1 = haute
  tideK(p) {
    if (!this.events.length) return 0;
    for (const e of this.events) if (e.k === 'tide' && e.hex === p.hex) { const k = this.eventK(e, this.now, 12); if (k > 0) return k; }
    return 0;
  }
  updateHexes(t) {
    this.now = t;
    if (this.events.length && t > 0) this.events = this.events.filter((e) => t < e.t1 + 5);
    for (const h of this.hexes) {
      if (t >= h.fallAt) {
        const d = t - h.fallAt;
        h.offsetY = -0.5 * 7 * d * d - 0.6 * d;
        h.state = h.offsetY < -380 ? 'gone' : 'fall';
      } else if (t >= h.warnAt) { h.state = 'warn'; h.offsetY = 0; }
      else { h.state = 'stable'; h.offsetY = 0; }
    }
  }
}

export function makeSchedule(world, seed, speed = 1) {
  const rng = new RNG((seed ^ 0xabcdef) >>> 0);
  const inner = world.hexes.filter((h) => h.ring <= 1);
  const fin = rng.pick(inner);
  const others = world.hexes.filter((h) => h !== fin)
    .map((h) => ({ h, d: Math.hypot(h.cx - fin.cx, h.cz - fin.cz) + rng.range(0, HEX_R * 0.9) }))
    .sort((a, b) => b.d - a.d);
  let k = 0; const phases = [];
  for (const p of COLLAPSE_PLAN) {
    phases.push({ warn: p.warn * speed, fall: p.fall * speed, hexes: others.slice(k, k + p.n).map((o) => o.h.i) });
    k += p.n;
  }
  return { final: fin.i, phases, voidStart: VOID_START * speed };
}

export function shipPath(seed) {
  const rng = new RNG((seed ^ 0x5417) >>> 0);
  const ang = rng.range(0, Math.PI * 2), off = rng.range(-110, 110);
  const dx = Math.cos(ang), dz = Math.sin(ang);
  const L = 430;
  return { x0: -dz * off - dx * L, z0: dx * off - dz * L, dx, dz, len: 2 * L, dur: 2 * L / SHIP.speed };
}
export function shipPos(path, t) {
  const d = Math.min(Math.max(t, 0) * SHIP.speed, path.len);
  return { x: path.x0 + path.dx * d, y: SHIP.y, z: path.z0 + path.dz * d, done: d >= path.len };
}
