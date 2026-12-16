// Modèles 3D : packs CC0 (domaine public) de Kenney (kenney.nl) et Quaternius (quaternius.com).
// Voir public/models/CREDITS.txt. Si un fichier ne charge pas, le jeu retombe sur les modèles procéduraux.
import * as THREE from 'three';
import { makeGliderModel } from './gear.js';
import { skinById } from './skins.js';
import { addArmor } from './armor.js';
import { addOutfit } from './outfits.js';
import { applyFinish } from './finish.js';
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
  tonnerre: ['blaster_b', 0.46], faucheuse: ['blaster_p', 0.95], vigie: ['blaster_f', 1.15],
};
const STATIC = [
  'tree_oak', 'tree_fat', 'tree_pine', 'tree_pine_tall', 'tree_dark', 'tree_autumn',
  'bush', 'bush_large', 'rock_tall', 'rock_small', 'crystal', 'crystal_rock',
  'stump', 'flower_red', 'mushroom_red', 'crate', 'chest', 'cargo_ship', 'grenade',
  'barrel', 'barrels', 'campfire', 'column', 'column_broken', 'fence', 'tent', 'log', 'generator', 'obelisk', 'rock_large', 'tree_palm',
  'suv', 'sedan', 'suv_luxury',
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
export const getModel = (n) => store.get(n);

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
export function makeGunModel(key, rarity, rarColor, finish = null, opt = {}) {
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
    strip.position.set(sx * hw, size.y * s * 0.12, -spec[1] * 0.12); strip.userData.noFinish = true; g.add(strip);
  }
  g.userData.len = spec[1];
  if (finish) applyFinish(g, finish, opt); // skin d'arme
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
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _ax = new THREE.Vector3(1, 0, 0), _e = new THREE.Euler();

// Émotes : soit une animation du modèle (clip), soit une pose procédurale sur les os (bras, jambes, tête, corps)
export const EMOTES = {
  wave: { name: 'Salut', ico: '👋', dur: 2.6, pose: (t, w, L) => { L('arm-right', w, 0.1, 0, -2.6 + Math.sin(t * 11) * 0.38); L('head', w, 0, 0, Math.sin(t * 5.5) * 0.12); } },
  dance: { name: 'Danse', ico: '🕺', dur: 5.5, pose: (t, w, L, P) => {
    const b = t * 8.5; L('arm-left', w, -0.3, 0, 1.3 + Math.sin(b) * 0.9); L('arm-right', w, -0.3, 0, -1.3 + Math.sin(b + Math.PI) * 0.9);
    L('leg-left', w, Math.max(0, Math.sin(b)) * 0.6, 0, 0.1); L('leg-right', w, Math.max(0, -Math.sin(b)) * 0.6, 0, -0.1); L('head', w, 0, Math.sin(b * 0.5) * 0.4, 0);
    P.position.y = 0.9 + Math.abs(Math.sin(b)) * 0.09 * w; P.rotation.y = Math.sin(t * 4.2) * 0.45 * w; P.rotation.z = Math.sin(b) * 0.06 * w; } },
  cheer: { name: 'Victoire', ico: '🙌', dur: 3.2, pose: (t, w, L, P) => {
    const b = t * 7; L('arm-left', w, 0, 0, 2.75 + Math.sin(b) * 0.15); L('arm-right', w, 0, 0, -2.75 - Math.sin(b) * 0.15); L('head', w, -0.35, 0, 0);
    const j = Math.abs(Math.sin(b * 0.5)); P.position.y = 0.9 + j * 0.35 * w; L('leg-left', w * j, 0.5, 0, 0.1); L('leg-right', w * j, 0.5, 0, -0.1); } },
  clap: { name: 'Bravo', ico: '👏', dur: 2.8, pose: (t, w, L) => { const c = Math.abs(Math.sin(t * 9)); L('arm-left', w, -1.35, 0, 0.15 + c * 0.45); L('arm-right', w, -1.35, 0, -0.15 - c * 0.45); L('head', w, 0.15 * Math.sin(t * 4.5), 0, 0); } },
  flex: { name: 'Costaud', ico: '💪', dur: 2.8, pose: (t, w, L, P) => { const k = 0.5 + 0.5 * Math.sin(t * 5); L('arm-left', w, -0.9 - k * 0.4, 0, 1.5); L('arm-right', w, -0.9 - k * 0.4, 0, -1.5); L('head', w, -0.2, 0, 0); P.rotation.y = Math.sin(t * 2.5) * 0.3 * w; } },
  yes: { name: 'Oui !', ico: '😄', dur: 1.6, clip: 'emote-yes' },
  no: { name: 'Non', ico: '🙅', dur: 1.6, clip: 'emote-no' },
  sit: { name: 'Pause', ico: '🪑', dur: Infinity, clip: 'sit', loop: true },
};
export const EMOTE_KEYS = Object.keys(EMOTES);

// Renvoie un avatar animé, ou null si les modèles ne sont pas chargés.
export function makeCharAvatar(skinId, color, gliderId = 0) {
  const skin = skinById(skinId);
  const name = CHAR_VARIANTS[skin.base % CHAR_VARIANTS.length];
  if (!store.has(name)) return null;
  const src = store.get(name);
  const model = cloneSkinned(src.scene);
  if (skin.look) applyLook(model, skin);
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
  const glider = makeGliderMount(gliderId, color);
  glider.position.y = 2.55; glider.visible = false;
  // pivot au centre du corps : la chute libre incline le personnage autour de son propre axe
  const pose = new THREE.Group(); pose.position.y = 0.9; model.position.y = -0.9; pose.add(model);
  const group = new THREE.Group(); group.add(pose, glider);
  const rest = {}; for (const k in bones) rest[k] = bones[k].quaternion.clone();
  // effet de matière du skin (ombre, spectre, or)
  const FX = { shadow: ['#4a3d6e', 1], ghost: ['#bff8ff', 0.5], gold: ['#ffd98a', 1], bronze: ['#e3a06a', 1, '#2a1206'], silver: ['#eef3ff', 1, '#1a2030'], diamond: ['#bff6ff', 1, '#0a3a4a'], echomaster: ['#d9a8ff', 1, '#3a0a4a'], carbon: ['#6a6c78', 1], night: ['#4a4a5a', 1], sand: ['#cdb894', 1], ivory: ['#f2ece2', 1], hazmat: ['#f0dc70', 1, '#141000'], chromeT: ['#d0d8e8', 1, '#0c1018'] }[skin.fx] || ['#ffffff', 1];
  const applyBase = () => { for (const m of mats) { m.color.set(FX[0]); m.transparent = FX[1] < 1; m.opacity = FX[1]; m.depthWrite = FX[1] >= 1; if (m.emissive) m.emissive.set(FX[2] || '#000000'); m.needsUpdate = true; } };
  applyBase();
  const accTicks = addAccessories(group, model, bones, skin);
  if (skin.armor) accTicks.push(...addArmor(group, model, bones, skin));
  if (skin.outfit) accTicks.push(...addOutfit(group, model, bones, skin));
  let fallW = 0, glideW = 0, tilt = 0, roll = 0, sway = Math.random() * 6;
  const mixer = new THREE.AnimationMixer(model);
  const clips = charClips(name);
  const actions = new Map();
  const act = (k) => { if (!actions.has(k)) { const c = clips[k]; if (!c) return null; const a = mixer.clipAction(c); actions.set(k, a); } return actions.get(k); };
  const holdA = act('holding-both');
  if (holdA) { holdA.play(); holdA.setEffectiveWeight(0); }
  let cur = null, dieA = null, emoteLeft = 0, emo = null;
  // Os retouchés à la main (visée, chute, émotes) : le mélangeur d'animations ne réécrit un os que si
  // sa valeur change ; avec une pose fixe (« holding-both »), la retouche s'ajouterait image après image
  // et les bras finiraient par tourner en rond. On remet donc chaque os retouché à sa valeur d'animation
  // avant la mise à jour suivante.
  const baseQ = {}, touched = new Set();
  const mark = (n) => { const b = bones[n]; if (!b) return null; if (!touched.has(n)) { touched.add(n); (baseQ[n] || (baseQ[n] = new THREE.Quaternion())).copy(b.quaternion); } return b; };
  const restoreBones = () => { for (const n of touched) bones[n].quaternion.copy(baseQ[n]); touched.clear(); };
  // pose une articulation (rotation ajoutée à la pose de repos), mélangée selon w
  const limb = (n, w, x, y, z) => { if (w < 0.01) return; const b = mark(n); if (!b) return; _q2.copy(rest[n]).multiply(_q.setFromEuler(_e.set(x, y, z))); b.quaternion.slerp(_q2, Math.min(1, w)); };
  const av = {
    group, glider, hold, mats, model, pose, kind: 'model',
    setColor(c) { glider.userData.rebuild(c); },
    setEcho(on, col) {
      if (!on) { applyBase(); return; }
      for (const m of mats) { m.transparent = true; m.opacity = 0.38; m.depthWrite = false; m.color.set(col); m.needsUpdate = true; }
    },
    skin,
    // s = { spd, pitch, fall, glide, crouch, vy, armed, dead }
    // joue une animation une fois (salon : « emote-yes » quand on est prêt, saut à l'arrivée…)
    emote(k) {
      const a = act(k); if (!a) return;
      const prev = cur && actions.get(cur);
      a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.enabled = true; a.play();
      if (prev && prev !== a) a.crossFadeFrom(prev, 0.15, false);
      cur = k; emoteLeft = clips[k].duration - 0.12;
    },
    // émote de la roue (procédurale ou animation du modèle) ; loop : jusqu'à ce qu'on bouge
    playEmote(k, loop = false) {
      const E = EMOTES[k]; if (!E) return;
      emo = { k, t: 0, dur: loop ? Infinity : E.dur, E };
      if (E.clip) { const a = act(E.clip); if (a) { const prev = cur && actions.get(cur); a.reset(); a.setLoop(E.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.enabled = true; a.play(); if (prev && prev !== a) a.crossFadeFrom(prev, 0.2, false); cur = E.clip; } }
      else { const a = act('idle'); if (a && cur !== 'idle') { const prev = cur && actions.get(cur); a.reset(); a.setLoop(THREE.LoopRepeat, Infinity); a.enabled = true; a.play(); if (prev && prev !== a) a.crossFadeFrom(prev, 0.2, false); cur = 'idle'; } }
      emoteLeft = 0;
    },
    stopEmote() { if (emo) { emo = null; pose.position.y = 0.9; pose.rotation.set(0, 0, 0); } },
    get emoting() { return !!emo; },
    animate(dt, s) {
      restoreBones();
      if (emo && (s.dead || s.fall || s.glide || s.spd > 1.2 || (s.vy || 0) > 2 || emo.t > emo.dur)) this.stopEmote();
      if (emo) {
        emo.t += dt; mixer.update(dt); for (const f of accTicks) f(dt, s); if (holdA) holdA.setEffectiveWeight(0); hold.visible = false;
        if (emo.E.pose) { const w = Math.min(1, emo.t * 5, (emo.dur - emo.t) * 5); emo.E.pose(emo.t, w, limb, pose); }
        return;
      }
      if (emoteLeft > 0) { emoteLeft -= dt; mixer.update(dt); for (const f of accTicks) f(dt, s); return; }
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
      for (const f of accTicks) f(dt, s);
      // ---- chute libre / planeur : pose du corps ----
      const kf = Math.min(1, dt * 5);
      fallW += ((s.fall && !s.dead ? 1 : 0) - fallW) * kf;
      glideW += ((s.glide && !s.dead ? 1 : 0) - glideW) * kf;
      sway += dt;
      const pc = Math.max(-1, Math.min(1, s.pitch || 0));
      // à plat ventre (≈ 72°), on pique quand on regarde vers le bas, on se redresse en regardant vers le haut
      const tiltT = fallW * (1.25 - pc * 0.4) + glideW * 0.1;
      const rollT = Math.max(-0.55, Math.min(0.55, -(s.turn || 0) * 0.22)) * (fallW + glideW * 0.6);
      tilt += (tiltT - tilt) * kf; roll += (rollT - roll) * kf;
      pose.rotation.set(-tilt + Math.sin(sway * 2.1) * 0.04 * fallW, 0, roll + Math.sin(sway * 1.3) * 0.05 * (fallW + glideW));
      glider.rotation.z = roll * 0.7;
      if (glider.visible) glider.userData.tick(dt);
      if (fallW > 0.01 || glideW > 0.01) {
        const fl = Math.sin(sway * 9) * 0.06 * fallW; // les membres battent dans le vent
        // chute : bras écartés vers l'avant, jambes écartées et pliées vers l'arrière ; planeur : bras levés vers les suspentes
        limb('arm-left', fallW, -0.7, 0, 1.5 + fl); limb('arm-right', fallW, -0.7, 0, -1.5 - fl);
        limb('leg-left', fallW, 0.55 + fl, 0, 0.32); limb('leg-right', fallW, 0.55 - fl, 0, -0.32);
        limb('head', fallW, -0.5, 0, 0);
        limb('arm-left', glideW, -0.45, 0, 1.75); limb('arm-right', glideW, -0.45, 0, -1.75);
        limb('leg-left', glideW, -0.25 + Math.sin(sway * 2) * 0.08, 0, 0.08); limb('leg-right', glideW, -0.25 - Math.sin(sway * 2) * 0.08, 0, -0.08);
      }
      // visée verticale : bras, tête et arme suivent le regard
      if (!s.dead && !s.fall && !s.glide) {
        const p = Math.max(-1.1, Math.min(1.1, s.pitch || 0));
        if (armed) {
          _q.setFromAxisAngle(_ax, -p);
          for (const n of ['arm-right', 'arm-left']) { const b = mark(n); if (b) b.quaternion.premultiply(_q); }
        }
        _q.setFromAxisAngle(_ax, -p * 0.45);
        { const b = mark('head'); if (b) b.quaternion.premultiply(_q); }
        holdPivot.rotation.x = -p;
      }
      hold.visible = armed;
    },
    dispose() { mixer.stopAllAction(); },
  };
  av.setColor(color);
  return av;
}

// ===== Accessoires de skins =====
// Géométrie décrite en mètres dans le repère du personnage au repos (avant = -Z, tête ≈ y 1.05–1.86),
// puis accrochée à l'os de la tête ou du torse pour suivre les animations.
const accMatCache = new Map();
function accMat(color, kind = 'lambert', opacity = 1) {
  const k = color + kind + opacity;
  if (!accMatCache.has(k)) {
    const m = kind === 'glow' ? new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: THREE.DoubleSide })
      : new THREE.MeshLambertMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: THREE.DoubleSide });
    accMatCache.set(k, m);
  }
  return accMatCache.get(k);
}
const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, n = 12, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open),
  sph: (r, ...a) => new THREE.SphereGeometry(r, 14, 10, ...a),
  cone: (r, h, n = 8) => new THREE.ConeGeometry(r, h, n),
  tor: (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, 20, arc),
  oct: (r) => new THREE.OctahedronGeometry(r),
};
function mesh(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; return o;
}
function darker(hex, k) { return '#' + new THREE.Color(hex).multiplyScalar(k).getHexString(); }

