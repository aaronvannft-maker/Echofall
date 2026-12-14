// Modèles 3D : packs CC0 (domaine public) de Kenney (kenney.nl) et Quaternius (quaternius.com).
// Voir public/models/CREDITS.txt. Si un fichier ne charge pas, le jeu retombe sur les modèles procéduraux.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export const CHAR_VARIANTS = [
  'mini_male_a', 'mini_female_b', 'mini_male_d', 'mini_female_c', 'mini_male_e', 'mini_female_d',
  'mini_male_b', 'mini_female_e', 'mini_male_f', 'mini_female_f', 'mini_male_c', 'mini_female_a',
];
// arme → modèle du Blaster Kit, longueur réelle (m)
export const GUN_MODEL = {
  aiguille: ['blaster_h', 0.42], ruche: ['blaster_j', 0.55], strate: ['blaster_d', 0.8], eventail: ['blaster_m', 0.66],
  lancier: ['blaster_e', 1.08], refracteur: ['blaster_q', 0.72], orage: ['blaster_i', 0.7],
};
const STATIC = [
  'tree_oak', 'tree_fat', 'tree_pine', 'tree_pine_tall', 'tree_dark', 'tree_autumn',
  'bush', 'bush_large', 'rock_tall', 'rock_small', 'crystal', 'crystal_rock',
  'stump', 'flower_red', 'mushroom_red', 'crate', 'chest', 'cargo_ship', 'grenade',
];
export const CHAR_H = 1.86; // taille d'un voyageur (m)

const store = new Map();
let readyP = null;
export function loadAssets(onProgress) {
  if (readyP) return readyP;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const names = [...new Set([...CHAR_VARIANTS, ...Object.values(GUN_MODEL).map((g) => g[0]), ...STATIC])];
  let done = 0;
  const base = (import.meta.env && import.meta.env.BASE_URL) || '/';
  readyP = Promise.all(names.map((n) => loader.loadAsync(`${base}models/${n}.glb`)
    .then((g) => { store.set(n, g); })
    .catch((e) => { console.warn('Modèle indisponible :', n, e && e.message); })
    .finally(() => { done++; if (onProgress) onProgress(done / names.length); })));
  return readyP;
}
export const hasModel = (n) => store.has(n);

// ---------- Matériaux ----------
const lamCache = new Map();
function toLambert(m, shared = true) {
  if (shared && lamCache.has(m)) return lamCache.get(m);
  const l = new THREE.MeshLambertMaterial({ color: m.color, map: m.map || null, side: m.side });
  l.name = m.name;
  if (shared) lamCache.set(m, l);
  return l;
}
function cloneScene(name, sharedMats = true) {
  const g = store.get(name);
  const s = g.scene.clone(true);
  s.traverse((o) => { if (o.isMesh) { o.material = toLambert(o.material, sharedMats); o.castShadow = true; o.receiveShadow = true; } });
  return s;
}

// ---------- Couleurs des textures « palette » → couleurs de sommets ----------
const texCache = new WeakMap();
function texPixels(tex) {
  if (texCache.has(tex)) return texCache.get(tex);
  const img = tex.image; let res = null;
  try {
    const w = img.width, h = img.height;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    res = { w, h, d: ctx.getImageData(0, 0, w, h).data, flipY: tex.flipY };
  } catch (e) { res = null; }
  texCache.set(tex, res);
  return res;
}
const _c = new THREE.Color();
function sample(px, u, v) {
  u -= Math.floor(u); v -= Math.floor(v);
  const x = Math.min(px.w - 1, Math.floor(u * px.w));
  const y = Math.min(px.h - 1, Math.floor((px.flipY ? 1 - v : v) * px.h));
  const i = (y * px.w + x) * 4;
  return _c.setRGB(px.d[i] / 255, px.d[i + 1] / 255, px.d[i + 2] / 255, THREE.SRGBColorSpace);
}

