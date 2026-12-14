// Génération procédurale de l'archipel + collisions + calendrier de La Chute
import { HEX_R, GRID_RADIUS, BIOMES, HEX_NAMES, SHIP, COLLAPSE_PLAN, VOID_START } from './config.js';
import { RNG, makeNoise, rayAABB } from './util.js';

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

export class World {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.noise = makeNoise(this.seed);
    this.hexes = []; this.hexMap = new Map();
    const rng = new RNG(this.seed ^ 0x51ed27);
    const biomeKeys = ['verdance', 'cristaux', 'ruines', 'braise', 'verdance', 'cristaux', 'ruines', 'cite', 'braise'];
    const names = rng.shuffle(HEX_NAMES.slice());
    let i = 0;
    for (let q = -GRID_RADIUS; q <= GRID_RADIUS; q++) {
      for (let r = Math.max(-GRID_RADIUS, -q - GRID_RADIUS); r <= Math.min(GRID_RADIUS, -q + GRID_RADIUS); r++) {
        const { x, z } = axialToWorld(q, r);
        const ring = (Math.abs(q) + Math.abs(r) + Math.abs(-q - r)) / 2;
        const biome = ring === 0 ? 'cite' : rng.pick(biomeKeys);
        const h = { i, q, r, cx: x, cz: z, ring, biome, name: ring === 0 ? 'Le Prisme' : names[i % names.length], offsetY: 0, state: 'stable', warnAt: Infinity, fallAt: Infinity };
        this.hexes.push(h); this.hexMap.set(q + ',' + r, h); i++;
      }
    }
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const h of this.hexes) { minX = Math.min(minX, h.cx); maxX = Math.max(maxX, h.cx); minZ = Math.min(minZ, h.cz); maxZ = Math.max(maxZ, h.cz); }
    this.bounds = { minX: minX - HEX_R - 4, maxX: maxX + HEX_R + 4, minZ: minZ - HEX_R - 4, maxZ: maxZ + HEX_R + 4 };
    this.ponds = [];
    this._genPonds();
    this._buildHeights();
    this.colliders = []; this.grid = new Map(); this._stamp = 1; this._q = [];
    this.parts = this.hexes.map(() => ({ solid: [], glow: [] }));
    this.lootSpots = []; this.crates = []; this.updrafts = [];
    this.foot = this.hexes.map(() => []); // emprises au sol (pas d'herbe)
    for (const h of this.hexes) this._genHex(h);
    this._genUpdrafts();
  }

  // ---------- Hauteurs ----------
  rawH(x, z) {
    const n = this.noise;
    let h = n.fbm(x * 0.0075, z * 0.0075, 4) * 17;
    h += n.fbm(x * 0.035 + 50, z * 0.035 - 20, 2) * 2.2;
    h += 4;
    // bassins : berge aplanie puis cuvette
    for (let i = 0; i < this.ponds.length; i++) {
      const p = this.ponds[i];
      const dx = x - p.x, dz = z - p.z, d2 = dx * dx + dz * dz, R = p.r * 1.9;
      if (d2 > R * R) continue;
      const d = Math.sqrt(d2) / p.r, bank = p.L - 0.15;
      const bottom = d < 1 ? bank - p.depth * (1 - d * d) : bank;
      let k = 1;
      if (d > 1) { const t = (1.9 - d) / 0.9; k = t * t * (3 - 2 * t); }
      h = h * (1 - k) + bottom * k;
    }
    return h;
  }
  _genPonds() {
    const rng = new RNG((this.seed ^ 0x9a7e5) >>> 0);
    const PR = { verdance: 0.9, cristaux: 0.75, ruines: 0.45, cite: 0.4, braise: 0 };
    for (const h of this.hexes) {
      const roll = rng.next(), a = rng.range(0, Math.PI * 2), dd = rng.range(0.18, 0.5), r = rng.range(6.5, 10.5), depth = rng.range(1.8, 2.6);
      if (h.ring === 0 || roll > (PR[h.biome] || 0)) continue;
      const x = h.cx + Math.cos(a) * dd * INR, z = h.cz + Math.sin(a) * dd * INR;
      const L = this.rawH(x, z);
      this.ponds.push({ x, z, r, L, depth, y: L - 0.45, hex: h.i, kind: h.biome === 'cristaux' ? 1 : 0 });
    }
  }
  // profondeur d'eau sous un point (0 si hors de l'eau)
  waterDepth(x, z, y) {
    for (const p of this.ponds) {
      const dx = x - p.x, dz = z - p.z;
      if (dx * dx + dz * dz > p.r * p.r) continue;
      const hx = this.hexes[p.hex]; if (hx.state === 'gone') return 0;
      const wy = p.y + hx.offsetY;
      return y < wy ? wy - y : 0;
    }
    return 0;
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
    const minX = c.type === 'box' ? c.minX : c.x - c.r, maxX = c.type === 'box' ? c.maxX : c.x + c.r;
    const minZ = c.type === 'box' ? c.minZ : c.z - c.r, maxZ = c.type === 'box' ? c.maxZ : c.z + c.r;
    for (let ix = Math.floor(minX / CELL); ix <= Math.floor(maxX / CELL); ix++)
      for (let iz = Math.floor(minZ / CELL); iz <= Math.floor(maxZ / CELL); iz++) {
        const k = (ix + 512) * 1024 + (iz + 512);
        let l = this.grid.get(k); if (!l) { l = []; this.grid.set(k, l); } l.push(c);
      }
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
    if (!opts || !opts.noVis) this.parts[h.i].solid.push({ t: 'box', a: [x0, y0, z0, x1, y1, z1], c: color });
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
    if (h.ring === 0) this._landmark(h, occ);
    for (const p of this.ponds) if (p.hex === h.i) occ.push({ x: p.x, z: p.z, r: p.r * 1.25 });
    // Bâtiments
    const nb = rng.int(B.buildings[0], B.buildings[1]);
    for (let k = 0; k < nb; k++) {
      const ruin = rng.chance(B.ruin);
      const floors = ruin ? 1 : (B.tall && rng.chance(0.6)) ? rng.int(2, 3) : (rng.chance(0.35) ? 2 : 1);
      const w = floors > 1 ? rng.int(10, 13) : rng.int(7, 12), d = floors > 1 ? rng.int(10, 13) : rng.int(7, 12);
      const r = Math.hypot(w, d) / 2 + 2.6;
      const p = spot(r, 0.8); if (!p) continue;
      occ.push({ x: p.x, z: p.z, r });
      this._building(h, rng, Math.round(p.x), Math.round(p.z), w, d, floors, ruin);
    }
    // Caisses
    const nc = rng.int(1, 2);
    for (let k = 0; k < nc; k++) {
      const p = spot(1.5); if (!p) continue; occ.push({ x: p.x, z: p.z, r: 1.5 });
      this._crate(h, p.x, this.terrainH(p.x, p.z), p.z, rng.range(0, 6.28));
      if (rng.chance(0.75)) this._camp(h, rng, p.x, p.z, free, occ);
    }
    this._props(h, rng, B, spot, occ);
    // Arbres
    const nt = rng.int(B.trees[0], B.trees[1]);
    for (let k = 0; k < nt; k++) {
      const p = spot(1.2); if (!p) continue; occ.push({ x: p.x, z: p.z, r: 1.2 });
      const y = this.terrainH(p.x, p.z), s = rng.range(0.8, 1.5);
      this.parts[h.i].solid.push({ t: 'tree', x: p.x, y, z: p.z, s, c1: rng.pick(B.leaf), c2: rng.pick(B.leaf), trunk: B.trunk, v: rng.int(0, 2), ry: rng.range(0, 6.28) });
      this._cyl(h, p.x, p.z, 0.35 * s, y - 1, y + 3.2 * s);
    }
    // Rochers
    const nr = rng.int(B.rocks[0], B.rocks[1]);
    for (let k = 0; k < nr; k++) {
      const s = rng.range(0.8, 2.2); const p = spot(s); if (!p) continue; occ.push({ x: p.x, z: p.z, r: s });
      const y = this.terrainH(p.x, p.z);
      this.parts[h.i].solid.push({ t: 'rock', x: p.x, y, z: p.z, s, c: B.rock, ry: rng.range(0, 6.28) });
      this._cyl(h, p.x, p.z, 0.85 * s, y - 1, y + 1.05 * s);
    }
    // Cristaux
    const ncr = rng.int(B.crystals[0], B.crystals[1]);
    for (let k = 0; k < ncr; k++) {
      const s = rng.range(0.7, 1.8); const p = spot(s); if (!p) continue; occ.push({ x: p.x, z: p.z, r: s });
      const y = this.terrainH(p.x, p.z);
      this.parts[h.i].glow.push({ t: 'crystal', x: p.x, y, z: p.z, s, c: rng.pick(B.crystal), n: rng.int(3, 5), seed: rng.int(0, 99999) });
      this._cyl(h, p.x, p.z, 0.6 * s, y - 1, y + 3 * s);
    }
    // Butin extérieur
    const nl = rng.int(4, 7);
    for (let k = 0; k < nl; k++) { const p = spot(0.6); if (!p) continue; this.lootSpots.push({ x: p.x, y: this.terrainH(p.x, p.z) + 0.05, z: p.z, hex: h.i, inside: false }); }
    this._occ = this._occ || []; this._occ[h.i] = { occ, spot };
    this.hexOcc = this.hexOcc || []; this.hexOcc[h.i] = occ;
  }

  _landmark(h, occ) {
    const x = h.cx, z = h.cz, y = this.terrainH(x, z);
    occ.push({ x, z, r: 9 });
    this.foot[h.i].push([x - 6.5, z - 6.5, x + 6.5, z + 6.5]);
    // socle hexagonal
    this._box(h, x - 6, y - 2, z - 6, x + 6, y + 0.6, z + 6, '#b9afd3');
    this._box(h, x - 3.5, y + 0.6, z - 3.5, x + 3.5, y + 1.2, z + 3.5, '#d8d0ec');
    this.parts[h.i].glow.push({ t: 'crystal', x, y: y + 1.2, z, s: 5.5, c: '#7af0ff', n: 5, seed: 4242, big: true });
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
  _prop(h, m, x, y, z, ry, s, col) {
    this.parts[h.i].solid.push({ t: 'prop', m, x, y, z, ry, s });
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
    const put = (r, fn) => { const p = spot(r); if (!p) return null; occ.push({ x: p.x, z: p.z, r }); fn(p.x, this.terrainH(p.x, p.z), p.z); return p; };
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

  _building(h, rng, cx, cz, w, d, floors, ruin) {
    const H = 3.6, t = 0.35;
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    let hi = -1e9, lo = 1e9;
    for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) {
      const y = this.terrainH(cx + a * (w / 2 + 1.5), cz + b * (d / 2 + 1.5)); if (y > hi) hi = y; if (y < lo) lo = y;
    }
    const base = hi + 0.2;
    const wall = rng.pick(WALLS), roof = rng.pick(ROOFS);
    this._box(h, x0 - 0.4, lo - 3, z0 - 0.4, x1 + 0.4, base, z1 + 0.4, ruin ? '#a99ab8' : '#8f84a8');
    const doorSide = rng.int(0, 3);
    const stairSide = (f) => (doorSide + f) % 4;
    const doors = new Set();
    this.foot[h.i].push([x0 - 1.7, z0 - 1.7, x1 + 1.7, z1 + 1.7]);
    for (let f = 0; f < floors; f++) {
      const yb = base + f * H;
      for (let s = 0; s < 4; s++) {
        const len = s % 2 === 0 ? w : d;
        const ops = [];
        if (f === 0 && (s === doorSide || (floors < 3 && s === (doorSide + 2) % 4 && rng.chance(0.5)))) { ops.push({ c: len * rng.range(0.35, 0.65), w: 1.8, y0: 0, y1: 2.6 }); doors.add(s); }
        if (f > 0 && s === stairSide(f)) ops.push({ c: len - 1.6, w: 1.8, y0: 0, y1: 2.6 });
        const nw = Math.floor(len / 4.5);
        for (let k = 0; k < nw; k++) {
          const c = (k + 0.5) * len / nw;
          if (ops.some((o) => Math.abs(o.c - c) < 2.2)) continue;
          if (rng.chance(ruin ? 0.5 : 0.75)) ops.push({ c, w: 1.3, y0: 1.1, y1: 2.3 });
        }
        let topH = H;
        if (ruin) { if (rng.chance(0.18)) continue; topH = rng.chance(0.35) ? rng.range(1.0, 2.0) : rng.range(2.4, H); }
        this._wall(h, s, x0, x1, z0, z1, len, t, yb, yb + topH, ops, wall);
      }
      if (f > 0) {
        this._box(h, x0 + t, yb - 0.3, z0 + t, x1 - t, yb, z1 - t, '#cbbfd9');
        this._stairs(h, stairSide(f), x0, x1, z0, z1, stairSide(f) % 2 === 0 ? w : d, base, base + (f - 1) * H, yb, wall);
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
        if (!blocked.some(([bx, bz]) => Math.hypot(bx - cx2, bz - cz2) < 1.8)) { this._prop(h, 'barrel', cx2, yb, cz2, rng.range(0, 6.28), 4.4, { r: 0.45, h: 1.15 }); blocked.push([cx2, cz2]); }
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
    if (!ruin) {
      const ry = base + floors * H;
      this._box(h, x0 - 0.5, ry, z0 - 0.5, x1 + 0.5, ry + 0.4, z1 + 0.5, roof);
      this._box(h, x0 - 0.5, ry + 0.4, z0 - 0.5, x1 + 0.5, ry + 0.9, z0, roof, { noCol: false });
      this._box(h, x0 - 0.5, ry + 0.4, z1, x1 + 0.5, ry + 0.9, z1 + 0.5, roof);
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
  _wall(h, s, x0, x1, z0, z1, len, t, yb, yt, ops, color) {
    ops.sort((a, b) => a.c - b.c);
    let cur = 0;
    const seg = (a0, a1, y0, y1) => { if (a1 - a0 < 0.05 || y1 - y0 < 0.05) return; const b = this._segBox(s, x0, x1, z0, z1, t, a0, a1, y0, y1); this._box(h, b[0], b[1], b[2], b[3], b[4], b[5], color); };
    for (const o of ops) {
      const o0 = Math.max(cur, o.c - o.w / 2), o1 = Math.min(len, o.c + o.w / 2);
      if (o0 > cur) seg(cur, o0, yb, yt);
      if (o.y0 > 0) seg(o0, o1, yb, Math.min(yt, yb + o.y0));
      if (yb + o.y1 < yt) seg(o0, o1, yb + o.y1, yt);
      cur = o1;
    }
    if (cur < len) seg(cur, len, yb, yt);
  }
  _stairs(h, s, x0, x1, z0, z1, len, base, yFrom, yTo, color) {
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
      this._box(h, b[0], b[1], b[2], b[3], b[4], b[5], color);
    };
    for (let k = 1; k <= n; k++) sb(start + (k - 1) * run, start + k * run, yFrom + k * rise);
    sb(end, len - 0.4, yTo);
  }

  _genUpdrafts() {
    const rng = new RNG(this.seed ^ 0xa11ce);
    const cands = rng.shuffle(this.hexes.filter((h) => h.ring > 0).slice()).slice(0, 7);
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
  updateHexes(t) {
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
  const ang = rng.range(0, Math.PI * 2), off = rng.range(-70, 70);
  const dx = Math.cos(ang), dz = Math.sin(ang);
  const L = 300;
  return { x0: -dz * off - dx * L, z0: dx * off - dz * L, dx, dz, len: 2 * L, dur: 2 * L / SHIP.speed };
}
export function shipPos(path, t) {
  const d = Math.min(Math.max(t, 0) * SHIP.speed, path.len);
  return { x: path.x0 + path.dx * d, y: SHIP.y, z: path.z0 + path.dz * d, done: d >= path.len };
}
