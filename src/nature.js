// Nature : herbe animée (shader instancié), bassins d'eau, lucioles
import * as THREE from 'three';
import { BIOMES } from './config.js';
import { hexNorm } from './world.js';
import { SUN_DIR } from './render.js';

// Teintes de l'herbe par biome : pied (mêlé au sol), pointe, hauteur (m), densité
const GRASS = {
  verdance: { base: '#3a9a5e', tip: '#b4ee8a', h: 0.5, d: 1 },
  cristaux: { base: '#5a48b0', tip: '#c6a6ff', h: 0.42, d: 0.85 },
  ruines: { base: '#a07a3e', tip: '#f2d690', h: 0.48, d: 0.8 },
  cite: { base: '#58a67c', tip: '#c8f0b0', h: 0.3, d: 0.7 },
  braise: { base: '#9a4a36', tip: '#ffc27a', h: 0.38, d: 0.55 },
  montagne: { base: '#3f8a62', tip: '#b0e88e', h: 0.42, d: 0.95 },
  jungle: { base: '#1f7a46', tip: '#8ee67a', h: 0.66, d: 1 },
  lagon: { base: '#9a9a52', tip: '#ece4a4', h: 0.36, d: 0.3 },
  ville: { base: '#4f9e70', tip: '#c2f0a8', h: 0.32, d: 1 },
  volcan: { base: '#4a3a3a', tip: '#a07a5a', h: 0.22, d: 0.04 },
  toundra: { base: '#93a8a4', tip: '#eef4f2', h: 0.26, d: 0.04 },
  sapins: { base: '#86a09a', tip: '#e8f0ee', h: 0.24, d: 0 },
  pics: { base: '#8aa29c', tip: '#eef4f2', h: 0.22, d: 0 },
  glacier: { base: '#9ab0ac', tip: '#eef4f2', h: 0.2, d: 0 },
  village: { base: '#8aa29c', tip: '#e8f0ee', h: 0.22, d: 0 },
  sources: { base: '#3f8a62', tip: '#a8e08a', h: 0.4, d: 0.75 },
  dunes: { base: '#b08e4e', tip: '#ecd48e', h: 0.45, d: 0.07 },
  canyon: { base: '#a07a3e', tip: '#ecca7a', h: 0.4, d: 0.22 },
  oasis: { base: '#3a9a5e', tip: '#b4ee8a', h: 0.5, d: 0.95 },
  kasbah: { base: '#a08a4e', tip: '#e2d08a', h: 0.3, d: 0.1 },
  salines: { base: '#c8bca8', tip: '#f2ece2', h: 0.2, d: 0 },
};