// Géométrie statique fusionnable (position, normal, color), base à y=0, centrée en x/z.
// recolor(matName, color) peut teinter les matériaux (feuillage par biome, etc.).
const geoCache = new Map();
export function staticGeo(name, recolor, key = '') {
  const ck = name + '|' + key;
  if (geoCache.has(ck)) return geoCache.get(ck);
  const g = store.get(name); if (!g) return null;
  g.scene.updateMatrixWorld(true);
  const parts = [];
  const col = new THREE.Color();
  g.scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    // les modèles meshopt sont quantifiés (Int16/Int8 normalisés) : on repasse en Float32 avant transformation
    for (const k of ['position', 'normal']) { const at = geo.attributes[k]; if (at && !(at.array instanceof Float32Array)) geo.setAttribute(k, toF32(at)); }
    geo.applyMatrix4(o.matrixWorld);
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const groups = geo.groups.length ? geo.groups : [{ start: 0, count: geo.attributes.position.count, materialIndex: 0 }];
    const n = geo.attributes.position.count, uv = geo.attributes.uv;
    const c = new Float32Array(n * 3);
    for (const gr of groups) {
      const m = mats[gr.materialIndex] || mats[0];
      const px = m.map ? texPixels(m.map) : null;
      for (let i = gr.start; i < gr.start + gr.count; i++) {
        col.copy(m.color);
        if (px && uv) col.multiply(sample(px, uv.getX(i), uv.getY(i)));
        if (recolor) recolor(m.name || '', col, i);
        c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
      }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', geo.attributes.position);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    out.setAttribute('normal', geo.attributes.normal);
    out.setAttribute('color', new THREE.BufferAttribute(c, 3));
    parts.push(out);
  });
  if (!parts.length) return null;
  let geo = parts.length === 1 ? parts[0] : mergeSimple(parts);
  geo.computeBoundingBox();
  const b = geo.boundingBox;
  geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  geo.computeBoundingBox();
  geoCache.set(ck, geo);
  return geo;
}
function toF32(at) {
  const n = at.count, out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { out[i * 3] = at.getX(i); out[i * 3 + 1] = at.getY(i); out[i * 3 + 2] = at.getZ(i); }
  return new THREE.BufferAttribute(out, 3);
}
function mergeSimple(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const a of ['position', 'normal', 'color']) {
    const arr = new Float32Array(n * 3); let o = 0;
    for (const g of list) { const src = g.attributes[a]; for (let i = 0; i < src.count; i++) { arr[o++] = src.getX(i); arr[o++] = src.getY(i); arr[o++] = src.getZ(i); } }
    out.setAttribute(a, new THREE.BufferAttribute(arr, 3));
  }
  return out;
}

// ---------- Armes ----------
const RAR_GLOW = ['#d9d4ea', '#5ec8ff', '#c77dff', '#ffc24a'];
export function makeGunModel(key, rarity, rarColor) {
  const spec = GUN_MODEL[key]; if (!spec || !store.has(spec[0])) return null;
  const inner = cloneScene(spec[0]);
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  const s = spec[1] / size.z;
  inner.scale.setScalar(s);
  // les blasters ont déjà le canon vers -Z ; origine ≈ poignée : 35 % depuis l'arrière (+Z), 55 % de la hauteur
  inner.position.set(-(box.min.x + box.max.x) / 2 * s, -(box.min.y + size.y * 0.55) * s, -(box.max.z - size.z * 0.35) * s);
  const g = new THREE.Group(); g.add(inner);
  // liseré de rareté lumineux sur les deux flancs
  const L = spec[1] * 0.42, hw = size.x * s / 2 + 0.004;
  const mat = new THREE.MeshBasicMaterial({ color: rarColor || RAR_GLOW[rarity || 0] });
  for (const sx of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.006, size.y * s * 0.07 + 0.008, L), mat);
    strip.position.set(sx * hw, size.y * s * 0.12, -spec[1] * 0.12); g.add(strip);
  }
  g.userData.len = spec[1];
  return g;
}

// ---------- Personnages ----------
const clipCache = new Map();
function charClips(name) {
  if (clipCache.has(name)) return clipCache.get(name);
  const g = store.get(name); const map = {};
  for (const c of g.animations) {
    map[c.name] = c;
    map[c.name + '~legs'] = new THREE.AnimationClip(c.name + '~legs', c.duration, c.tracks.filter((t) => !t.name.startsWith('arm-')));
  }
  clipCache.set(name, map);
  return map;
}
const _q = new THREE.Quaternion(), _ax = new THREE.Vector3(1, 0, 0);