function buildAccessory(kind, A, skin = {}) {
  const g = new THREE.Group(); let bone = 'head'; const ticks = [];
  const glow = accMat(A, 'glow'), dark = accMat('#2a2238'), metal = accMat(skin.metal || '#c9cfdc'), gold = accMat('#ffcf4d'), cloth = accMat(darker(A, 0.55));
  switch (kind) {
    case 'cap': case 'capback': {
      const z = kind === 'cap' ? -0.5 : 0.5;
      g.add(mesh(G.sph(0.47, 0, Math.PI * 2, 0, Math.PI / 2), accMat(A), 0, 1.62, 0.01), mesh(G.box(0.5, 0.05, 0.34), accMat(darker(A, 0.7)), 0, 1.64, z), mesh(G.sph(0.06), accMat(darker(A, 0.7)), 0, 2.08, 0.01));
      break;
    }
    case 'shades':
      g.add(mesh(G.box(0.86, 0.05, 0.04), dark, 0, 1.45, -0.44));
      for (const sx of [-1, 1]) g.add(mesh(G.box(0.3, 0.16, 0.04), accMat('#1a1428'), sx * 0.2, 1.39, -0.45), mesh(G.box(0.08, 0.04, 0.01), accMat(A, 'glow'), sx * 0.2 - 0.07, 1.43, -0.472));
      break;
    case 'beanie':
      g.add(mesh(G.sph(0.5, 0, Math.PI * 2, 0, Math.PI / 2), accMat(A), 0, 1.6, 0.01), mesh(G.cyl(0.505, 0.505, 0.14, 14), accMat(darker(A, 0.75)), 0, 1.63, 0.01), mesh(G.sph(0.11), accMat('#f4f0ff'), 0, 2.12, 0.01));
      break;
    case 'safari':
      g.add(mesh(G.cyl(0.66, 0.66, 0.04, 16), accMat('#c9b07a'), 0, 1.78, 0.01), mesh(G.cyl(0.34, 0.4, 0.28, 14), accMat('#c9b07a'), 0, 1.92, 0.01), mesh(G.cyl(0.405, 0.405, 0.07, 14), accMat(darker(A, 0.6)), 0, 1.82, 0.01));
      break;
    case 'goggles':
      g.add(mesh(G.tor(0.47, 0.03), dark, 0, 1.58, 0, Math.PI / 2));
      for (const sx of [-1, 1]) g.add(mesh(G.cyl(0.13, 0.13, 0.08, 12), glow, sx * 0.17, 1.58, -0.44, Math.PI / 2), mesh(G.tor(0.13, 0.03), dark, sx * 0.17, 1.58, -0.47));
      break;
    case 'plume': g.add(mesh(G.cone(0.1, 0.62, 6), accMat(A), 0, 2.1, 0.15, -0.5), mesh(G.cone(0.08, 0.5, 6), accMat(darker(A, 0.8)), 0, 2.02, 0.32, -0.9)); break;
    case 'katana': {
      bone = 'torso';
      const k = new THREE.Group(); k.position.set(0, 0.86, 0.3); k.rotation.z = 0.75;
      k.add(mesh(G.box(0.07, 0.9, 0.04), metal, 0, 0.2, 0), mesh(G.box(0.08, 0.3, 0.06), accMat(A), 0, -0.42, 0), mesh(G.box(0.2, 0.04, 0.1), gold, 0, -0.26, 0));
      g.add(k);
      break;
    }
    case 'visor': g.add(mesh(G.box(0.8, 0.13, 0.06), glow, 0, 1.4, -0.42), mesh(G.box(0.86, 0.17, 0.04), dark, 0, 1.4, -0.4)); break;
    case 'aviator':
      g.add(mesh(G.sph(0.47, 0, Math.PI * 2, 0, Math.PI / 2), accMat('#7a4a2a'), 0, 1.5, 0.02));
      for (const sx of [-1, 1]) g.add(mesh(G.cyl(0.09, 0.09, 0.07), glow, sx * 0.15, 1.68, -0.39, Math.PI / 2), mesh(G.tor(0.09, 0.025), dark, sx * 0.15, 1.68, -0.42));
      break;
    case 'scarf': bone = 'torso'; g.add(mesh(G.tor(0.29, 0.075), accMat(A), 0, 1.04, 0, Math.PI / 2), mesh(G.box(0.13, 0.36, 0.05), accMat(A), 0.17, 0.88, 0.27, 0.2, 0, 0.15)); break;
    case 'ears':
      for (const sx of [-1, 1]) g.add(mesh(G.cone(0.13, 0.24, 4), accMat('#3b2f4a'), sx * 0.25, 1.9, 0.02, 0, Math.PI / 4, -sx * 0.3), mesh(G.cone(0.07, 0.14, 4), glow, sx * 0.25, 1.89, -0.04, 0, Math.PI / 4, -sx * 0.3));
      break;
    case 'pack': bone = 'torso';
      g.add(mesh(G.box(0.42, 0.44, 0.2), accMat('#3d3550'), 0, 0.8, 0.3), mesh(G.oct(0.12), glow, 0, 1.08, 0.32), mesh(G.box(0.3, 0.06, 0.21), accMat(A), 0, 0.68, 0.31));
      break;
    case 'tricorn':
      g.add(mesh(G.cyl(0.55, 0.55, 0.05, 3), accMat('#2b2233'), 0, 1.78, 0.02, 0, Math.PI, 0), mesh(G.cyl(0.3, 0.34, 0.24, 10), accMat('#2b2233'), 0, 1.9, 0.02), mesh(G.cyl(0.345, 0.345, 0.05, 10), accMat(A), 0, 1.82, 0.02));
      break;
    case 'phones':
      g.add(mesh(G.tor(0.45, 0.035, Math.PI), dark, 0, 1.45, 0));
      for (const sx of [-1, 1]) g.add(mesh(G.cyl(0.15, 0.15, 0.1), accMat(A), sx * 0.46, 1.42, 0, 0, 0, Math.PI / 2));
      break;
    case 'tophat': g.add(mesh(G.cyl(0.25, 0.25, 0.42), dark, 0, 2.02, 0.02), mesh(G.cyl(0.42, 0.42, 0.04), dark, 0, 1.81, 0.02), mesh(G.cyl(0.255, 0.255, 0.08), accMat(A), 0, 1.86, 0.02)); break;
    case 'antenna': {
      const ball = mesh(G.sph(0.07), glow, 0.18, 2.24, 0);
      g.add(mesh(G.cyl(0.018, 0.018, 0.42, 6), metal, 0.18, 2.02, 0), ball);
      let t = Math.random() * 6; ticks.push((dt) => { t += dt; ball.scale.setScalar(1 + Math.sin(t * 5) * 0.2); });
      break;
    }
    case 'horns': for (const sx of [-1, 1]) g.add(mesh(G.cone(0.09, 0.36, 7), accMat('#efe2c4'), sx * 0.27, 1.92, -0.04, -0.2, 0, -sx * 0.55)); break;
    case 'hood': {
      const h = mesh(G.sph(0.52, 0, Math.PI * 2, 0, Math.PI * 0.62), cloth, 0, 1.45, 0.05, -0.55);
      g.add(h, mesh(G.cone(0.14, 0.32, 6), cloth, 0, 1.78, 0.42, 1.0));
      break;
    }
    case 'mask': g.add(mesh(G.box(0.62, 0.22, 0.06), dark, 0, 1.22, -0.42), mesh(G.box(0.5, 0.04, 0.02), glow, 0, 1.24, -0.455)); break;
    case 'helmet': g.add(mesh(G.sph(0.62), accMat('#d9f7ff', 'lambert', 0.22), 0, 1.44, 0), mesh(G.tor(0.38, 0.07), metal, 0, 1.03, 0, Math.PI / 2), mesh(G.box(0.18, 0.06, 0.04), glow, 0.3, 1.06, -0.3)); break;
    case 'shoulders': bone = 'torso';
      for (const sx of [-1, 1]) g.add(mesh(G.box(0.3, 0.12, 0.32), accMat('#4a4160'), sx * 0.37, 1.0, 0, 0, 0, sx * 0.25), mesh(G.oct(0.09), glow, sx * 0.44, 1.12, 0));
      break;
    case 'helm':
      g.add(mesh(G.cyl(0.5, 0.48, 0.62, 12), metal, 0, 1.5, 0), mesh(G.box(0.62, 0.06, 0.05), dark, 0, 1.46, -0.48), mesh(G.cone(0.08, 0.4, 6), accMat(A), 0, 1.98, 0.05, -0.3));
      break;
    case 'crown': {
      g.add(mesh(G.cyl(0.3, 0.3, 0.16, 10, true), gold, 0, 1.88, 0));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(mesh(G.cone(0.05, 0.14, 4), gold, Math.cos(a) * 0.3, 2.01, Math.sin(a) * 0.3)); }
      g.add(mesh(G.oct(0.06), glow, 0, 1.9, -0.31));
      break;
    }
    case 'halo': {
      const ring = new THREE.Group(); ring.position.y = 2.12;
      ring.add(mesh(G.tor(0.36, 0.015), glow, 0, 0, 0, Math.PI / 2));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ring.add(mesh(G.oct(0.07), glow, Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36)); }
      g.add(ring);
      let t = Math.random() * 6; ticks.push((dt) => { t += dt; ring.rotation.y = t * 0.9; ring.position.y = 2.12 + Math.sin(t * 2) * 0.03; });
      break;
    }
    case 'cape': {
      bone = 'torso';
      const geo = new THREE.PlaneGeometry(0.62, 0.86, 1, 4); geo.translate(0, -0.43, 0);
      const c = mesh(geo, accMat(darker(A, 0.75)), 0, 1.05, 0.24, 0.12);
      g.add(c);
      let t = Math.random() * 6; ticks.push((dt, s) => { t += dt; const run = Math.min(1, (s.spd || 0) / 7); c.rotation.x = 0.12 + run * 0.7 + Math.sin(t * 3) * 0.05 + ((s.fall || s.glide) ? 0.9 : 0); });
      break;
    }
    case 'wings': {
      bone = 'torso';
      const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(0.62, 0.32); shape.lineTo(0.5, -0.05); shape.lineTo(0.28, -0.32); shape.lineTo(0, 0);
      const geo = new THREE.ShapeGeometry(shape);
      const m = accMat(A, 'glow', 0.7);
      const L = new THREE.Group(), R = new THREE.Group(); L.position.set(-0.1, 0.92, 0.26); R.position.set(0.1, 0.92, 0.26);
      L.add(mesh(geo, m, 0, 0, 0, 0, Math.PI)); R.add(mesh(geo, m));
      g.add(L, R);
      let t = Math.random() * 6; ticks.push((dt, s) => { t += dt; const f = (s.fall || s.glide) ? 0.1 : 0.45 + Math.sin(t * 2.2) * 0.12; L.rotation.y = -f; R.rotation.y = f; });
      break;
    }
    default: return null;
  }
  return { g, bone, ticks };
}