const _c = new THREE.Color(), _c2 = new THREE.Color();
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Textures de terrain partagées par l'herbe et l'eau (1 texel = 1 m)
// A (float) : hauteur, secteur, densité d'herbe, roseaux — C (sRGB) : couleur du pied, hauteur relative
export function buildGroundData(world) {
  if (world._ground) return world._ground;
  const W = world.hw, D = world.hd, H = world.H, b = world.bounds;
  const A = new Float32Array(W * D * 4), C = new Uint8Array(W * D * 4);
  const fires = [];
  world.parts.forEach((p) => { for (const g of p.glow) if (g.t === 'fire') fires.push(g); });
  const base = {};
  for (const k in BIOMES) base[k] = BIOMES[k].ground.map((c) => new THREE.Color(c));
  for (let j = 0; j < D; j++) {
    for (let i = 0; i < W; i++) {
      const x = b.minX + i, z = b.minZ + j, o = (j * W + i) * 4;
      A[o] = H[j * W + i];
      const h = world.hexAt(x, z);
      if (!h) { A[o + 1] = -1; continue; }
      A[o + 1] = h.i;
      const G = GRASS[h.biome] || GRASS.verdance;
      let dens = G.d, reed = 0;
      const hn = hexNorm(x - h.cx, z - h.cz);
      dens *= sm(0.985, 0.94, hn);
      // pente
      const i0 = Math.max(0, i - 1), i1 = Math.min(W - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(D - 1, j + 1);
      const gx = (H[j * W + i1] - H[j * W + i0]) / (i1 - i0), gz = (H[j1 * W + i] - H[j0 * W + i]) / (j1 - j0);
      const ny = 1 / Math.sqrt(1 + gx * gx + gz * gz);
      dens *= sm(0.78, 0.88, ny);
      // emprises des bâtiments
      for (const f of world.foot[h.i]) if (x > f[0] && x < f[2] && z > f[1] && z < f[3]) { dens = 0; break; }
      // bassins : rien dans l'eau, roseaux sur la berge
      for (const p of world.ponds) {
        const dd = Math.hypot(x - p.x, z - p.z) / p.r;
        if (dd > 1.6) continue;
        if (p.kind === 3) { if (dd < 1.08) dens = 0; continue; }
        const shore = Math.sqrt(Math.max(0, 1 - 0.3 / p.depth));
        if (dd < shore + 0.04) dens = 0;
        else reed = Math.max(reed, sm(shore + 0.32, shore + 0.08, dd) * 0.8);
      }
      for (const f of fires) if ((x - f.x) ** 2 + (z - f.z) ** 2 < 2.2) dens = 0;
      // neige des sommets, rues de la ville (herbe seulement dans les parcs)
      if (h.biome === 'montagne' || h.biome === 'pics') dens *= 1 - sm(h.snowY - 2.5, h.snowY + 0.5, H[j * W + i]);
      if (h.biome === 'ville') { let pk = 0; for (const q of h.parks || []) pk = Math.max(pk, sm(10, 8, Math.hypot(x - q.x, z - q.z))); dens *= pk; }
      // prairies plus ou moins fournies
      const n = world.noise.n2(x * 0.045 + 7.3, z * 0.045 - 3.1);
      dens *= 0.35 + 0.65 * sm(-0.55, 0.25, n);
      A[o + 2] = dens; A[o + 3] = reed;
      // couleur du pied : sol du biome mêlé à la teinte de l'herbe
      const nv = world.noise.n2(x * 0.05, z * 0.05);
      const bc = base[h.biome][nv < -0.25 ? 1 : nv > 0.3 ? 2 : 0];
      _c.copy(bc).lerp(_c2.set(G.base), 0.55);
      if (reed > 0) _c.lerp(_c2.set('#3f8f5a'), reed * 0.5);
      C[o] = Math.round(_c.r * 255); C[o + 1] = Math.round(_c.g * 255); C[o + 2] = Math.round(_c.b * 255);
      C[o + 3] = Math.round(Math.min(1, G.h / 1.5 * (1 + reed * 0.9)) * 255);
    }
  }
  const tA = new THREE.DataTexture(A, W, D, THREE.RGBAFormat, THREE.FloatType);
  tA.minFilter = tA.magFilter = THREE.NearestFilter; tA.needsUpdate = true;
  const tC = new THREE.DataTexture(C, W, D, THREE.RGBAFormat, THREE.UnsignedByteType);
  tC.minFilter = tC.magFilter = THREE.NearestFilter; tC.colorSpace = THREE.SRGBColorSpace; tC.needsUpdate = true;
  world._ground = { tA, tC, W, D };
  return world._ground;
}

// ---------- Herbe ----------
// Un champ de brins instanciés qui suit la caméra (enroulement modulo la taille du champ) :
// chaque brin garde une position fixe dans le monde, prend la hauteur du terrain et le
// décalage de son secteur (les brins tombent avec les îles), se couche au vent et s'écarte du joueur.
function bladeGeometry() {
  const lv = [0, 0.28, 0.55, 0.8];
  const pos = [], idx = [];
  for (const t of lv) { const w = Math.pow(1 - t, 0.7); pos.push(-w, t, 0, w, t, 0); }
  pos.push(0, 1, 0);
  for (let k = 0; k < lv.length - 1; k++) { const a = k * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  const l = (lv.length - 1) * 2; idx.push(l, l + 1, l + 2);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  return g;
}

const GRASS_VERT_PARS = /* glsl */`
uniform sampler2D gA; uniform sampler2D gC;
uniform vec2 gOrigin; uniform vec2 gSize;
uniform vec3 gCenter; uniform float gR; uniform float gTime; uniform float gWidth;
uniform vec3 gPlayer; uniform vec4 gWash;
uniform float gHexOff[NHEX];
uniform vec3 gTip[NHEX];
attribute vec4 aBlade;
varying vec3 vGCol; varying float vGT;
float gHeight(vec2 p) {
  vec2 f = p - gOrigin; vec2 i0 = floor(f); vec2 u = f - i0;
  ivec2 c = ivec2(clamp(i0, vec2(0.0), gSize - 2.0));
  float a = texelFetch(gA, c, 0).r, b = texelFetch(gA, c + ivec2(1, 0), 0).r;
  float d = texelFetch(gA, c + ivec2(0, 1), 0).r, e = texelFetch(gA, c + ivec2(1, 1), 0).r;
  return mix(mix(a, b, u.x), mix(d, e, u.x), u.y);
}
`;
const GRASS_VERT_MAIN = /* glsl */`
  float S = 2.0 * gR;
  vec2 rel = mod(aBlade.xy - gCenter.xz + 0.5 * S, S) - 0.5 * S;
  vec2 wp = gCenter.xz + rel;
  float dist = length(rel);
  ivec2 ci = ivec2(clamp(floor(wp - gOrigin + 0.5), vec2(0.0), gSize - 1.0));
  vec4 GA = texelFetch(gA, ci, 0);
  vec4 GC = texelFetch(gC, ci, 0);
  int hid = int(GA.g + 0.5);
  float alive = step(0.0, GA.g) * step(aBlade.z, GA.b);
  hid = clamp(hid, 0, NHEX - 1);
  float r1 = fract(aBlade.z * 13.71 + aBlade.w * 3.17), r2 = fract(aBlade.w * 7.93 + aBlade.z * 1.61);
  float fade = (1.0 - smoothstep(gR * 0.62, gR, dist));
  float hgt = GC.a * 1.5 * (0.6 + 0.8 * aBlade.w) * alive * fade;
  float y0 = gHeight(wp) + gHexOff[hid] - 0.04;
  // vu de haut (planeur), l'herbe s'efface : sinon elle fourmille en points
  hgt *= 1.0 - smoothstep(7.0, 15.0, gCenter.y - y0);
  float ang = r1 * 6.2832;
  vec2 dirB = vec2(cos(ang), sin(ang));
  vec2 side = vec2(-dirB.y, dirB.x);
  float t = position.y;
  // vent : houle lente + rafales qui traversent la prairie
  float gust = sin(dot(wp, vec2(0.045, 0.03)) - gTime * 0.85);
  float wind = sin(gTime * 1.7 + wp.x * 0.21 + wp.y * 0.17 + r2 * 2.0) * 0.35 + sin(gTime * 3.3 + wp.x * 0.7 - wp.y * 0.5) * 0.12 + max(gust, 0.0) * 0.55;
  vec2 lean = dirB * (0.12 + 0.28 * r2) + normalize(vec2(0.8, 0.6)) * wind * 0.7;
  // le joueur couche l'herbe autour de lui
  vec2 pd = wp - gPlayer.xz; float pl = length(pd);
  float push = (1.0 - smoothstep(0.25, 1.5, pl)) * step(abs(gPlayer.y - y0), 1.6);
  lean += (pd / max(pl, 0.001)) * push * 1.3;
  // souffle d'un hélicoptère en vol stationnaire : l'herbe se couche en cercle et frémit
  vec2 wd = wp - gWash.xz; float wl = length(wd);
  float wk = gWash.w * (1.0 - smoothstep(2.5, 11.0, wl)) * (1.0 - smoothstep(3.0, 20.0, gWash.y - y0));
  lean += (wd / max(wl, 0.001)) * wk * (1.25 + 0.4 * sin(gTime * 24.0 + wl * 1.9 + r1 * 6.0));
  float bt = t * t;
  float wdt = gWidth * (0.75 + 0.5 * r2) * (1.0 + dist / gR * 1.4) * step(0.003, hgt); // brin éteint = dégénéré
  vec3 gp = vec3(wp.x + side.x * position.x * wdt * (1.0 - 0.2 * t), y0 + t * hgt, wp.y + side.y * position.x * wdt * (1.0 - 0.2 * t));
  gp.xz += lean * bt * hgt;
  gp.y -= min(length(lean), 1.2) * bt * hgt * 0.38;
  vec3 tip = gTip[hid];
  vec3 baseC = GC.rgb;
  vGCol = mix(baseC * 0.68, mix(baseC, tip, 0.7) * 1.05, smoothstep(0.0, 1.0, t));
  vGCol *= 0.86 + 0.28 * r1;
  vGT = t;
  vec3 objectNormal = normalize(vec3(dirB.x, 0.0, dirB.y) * 0.35 + vec3(lean.x * 0.3, 1.0, lean.y * 0.3));
`;

function makeGrassMaterial(world, data, R, width) {
  const tips = world.hexes.map((h) => new THREE.Color((GRASS[h.biome] || GRASS.verdance).tip));
  const uniforms = {
    gA: { value: data.tA }, gC: { value: data.tC },
    gOrigin: { value: new THREE.Vector2(world.bounds.minX, world.bounds.minZ) },
    gSize: { value: new THREE.Vector2(data.W, data.D) },
    gCenter: { value: new THREE.Vector3() }, gR: { value: R }, gTime: { value: 0 }, gWidth: { value: width },
    gPlayer: { value: new THREE.Vector3(0, -999, 0) }, gWash: { value: new THREE.Vector4(0, -999, 0, 0) },
    gHexOff: { value: world.hexes.map(() => 0) },
    gTip: { value: tips },
  };
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = `#define NHEX ${world.hexes.length}\n` + sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + GRASS_VERT_PARS)
      .replace('#include <beginnormal_vertex>', GRASS_VERT_MAIN)
      .replace('#include <begin_vertex>', 'vec3 transformed = gp;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGCol; varying float vGT;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( vGCol, opacity );')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = gl_FrontFacing ? 1.0 : -1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGCol * (0.05 + 0.15 * vGT * vGT);');
  };
  mat.customProgramCacheKey = () => 'grass' + world.hexes.length;
  mat.userData.u = uniforms;
  return mat;
}

