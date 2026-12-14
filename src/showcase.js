// Vitrine 3D du salon et du casier : les joueurs debout sur une île flottante, façon salon de jeu.
import * as THREE from 'three';
import { makeAvatar } from './render.js';
import { staticGeo, hasModel } from './assets.js';
import { PLAYER_COLORS } from './config.js';
import { esc } from './util.js';

const P = new THREE.Vector3(0, 150, 470); // centre de l'île (le reste du décor du menu est derrière)

function placement(i) {
  if (i === 0) return [0, 0];
  if (i <= 4) { const k = Math.ceil(i / 2), sx = i % 2 ? -1 : 1; return [sx * 1.85 * k, -0.6 * k]; }
  const j = i - 5, row = Math.floor(j / 7), col = j % 7;
  return [(col - 3) * 1.3 + (row % 2) * 0.65, -2.9 - row * 1.5];
}

export class Showcase {
  constructor(scene) {
    this.root = new THREE.Group(); this.root.position.copy(P); scene.add(this.root);
    this.cam = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 3000);
    this.slots = new Map(); // clé → { av, key, skin, color, ready, x, z }
    this.t = 0; this.mode = null; this.spin = 0; this.drag = 0;
    this.buildIsland();
    this.tags = document.createElement('div'); this.tags.className = 'sc-tags'; document.getElementById('ui').appendChild(this.tags);
  }
  buildIsland() {
    const g = this.root;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.2, 0.6, 6), new THREE.MeshLambertMaterial({ color: '#8fcf8a' }));
    top.position.y = -0.3; top.rotation.y = Math.PI / 6; top.receiveShadow = true;
    const rock = new THREE.Mesh(new THREE.ConeGeometry(7.2, 9, 6), new THREE.MeshLambertMaterial({ color: '#7a5e8c' }));
    rock.position.y = -5.1; rock.rotation.set(Math.PI, Math.PI / 6, 0);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(7.55, 7.55, 0.12, 6, 1, true), new THREE.MeshBasicMaterial({ color: '#9ff6ff', transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    rim.position.y = -0.02; rim.rotation.y = Math.PI / 6;
    g.add(top, rock, rim);
    // décor (modèles CC0 du jeu si chargés)
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const put = (name, x, z, s, ry = 0) => { if (!hasModel(name)) return; const m = new THREE.Mesh(staticGeo(name), mat); m.position.set(x, 0, z); m.scale.setScalar(s); m.rotation.y = ry; g.add(m); };
    put('tree_oak', -5.6, -3.4, 2.2, 0.4); put('tree_pine_tall', 5.8, -3.6, 2.4, 1.2); put('tree_autumn', 4.2, -5.2, 1.9, 2);
    put('bush_large', -3.9, -4.6, 1.4); put('bush', 6.4, -0.8, 1.2); put('rock_tall', -6.3, 0.6, 1.2, 0.7);
    for (const [x, z] of [[-2.8, 1.5], [2.6, 1.9], [-4.6, 2.6], [4.9, 2.4], [0.8, 3.4], [-1.4, 3.6]]) put(x % 2 ? 'flower_red' : 'mushroom_red', x, z, 1.1, x);
    // cristaux lumineux
    const cm = new THREE.MeshBasicMaterial({ color: '#9ff6ff' }), cm2 = new THREE.MeshBasicMaterial({ color: '#ff7ae0' });
    for (const [x, z, h, m] of [[-6.6, -1.6, 2.2, cm], [6.9, -2.4, 1.7, cm2], [-3.2, -6.0, 1.4, cm2], [2.0, -6.3, 2.6, cm]]) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), m); c.scale.set(1, h, 1); c.position.set(x, h * 0.45, z); g.add(c);
    }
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
      s.tag.className = 'sc-tag' + (e.me ? ' me' : '') + (e.ready ? ' rdy' : '') + (i > 4 ? ' far' : '');
      s.tag.innerHTML = `<b>${e.host ? '👑 ' : ''}${esc(e.name)}</b>${e.sub ? `<small>${esc(e.sub)}</small>` : ''}${e.showReady ? `<i>${e.ready ? '✓ PRÊT' : '…'}</i>` : ''}`;
      s.tag.style.setProperty('--c', PLAYER_COLORS[e.color] || '#fff');
    });
    for (const [k, s] of this.slots) if (!keep.has(k)) { this.root.remove(s.av.group); s.tag.remove(); this.slots.delete(k); }
    this.count = entries.length;
  }
  setMode(mode) {
    this.mode = mode;
    this.tags.style.display = mode ? '' : 'none';
    if (!mode) for (const s of this.slots.values()) s.tag.style.display = 'none';
  }
  update(dt, renderer, scene) {
    this.t += dt;
    const W = innerWidth, H = innerHeight, aspect = W / H;
    this.cam.aspect = aspect;
    let tx, ty, tz, lx, ly, lz;
    if (this.mode === 'locker') {
      // un seul personnage, cadré sur la droite de l'écran, qu'on peut faire tourner
      this.spin += dt * 0.35 + this.drag; this.drag *= 0.9;
      const me = this.slots.values().next().value;
      if (me) me.av.group.rotation.y = Math.PI + Math.sin(this.spin) * 0.9 + this.spin * 0;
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
    renderer.render(scene, this.cam);
  }
}