// Renvoie un avatar animé, ou null si les modèles ne sont pas chargés.
export function makeCharAvatar(variant, color) {
  const name = CHAR_VARIANTS[((variant % CHAR_VARIANTS.length) + CHAR_VARIANTS.length) % CHAR_VARIANTS.length];
  if (!store.has(name)) return null;
  const src = store.get(name);
  const model = cloneSkinned(src.scene);
  const mats = [];
  model.traverse((o) => { if (o.isMesh) { o.material = toLambert(o.material, false); mats.push(o.material); o.castShadow = true; } });
  const box = new THREE.Box3().setFromObject(src.scene);
  const S = CHAR_H / (box.max.y - box.min.y);
  model.scale.setScalar(S); model.rotation.y = Math.PI; // face à -Z comme la caméra
  const bones = {}; model.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  // arme tenue : pivot aux épaules (le canon suit la visée)
  const holdPivot = new THREE.Group(); holdPivot.position.set(0, 0.11, 0.01);
  const hold = new THREE.Group(); hold.position.set(-0.04, -0.01, 0.2); hold.rotation.y = Math.PI;
  holdPivot.add(hold);
  const torso = bones.torso || model;
  torso.add(holdPivot);
  model.updateMatrixWorld(true);
  const ws = torso.getWorldScale(new THREE.Vector3()).x || S;
  hold.scale.setScalar(0.95 / ws);
  // planeur
  const glider = makeGlider(color);
  glider.position.y = 2.55; glider.visible = false;
  const group = new THREE.Group(); group.add(model, glider);
  const mixer = new THREE.AnimationMixer(model);
  const clips = charClips(name);
  const actions = new Map();
  const act = (k) => { if (!actions.has(k)) { const c = clips[k]; if (!c) return null; const a = mixer.clipAction(c); actions.set(k, a); } return actions.get(k); };
  const holdA = act('holding-both');
  if (holdA) { holdA.play(); holdA.setEffectiveWeight(0); }
  let cur = null, dieA = null;
  const av = {
    group, glider, hold, mats, model, kind: 'model',
    setColor(c) { glider.material.color.set(c); glider.material.emissive.set(c).multiplyScalar(0.35); },
    setEcho(on, col) {
      for (const m of mats) { m.transparent = on; m.opacity = on ? 0.38 : 1; m.depthWrite = !on; m.color.set(on ? col : '#ffffff'); m.needsUpdate = true; }
    },
    // s = { spd, pitch, fall, glide, crouch, vy, armed, dead }
    animate(dt, s) {
      let k, rate = 1;
      if (s.dead) k = 'die';
      else if (s.fall || s.glide) k = 'fall';
      else if (s.vy > 2.2) k = 'jump';
      else if (s.vy < -4) k = 'fall';
      else if (s.crouch) k = 'crouch';
      else if (s.spd > 6.2) { k = 'sprint'; rate = s.spd / 7.5; }
      else if (s.spd > 0.6) { k = 'walk'; rate = Math.max(0.6, s.spd / 3.6); }
      else k = 'idle';
      const armed = s.armed && !s.dead && !s.fall;
      const key = k === 'die' ? 'die' : k + (armed ? '~legs' : '');
      if (key !== cur) {
        const a = act(key) || act('idle');
        if (a) {
          a.reset(); a.enabled = true;
          if (k === 'die') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; dieA = a; }
          else a.setLoop(THREE.LoopRepeat, Infinity);
          const prev = cur && actions.get(cur);
          a.play();
          if (prev && prev !== a) a.crossFadeFrom(prev, k === 'die' ? 0.1 : 0.18, false);
        }
        cur = key;
      }
      const ca = actions.get(cur); if (ca && cur !== 'die') ca.timeScale = rate;
      if (holdA) holdA.setEffectiveWeight(armed ? 1 : 0);
      mixer.update(dt);
      // visée verticale : bras, tête et arme suivent le regard
      if (!s.dead) {
        const p = Math.max(-1.1, Math.min(1.1, s.pitch || 0));
        if (armed) {
          _q.setFromAxisAngle(_ax, -p);
          if (bones['arm-right']) bones['arm-right'].quaternion.premultiply(_q);
          if (bones['arm-left']) bones['arm-left'].quaternion.premultiply(_q);
        }
        _q.setFromAxisAngle(_ax, -p * 0.45);
        if (bones.head) bones.head.quaternion.premultiply(_q);
        holdPivot.rotation.x = -p;
      }
      hold.visible = armed;
    },
    dispose() { mixer.stopAllAction(); },
  };
  av.setColor(color);
  return av;
}