const GRASS_Q = { ultra: [[60, 150000, 0.05], [15, 36000, 0.04]], high: [[46, 85000, 0.055], [13, 20000, 0.045]], med: [[32, 38000, 0.06]], low: [[22, 13000, 0.075]] };

export class Grass {
  constructor(world, quality, mobile) {
    this.world = world;
    const data = buildGroundData(world);
    this.group = new THREE.Group();
    this.mats = [];
    const layers = GRASS_Q[quality] || GRASS_Q.high;
    let seed = 1234567;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (const [R, N0, width] of layers) {
      const N = Math.round(N0 * (mobile ? 0.55 : 1));
      const geo = bladeGeometry();
      const S = 2 * R, a = new Float32Array(N * 4);
      // répartition stratifiée (pas de trous ni de paquets)
      const g = Math.ceil(Math.sqrt(N)), cell = S / g;
      for (let k = 0; k < N; k++) {
        const gi = k % g, gj = Math.floor(k / g);
        a[k * 4] = (gi + rnd()) * cell; a[k * 4 + 1] = (gj + rnd()) * cell; a[k * 4 + 2] = rnd(); a[k * 4 + 3] = rnd();
      }
      geo.setAttribute('aBlade', new THREE.InstancedBufferAttribute(a, 4));
      geo.instanceCount = N;
      const mat = makeGrassMaterial(world, data, R, width);
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false;
      this.group.add(m); this.mats.push(mat);
    }
  }
  update(t, cam, player, wash) {
    const off = this.world.hexes;
    for (const m of this.mats) {
      const u = m.userData.u;
      u.gTime.value = t; u.gCenter.value.copy(cam);
      if (player) u.gPlayer.value.copy(player); else u.gPlayer.value.set(0, -999, 0);
      if (wash) u.gWash.value.copy(wash); else u.gWash.value.set(0, -999, 0, 0);
      const a = u.gHexOff.value;
      for (let i = 0; i < off.length; i++) a[i] = off[i].state === 'gone' ? -9999 : off[i].offsetY;
    }
  }
  dispose() { for (const c of this.group.children) { c.geometry.dispose(); c.material.dispose(); } }
}