// Variante de modèle : tête d'un autre personnage (même squelette), cases de palette repeintes, cheveux masqués
const lookCache = new Map();
const cellOf = (u, v) => [Math.floor(u * 16), Math.floor(v * 4)];
function lookGeo(key, geo, remap, hide, legs) {
  if (lookCache.has(key)) return lookCache.get(key);
  const g = geo.clone();
  const uvA = g.attributes.uv, pos = g.attributes.position;
  const uv = new Float32Array(uvA.count * 2);
  for (let i = 0; i < uvA.count; i++) { uv[i * 2] = uvA.getX(i); uv[i * 2 + 1] = uvA.getY(i); }
  const P = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { P[i * 3] = pos.getX(i); P[i * 3 + 1] = pos.getY(i); P[i * 3 + 2] = pos.getZ(i); }
  const hidden = [];
  for (let i = 0; i < uvA.count; i++) {
    const [cx, cy] = cellOf(uv[i * 2], uv[i * 2 + 1]), k = cx + ',' + cy;
    if (hide && hide.includes(k)) { hidden.push(i); continue; }
    // jambes : la peau sous la ceinture devient un pantalon long (jean)
    const to = legs && legs.from.includes(k) && P[i * 3 + 1] < legs.below ? legs.to : remap && remap[k]; if (!to) continue;
    const [tx, ty] = to.split(',').map(Number);
    uv[i * 2] += (tx - cx) / 16; uv[i * 2 + 1] += (ty - cy) / 4;
  }
  // cheveux : tous les sommets ramenés en un point caché dans la tête (triangles dégénérés, invisibles)
  if (hidden.length) {
    let x = 0, y = 0, z = 0; for (const i of hidden) { x += P[i * 3]; y += P[i * 3 + 1]; z += P[i * 3 + 2]; }
    x /= hidden.length; y /= hidden.length; z /= hidden.length; y -= 0.25;
    for (const i of hidden) { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.computeBoundingSphere();
  lookCache.set(key, g);
  return g;
}
function applyLook(model, skin) {
  const L = skin.look;
  model.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const head = /head/i.test(o.name);
    let geo = o.geometry;
    if (head && L.head && store.has(L.head)) store.get(L.head).scene.traverse((h) => { if (h.isSkinnedMesh && /head/i.test(h.name)) geo = h.geometry; });
    o.geometry = lookGeo(skin.id + (head ? 'h' : 'b'), geo, head ? L.face : L.body, head ? L.hide : null, head ? null : L.legs);
  });
}

