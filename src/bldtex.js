// Textures détaillées des bâtiments.
// Les motifs (briques, crépi, béton préfabriqué, pierre de taille, bardage, tuiles, parquet, carrelage,
// gravier, moellons, tôle, dalles) sont peints une fois au canvas puis rangés dans une texture-tableau.
// Chaque face reçoit ses coordonnées de texture en mètres (calées sur l'angle et la base du bâtiment),
// la couleur du bâtiment teinte la texture, et le canal alpha (hauteur) donne le relief dans le shader.
import * as THREE from 'three';

const LAYERS = ['plaster', 'brick', 'concrete', 'stone', 'wood', 'roof', 'parquet', 'tiles', 'gravel', 'rubble', 'metal', 'paving', 'smooth', 'grime'];
const L = Object.fromEntries(LAYERS.map((k, i) => [k, i]));
// surface réelle (m) couverte par une répétition de chaque motif
const SIZE = { plaster: 4.8, brick: 2.4, concrete: 3.6, stone: 3, wood: 2.4, roof: 2, parquet: 2, tiles: 2.4, gravel: 3, rubble: 2.4, metal: 1.2, paving: 3, smooth: 2, grime: 9 };
const GRIME = 1 / SIZE.grime;

// face : calque, part de blanc mélangée à la teinte (0 = teinte pleine), rotation d'un quart de tour
const F = (l, mix = 0, rot = false) => ({ l: L[l], k: 1 / SIZE[l], mix, rot });
// jeux de matériaux : côtés (s), dessus (t), dessous (b), faces intérieures des murs (i)
const SETS = {
  plaster: { s: F('plaster'), t: F('smooth', 0.2), b: F('plaster', 0.3), i: F('plaster', 0.3) },
  brick: { s: F('brick', 0.62), t: F('smooth', 0.5), b: F('plaster', 0.4), i: F('plaster', 0.3) },
  hlm: { s: F('concrete'), t: F('smooth', 0.1), b: F('smooth', 0.2), i: F('plaster', 0.3) },
  stone: { s: F('stone'), t: F('stone'), b: F('stone', 0.2), i: F('stone', 0.15) },
  wood: { s: F('wood'), t: F('wood'), b: F('wood', 0.1), i: F('wood', 0.25) },
  found: { s: F('rubble', 0.45), t: F('paving', 0.45), b: null },
  floor: { s: F('smooth', 0.4), t: F('parquet', 0.85), b: F('plaster', 0.5) },
  floorT: { s: F('smooth', 0.4), t: F('tiles', 0.55), b: F('plaster', 0.5) },
  floorS: { s: F('stone', 0.3), t: F('paving', 0.4), b: F('stone', 0.3) },
  roof: { s: F('wood', 0.35), t: F('roof'), b: F('wood', 0.4) },
  flat: { s: F('smooth', 0.1), t: F('gravel', 0.35), b: F('smooth', 0.2) },
  metal: { s: F('metal', 0.2), t: F('metal', 0.2), b: F('metal', 0.2) },
  trim: { s: F('smooth'), t: F('smooth'), b: F('smooth') },
  shutter: { s: F('wood', 0, true), t: F('wood'), b: F('wood') },
  pave: { s: F('rubble', 0.4), t: F('paving', 0.35), b: F('rubble', 0.4) },
  deck: { s: F('wood', 0.1), t: F('wood', 0.1), b: F('wood', 0.2) },
  heli: { s: F('concrete', 0.2), t: F('smooth', 0.15), b: F('smooth', 0.2) },
  snow: { s: F('smooth', 0.05), t: F('smooth', 0.05), b: F('smooth', 0.05) },
};