// ---------- Eau ----------
const WATER_VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
varying vec3 vW;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const WATER_FRAG = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform float time; uniform vec3 sunDir; uniform vec4 pond; uniform float bank; uniform float wy; uniform float kind;
uniform vec3 cShallow; uniform vec3 cDeep; uniform vec3 isl[3];
varying vec3 vW;
float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
float waves(vec2 p) {
  return vn(p * 0.9 + vec2(time * 0.35, time * 0.2)) * 0.5 + vn(p * 2.1 - vec2(time * 0.5, -time * 0.3)) * 0.3 + vn(p * 4.7 + vec2(-time * 0.8, time * 0.6)) * 0.2;
}
vec3 skyCol(vec3 d) {
  float y = d.y;
  vec3 top = vec3(0.3, 0.22, 0.55), mid = vec3(0.6, 0.42, 0.72), hor = vec3(1.0, 0.68, 0.6);
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.35, y));
  return mix(c, top, smoothstep(0.35, 1.0, y));
}
void main() {
  vec2 p = vW.xz;
  float e = 0.12;
  float h0 = waves(p), hx = waves(p + vec2(e, 0.0)), hz = waves(p + vec2(0.0, e));
  float far = smoothstep(18.0, 80.0, length(cameraPosition - vW));
  vec3 N = normalize(vec3(-(hx - h0) / e * 0.22 * (1.0 - far * 0.85), 1.0, -(hz - h0) / e * 0.22 * (1.0 - far * 0.85)));
  vec3 V = normalize(cameraPosition - vW);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 R = reflect(-V, N);
  vec3 refl = skyCol(vec3(R.x, abs(R.y), R.z));
  float spec = (pow(max(dot(R, sunDir), 0.0), 220.0) * 1.6 * (1.0 - far) + pow(max(dot(R, sunDir), 0.0), 24.0) * 0.1);
  // profondeur analytique de la cuvette
  float dd = length(p - pond.xy) / pond.z;
  float bottom = bank - pond.w * max(0.0, 1.0 - dd * dd);
  for (int k = 0; k < 3; k++) {
    if (isl[k].z <= 0.0) continue;
    float ti = 1.0 - min(1.0, length(p - isl[k].xy) / isl[k].z);
    bottom += (bank + 0.9 - bottom) * min(1.0, ti * ti * (3.0 - 2.0 * ti) * 1.6);
  }
  float depth = max(0.0, wy - bottom);
  vec3 deep = sRGBTransferEOTF(vec4(cDeep, 1.0)).rgb, shal = sRGBTransferEOTF(vec4(cShallow, 1.0)).rgb;
  vec3 body = mix(shal, deep, smoothstep(0.0, 2.4, depth) * 0.8);
  // reflets de lumière sur le fond (caustiques)
  float ca = vn(p * 3.0 + time * 0.6) * vn(p * 2.3 - time * 0.45);
  body += shal * smoothstep(0.25, 0.6, ca) * (1.0 - smoothstep(0.3, 1.8, depth)) * 0.6 * (1.0 - far);
  vec3 col = mix(body, sRGBTransferEOTF(vec4(refl, 1.0)).rgb, fres * 0.7) + vec3(1.0, 0.82, 0.62) * spec;
  // écume au bord
  float foam = (1.0 - smoothstep(0.02, 0.34, depth + (vn(p * 5.0 + time) - 0.5) * 0.12));
  foam *= 0.55 + 0.45 * sin(time * 2.2 - dd * 40.0);
  col = mix(col, vec3(1.0), clamp(foam, 0.0, 1.0) * 0.75);
  // bassin de cristal : lueur interne
  col += kind * shal * (0.35 + 0.25 * sin(time * 1.3 + dd * 9.0)) * (1.0 - smoothstep(0.0, 1.0, dd));
  float a = mix(0.5, 0.9, smoothstep(0.0, 1.2, depth));
  a = max(a, fres * 0.9);
  a = max(a, foam * 0.9);
  gl_FragColor = linearToOutputTexel(vec4(col, a));
  #include <fog_fragment>
}`;

// Lave : coulée lumineuse opaque (cratère du volcan)
const LAVA_FRAG = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform float time; uniform vec4 pond;
varying vec3 vW;
float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vW.xz;
  float n = vn(p * 0.55 + vec2(time * 0.12, time * 0.07)) * 0.6 + vn(p * 1.7 - vec2(time * 0.2, -time * 0.15)) * 0.4;
  float crust = smoothstep(0.42, 0.62, n);
  float dd = length(p - pond.xy) / pond.z;
  vec3 hot = vec3(1.0, 0.62, 0.12), mid = vec3(1.0, 0.24, 0.04), cr = vec3(0.16, 0.06, 0.06);
  vec3 c = mix(mix(hot, mid, smoothstep(0.2, 0.55, n)), cr, crust * 0.85);
  c *= 1.15 + 0.25 * sin(time * 2.0 + n * 9.0);
  c = mix(c, cr, smoothstep(0.85, 1.0, dd) * 0.6);
  gl_FragColor = linearToOutputTexel(vec4(c, 1.0));
  #include <fog_fragment>
}`;