export function makeGlider(color) {
  // aile arquée façon parapente : 10 segments
  const pos = [], seg = 10, span = 3.4, chord = 1.25;
  for (let i = 0; i < seg; i++) {
    const a0 = -0.95 + (1.9 * i) / seg, a1 = -0.95 + (1.9 * (i + 1)) / seg;
    const x0 = Math.sin(a0) * span / 2 / Math.sin(0.95), y0 = Math.cos(a0) * 0.9 - 0.9;
    const x1 = Math.sin(a1) * span / 2 / Math.sin(0.95), y1 = Math.cos(a1) * 0.9 - 0.9;
    pos.push(x0, y0, -chord / 2, x1, y1, -chord / 2, x1, y1, chord / 2, x0, y0, -chord / 2, x1, y1, chord / 2, x0, y0, chord / 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, emissive: new THREE.Color(color).multiplyScalar(0.35) }));
  // suspentes
  const lp = [];
  for (const sx of [-1, -0.5, 0.5, 1]) lp.push(sx * span / 2 * 0.95, -0.3 + (Math.abs(sx) === 1 ? -0.55 : 0), 0, 0, -1.6, 0);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  m.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#f4f0ff', transparent: true, opacity: 0.7 })));
  return m;
}

// ---------- Caisses, coffre, vaisseau, grenade ----------
export function makeCrateModel(relic) {
  const name = relic ? 'chest' : 'crate';
  if (!store.has(name)) return null;
  const g = new THREE.Group();
  if (!relic) {
    const src = store.get('crate');
    const s = src.scene.clone(true);
    s.traverse((o) => { if (o.isMesh) { o.material = toLambert(o.material); o.castShadow = true; o.receiveShadow = true; } });
    s.scale.setScalar(1.6); s.rotation.y = Math.PI / 2;
    g.add(s);
    const mixer = new THREE.AnimationMixer(s);
    const clip = src.animations.find((a) => a.name === 'open');
    let t = -1;
    g.userData = {
      open() { if (clip) { const a = mixer.clipAction(clip); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play(); t = 0; } },
      tick(dt) { if (t >= 0 && t < 3) { t += dt; mixer.update(dt); } },
    };
  } else {
    const s = cloneScene('chest');
    s.scale.setScalar(1.25);
    // couvercle : pivot à la charnière arrière
    const pivot = new THREE.Group(); pivot.position.set(0, 0.54, -0.39);
    const tops = []; s.traverse((o) => { if (o.isMesh && /Top/i.test(o.name)) tops.push(o); });
    for (const o of tops) { o.parent.remove(o); o.position.y -= 0.54; o.position.z += 0.39; pivot.add(o); }
    s.add(pivot); g.add(s);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 1.02), new THREE.MeshBasicMaterial({ color: '#ffc24a' }));
    trim.position.y = 0.66; g.add(trim);
    let t = -1;
    g.userData = {
      open() { t = 0; trim.material.color.set('#6a5430'); },
      tick(dt) { if (t >= 0 && t < 1) { t = Math.min(1, t + dt * 2.5); pivot.rotation.x = -1.9 * (1 - (1 - t) ** 3); } },
    };
  }
  return g;
}

export function makeShipModel() {
  if (!store.has('cargo_ship')) return null;
  const s = cloneScene('cargo_ship');
  const box = new THREE.Box3().setFromObject(s);
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const k = 52 / size.z;
  s.scale.setScalar(k); s.position.set(-c.x * k, -c.y * k, -c.z * k);
  const g = new THREE.Group(); g.add(s);
  // réacteurs lumineux à l'arrière (+Z) et liseré rose
  const glow = new THREE.MeshBasicMaterial({ color: '#7af0ff' });
  for (const x of [-0.27, 0.27]) {
    const e = new THREE.Mesh(new THREE.CircleGeometry(size.y * k * 0.2, 12), glow);
    e.position.set(x * size.x * k, -size.y * k * 0.05, size.z * k / 2 + 0.3); g.add(e);
  }
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, size.z * k * 0.7), new THREE.MeshBasicMaterial({ color: '#ff7ae0' }));
  stripe.position.set(0, size.y * k / 2 + 0.2, 0); g.add(stripe);
  return g;
}

export function makeGrenadeModel(color) {
  if (!store.has('grenade')) return null;
  const s = cloneScene('grenade', false);
  s.traverse((o) => { if (o.isMesh) o.material.color.set(color).lerp(new THREE.Color('#ffffff'), 0.35); });
  s.scale.setScalar(1.6);
  const g = new THREE.Group(); g.add(s);
  return g;
}