function addAccessories(group, model, bones, skin) {
  const ticks = [];
  if (!skin.acc || !skin.acc.length) return ticks;
  group.updateMatrixWorld(true);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), inv = new THREE.Matrix4();
  for (const kind of skin.acc) {
    const a = buildAccessory(kind, skin.accent || '#9ff6ff', skin); if (!a) continue;
    const b = bones[a.bone] || model;
    // passe du repère du personnage (au repos) au repère de l'os
    b.matrixWorld.decompose(p, q, sc);
    inv.copy(b.matrixWorld).invert();
    const holder = new THREE.Group();
    holder.position.set(0, 0, 0).applyMatrix4(inv);
    holder.quaternion.copy(q).invert();
    holder.scale.set(1 / sc.x, 1 / sc.y, 1 / sc.z);
    holder.add(a.g); b.add(holder);
    ticks.push(...a.ticks);
  }
  return ticks;
}

// Planeur : un support (position, visibilité, roulis) qui contient le modèle choisi (voir gear.js)
export function makeGliderMount(gliderId, color) {
  const mount = new THREE.Group(); let t = Math.random() * 10, inner = null;
  const rebuild = (c) => { if (inner) mount.remove(inner); inner = makeGliderModel(gliderId, c); mount.add(inner); };
  rebuild(color);
  mount.userData = { rebuild, tick(dt) { t += dt; if (inner) inner.userData.tick(dt, t); } };
  return mount;
}
export const makeGlider = (color) => makeGliderMount(0, color);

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