// Matériau d'eau d'un bassin (coordonnées monde) : p = { x, z, r, depth, L, y, kind }
export function makeWaterMaterial(p) {
  if (p.kind === 2) {
    return new THREE.ShaderMaterial({
      fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 }, pond: { value: new THREE.Vector4(p.x, p.z, p.r, p.depth) } }]),
      vertexShader: WATER_VERT, fragmentShader: LAVA_FRAG,
    });
  }
  const isl = [0, 1, 2].map((k) => { const it = p.islets && p.islets[k]; return it ? new THREE.Vector3(it.x, it.z, it.r) : new THREE.Vector3(0, 0, 0); });
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      time: { value: 0 }, sunDir: { value: SUN_DIR.clone() }, pond: { value: new THREE.Vector4(p.x, p.z, p.r, p.depth) },
      bank: { value: p.L - 0.15 }, wy: { value: p.y }, kind: { value: p.kind === 1 ? 1 : p.kind === 4 ? 0.35 : 0 }, isl: { value: isl },
      cShallow: { value: new THREE.Color(p.kind === 1 ? '#9ff6ff' : p.kind === 4 ? '#bff8ec' : '#6af0dc') }, cDeep: { value: new THREE.Color(p.kind === 1 ? '#6a50d0' : p.kind === 4 ? '#3fb0b8' : '#3aa2c8') },
    }]),
    vertexShader: WATER_VERT, fragmentShader: WATER_FRAG,
  });
}

export function buildWater(world) {
  const out = [];
  for (const p of world.ponds) {
    if (p.kind === 3) continue; // glace : dessinée par le terrain
    const h = world.hexes[p.hex];
    const mat = makeWaterMaterial(p);
    const g = new THREE.CircleGeometry(p.r * 1.02, p.big ? 96 : 56); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, mat); m.renderOrder = p.kind === 2 ? 0 : 2; m.position.set(p.x, p.y, p.z); // centré : la marée peut l'agrandir
    out.push({ mesh: m, mat, hex: h, p });
  }
  return out;
}