// ---------- Géométrie : boîtes texturées regroupées par secteur ----------
const _c = new THREE.Color();
export class BldBatch {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.uv = []; this.guv = []; this.tl = []; this.idx = []; this.n = 0; }
  add(p) {
    const set = SETS[p.m] || SETS.trim;
    const [x0, y0, z0, x1, y1, z1] = p.a;
    const o = p.o || [x0, y0, z0];
    const thinX = x1 - x0 < z1 - z0;
    const bc = p.bc;
    _c.set(p.c);
    const r = _c.r, g = _c.g, b = _c.b;
    // face : 4 coins (a,b,c,d dans le sens direct vu de l'extérieur), normale, axe horizontal
    const face = (f, nx, ny, nz, q, uOf) => {
      if (!f) return;
      let fi = f;
      if (bc && f === set.s && set.i && ny === 0) {
        // faces de part et d'autre de l'épaisseur du mur : intérieur si elles regardent le centre du bâtiment
        if ((nx !== 0) === thinX) { const fx = q[0][0], fz = q[0][2]; if ((bc[0] - fx) * nx + (bc[1] - fz) * nz > 0) fi = set.i; }
      }
      const m = fi.mix, cr = r + (1 - r) * m, cg = g + (1 - g) * m, cb = b + (1 - b) * m;
      const base = this.n;
      for (const v of q) {
        const [x, y, z] = v;
        let u, w, gu, gv;
        if (ny === 0) { const hz = uOf(x, z); u = (hz - uOf(o[0], o[2])) * fi.k; w = (y - o[1]) * fi.k; gu = hz * GRIME; gv = y * GRIME; }
        else { u = (x - o[0]) * fi.k; w = (ny > 0 ? -(z - o[2]) : z - o[2]) * fi.k; gu = x * GRIME; gv = z * GRIME; }
        if (fi.rot) { const t = u; u = w; w = -t; }
        this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.col.push(cr, cg, cb);
        this.uv.push(u, w); this.guv.push(gu, gv); this.tl.push(fi.l);
      }
      this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      this.n += 4;
    };
    face(set.s, 1, 0, 0, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], (x, z) => -z);
    face(set.s, -1, 0, 0, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], (x, z) => z);
    face(set.s, 0, 0, 1, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], (x) => x);
    face(set.s, 0, 0, -1, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], (x) => -x);
    face(set.t, 0, 1, 0, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]);
    face(set.b, 0, -1, 0, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('tuv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('guv', new THREE.Float32BufferAttribute(this.guv, 2));
    g.setAttribute('tl', new THREE.Float32BufferAttribute(this.tl, 1));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// ---------- Matériau : Lambert + texture-tableau + relief ----------
let cache = null;
export function buildingMaterial(quality) {
  const S = quality === 'low' ? 256 : 512;
  const bump = quality !== 'low';
  if (cache && cache.S === S) return cache.mat;
  if (cache) { cache.tex.dispose(); cache.mat.dispose(); }
  const tex = makeTextureArray(S);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.bTex = { value: tex };
    sh.uniforms.bDepth = { value: 0.045 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 tuv;\nattribute vec2 guv;\nattribute float tl;\nvarying vec2 vTuv;\nvarying vec2 vGuv;\nvarying float vTl;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvTuv = tuv; vGuv = guv; vTl = tl;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${bump ? '#define BLD_BUMP\n' : ''}uniform highp sampler2DArray bTex;\nuniform float bDepth;\nvarying vec2 vTuv;\nvarying vec2 vGuv;\nvarying float vTl;`)
      .replace('#include <map_fragment>', `
        float bLayer = floor(vTl + 0.5);
        vec4 bT = texture(bTex, vec3(vTuv, bLayer));
        float bG = pow(texture(bTex, vec3(vGuv, ${L.grime}.0)).r, 0.4545);
        diffuseColor.rgb *= bT.rgb * mix(0.78, 1.06, bG);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef BLD_BUMP
        {
          // relief : gradient de hauteur (m) projeté sur la surface (méthode de Mikkelsen, sans normalisation)
          vec2 dU = dFdx(vTuv), dV = dFdy(vTuv);
          float h0 = bT.a;
          float hx = texture(bTex, vec3(vTuv + dU, bLayer)).a - h0;
          float hy = texture(bTex, vec3(vTuv + dV, bLayer)).a - h0;
          vec3 sp = -vViewPosition, sx = dFdx(sp), sy = dFdy(sp);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1) * faceDirection;
          vec3 grad = sign(det) * (hx * r1 + hy * r2) * bDepth;
          normal = normalize(abs(det) * normal - grad);
        }
        #endif`);
  };
  mat.customProgramCacheKey = () => 'bld' + (bump ? 1 : 0);
  cache = { S, mat, tex };
  return mat;
}

function makeTextureArray(S) {
  const N = LAYERS.length, data = new Uint8Array(S * S * 4 * N);
  LAYERS.forEach((k, li) => {
    const { rgb, hgt } = PAINT[k](S, rnd(1009 + li * 7919));
    const off = li * S * S * 4;
    // le canvas a son origine en haut : on retourne les lignes pour que « haut du motif » = haut du mur
    for (let y = 0; y < S; y++) {
      const src = (S - 1 - y) * S * 4, dst = off + y * S * 4;
      for (let x = 0; x < S * 4; x += 4) { data[dst + x] = rgb[src + x]; data[dst + x + 1] = rgb[src + x + 1]; data[dst + x + 2] = rgb[src + x + 2]; data[dst + x + 3] = hgt[src + x]; }
    }
  });
  const tex = new THREE.DataArrayTexture(data, S, S, N);
  tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------- Outils de peinture ----------
function rnd(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// bruit de valeur périodique (px × py cellules)
function vnoise(seed, px, py) {
  const r = rnd(seed), g = new Float32Array(px * py);
  for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py, x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = g[y0 * px + x0], b = g[y0 * px + x1], c = g[y1 * px + x0], d = g[y1 * px + x1];
    return a + (b - a) * sx + (c - a + (d - c - b + a) * sx) * sy;
  };
}
// fbm périodique sur S×S (valeurs ~0..1), fx/fy = cellules par répétition à la 1re octave
function fbm(S, seed, fx, fy = fx, oct = 4) {
  const out = new Float32Array(S * S); let amp = 1, norm = 0;
  for (let o = 0; o < oct; o++) {
    const px = fx << o, py = fy << o, n = vnoise(seed * 31 + o * 7 + 1, px, py), kx = px / S, ky = py / S;
    for (let y = 0, i = 0; y < S; y++) { const ny = y * ky; for (let x = 0; x < S; x++, i++) out[i] += amp * n(x * kx, ny); }
    norm += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= norm;
  return out;
}
const sstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const gray = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
const rgbK = (h, k) => { const [r, g, b] = hexRgb(h); return `rgb(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0})`; };

function surface(S) {
  const mk = () => { const cv = document.createElement('canvas'); cv.width = cv.height = S; return cv.getContext('2d', { willReadFrequently: true }); };
  const c = mk(), h = mk();
  // motif périodique : dessine chaque copie qui touche la tuile
  const wrap = (x, y, w, hh, fn) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx < S && x + dx + w > 0 && y + dy < S && y + dy + hh > 0) fn(dx, dy); };
  return { S, c, h, wrap };
}
function finish(T, fn) {
  const S = T.S, ci = T.c.getImageData(0, 0, S, S), hi = T.h.getImageData(0, 0, S, S);
  if (fn) { const c = ci.data, h = hi.data; for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) fn(i * 4, x, y, c, h, i); }
  return { rgb: ci.data, hgt: hi.data };
}
// ligne brisée aléatoire (fissure) dessinée en motif périodique
function crack(T, r, x, y, steps, len, cw, hw) {
  const pts = [[x, y]]; let a = r() * 6.28;
  for (let i = 0; i < steps; i++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * len; y += Math.sin(a) * len; pts.push([x, y]); }
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const bx = Math.min(...xs) - 4, by = Math.min(...ys) - 4, bw = Math.max(...xs) - bx + 8, bh = Math.max(...ys) - by + 8;
  T.wrap(bx, by, bw, bh, (dx, dy) => {
    for (const [ctx, st, w] of [[T.c, 'rgba(60,48,40,0.5)', cw], [T.h, gray(70), hw]]) {
      ctx.strokeStyle = st; ctx.lineWidth = w; ctx.lineJoin = 'round';
      ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px + dx, py + dy) : ctx.moveTo(px + dx, py + dy))); ctx.stroke();
    }
  });
}
function rrect(ctx, x, y, w, h, rad) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.max(0, Math.min(rad, w / 2, h / 2))); else ctx.rect(x, y, w, h);
}
// bruit blanc reproductible par pixel
const hashPx = (i, s) => { let n = Math.imul(i ^ s, 0x27d4eb2d); n = Math.imul(n ^ (n >>> 15), 0x85ebca6b); return ((n ^ (n >>> 13)) >>> 0) / 4294967296; };

