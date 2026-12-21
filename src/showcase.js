// Vitrine 3D du salon et du casier : les joueurs debout sur une île flottante, façon salon de jeu.
import * as THREE from 'three';
import { makeAvatar } from './render.js';
import { makeGunModel } from './assets.js';
import { makeKnife, poseKnife, DRAW_T } from './knives.js';
import { staticGeo, hasModel } from './assets.js';
import { PLAYER_COLORS } from './config.js';
import { knifeById } from './cosmetics.js';
import { esc } from './util.js';
import { makePatchGrass, makeWaterMaterial, makeWaterfall, makeFireflies, makeLightShafts, FALL_MAT } from './nature.js';
const PROP_Y = 1.0; // hauteur de l'objet présenté dans la vitrine (casier, boutique)

const P = new THREE.Vector3(0, 150, 470); // centre de l'île (le reste du décor du menu est derrière)

function placement(i) {
  if (i === 0) return [0, 0];
  if (i <= 4) { const k = Math.ceil(i / 2), sx = i % 2 ? -1 : 1; return [sx * 1.85 * k, -0.6 * k]; }
  const j = i - 5, row = Math.floor(j / 7), col = j % 7;
  return [(col - 3) * 1.3 + (row % 2) * 0.65, -2.9 - row * 1.5];
}