// Parcelle d'herbe autonome (salon) : brins répartis dans un hexagone local, vent en shader
export function makePatchGrass({ count = 6000, radius = 7, height = 0.32, base = '#3a9a5e', tip = '#b4ee8a', width = 0.05, avoid = [] }) {
  const geo = bladeGeometry();
  const a = new Float32Array(count * 4);
  let sd = 424242; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  let k = 0, tries = 0;
  while (k < count && tries++ < count * 4) {
    const x = (rnd() * 2 - 1) * radius, z = (rnd() * 2 - 1) * radius;
    const hn = Math.max(Math.abs(z), Math.abs(0.866 * x + 0.5 * z), Math.abs(0.866 * x - 0.5 * z)) / radius;
    if (hn > 0.97) continue;
    if (avoid.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < o.r * o.r)) continue;
    a[k * 4] = x; a[k * 4 + 1] = z; a[k * 4 + 2] = rnd(); a[k * 4 + 3] = rnd() * (1 - hn * 0.5); k++;
  }
  geo.setAttribute('aBlade', new THREE.InstancedBufferAttribute(a, 4));
  geo.instanceCount = k;
  const u = { gTime: { value: 0 }, gH: { value: height }, gW: { value: width }, gBase: { value: new THREE.Color(base) }, gTip: { value: new THREE.Color(tip) } };
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
uniform float gTime; uniform float gH; uniform float gW; uniform vec3 gBase; uniform vec3 gTip;
attribute vec4 aBlade; varying vec3 vGCol; varying float vGT;`)
      .replace('#include <beginnormal_vertex>', `
  vec2 wp = aBlade.xy;
  float r1 = fract(aBlade.z * 13.71 + aBlade.w * 3.17), r2 = fract(aBlade.w * 7.93 + aBlade.z * 1.61);
  float hgt = gH * (0.55 + 0.9 * aBlade.w);
  float ang = r1 * 6.2832; vec2 dirB = vec2(cos(ang), sin(ang)); vec2 side = vec2(-dirB.y, dirB.x);
  float t = position.y;
  float gust = sin(dot(wp, vec2(0.35, 0.2)) - gTime * 1.1);
  float wind = sin(gTime * 1.9 + wp.x * 0.8 + wp.y * 0.6 + r2 * 2.0) * 0.3 + max(gust, 0.0) * 0.45;
  vec2 lean = dirB * (0.12 + 0.25 * r2) + vec2(0.8, 0.6) * wind * 0.7;
  float bt = t * t, wdt = gW * (0.75 + 0.5 * r2);
  vec3 gp = vec3(wp.x + side.x * position.x * wdt, t * hgt, wp.y + side.y * position.x * wdt);
  gp.xz += lean * bt * hgt; gp.y -= min(length(lean), 1.2) * bt * hgt * 0.38;
  vGCol = mix(gBase * 0.7, mix(gBase, gTip, 0.75), t) * (0.86 + 0.28 * r1); vGT = t;
  vec3 objectNormal = normalize(vec3(dirB.x, 0.0, dirB.y) * 0.35 + vec3(lean.x * 0.3, 1.0, lean.y * 0.3));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = gp;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGCol; varying float vGT;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( vGCol, opacity );')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = gl_FrontFacing ? 1.0 : -1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGCol * (0.05 + 0.15 * vGT * vGT);');
  };
  mat.customProgramCacheKey = () => 'patchgrass';
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true;
  m.userData.tick = (t) => { u.gTime.value = t; };
  return m;
}

// Cascade : bande d'eau qui défile, plus une brume au pied
export const FALL_MAT = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { time: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `varying vec2 vUv; uniform float time;
    float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
    void main(){
      vec2 p = vUv;
      float s = vn(vec2(p.x * 14.0, p.y * 3.0 + time * 2.6)) * 0.6 + vn(vec2(p.x * 30.0, p.y * 7.0 + time * 4.2)) * 0.4;
      float edge = smoothstep(0.0, 0.18, p.x) * (1.0 - smoothstep(0.82, 1.0, p.x));
      float a = edge * (0.45 + 0.55 * s) * smoothstep(0.0, 0.35, p.y);
      vec3 c = mix(vec3(0.45, 0.85, 1.0), vec3(1.0), smoothstep(0.55, 0.9, s));
      c = mix(c, vec3(1.0), smoothstep(0.85, 1.0, p.y) * 0.8);
      gl_FragColor = linearToOutputTexel(vec4(sRGBTransferEOTF(vec4(c, 1.0)).rgb, a * 0.9));
    }`,
});
export function makeWaterfall(w, h) {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(w, h, 1, 12);
  // légère courbe : l'eau sort vers l'avant puis tombe
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const t = (h / 2 - pos.getY(i)) / h; pos.setZ(i, Math.sqrt(t) * w * 0.55); }
  geo.translate(0, -h / 2, 0);
  const sheet = new THREE.Mesh(geo, FALL_MAT); sheet.renderOrder = 3; g.add(sheet);
  return g;
}