const BRICKS = ['#b0604a', '#a4553f', '#bb6e52', '#99503e', '#b5684f', '#a75c48', '#c07a5c', '#ad6a50'];

// ---------- Les motifs ----------
const PAINT = {
  // crépi : grain de projection, nuances, fissures fines et éclats laissant voir la brique
  plaster(S, r) {
    const T = surface(S), { c, h } = T;
    c.fillStyle = '#ebe7e1'; c.fillRect(0, 0, S, S); h.fillStyle = gray(170); h.fillRect(0, 0, S, S);
    const bw = S / 16, bh = S / 32;
    for (let k = 0; k < 1; k++) {
      const cx = r() * S, cy = r() * S, rad = S * (0.035 + r() * 0.02);
      const pts = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rr = rad * (0.55 + r() * 0.6); pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.7]); }
      const tones = []; for (let i = 0; i < 64; i++) tones.push([BRICKS[(r() * BRICKS.length) | 0], 0.85 + r() * 0.3]);
      T.wrap(cx - rad * 1.3, cy - rad, rad * 2.6, rad * 2, (dx, dy) => {
        for (const isH of [false, true]) {
          const ctx = isH ? h : c;
          ctx.save(); ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(cx + dx + px, cy + dy + py) : ctx.moveTo(cx + dx + px, cy + dy + py))); ctx.closePath();
          if (!isH) { ctx.strokeStyle = 'rgba(80,62,50,0.45)'; ctx.lineWidth = 3; ctx.stroke(); }
          ctx.clip();
          const X0 = Math.floor((cx + dx - rad * 2) / bw) * bw, Y0 = Math.floor((cy + dy - rad * 2) / bh) * bh;
          ctx.fillStyle = isH ? gray(55) : '#b8aa9c'; ctx.fillRect(X0, Y0, rad * 4 + bw, rad * 4 + bh);
          let ti = 0;
          for (let yy = 0; yy * bh < rad * 4 + bh; yy++) for (let xx = -1; xx * bw < rad * 4 + bw; xx++) {
            const [col, k2] = tones[ti++ % tones.length];
            const x = X0 + xx * bw + ((Math.round(Y0 / bh) + yy) & 1 ? bw / 2 : 0), y = Y0 + yy * bh;
            ctx.fillStyle = isH ? gray(115) : rgbK(col, k2); ctx.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
          }
          ctx.restore();
        }
      });
    }
    for (let k = 0; k < 4; k++) crack(T, r, r() * S, r() * S, 12 + (r() * 16 | 0), S * 0.008, 1, 1.8);
    const lo = fbm(S, 11, 4, 4, 4), mid = fbm(S, 12, 20, 20, 3), hi = fbm(S, 13, 150, 150, 2);
    return finish(T, (p, x, y, cc, hh, i) => {
      const w = hashPx(i, 7);
      const k = 0.9 + 0.13 * lo[i] + 0.07 * (hi[i] - 0.5) + 0.04 * (w - 0.5);
      cc[p] *= k; cc[p + 1] *= k; cc[p + 2] *= k * 0.995;
      if (hh[p] > 150) hh[p] += (hi[i] - 0.5) * 110 + (mid[i] - 0.5) * 40 + (w - 0.5) * 20;
    });
  },

  // briques en appareil courant : teintes variées, arêtes, épaufrures, salpêtre
  brick(S, r) {
    const T = surface(S), { c, h } = T;
    const cols = 8, rows = 16, bw = S / cols, bh = S / rows, m = Math.max(2, S / 128);
    c.fillStyle = '#cfc6ba'; c.fillRect(0, 0, S, S); h.fillStyle = gray(60); h.fillRect(0, 0, S, S);
    for (let row = 0; row < rows; row++) {
      const off = row & 1 ? bw / 2 : 0;
      for (let k = 0; k < cols; k++) {
        const x = k * bw + off, y = row * bh;
        let kk = 0.86 + r() * 0.28; const roll = r();
        if (roll < 0.07) kk *= 0.62; else if (roll < 0.12) kk *= 1.15;
        const col = rgbK(BRICKS[(r() * BRICKS.length) | 0], kk);
        const chip = r() < 0.2 ? [(r() * 4) | 0, 3 + r() * 6, 2 + r() * 4] : null;
        T.wrap(x, y, bw, bh, (dx, dy) => {
          const X = x + dx + m / 2, Y = y + dy + m / 2, W = bw - m, H = bh - m;
          c.fillStyle = col; c.fillRect(X, Y, W, H);
          c.fillStyle = 'rgba(255,236,220,0.2)'; c.fillRect(X, Y, W, 2);
          c.fillStyle = 'rgba(40,18,10,0.25)'; c.fillRect(X, Y + H - 2.5, W, 2.5);
          c.fillStyle = 'rgba(40,18,10,0.12)'; c.fillRect(X + W - 2, Y, 2, H);
          h.fillStyle = gray(195); h.fillRect(X, Y, W, H);
          h.fillStyle = gray(228); h.fillRect(X + 2, Y + 2, W - 4, H - 4);
          if (chip) {
            const [corner, sw, sh2] = chip, cx = corner & 1 ? X + W : X, cy = corner & 2 ? Y + H : Y, sx = corner & 1 ? -1 : 1, sy = corner & 2 ? -1 : 1;
            for (const [ctx, st] of [[c, '#9d8b7c'], [h, gray(120)]]) { ctx.fillStyle = st; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + sx * sw * S / 512 * 2, cy); ctx.lineTo(cx, cy + sy * sh2 * S / 512 * 2); ctx.closePath(); ctx.fill(); }
          }
        });
      }
    }
    const lo = fbm(S, 21, 4, 4, 4), hi = fbm(S, 22, 64, 64, 2);
    return finish(T, (p, x, y, cc, hh, i) => {
      const w = hashPx(i, 3), k = 0.93 + 0.1 * (hi[i] - 0.5) * 2 + 0.06 * (w - 0.5);
      cc[p] *= k; cc[p + 1] *= k; cc[p + 2] *= k;
      const ef = sstep(0.62, 0.85, lo[i]) * 0.28;
      if (ef > 0) { cc[p] += (235 - cc[p]) * ef; cc[p + 1] += (228 - cc[p + 1]) * ef; cc[p + 2] += (220 - cc[p + 2]) * ef; }
      hh[p] += (hi[i] - 0.5) * 34 + (w - 0.5) * 14;
    });
  },

  // béton préfabriqué : deux panneaux par travée, joints creux, trous de banche, pores, coulures, nez de dalle
  concrete(S, r) {
    const T = surface(S), { c, h } = T;
    const jw = Math.max(2, S / 120), band = S * 0.26 / 3.6;
    c.fillStyle = '#e0ddd8'; c.fillRect(0, 0, S, S); h.fillStyle = gray(200); h.fillRect(0, 0, S, S);
    for (let p = 0; p < 2; p++) { c.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + r() * 0.05})`; c.fillRect(p * S / 2, 0, S / 2, S - band); }
    // nez de dalle
    c.fillStyle = '#dedbd5'; c.fillRect(0, S - band, S, band); h.fillStyle = gray(212); h.fillRect(0, S - band, S, band);
    c.fillStyle = 'rgba(70,66,60,0.55)'; c.fillRect(0, S - band - 1.5, S, 3); h.fillStyle = gray(110); h.fillRect(0, S - band - 1.5, S, 3);
    // coulures depuis le haut des panneaux
    for (let k = 0; k < 30; k++) {
      const x = r() * S, w = 2 + r() * 7, len = S * (0.15 + r() * 0.6), a = 0.06 + r() * 0.12;
      const gr = c.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, `rgba(70,64,58,${a})`); gr.addColorStop(1, 'rgba(70,64,58,0)');
      T.wrap(x, 0, w, len, (dx, dy) => { c.fillStyle = gr; c.save(); c.translate(dx, dy); c.fillRect(x, 0, w, len); c.restore(); });
    }
    // trous de banche (3 × 3 par panneau) et leur coulure
    const R = Math.max(1.5, S / 170);
    for (let p = 0; p < 2; p++) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const x = p * S / 2 + (i + 0.5) * S / 6, y = (j + 0.5) * (S - band) / 3;
      const len = 10 + r() * 40;
      const gr = c.createLinearGradient(0, y, 0, y + len); gr.addColorStop(0, 'rgba(90,70,55,0.22)'); gr.addColorStop(1, 'rgba(90,70,55,0)');
      c.fillStyle = gr; c.fillRect(x - R * 0.6, y, R * 1.2, len);
      c.fillStyle = 'rgba(235,232,226,0.8)'; c.beginPath(); c.arc(x, y, R * 1.7, 0, 7); c.fill();
      c.fillStyle = 'rgba(55,52,48,0.75)'; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill();
      h.fillStyle = gray(205); h.beginPath(); h.arc(x, y, R * 1.7, 0, 7); h.fill();
      h.fillStyle = gray(80); h.beginPath(); h.arc(x, y, R, 0, 7); h.fill();
    }
    // pores (bullage)
    const np = Math.round(900 * (S / 512) ** 2);
    for (let k = 0; k < np; k++) {
      const x = r() * S, y = r() * S, rr = (0.4 + r() * 0.8) * S / 512;
      c.fillStyle = 'rgba(60,57,52,0.25)'; c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill();
      h.fillStyle = gray(150); h.beginPath(); h.arc(x, y, rr, 0, 7); h.fill();
    }
    // joints creux
    for (const x of [0, S / 2]) T.wrap(x - jw / 2, 0, jw, S, (dx) => {
      c.fillStyle = '#88847e'; c.fillRect(x - jw / 2 + dx, 0, jw, S); h.fillStyle = gray(35); h.fillRect(x - jw / 2 + dx, 0, jw, S);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + jw / 2 + dx, 0, 1.5, S);
    });
    T.wrap(0, -jw / 2, S, jw, (dx, dy) => { c.fillStyle = '#88847e'; c.fillRect(0, -jw / 2 + dy, S, jw); h.fillStyle = gray(35); h.fillRect(0, -jw / 2 + dy, S, jw); });
    const lo = fbm(S, 31, 4, 4, 4), hi = fbm(S, 32, 80, 80, 2);
    return finish(T, (p, x, y, cc, hh, i) => {
      const w = hashPx(i, 5), k = 0.92 + 0.12 * lo[i] + 0.05 * (hi[i] - 0.5) + 0.05 * (w - 0.5);
      cc[p] *= k; cc[p + 1] *= k; cc[p + 2] *= k;
      hh[p] += (hi[i] - 0.5) * 22 + (w - 0.5) * 10;
    });
  },

  // pierre de taille : assises irrégulières, blocs bombés et chanfreinés, mousse dans les joints, lichen
  stone(S, r) {
    const T = surface(S), { c, h } = T;
    const PAL = ['#c6c2b5', '#b9b5a8', '#d0cbbd', '#b1aea2', '#c2bcaa', '#ccc7b8', '#b7b2a4'];
    c.fillStyle = '#7f7b72'; c.fillRect(0, 0, S, S); h.fillStyle = gray(30); h.fillRect(0, 0, S, S);
    const nr = 6, wts = []; for (let i = 0; i < nr; i++) wts.push(0.7 + r() * 0.6);
    const tw = wts.reduce((a, b) => a + b, 0);
    const j = Math.max(2, S / 110);
    let y = 0;
    for (let row = 0; row < nr; row++) {
      const rh = wts[row] / tw * S;
      const ws = []; let sum = 0; while (sum < S) { const w = (0.6 + r() * 0.8) / 3 * S; ws.push(w); sum += w; }
      const sc = S / sum, off = r() * S;
      let x = off;
      for (const w0 of ws) {
        const w = w0 * sc, col = rgbK(PAL[(r() * PAL.length) | 0], 0.88 + r() * 0.24), cr = r() < 0.22 ? [r(), r()] : null;
        T.wrap(x, y, w, rh, (dx, dy) => {
          const X = x + dx + j / 2, Y = y + dy + j / 2, W = w - j, H = rh - j;
          c.fillStyle = col; rrect(c, X, Y, W, H, j * 1.5); c.fill();
          const gr = c.createLinearGradient(X, Y, X + W * 0.3, Y + H); gr.addColorStop(0, 'rgba(255,255,245,0.16)'); gr.addColorStop(1, 'rgba(30,30,25,0.16)');
          c.fillStyle = gr; rrect(c, X, Y, W, H, j * 1.5); c.fill();
          const steps = [[0, 140], [3, 175], [7, 200], [13, 218]];
          for (const [ins, v] of steps) { h.fillStyle = gray(v); rrect(h, X + ins * S / 512, Y + ins * S / 512, W - 2 * ins * S / 512, H - 2 * ins * S / 512, j * 1.5); h.fill(); }
          if (cr) {
            for (const [ctx, st, lw] of [[c, 'rgba(50,45,40,0.55)', 1.2], [h, gray(90), 2]]) {
              ctx.strokeStyle = st; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(X + W * cr[0], Y);
              ctx.lineTo(X + W * (cr[0] + 0.1), Y + H * 0.4); ctx.lineTo(X + W * cr[1], Y + H); ctx.stroke();
            }
          }
        });
        x += w;
      }
      y += rh;
    }
    const moss = fbm(S, 41, 6, 6, 4), lich = fbm(S, 42, 10, 10, 3), hi = fbm(S, 43, 64, 64, 2);
    return finish(T, (p, x, y2, cc, hh, i) => {
      const w = hashPx(i, 9), k = 0.92 + 0.14 * (hi[i] - 0.5) * 2 + 0.06 * (w - 0.5);
      cc[p] *= k; cc[p + 1] *= k; cc[p + 2] *= k;
      if (hh[p] < 60) { const mk = sstep(0.5, 0.65, moss[i]) * 0.7; cc[p] += (96 - cc[p]) * mk; cc[p + 1] += (126 - cc[p + 1]) * mk; cc[p + 2] += (70 - cc[p + 2]) * mk; }
      else { const lk = sstep(0.64, 0.72, lich[i]) * 0.38; cc[p] += (205 - cc[p]) * lk; cc[p + 1] += (208 - cc[p + 1]) * lk; cc[p + 2] += (150 - cc[p + 2]) * lk; }
      hh[p] += (hi[i] - 0.5) * 40 + (w - 0.5) * 18;
    });
  },

  // bardage bois (neutre, teinté par la couleur du bâtiment) : lames, fil du bois, nœuds, clous
  wood(S, r) {
    const T = surface(S), { c, h } = T;
    const rows = 12, bh = S / rows, g = Math.max(1.5, S / 256);
    c.fillStyle = '#3a332d'; c.fillRect(0, 0, S, S); h.fillStyle = gray(25); h.fillRect(0, 0, S, S);
    for (let row = 0; row < rows; row++) {
      const y = row * bh, ns = 1 + (r() < 0.6 ? 1 : 0), seams = [];
      for (let k = 0; k < ns; k++) seams.push(r() * S);
      seams.sort((a, b) => a - b);
      for (let k = 0; k < seams.length; k++) {
        const a = seams[k], b = k + 1 < seams.length ? seams[k + 1] : seams[0] + S, tone = 0.84 + r() * 0.24;
        const col = rgbK('#dcd5cb', tone);
        T.wrap(a, y, b - a, bh, (dx, dy) => {
          const X = a + dx + g / 2, Y = y + dy + g / 2, W = b - a - g, H = bh - g;
          c.fillStyle = col; c.fillRect(X, Y, W, H);
          c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(X, Y, W, 2);
          const sg = c.createLinearGradient(0, Y + H * 0.6, 0, Y + H); sg.addColorStop(0, 'rgba(30,20,10,0)'); sg.addColorStop(1, 'rgba(30,20,10,0.3)');
          c.fillStyle = sg; c.fillRect(X, Y, W, H);
          const hg = h.createLinearGradient(0, Y, 0, Y + H); hg.addColorStop(0, gray(150)); hg.addColorStop(1, gray(225));
          h.fillStyle = hg; h.fillRect(X, Y, W, H);
          for (const nx of [X + 5, X + W - 5]) for (const ny of [Y + H * 0.3, Y + H * 0.75]) {
            c.fillStyle = '#4f4a44'; c.beginPath(); c.arc(nx, ny, 1.6 * S / 512, 0, 7); c.fill();
            h.fillStyle = gray(240); h.beginPath(); h.arc(nx, ny, 1.6 * S / 512, 0, 7); h.fill();
          }
        });
      }
      if (r() < 0.55) {
        const kx = r() * S, ky = y + bh * (0.3 + r() * 0.4), rx = (6 + r() * 8) * S / 512, ry = (3 + r() * 3) * S / 512;
        T.wrap(kx - rx * 2, ky - ry * 2, rx * 4, ry * 4, (dx, dy) => {
          for (let q = 3; q >= 0; q--) {
            c.fillStyle = q === 0 ? '#5a4a3c' : `rgba(90,70,55,${0.18 + 0.1 * (3 - q)})`;
            c.beginPath(); c.ellipse(kx + dx, ky + dy, rx * (1 + q * 0.6), ry * (1 + q * 0.35), 0, 0, 7); c.fill();
          }
          h.fillStyle = gray(165); h.beginPath(); h.ellipse(kx + dx, ky + dy, rx, ry, 0, 0, 7); h.fill();
        });
      }
    }
    const grain = fbm(S, 51, 3, 96, 3), fib = fbm(S, 52, 8, 256, 1);
    return finish(T, (p, x, y, cc, hh, i) => {
      const ln = 0.5 + 0.5 * Math.sin(grain[i] * 58), k = 0.83 + 0.15 * ln + 0.06 * (fib[i] - 0.5);
      cc[p] *= k; cc[p + 1] *= k * 0.99; cc[p + 2] *= k * 0.97;
      if (hh[p] > 100) hh[p] += ln * 14 + (fib[i] - 0.5) * 12;
    });
  },

  // tuiles écailles : rangées décalées qui se recouvrent, ombre portée, mousse
  roof(S, r) {
    const T = surface(S), { c, h } = T;
    const rows = 8, cols = 8, th = S / rows, tw = S / cols;
    c.fillStyle = '#4f4a45'; c.fillRect(0, 0, S, S); h.fillStyle = gray(15); h.fillRect(0, 0, S, S);
    const tones = []; for (let i = 0; i < rows * cols; i++) { let t = 0.82 + r() * 0.22; if (r() < 0.08) t *= 0.78; tones.push(t); }
    const drawRow = (row, onlyShift) => {
      const rr = ((row % rows) + rows) % rows, y = row * th, off = rr & 1 ? tw / 2 : 0;
      for (let k = 0; k < cols; k++) {
        const x = k * tw + off, tone = tones[rr * cols + k];
        const tile = (ctx, X, Y) => {
          const rad = tw / 2 - 1.5;
          ctx.beginPath(); ctx.moveTo(X + 1.5, Y); ctx.lineTo(X + tw - 1.5, Y); ctx.lineTo(X + tw - 1.5, Y + th * 1.05); ctx.arc(X + tw / 2, Y + th * 1.05, rad, 0, Math.PI); ctx.closePath();
        };
        const go = (dx, dy) => {
          const X = x + dx, Y = y + dy, bot = Y + th * 1.05 + tw / 2;
          c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = 6 * S / 512; c.beginPath(); c.arc(X + tw / 2, Y + th * 1.05 + 3, tw / 2 - 1.5, 0.15, Math.PI - 0.15); c.stroke();
          tile(c, X, Y); c.fillStyle = rgbK('#e0dbd5', tone); c.fill();
          const gr = c.createLinearGradient(0, Y, 0, bot); gr.addColorStop(0, 'rgba(20,15,10,0.32)'); gr.addColorStop(0.45, 'rgba(20,15,10,0.05)'); gr.addColorStop(1, 'rgba(255,250,240,0.12)');
          tile(c, X, Y); c.fillStyle = gr; c.fill();
          c.strokeStyle = 'rgba(40,32,26,0.45)'; c.lineWidth = 1.5; c.beginPath(); c.arc(X + tw / 2, Y + th * 1.05, tw / 2 - 1.5, 0, Math.PI); c.stroke();
          const hg = h.createLinearGradient(0, Y, 0, bot); hg.addColorStop(0, gray(50)); hg.addColorStop(1, gray(235));
          tile(h, X, Y); h.fillStyle = hg; h.fill();
        };
        if (onlyShift) { for (const dx of [-S, 0, S]) go(dx, -S); } else T.wrap(x, y, tw, th * 1.6, go);
      }
    };
    for (let row = rows - 1; row >= 0; row--) drawRow(row, false);
    drawRow(rows - 1, true);
    const moss = fbm(S, 61, 5, 5, 4), hi = fbm(S, 62, 64, 64, 2);
    return finish(T, (p, x, y, cc, hh, i) => {
      const w = hashPx(i, 11), k = 0.93 + 0.1 * (hi[i] - 0.5) * 2 + 0.05 * (w - 0.5);
      cc[p] *= k; cc[p + 1] *= k; cc[p + 2] *= k;
      const mk = sstep(0.66, 0.78, moss[i]) * 0.45 * (hh[p] > 120 ? 1 : 0.5);
      cc[p] += (118 - cc[p]) * mk; cc[p + 1] += (150 - cc[p + 1]) * mk; cc[p + 2] += (92 - cc[p + 2]) * mk;
      hh[p] += (hi[i] - 0.5) * 18;
    });
  },

  // parquet : lames de longueurs variées, teintes miel, fil du bois, vernis
  parquet(S, r) {
    const T = surface(S), { c, h } = T;
    const rows = 12, bh = S / rows, PAL = ['#c49a6c', '#b98d5f', '#cfa577', '#b08458', '#c7a070', '#bf9263'];
    c.fillStyle = '#4a3424'; c.fillRect(0, 0, S, S); h.fillStyle = gray(110); h.fillRect(0, 0, S, S);
    for (let row = 0; row < rows; row++) {
      const y = row * bh; let x = r() * S; const end = x + S;
      while (x < end - 1) {
        const len = Math.min(end - x, S * (0.28 + r() * 0.32)), col = rgbK(PAL[(r() * PAL.length) | 0], 0.9 + r() * 0.18), x0 = x;
        T.wrap(x0, y, len, bh, (dx, dy) => {
          const X = x0 + dx + 1, Y = y + dy + 1, W = len - 2, H = bh - 2;
          c.fillStyle = col; c.fillRect(X, Y, W, H);
          c.fillStyle = 'rgba(255,245,225,0.16)'; c.fillRect(X, Y, W, 1.5);
          c.fillStyle = 'rgba(40,22,10,0.2)'; c.fillRect(X, Y + H - 1.5, W, 1.5);
          h.fillStyle = gray(205); h.fillRect(X, Y, W, H);
        });
        x += len;
      }
    }
    const grain = fbm(S, 71, 4, 72, 3), lo = fbm(S, 72, 3, 3, 3);
    return finish(T, (p, x, y, cc, hh, i) => {
      const ln = 0.5 + 0.5 * Math.sin(grain[i] * 50), k = 0.84 + 0.16 * ln + 0.08 * (lo[i] - 0.5);
      cc[p] *= k; cc[p + 1] *= k; cc[p + 2] *= k;
      if (hh[p] > 150) hh[p] += ln * 8;
    });
  },

  // carrelage : carreaux 40 cm, joints, veinage léger, coins ébréchés
  tiles(S, r) {
    const T = surface(S), { c, h } = T;
    const n = 6, tw = S / n, g = Math.max(2, S / 170);
    c.fillStyle = '#aaa49b'; c.fillRect(0, 0, S, S); h.fillStyle = gray(80); h.fillRect(0, 0, S, S);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const X = i * tw + g / 2, Y = j * tw + g / 2, W = tw - g, tone = 0.94 + r() * 0.08;
      c.fillStyle = rgbK('#ece8e1', tone); c.fillRect(X, Y, W, W);
      c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(X, Y, W, 1.5); c.fillRect(X, Y, 1.5, W);
      c.fillStyle = 'rgba(0,0,0,0.1)'; c.fillRect(X, Y + W - 1.5, W, 1.5); c.fillRect(X + W - 1.5, Y, 1.5, W);
      h.fillStyle = gray(212); h.fillRect(X, Y, W, W); h.fillStyle = gray(225); h.fillRect(X + 2, Y + 2, W - 4, W - 4);
    }
    const v = fbm(S, 81, 5, 5, 5);
    return finish(T, (p, x, y, cc, hh, i) => {
      if (hh[p] < 150) return;
      const vein = 1 - sstep(0, 0.035, Math.abs(v[i] - 0.5)), k = 1 - 0.13 * vein + 0.03 * (hashPx(i, 4) - 0.5);
      cc[p] *= k; cc[p + 1] *= k; cc[p + 2] *= k;
    });
  },

  // gravier de toit-terrasse : cailloux ronds éclairés, flaques
  gravel(S, r) {
    const T = surface(S), { c, h } = T;
    c.fillStyle = '#8d8883'; c.fillRect(0, 0, S, S); h.fillStyle = gray(100); h.fillRect(0, 0, S, S);
    const PAL = ['#a9a49d', '#9b958d', '#b8b1a6', '#8a857f', '#c2baae', '#a39a8c'];
    const np = Math.round(3600 * (S / 512) ** 2);
    for (let k = 0; k < np; k++) {
      const x = r() * S, y = r() * S, rr = (1.5 + r() * 3.5) * S / 512, col = rgbK(PAL[(r() * PAL.length) | 0], 0.85 + r() * 0.3);
      T.wrap(x - rr, y - rr, rr * 2, rr * 2, (dx, dy) => {
        const X = x + dx, Y = y + dy;
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.arc(X + rr * 0.3, Y + rr * 0.35, rr, 0, 7); c.fill();
        c.fillStyle = col; c.beginPath(); c.arc(X, Y, rr, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath(); c.arc(X - rr * 0.3, Y - rr * 0.3, rr * 0.4, 0, 7); c.fill();
        const gr = h.createRadialGradient(X, Y, 0, X, Y, rr); gr.addColorStop(0, gray(230)); gr.addColorStop(1, gray(120));
        h.fillStyle = gr; h.beginPath(); h.arc(X, Y, rr, 0, 7); h.fill();
      });
    }
    const lo = fbm(S, 91, 3, 3, 4);
    return finish(T, (p, x, y, cc, hh, i) => {
      const k = 1 - 0.2 * sstep(0.35, 0.2, lo[i]) + 0.05 * (hashPx(i, 6) - 0.5);
      cc[p] *= k; cc[p + 1] *= k; cc[p + 2] *= k;
    });
  },

  // moellons (soubassements) : pierres irrégulières (Voronoï) noyées dans le mortier
  rubble(S, r) {
    const N = 7, cell = S / N, pts = [], tones = [];
    const PAL = ['#a29c92', '#958f85', '#aca496', '#8c877f', '#b3ab9c', '#9a9488'];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { pts.push([(i + 0.18 + r() * 0.64) * cell, (j + 0.18 + r() * 0.64) * cell]); const k = 0.85 + r() * 0.25; tones.push(hexRgb(PAL[(r() * PAL.length) | 0]).map((v) => v * k)); }
    const T = surface(S);
    const hi = fbm(S, 101, 64, 64, 2), lo = fbm(S, 102, 4, 4, 3);
    const m = 4.5 * S / 512;
    return finish(T, (p, x, y, cc, hh, i) => {
      const ci = Math.floor(x / cell), cj = Math.floor(y / cell);
      let d1 = 1e9, d2 = 1e9, best = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        let ii = ci + a, jj = cj + b, ox = 0, oy = 0;
        if (ii < 0) { ii += N; ox = -S; } else if (ii >= N) { ii -= N; ox = S; }
        if (jj < 0) { jj += N; oy = -S; } else if (jj >= N) { jj -= N; oy = S; }
        const q = pts[jj * N + ii], dx = q[0] + ox - x, dy = q[1] + oy - y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < d1) { d2 = d1; d1 = d; best = jj * N + ii; } else if (d < d2) d2 = d;
      }
      const e = (d2 - d1) * 0.5, w = hashPx(i, 8), g = hi[i] - 0.5;
      if (e < m) {
        const k = 0.95 + 0.1 * g + 0.08 * (w - 0.5);
        cc[p] = 190 * k; cc[p + 1] = 182 * k; cc[p + 2] = 168 * k; hh[p] = 45 + g * 20;
      } else {
        const t = sstep(m, m + 16 * S / 512, e), k = (0.78 + 0.22 * t) * (0.94 + 0.14 * g + 0.06 * (w - 0.5)) * (0.95 + 0.1 * lo[i]);
        const col = tones[best];
        cc[p] = col[0] * k; cc[p + 1] = col[1] * k; cc[p + 2] = col[2] * k;
        hh[p] = 90 + 140 * Math.sqrt(t) + g * 40;
      }
      cc[p + 3] = 255; hh[p + 3] = 255;
    });
  },

  // tôle ondulée : ondes verticales, rivets, recouvrement, coulures de rouille
  metal(S, r) {
    const T = surface(S), { c, h } = T;
    c.fillStyle = '#b9bec6'; c.fillRect(0, 0, S, S); h.fillStyle = gray(128); h.fillRect(0, 0, S, S);
    const per = S / 16, rv = 2.6 * S / 512;
    for (let k = 0; k < 16; k++) {
      const x = k * per + per * 0.25;
      if (r() < 0.6) {
        const len = 20 + r() * 90, gr = c.createLinearGradient(0, 10, 0, 10 + len); gr.addColorStop(0, 'rgba(150,80,40,0.45)'); gr.addColorStop(1, 'rgba(150,80,40,0)');
        c.fillStyle = gr; c.fillRect(x - 2, 10, 4 + r() * 4, len);
      }
      for (const y of [10 * S / 512, S - 10 * S / 512]) {
        c.fillStyle = '#7e848c'; c.beginPath(); c.arc(x, y, rv * 1.4, 0, 7); c.fill();
        c.fillStyle = '#d7dbe0'; c.beginPath(); c.arc(x - 0.6, y - 0.6, rv, 0, 7); c.fill();
      }
    }
    c.fillStyle = 'rgba(40,44,50,0.5)'; c.fillRect(0, S - 3, S, 3);
    const lo = fbm(S, 111, 4, 4, 4), hi = fbm(S, 112, 48, 48, 2);
    return finish(T, (p, x, y, cc, hh, i) => {
      const ph = (x / per) * Math.PI * 2, sn = Math.sin(ph), k = (0.9 + 0.12 * Math.cos(ph)) * (0.92 + 0.12 * lo[i] + 0.06 * (hi[i] - 0.5));
      cc[p] *= k; cc[p + 1] *= k; cc[p + 2] *= k;
      const riv = Math.abs(y - 10 * S / 512) < rv * 1.5 || Math.abs(y - (S - 10 * S / 512)) < rv * 1.5;
      hh[p] = 128 + 90 * sn + (riv ? 20 : 0) + (hi[i] - 0.5) * 8;
      const rust = sstep(0.68, 0.8, lo[i]) * 0.4; cc[p] += (150 - cc[p]) * rust; cc[p + 1] += (90 - cc[p + 1]) * rust; cc[p + 2] += (55 - cc[p + 2]) * rust;
    });
  },

  // dalles de pierre : calepinage 75 cm, arêtes usées, fissures
  paving(S, r) {
    const T = surface(S), { c, h } = T;
    const n = 4, tw = S / n, g = Math.max(2, S / 150);
    c.fillStyle = '#8e8981'; c.fillRect(0, 0, S, S); h.fillStyle = gray(50); h.fillRect(0, 0, S, S);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const X = i * tw + g / 2, Y = j * tw + g / 2, W = tw - g, tone = 0.9 + r() * 0.16;
      c.fillStyle = rgbK('#cdc8bf', tone); rrect(c, X, Y, W, W, 3); c.fill();
      c.strokeStyle = 'rgba(40,35,30,0.16)'; c.lineWidth = 3; rrect(c, X + 1.5, Y + 1.5, W - 3, W - 3, 3); c.stroke();
      h.fillStyle = gray(185); rrect(h, X, Y, W, W, 3); h.fill(); h.fillStyle = gray(212); rrect(h, X + 4, Y + 4, W - 8, W - 8, 3); h.fill();
      if (r() < 0.3) {
        const a = r(), b = r();
        for (const [ctx, st, lw] of [[c, 'rgba(50,45,40,0.5)', 1.2], [h, gray(100), 2]]) { ctx.strokeStyle = st; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(X + W * a, Y + 4); ctx.lineTo(X + W * (a + b) / 2 + 6, Y + W * 0.5); ctx.lineTo(X + W * b, Y + W - 4); ctx.stroke(); }
      }
    }
    const lo = fbm(S, 121, 4, 4, 4), hi = fbm(S, 122, 64, 64, 2);
    return finish(T, (p, x, y, cc, hh, i) => {
      const w = hashPx(i, 12), k = 0.92 + 0.12 * lo[i] + 0.08 * (hi[i] - 0.5) + 0.05 * (w - 0.5);
      cc[p] *= k; cc[p + 1] *= k; cc[p + 2] *= k;
      hh[p] += (hi[i] - 0.5) * 22;
    });
  },

  // béton lisse (encadrements, dalles, appuis)
  smooth(S, r) {
    const T = surface(S), { c, h } = T;
    c.fillStyle = '#e2dfda'; c.fillRect(0, 0, S, S); h.fillStyle = gray(180); h.fillRect(0, 0, S, S);
    const np = Math.round(500 * (S / 512) ** 2);
    for (let k = 0; k < np; k++) { const x = r() * S, y = r() * S, rr = (0.5 + r()) * S / 512; c.fillStyle = 'rgba(70,66,60,0.3)'; c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill(); h.fillStyle = gray(140); h.beginPath(); h.arc(x, y, rr, 0, 7); h.fill(); }
    const lo = fbm(S, 131, 3, 3, 4), hi = fbm(S, 132, 64, 64, 2);
    return finish(T, (p, x, y, cc, hh, i) => {
      const k = 0.93 + 0.1 * lo[i] + 0.05 * (hi[i] - 0.5) + 0.03 * (hashPx(i, 2) - 0.5);
      cc[p] *= k; cc[p + 1] *= k; cc[p + 2] *= k;
      hh[p] += (hi[i] - 0.5) * 12;
    });
  },

  // salissures à grande échelle (taches + coulures verticales) qui cassent la répétition des motifs
  grime(S) {
    const T = surface(S);
    const lo = fbm(S, 141, 2, 2, 5), st = fbm(S, 142, 24, 2, 3);
    return finish(T, (p, x, y, cc, hh, i) => {
      const v = Math.min(1, Math.max(0, 0.2 + 0.9 * (0.65 * lo[i] + 0.35 * st[i]) - 0.15)) * 255;
      cc[p] = cc[p + 1] = cc[p + 2] = v; cc[p + 3] = 255; hh[p] = 128;
    });
  },
};