export class Showcase {
  constructor(scene, quality = 'ultra') {
    this.quality = quality;
    this.root = new THREE.Group(); this.root.position.copy(P); scene.add(this.root);
    this.cam = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 3000);
    this.slots = new Map(); // clé → { av, key, skin, color, ready, x, z }
    this.t = 0; this.mode = null; this.spin = 0; this.drag = 0;
    this.buildIsland();
    this.tags = document.createElement('div'); this.tags.className = 'sc-tags'; document.getElementById('ui').appendChild(this.tags);
  }
  buildIsland() {
    const g = this.root;
    this.ticks = [];
    const tick = (o) => { if (o.userData.tick) this.ticks.push(o.userData.tick); return o; };
    const lamb = (c) => new THREE.MeshLambertMaterial({ color: c });
    const vmat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const put = (parent, name, x, y, z, s, ry = 0) => { if (!hasModel(name)) return null; const m = new THREE.Mesh(staticGeo(name), vmat); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.y = ry; m.castShadow = true; parent.add(m); return m; };
    // île flottante : socle hexagonal + roche suspendue
    const island = (parent, x, y, z, R, grassN, cols) => {
      const isl = new THREE.Group(); isl.position.set(x, y, z); parent.add(isl);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.96, 0.6, 6), lamb(cols.top));
      top.position.y = -0.3; top.rotation.y = Math.PI / 6; top.receiveShadow = true; isl.add(top);
      const rock = new THREE.Mesh(new THREE.ConeGeometry(R * 0.96, R * 1.25, 6), lamb(cols.rock));
      rock.position.y = -0.6 - R * 0.62; rock.rotation.set(Math.PI, Math.PI / 6, 0); isl.add(rock);
      const rock2 = new THREE.Mesh(new THREE.ConeGeometry(R * 0.45, R * 0.9, 5), lamb(cols.rock2 || '#5d4a7e'));
      rock2.position.set(R * 0.25, -R * 1.2, -R * 0.15); rock2.rotation.set(Math.PI, 0.4, 0); isl.add(rock2);
      if (grassN) isl.add(tick(makePatchGrass({ count: grassN, radius: R * 0.97, height: cols.gh || 0.3, base: cols.gb || '#3f9f68', tip: cols.gt || '#c4f59a' })));
      return isl;
    };
    const ultra = this.quality !== 'low';
    // île principale (les joueurs)
    const main = island(g, 0, 0, 0, 7.5, ultra ? 9000 : 3500, { top: '#5aa877', rock: '#7a5e8c' });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(7.55, 7.55, 0.12, 6, 1, true), new THREE.MeshBasicMaterial({ color: '#9ff6ff', transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    rim.position.y = -0.02; rim.rotation.y = Math.PI / 6; main.add(rim);
    put(main, 'tree_oak', -5.6, 0, -3.4, 2.2, 0.4); put(main, 'tree_pine_tall', 5.8, 0, -3.6, 2.4, 1.2); put(main, 'tree_autumn', 4.2, 0, -5.2, 1.9, 2);
    put(main, 'bush_large', -3.9, 0, -4.6, 1.4); put(main, 'bush', 6.4, 0, -0.8, 1.2); put(main, 'rock_tall', -6.3, 0, 0.6, 1.2, 0.7);
    for (const [x, z] of [[-2.8, 1.5], [2.6, 1.9], [-4.6, 2.6], [4.9, 2.4], [0.8, 3.4], [-1.4, 3.6]]) put(main, x % 2 ? 'flower_red' : 'mushroom_red', x, 0, z, 1.1, x);
    // cristaux lumineux
    const cm = new THREE.MeshBasicMaterial({ color: '#9ff6ff' }), cm2 = new THREE.MeshBasicMaterial({ color: '#ff7ae0' });
    for (const [x, z, h, m] of [[-6.6, -1.6, 2.2, cm], [6.9, -2.4, 1.7, cm2], [-3.2, -6.0, 1.4, cm2], [2.0, -6.3, 2.6, cm]]) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), m); c.scale.set(1, h, 1); c.position.set(x, h * 0.45, z); main.add(c);
    }
    // lanternes (halo + vraie lumière chaude)
    this.lanterns = [];
    for (const sx of [-1, 1]) {
      const lg = new THREE.Group(); lg.position.set(sx * 6.1, 0, 2.6); main.add(lg);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.3, 6), lamb('#4a3448')); post.position.y = 1.15; lg.add(post);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.06), lamb('#4a3448')); arm.position.set(-sx * 0.22, 2.25, 0); lg.add(arm);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.34), new THREE.MeshBasicMaterial({ color: '#ffd27a' })); lamp.position.set(-sx * 0.42, 1.98, 0); lg.add(lamp);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.2, 4), lamb('#4a3448')); cap.position.set(-sx * 0.42, 2.28, 0); cap.rotation.y = Math.PI / 4; lg.add(cap);
      const light = new THREE.PointLight('#ffc27a', 9, 9, 1.6); light.position.set(-sx * 0.42, 1.9, 0.3); lg.add(light);
      this.lanterns.push({ lamp, light, ph: sx });
    }
    // île du fond : bassin, cascade qui tombe dans le vide, arbres
    const back = island(g, 3, 4.2, -24, 10, ultra ? 7000 : 2500, { top: '#5aa877', rock: '#6e5590' });
    put(back, 'tree_pine_tall', -6, 0, -4, 3.2, 0.3); put(back, 'tree_oak', -2.5, 0, -6.5, 3, 1.1); put(back, 'tree_pine', 5.5, 0, -5, 3, 2);
    put(back, 'tree_fat', 7.5, 0, -1, 2.6, 0.5); put(back, 'rock_tall', -8, 0, 1.5, 1.6, 0.2); put(back, 'bush_large', 2.5, 0, -6.8, 1.8);
    const pw = { x: P.x + 3 + 0.5, z: P.z - 24 + 4.2, r: 3.4, depth: 1.2, y: P.y + 4.2 + 0.03 };
    pw.L = pw.y + 0.45;
    this.waterMat = makeWaterMaterial(pw);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(pw.r, 48), this.waterMat); pool.rotation.x = -Math.PI / 2; pool.position.set(0.5, 0.03, 4.2); pool.renderOrder = 2; back.add(pool);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(pw.r, 0.22, 6, 40), lamb('#b9afd3')); lip.rotation.x = Math.PI / 2; lip.position.set(0.5, 0.02, 4.2); back.add(lip);
    const fall = makeWaterfall(2.2, 46); fall.position.set(0.5, 0.05, 4.2 + pw.r + 0.15); back.add(fall);
    const fall2 = makeWaterfall(1.2, 30); fall2.position.set(-7.4, -0.2, 3.6); fall2.rotation.y = 0.5; back.add(fall2);
    // îles lointaines
    for (const [x, y, z, R, wf] of [[-40, -7, -58, 7, 1], [38, 9, -72, 8, 1], [-80, 16, -125, 11, 0], [86, -16, -140, 12, 1], [5, 28, -200, 16, 0], [-130, -4, -210, 14, 1]]) {
      const isl = island(g, x, y, z, R, 0, { top: '#62b585', rock: '#7a5e8c' });
      put(isl, 'tree_pine_tall', -R * 0.4, 0, -R * 0.3, R * 0.35, x); put(isl, 'tree_oak', R * 0.35, 0, R * 0.1, R * 0.3, z);
      const cr = new THREE.Mesh(new THREE.OctahedronGeometry(R * 0.12), x > 0 ? cm2 : cm); cr.scale.y = 2.4; cr.position.set(R * 0.1, R * 0.3, -R * 0.5); isl.add(cr);
      if (wf) { const f = makeWaterfall(R * 0.18, R * 4); f.position.set(R * 0.2, 0, R * 0.8); isl.add(f); }
    }
    // rayons de lumière depuis le soleil couchant + lucioles
    const shafts = tick(makeLightShafts(6, 30, 70)); shafts.position.set(-14, 34, -16); g.add(shafts);
    this.flies = tick(makeFireflies(ultra ? 90 : 45, [20, 5, 14])); this.flies.position.set(0, 0.4, -2); g.add(this.flies);
    this.lights = new THREE.Group();
    const key = new THREE.PointLight('#ffd9f2', 30, 14, 1.5); key.position.set(2, 5, 6); this.lights.add(key); g.add(this.lights);
  }

  // entries : [{ key, skin, color, ready, name, sub, host, me }]
  setPlayers(entries) {
    const keep = new Set();
    entries.forEach((e, i) => {
      keep.add(e.key);
      let s = this.slots.get(e.key);
      if (s && (s.skin !== e.skin || s.color !== e.color || s.glider !== (e.glider | 0))) { this.root.remove(s.av.group); s.av.dispose && s.av.dispose(); s.tag.remove(); this.slots.delete(e.key); s = null; }
      if (!s) {
        const av = makeAvatar(PLAYER_COLORS[e.color] || '#fff', e.skin, e.glider | 0);
        av.group.rotation.y = Math.PI; this.root.add(av.group);
        const tag = document.createElement('div'); tag.className = 'sc-tag'; this.tags.appendChild(tag);
        s = { av, key: e.key, skin: e.skin, color: e.color, glider: e.glider | 0, ready: false, tag, x: 0, z: 0, fresh: true };
        this.slots.set(e.key, s);
        if (av.emote) setTimeout(() => av.emote('jump'), 80);
      }
      const [x, z] = placement(i); s.x = x; s.z = z;
      if (s.fresh) { s.av.group.position.set(x, 0, z); s.fresh = false; }
      if (e.ready && !s.ready && s.av.emote) s.av.emote('emote-yes');
      s.ready = e.ready;
      // couteau du joueur en main (avec les effets animés de sa finition)
      if (s.kn !== (e.kn | 0)) {
        s.kn = e.kn | 0; s.av.hold.clear();
        if (knifeById(s.kn)) { const k = makeKnife(s.kn); k.rotation.x = -Math.PI / 2; s.av.hold.add(k); }
      }
      s.tag.className = 'sc-tag' + (e.me ? ' me' : '') + (e.ready ? ' rdy' : '') + (i > 4 ? ' far' : '');
      s.tag.innerHTML = `<b>${e.host ? '👑 ' : ''}${esc(e.name)}</b>${e.sub ? `<small>${esc(e.sub)}</small>` : ''}${e.showReady ? `<i>${e.ready ? '✓ PRÊT' : '…'}</i>` : ''}`;
      s.tag.style.setProperty('--c', PLAYER_COLORS[e.color] || '#fff');
    });
    for (const [k, s] of this.slots) if (!keep.has(k)) { this.root.remove(s.av.group); s.tag.remove(); this.slots.delete(k); }
    this.count = entries.length;
  }
  // Objet présenté seul (skin d'arme, couteau, caisse) : il flotte et tourne devant le décor.
  // spec = { kind: 'ws', w, f } | { kind: 'knife', id } | { kind: 'case', color } | null
  setProp(spec) {
    const key = spec ? JSON.stringify(spec) : '';
    if (key === this.propKey) return;
    this.propKey = key;
    if (this.prop) {
      this.root.remove(this.prop);
      this.prop.traverse((o) => { if (o.material && o.material.userData && o.material.userData.U) o.material.dispose(); if (o.userData.ownGeo || o.isPoints) o.geometry.dispose(); });
      this.prop = null;
    }
    if (!spec) return;
    const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
    let obj = null;
    if (spec.kind === 'ws') { obj = makeGunModel(spec.w, 0, '#ffffff', spec.f || null, { fxSize: 1.6, fxN: 40 }); if (obj) for (const c of obj.children.slice(1)) if (!c.isPoints) obj.remove(c); }
    else if (spec.kind === 'knife') { obj = makeKnife(spec.id, {}); obj.rotation.set(-Math.PI / 2 + 0.2, 0, 0); this.propKnife = obj; }
    else if (spec.kind === 'case') obj = this.makeCase(spec.color || '#5ec8ff');
    if (!obj) return;
    if (spec.kind !== 'knife') this.propKnife = null;
    inner.add(obj);
    // mise à l'échelle : l'objet fait environ 1,7 m de long, à la place du personnage (même profondeur)
    const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const k = (spec.kind === 'case' ? 1.4 : 1.7) / Math.max(size.x, size.y, size.z, 0.01);
    inner.scale.setScalar(k); inner.position.copy(c).multiplyScalar(-k);
    g.position.set(0, PROP_Y, 0); this.root.add(g); this.prop = g; this.propT = 0;
  }
  makeCase(color) {
    const g = new THREE.Group(), C = new THREE.Color(color);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.62, 0.72), new THREE.MeshLambertMaterial({ color: '#2a2440' })); g.add(body);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.16, 0.76), new THREE.MeshLambertMaterial({ color: '#3a3258' })); lid.position.y = 0.36; g.add(lid);
    const glow = new THREE.MeshBasicMaterial({ color: C, toneMapped: false });
    for (const y of [-0.22, 0.28]) { const band = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.05, 0.77), glow); band.position.y = y; g.add(band); }
    for (const x of [-0.5, 0.5]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.66, 0.78), new THREE.MeshLambertMaterial({ color: '#4a4070' })); c.position.x = x; g.add(c); }
    const em = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), glow); em.position.set(0, 0.05, 0.4); em.scale.set(1, 1.3, 0.4); g.add(em);
    g.traverse((o) => { if (o.isMesh) o.userData.ownGeo = true; });
    return g;
  }
  setMode(mode) {
    this.mode = mode;
    this.tags.style.display = mode ? '' : 'none';
    if (!mode) for (const s of this.slots.values()) s.tag.style.display = 'none';
  }
  update(dt, render) {
    this.t += dt;
    for (const f of this.ticks) f(this.t, this.pr || 1);
    if (this.waterMat) this.waterMat.uniforms.time.value = this.t;
    FALL_MAT.uniforms.time.value = this.t;
    for (const l of this.lanterns) { const k = 0.85 + 0.15 * Math.sin(this.t * 3.1 + l.ph) * Math.sin(this.t * 1.7); l.light.intensity = 9 * k; }
    const W = innerWidth, H = innerHeight, aspect = W / H;
    this.cam.aspect = aspect;
    let tx, ty, tz, lx, ly, lz;
    if (this.mode === 'locker') {
      // un seul personnage, cadré sur la droite de l'écran, qu'on peut faire tourner
      this.spin += dt * 0.35 + this.drag; this.drag *= 0.9;
      const me = this.slots.values().next().value;
      if (me) { me.av.group.rotation.y = Math.PI + Math.sin(this.spin) * 0.9 + this.spin * 0; me.av.group.visible = !this.prop; }
      if (this.prop) {
        // l'objet tourne lentement ; un couteau rejoue son animation de sortie toutes les 4 s
        this.propT += dt;
        this.prop.rotation.set(0.12 + Math.sin(this.t * 0.7) * 0.06, Math.PI / 2 + Math.sin(this.spin) * 0.75, 0);
        this.prop.position.y = PROP_Y + Math.sin(this.t * 1.3) * 0.05;
        if (this.propKnife) { const T = DRAW_T[this.propKnife.userData.P.type], ph = this.propT % 4.5; poseKnife(this.propKnife, ph < T ? ph : Infinity); }
      }
      // le personnage entier, au centre de la zone libre à droite, au-dessus du panneau d'équipement
      // aperçu de planeur : on recule et on remonte pour voir l'aile au-dessus du voyageur
      const gl = this.gliderPreview ? 1 : 0;
      this.glK = (this.glK || 0) + (gl - (this.glK || 0)) * Math.min(1, dt * 4);
      const d = 7.4 + this.glK * 3.2; tx = -0.5 * d * Math.tan((this.cam.fov * Math.PI) / 360) * aspect; ty = 1.15 + this.glK * 1.6; tz = d; lx = tx; ly = 0.2 + this.glK * 1.5; lz = 0;
    } else {
      // tout le monde dans le champ : on recule selon le nombre de joueurs et la largeur de l'écran
      const n = this.count || 1;
      const half = n > 5 ? 5.2 : n > 3 ? 3.9 : n > 1 ? 2.4 : 1.3;
      const depth = n > 12 ? 5 : n > 5 ? 3.6 : 0;
      const fovH = 2 * Math.atan(Math.tan((this.cam.fov * Math.PI) / 360) * aspect);
      const d = Math.max(8.4, (half + 0.9) / Math.tan(fovH / 2) + depth * 0.4);
      tx = Math.sin(this.t * 0.15) * 0.4; ty = 2.0 + depth * 0.25; tz = d; lx = 0; ly = 1.45; lz = -depth * 0.5;
    }
    this.cam.position.set(P.x + tx, P.y + ty, P.z + tz);
    this.cam.lookAt(P.x + lx, P.y + ly, P.z + lz);
    this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    const v = new THREE.Vector3();
    for (const s of this.slots.values()) {
      const g = s.av.group;
      g.position.x += (s.x - g.position.x) * Math.min(1, dt * 4); g.position.z += (s.z - g.position.z) * Math.min(1, dt * 4);
      const glide = this.mode === 'locker' && !!this.gliderPreview;
      s.av.glider.visible = glide;
      s.av.animate(dt, { spd: 0, vy: 0, pitch: 0, glide });
      // étiquette au-dessus de la tête
      v.set(g.position.x, 2.25, g.position.z).add(P).project(this.cam);
      const show = this.mode === 'lobby' && v.z < 1;
      s.tag.style.display = show ? '' : 'none';
      if (show) s.tag.style.transform = `translate(${(v.x * 0.5 + 0.5) * W}px, ${(-v.y * 0.5 + 0.5) * H}px) translate(-50%, -100%)`;
    }
    render(this.cam);
  }
}