// Lucioles locales (salon) : nuage de points animé en shader
export function makeFireflies(n = 70, box = [16, 6, 12]) {
  const a = new Float32Array(n * 3), r = new Float32Array(n * 2);
  let sd = 777; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  for (let i = 0; i < n; i++) { a[i * 3] = (rnd() - 0.5) * box[0]; a[i * 3 + 1] = rnd() * box[1]; a[i * 3 + 2] = (rnd() - 0.5) * box[2]; r[i * 2] = rnd(); r[i * 2 + 1] = rnd(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
  g.setAttribute('aR', new THREE.Float32BufferAttribute(r, 2));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, pr: { value: 1 } },
    vertexShader: `uniform float time; uniform float pr; attribute vec2 aR; varying float vA; varying vec3 vC;
      void main(){
        vec3 p = position + vec3(sin(time * 0.5 + aR.x * 6.28) * 0.8, sin(time * 0.7 + aR.y * 9.0) * 0.5, cos(time * 0.4 + aR.y * 6.28) * 0.8);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        vA = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(time * (1.2 + aR.x * 2.0) + aR.y * 30.0), 2.0);
        vC = mix(vec3(1.0, 0.86, 0.45), vec3(0.6, 1.0, 0.95), step(0.65, aR.x));
        gl_PointSize = (4.0 + 5.0 * vA) * pr * 10.0 / max(1.0, -mv.z) + 1.5;
      }`,
    fragmentShader: `varying float vA; varying vec3 vC;
      void main(){ float r = length(gl_PointCoord - 0.5); float a = (1.0 - smoothstep(0.0, 0.5, r));
        gl_FragColor = linearToOutputTexel(vec4(sRGBTransferEOTF(vec4(vC, 1.0)).rgb * a * vA * 1.5, a * vA)); }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false;
  pts.userData.tick = (t, pr) => { mat.uniforms.time.value = t; mat.uniforms.pr.value = pr || 1; };
  return pts;
}

// Rayons de lumière (god rays) : plans additifs en dégradé
export function makeLightShafts(n = 5, spread = 24, len = 60) {
  const g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying float vK; attribute float aK; void main(){ vUv = uv; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying float vK; uniform float time;
      void main(){ float a = smoothstep(0.0, 0.5, vUv.x) * (1.0 - smoothstep(0.5, 1.0, vUv.x)) * smoothstep(0.0, 0.6, vUv.y) * (0.55 + 0.45 * sin(time * 0.35 + vK * 6.0));
        gl_FragColor = linearToOutputTexel(vec4(sRGBTransferEOTF(vec4(1.0, 0.82, 0.62, 1.0)).rgb * a * 0.16, a * 0.16)); }`,
  });
  for (let i = 0; i < n; i++) {
    const w = 2.5 + (i % 3) * 1.6;
    const geo = new THREE.PlaneGeometry(w, len); geo.translate(0, -len / 2, 0);
    geo.setAttribute('aK', new THREE.Float32BufferAttribute(new Array(geo.attributes.position.count).fill(i / n), 1));
    const m = new THREE.Mesh(geo, mat);
    m.position.set((i / (n - 1) - 0.5) * spread, 0, -i * 1.5);
    m.rotation.set(0, 0, 0.5 + (i % 2) * 0.06);
    g.add(m);
  }
  g.userData.tick = (t) => { mat.uniforms.time.value = t; };
  return g;
}

// ---------- Lucioles / pollen ----------
// Particules lumineuses qui flottent autour de la caméra (enroulées comme l'herbe)
export class Motes {
  constructor(world, n = 420, R = 34) {
    this.world = world; this.R = R;
    const a = new Float32Array(n * 4);
    let s = 98765; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < n; i++) { a[i * 4] = rnd() * 2 * R; a[i * 4 + 1] = rnd() * 2 * R; a[i * 4 + 2] = rnd(); a[i * 4 + 3] = rnd(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aM', new THREE.Float32BufferAttribute(a, 4));
    const data = buildGroundData(world);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      defines: { NHEX: world.hexes.length },
      uniforms: {
        gA: { value: data.tA }, gOrigin: { value: new THREE.Vector2(world.bounds.minX, world.bounds.minZ) }, gSize: { value: new THREE.Vector2(data.W, data.D) },
        gCenter: { value: new THREE.Vector3() }, gR: { value: R }, gTime: { value: 0 }, gHexOff: { value: world.hexes.map(() => 0) }, pr: { value: 1 }, gK: { value: 1 },
      },
      vertexShader: /* glsl */`
        uniform sampler2D gA; uniform vec2 gOrigin; uniform vec2 gSize; uniform vec3 gCenter; uniform float gR; uniform float gTime; uniform float pr; uniform float gK;
        uniform float gHexOff[NHEX];
        attribute vec4 aM; varying float vA; varying vec3 vC;
        void main() {
          float S = 2.0 * gR;
          vec2 drift = vec2(sin(gTime * 0.3 + aM.z * 6.28), cos(gTime * 0.25 + aM.w * 6.28)) * 1.5;
          vec2 rel = mod(aM.xy + drift - gCenter.xz + 0.5 * S, S) - 0.5 * S;
          vec2 wp = gCenter.xz + rel;
          ivec2 ci = ivec2(clamp(floor(wp - gOrigin + 0.5), vec2(0.0), gSize - 1.0));
          vec4 A = texelFetch(gA, ci, 0);
          int hid = clamp(int(A.g + 0.5), 0, NHEX - 1);
          float y = A.r + gHexOff[hid] + 0.4 + aM.w * 3.2 + sin(gTime * (0.6 + aM.z) + aM.w * 9.0) * 0.35;
          vec4 mv = viewMatrix * vec4(wp.x, y, wp.y, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.5 + 0.5 * sin(gTime * (1.5 + aM.z * 2.0) + aM.w * 40.0);
          vA = gK * tw * (1.0 - smoothstep(gR * 0.5, gR, length(rel))) * step(0.0, A.g) * step(0.08, A.b + 0.08);
          vC = mix(vec3(1.0, 0.85, 0.45), vec3(0.55, 1.0, 0.95), step(0.6, aM.z));
          gl_PointSize = (2.0 + 3.0 * tw) * pr * 18.0 / max(1.0, -mv.z) + 1.0;
        }`,
      fragmentShader: /* glsl */`
        varying float vA; varying vec3 vC;
        void main() {
          vec2 d = gl_PointCoord - 0.5; float r = length(d);
          float a = (1.0 - smoothstep(0.0, 0.5, r));
          gl_FragColor = linearToOutputTexel(vec4(sRGBTransferEOTF(vec4(vC, 1.0)).rgb * a * vA * 1.1, a * vA));
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = 6;
  }
  update(t, cam, pixelRatio) {
    const u = this.mat.uniforms;
    u.gTime.value = t; u.gCenter.value.copy(cam); u.pr.value = pixelRatio || 1;
    // lucioles seulement près du sol (vu du planeur, elles ressemblaient à des reflets parasites)
    const g = this.world.groundAt(cam.x, cam.z), alt = g > -1e9 ? cam.y - g : 99;
    u.gK.value = Math.max(0, Math.min(1, (7 - alt) / 4));
    this.points.visible = u.gK.value > 0;
    const a = u.gHexOff.value, hx = this.world.hexes;
    for (let i = 0; i < hx.length; i++) a[i] = hx[i].state === 'gone' ? -9999 : hx[i].offsetY;
  }
  dispose() { this.points.geometry.dispose(); this.mat.dispose(); }
}

// ---------- Météo : neige (Givrecime) ou sable porté par le vent (Mer de Dunes) ----------
// Une boîte de particules centrée sur la caméra (enroulement modulo) ; k : intensité (tempête = 1)
export class Weather {
  constructor(kind, n = 2600, R = 46) {
    this.kind = kind; this.R = R; this.k = 0.35;
    const a = new Float32Array(n * 4);
    let sd = 13579; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    for (let i = 0; i < n; i++) { a[i * 4] = rnd(); a[i * 4 + 1] = rnd(); a[i * 4 + 2] = rnd(); a[i * 4 + 3] = rnd(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aM', new THREE.Float32BufferAttribute(a, 4));
    const snow = kind === 'snow';
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { gC: { value: new THREE.Vector3() }, gR: { value: R }, gT: { value: 0 }, pr: { value: 1 }, gK: { value: 0.35 }, wind: { value: new THREE.Vector2(snow ? 1.2 : 9, snow ? 0.5 : 3) },
        col: { value: new THREE.Color(snow ? '#ffffff' : '#f0c890') } },
      vertexShader: /* glsl */`
        uniform vec3 gC; uniform float gR, gT, pr, gK; uniform vec2 wind; attribute vec4 aM; varying float vA;
        void main() {
          float S = 2.0 * gR;
          float fall = ${snow ? '1.6 + aM.w * 1.4' : '0.25 + aM.w * 0.5'};
          vec3 p = vec3(aM.x, aM.y, aM.z) * S;
          p.y -= gT * fall;
          p.xz += wind * gT * (0.6 + aM.w * 0.8) * (0.4 + gK);
          p.x += sin(gT * (0.7 + aM.w) + aM.z * 20.0) * ${snow ? '0.9' : '0.4'};
          vec3 rel = mod(p - gC + 0.5 * S, S) - 0.5 * S;
          vec4 mv = viewMatrix * vec4(gC + rel, 1.0);
          gl_Position = projectionMatrix * mv;
          float on = step(aM.w, gK);   // en tempête, toutes les particules apparaissent
          vA = on * (1.0 - smoothstep(gR * 0.55, gR, length(rel))) * smoothstep(0.3, 2.0, -mv.z);
          gl_PointSize = ${snow ? '(1.6 + aM.x * 2.2)' : '(1.0 + aM.x * 1.6)'} * pr * 30.0 / max(1.0, -mv.z) + 0.6;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 col; varying float vA;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          float a = (1.0 - smoothstep(0.15, 0.5, r)) * vA;
          if (a < 0.01) discard;
          gl_FragColor = linearToOutputTexel(vec4(col, a * ${snow ? '0.9' : '0.55'}));
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = 7;
  }
  update(t, cam, pixelRatio, storm = 0) {
    const u = this.mat.uniforms;
    u.gT.value = t; u.gC.value.copy(cam); u.pr.value = pixelRatio || 1;
    const target = 0.35 + 0.65 * storm;
    u.gK.value += (target - u.gK.value) * 0.05;
  }
  dispose() { this.points.geometry.dispose(); this.mat.dispose(); }
}
