// Équipement cosmétique : planeurs (vus par tout le monde) et gants (mains à la 1re personne).
// Modèles construits en code dans le style du jeu (formes arrondies, couleurs franches), animés.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------- listes
export const GLIDERS = [
  { id: 0, name: 'Voile', desc: 'Le parapente classique, à ta couleur', lvl: 1 },
  { id: 1, name: 'Deltaplane', desc: 'Aile rigide et barre de pilotage', lvl: 1 },
  { id: 2, name: 'Parapluie', desc: 'Élégant, même au-dessus du Vide', lvl: 4 },
  { id: 3, name: 'Raie manta', desc: 'Elle bat doucement des ailes', lvl: 8 },
  { id: 4, name: 'Cerf-volant', desc: 'Avec sa queue de nœuds', lvl: 12 },
  { id: 5, name: 'Libellule', desc: 'Ailes translucides qui vibrent', lvl: 18 },
  { id: 6, name: 'Ailes d’ange', desc: 'Plumes blanches et dorées', lvl: 26 },
  { id: 7, name: 'Prisme', desc: 'Éclats de cristal qui brillent', lvl: 40 },
];
export const GLOVES = [
  { id: 0, name: 'Aux couleurs', desc: 'Prennent ta couleur de joueur', player: true, lvl: 1 },
  { id: 1, name: 'Classiques', col: '#f4f1ff', acc: '#b9aee6', lvl: 1 },
  { id: 2, name: 'Cuir', col: '#8a5a3c', acc: '#4f3122', pat: 'stitch', lvl: 1 },
  { id: 3, name: 'Rayés', col: '#ff6fa8', acc: '#ffffff', pat: 'stripes', lvl: 3 },
  { id: 4, name: 'Damier', col: '#26223a', acc: '#f4f1ff', pat: 'checker', lvl: 6 },
  { id: 5, name: 'Néon', col: '#1b1633', acc: '#5ef2ff', pat: 'neon', glow: true, lvl: 9 },
  { id: 6, name: 'Camouflage', col: '#6b8a52', acc: '#3d5230', pat: 'camo', lvl: 12 },
  { id: 7, name: 'Flammes', col: '#ff7a1f', acc: '#ffd23d', pat: 'flames', lvl: 16 },
  { id: 8, name: 'Étoilés', col: '#23306b', acc: '#ffe27a', pat: 'stars', lvl: 20 },
  { id: 9, name: 'Dorés', col: '#ffc94a', acc: '#b07a1a', metal: true, lvl: 28 },
  { id: 10, name: 'Cristal', col: '#9ff6ff', acc: '#ffffff', glass: true, lvl: 36 },
];
export const gliderById = (id) => GLIDERS[((id | 0) % GLIDERS.length + GLIDERS.length) % GLIDERS.length];
export const gloveById = (id) => GLOVES[((id | 0) % GLOVES.length + GLOVES.length) % GLOVES.length];

// ---------------------------------------------------------------- utilitaires
const C = (c) => new THREE.Color(c);
const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, ...o });
function tube(a, b, r, mat) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 6), mat);
  m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
function lines(pts, color = '#f4f0ff', opacity = 0.75) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
}
// surface colorée par sommets à partir d'une grille (u,v) -> [x,y,z], couleur(u,v)
function gridSurface(nu, nv, pos, col) {
  const P = [], Cc = [], I = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; P.push(...pos(u, v)); const c = col(u, v); Cc.push(c.r, c.g, c.b); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I); g.computeVertexNormals();
  return g;
}
// les suspentes arrivent aux mains du voyageur (≈ 1,6 m sous le point d'attache)
const HANDS_Y = -1.6;

// ---------------------------------------------------------------- planeurs
// Origine = point d'attache au-dessus de la tête ; envergure ≈ 3,4 m ; avant = -Z.
export function makeGliderModel(id, color) {
  const def = gliderById(id), g = new THREE.Group();
  const pc = C(color), white = C('#fbf8ff');
  const ticks = [];
  const colorMats = []; // matériaux qui suivent la couleur du joueur
  const vmat = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o });
  switch (def.id) {
    default:
    case 0: { // Voile : caissons alternés, extrados + intrados, bord d'attaque ouvert
      const span = 3.5, chord = 1.3, cells = 14, arc = 0.95;
      const X = (u) => Math.sin((u - 0.5) * 2 * arc) * span / 2 / Math.sin(arc), Y = (u) => Math.cos((u - 0.5) * 2 * arc) * 0.95 - 0.95;
      const prof = (v) => 0.16 * Math.sin(Math.PI * Math.min(1, v * 1.15)); // épaisseur du profil
      const cellCol = (u) => { const k = Math.floor(u * cells - 1e-6); return (k === 2 || k === cells - 3) ? white : (k % 2 ? pc.clone().multiplyScalar(0.82) : pc); };
      const top = gridSurface(cells * 3, 8, (u, v) => [X(u), Y(u) + prof(v), (v - 0.5) * chord], cellCol);
      const bot = gridSurface(cells * 3, 8, (u, v) => [X(u), Y(u) - prof(v) * 0.25, (v - 0.5) * chord], (u) => cellCol(u).clone().multiplyScalar(0.7));
      const m1 = new THREE.Mesh(top, vmat()), m2 = new THREE.Mesh(bot, vmat());
      g.add(m1, m2); g.userData.recolor = (c) => { /* recolorée à la reconstruction */ };
      const lp = [];
      for (let k = 0; k <= 8; k++) { const u = 0.06 + k * 0.11; const side = u < 0.5 ? -1 : 1; lp.push(X(u), Y(u) - 0.02, -0.15, side * 0.28, HANDS_Y, 0); lp.push(X(u), Y(u) - 0.02, 0.35, side * 0.28, HANDS_Y, 0); }
      g.add(lines(lp));
      break;
    }
    case 1: { // Deltaplane
      const sail = new THREE.BufferGeometry();
      const nose = [0, 0.05, -1.35], tl = [-1.9, -0.05, 0.55], tr = [1.9, -0.05, 0.55], back = [0, -0.18, 0.2];
      const midL = [-0.95, -0.12, -0.35], midR = [0.95, -0.12, -0.35];
      const P = [...nose, ...midL, ...back, ...midL, ...tl, ...back, ...nose, ...back, ...midR, ...midR, ...back, ...tr];
      sail.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      const c1 = pc, c2 = white, c3 = pc.clone().multiplyScalar(0.75);
      const Cc = []; for (const c of [c1, c1, c1, c3, c3, c3, c2, c2, c2, c3, c3, c3]) Cc.push(c.r, c.g, c.b);
      sail.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); sail.computeVertexNormals();
      g.add(new THREE.Mesh(sail, vmat()));
      const metal = new THREE.MeshLambertMaterial({ color: '#3a3552' });
      g.add(tube(nose, [0, -0.12, 0.45], 0.025, metal), tube([-1.15, -0.08, 0.05], [1.15, -0.08, 0.05], 0.02, metal));
      // trapèze de pilotage
      g.add(tube([0, -0.12, -0.1], [-0.45, HANDS_Y + 0.05, -0.1], 0.018, metal), tube([0, -0.12, -0.1], [0.45, HANDS_Y + 0.05, -0.1], 0.018, metal), tube([-0.45, HANDS_Y + 0.05, -0.1], [0.45, HANDS_Y + 0.05, -0.1], 0.022, metal));
      break;
    }
    case 2: { // Parapluie : 8 panneaux alternés, festons, manche recourbé
      const R = 1.35, n = 16;
      const geo = gridSurface(n * 2, 6, (u, v) => { const a = u * Math.PI * 2, r = R * v; const sc = 1 + 0.06 * Math.cos(a * 8); return [Math.cos(a) * r * sc, 0.55 * (1 - v * v) - 0.05, Math.sin(a) * r * sc]; },
        (u) => (Math.floor(u * 8) % 2 ? white : pc));
      g.add(new THREE.Mesh(geo, vmat()));
      const dark = new THREE.MeshLambertMaterial({ color: '#4a2f22' });
      g.add(tube([0, 0.62, 0], [0, HANDS_Y + 0.1, 0], 0.02, dark));
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 10, Math.PI), dark); hook.position.set(0.1, HANDS_Y + 0.1, 0); hook.rotation.z = Math.PI; g.add(hook);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshLambertMaterial({ color: '#ffd166' })); tip.position.y = 0.66; g.add(tip);
      const ribs = []; for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; ribs.push(0, 0.55, 0, Math.cos(a) * R * 1.06, -0.05, Math.sin(a) * R * 1.06); } g.add(lines(ribs, '#5a4060', 0.6));
      break;
    }
    case 3: { // Raie manta : corps sombre, ventre clair, battement des ailes
      const top = C('#2b2f5e'), belly = pc.clone().lerp(white, 0.35);
      const wing = (side) => {
        const w = new THREE.Group();
        const geo = gridSurface(10, 6, (u, v) => { const x = side * u * 1.85, ch = 1.05 * (1 - u * 0.85); const z = (v - 0.5) * ch - u * u * 0.55 + 0.1; return [x, -u * u * 0.18 + 0.06 * Math.sin(v * Math.PI) * (1 - u), z]; },
          (u, v) => top.clone().lerp(pc, u > 0.75 ? 0.25 : 0).lerp(belly, v > 0.82 ? 0.5 : 0));
        w.add(new THREE.Mesh(geo, vmat())); return w;
      };
      const L = wing(-1), Rw = wing(1); g.add(L, Rw);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), lam(top)); body.scale.set(0.75, 0.22, 1.25); g.add(body);
      const bel = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 8), lam(belly)); bel.scale.set(0.7, 0.18, 1.2); bel.position.y = -0.04; g.add(bel);
      for (const s of [-1, 1]) { const f = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.06, 0.32, 2, 0.03), lam(top)); f.position.set(s * 0.2, 0, -0.62); f.rotation.y = s * 0.25; g.add(f); const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' })); e.position.set(s * 0.24, 0.05, -0.38); g.add(e); }
      g.add(tube([0, 0, 0.5], [0, 0.05, 1.7], 0.02, lam(top)));
      const lp = []; for (const s of [-1, 1]) lp.push(s * 0.9, -0.05, 0, s * 0.28, HANDS_Y, 0, s * 0.3, -0.05, -0.3, s * 0.28, HANDS_Y, 0); g.add(lines(lp));
      ticks.push((dt, t) => { const a = Math.sin(t * 2.2) * 0.16; L.rotation.z = -a; Rw.rotation.z = a; });
      break;
    }
    case 4: { // Cerf-volant : losange, baguettes, queue de nœuds qui ondule
      const kite = new THREE.BufferGeometry();
      const T = [0, 0.25, -1.1], B = [0, -0.1, 1.2], Lp = [-1.3, 0, -0.2], Rp = [1.3, 0, -0.2], M = [0, 0.05, -0.2];
      kite.setAttribute('position', new THREE.Float32BufferAttribute([...T, ...Lp, ...M, ...T, ...M, ...Rp, ...M, ...Lp, ...B, ...M, ...B, ...Rp], 3));
      const cA = pc, cB = C('#ffd166'), cc = []; for (const c of [cA, cA, cA, cB, cB, cB, cB, cB, cB, cA, cA, cA]) cc.push(c.r, c.g, c.b);
      kite.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); kite.computeVertexNormals();
      g.add(new THREE.Mesh(kite, vmat()));
      const wood = new THREE.MeshLambertMaterial({ color: '#8a5a3c' });
      g.add(tube(T, B, 0.018, wood), tube(Lp, Rp, 0.018, wood));
      const bows = [];
      for (let k = 0; k < 7; k++) { const bw = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.04, 0.08, 1, 0.02), lam(k % 2 ? '#ff6b8b' : '#5ef2ff')); g.add(bw); bows.push(bw); }
      ticks.push((dt, t) => { bows.forEach((b, k) => { b.position.set(Math.sin(t * 3 + k * 0.8) * 0.12 * (k + 1) / 3, -0.1 - k * 0.12, 1.3 + k * 0.26); b.rotation.y = Math.sin(t * 3 + k) * 0.5; }); });
      g.add(lines([0, 0.02, -0.2, -0.28, HANDS_Y, 0, 0, 0.02, -0.2, 0.28, HANDS_Y, 0, 0, -0.05, 0.6, 0, HANDS_Y, 0]));
      break;
    }
    case 5: { // Papillon : 4 lobes translucides, dégradé lumineux, battement
      const wingShape = (big) => {
        const s = new THREE.Shape(); const k = big ? 1 : 0.68;
        s.moveTo(0, 0); s.bezierCurveTo(0.5 * k, 0.15 * k, 1.5 * k, 0.6 * k, 1.6 * k, big ? -0.1 : 0.35 * k); s.bezierCurveTo(1.5 * k, big ? -0.6 : 0.8 * k, 0.6 * k, big ? -0.55 : 0.75 * k, 0, 0);
        return new THREE.ShapeGeometry(s, 12);
      };
      const mkWing = (side) => {
        const w = new THREE.Group();
        for (const big of [true, false]) {
          const geo = wingShape(big); geo.rotateX(-Math.PI / 2); if (!big) geo.scale(1, 1, -1);
          if (side < 0) geo.scale(-1, 1, 1);
          const pos = geo.attributes.position, cc = [];
          for (let i = 0; i < pos.count; i++) { const d = Math.min(1, Math.hypot(pos.getX(i), pos.getZ(i)) / 1.5); const c = pc.clone().lerp(C('#ffffff'), 0.5 * (1 - d)).lerp(C('#ff7ae0'), d > 0.8 ? 0.5 : 0); cc.push(c.r, c.g, c.b); }
          geo.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
          w.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.82, depthWrite: false })));
        }
        return w;
      };
      const L = mkWing(-1), Rw = mkWing(1); g.add(L, Rw);
      const body = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.1, 0.9, 2, 0.05), lam('#2b2440')); g.add(body);
      for (const s of [-1, 1]) g.add(tube([0, 0.03, -0.45], [s * 0.2, 0.15, -0.8], 0.01, lam('#2b2440')));
      g.add(lines([0.5, -0.02, 0.1, 0.28, HANDS_Y, 0, -0.5, -0.02, 0.1, -0.28, HANDS_Y, 0, 0, -0.03, -0.2, 0.28, HANDS_Y, 0, 0, -0.03, -0.2, -0.28, HANDS_Y, 0], '#ffffff', 0.55));
      ticks.push((dt, t) => { const a = 0.25 + Math.sin(t * 3.4) * 0.3; L.rotation.z = a; Rw.rotation.z = -a; });
      break;
    }
    case 6: { // Ailes d'ange : rangées de plumes
      const mkWing = (side) => {
        const w = new THREE.Group(); const feathers = [];
        for (let row = 0; row < 3; row++) {
          const n = 7 - row;
          for (let k = 0; k < n; k++) {
            const u = (k + 0.5) / n, len = (0.55 + row * 0.18) * (1.1 - u * 0.4);
            const geo = new RoundedBoxGeometry(0.16, 0.03, len, 2, 0.015); geo.translate(0, 0, len / 2);
            feathers.push({ geo, x: side * (0.15 + u * 1.55 * (1 - row * 0.12)), y: 0.02 * row - u * 0.15, z: -0.25 + row * 0.12, ry: side * (0.1 + u * 0.35), gold: row === 2 && k >= n - 2 });
          }
        }
        for (const f of feathers) { const m = new THREE.Mesh(f.geo, lam(f.gold ? '#ffd166' : '#fbf8ff', { emissive: f.gold ? C('#6a4a00') : C('#2a2840') })); m.position.set(f.x, f.y, f.z); m.rotation.y = f.ry; w.add(m); }
        return w;
      };
      const L = mkWing(-1), Rw = mkWing(1); g.add(L, Rw);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 20), new THREE.MeshBasicMaterial({ color: '#ffe27a' })); halo.rotation.x = Math.PI / 2; halo.position.y = 0.25; g.add(halo);
      g.add(lines([-0.6, 0, 0.1, -0.28, HANDS_Y, 0, 0.6, 0, 0.1, 0.28, HANDS_Y, 0], '#ffe27a', 0.6));
      ticks.push((dt, t) => { const a = Math.sin(t * 1.6) * 0.12; L.rotation.z = a; Rw.rotation.z = -a; halo.rotation.z = t; });
      break;
    }
    case 7: { // Prisme : éclats de cristal lumineux
      const shards = [];
      const mats = [new THREE.MeshLambertMaterial({ color: '#9ff6ff', emissive: C('#2ad8ff'), emissiveIntensity: 0.9, flatShading: true }),
        new THREE.MeshLambertMaterial({ color: '#ffb3f0', emissive: C('#ff4fd0'), emissiveIntensity: 0.9, flatShading: true }),
        new THREE.MeshLambertMaterial({ color: pc, emissive: pc, emissiveIntensity: 0.7, flatShading: true })];
      for (let k = 0; k < 18; k++) {
        const side = k % 2 ? 1 : -1, u = Math.floor(k / 2) / 8;
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.22 + (1 - u) * 0.18, 0), mats[k % 3]);
        m.scale.set(1.6, 0.35, 0.8);
        m.position.set(side * (0.25 + u * 1.6), Math.sin(u * Math.PI) * 0.18 - u * 0.25, -0.2 + u * 0.5);
        m.rotation.y = side * (0.4 + u);
        g.add(m); shards.push(m);
      }
      g.add(lines([-0.9, 0, 0, -0.28, HANDS_Y, 0, 0.9, 0, 0, 0.28, HANDS_Y, 0], '#bff8ff', 0.7));
      ticks.push((dt, t) => { shards.forEach((s, k) => { s.position.y += Math.sin(t * 2 + k) * 0.0015; s.rotation.x = Math.sin(t * 1.5 + k) * 0.25; }); });
      break;
    }
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.tick = (dt, t) => { for (const f of ticks) f(dt, t); };
  g.userData.gliderId = def.id;
  return g;
}

// ---------------------------------------------------------------- gants
const texCache = new Map();
function gloveTexture(def) {
  if (!def.pat) return null;
  if (texCache.has(def.id)) return texCache.get(def.id);
  const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
  x.fillStyle = def.col; x.fillRect(0, 0, S, S); x.fillStyle = def.acc; x.strokeStyle = def.acc;
  const rnd = (() => { let s = 7 + def.id * 13; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  switch (def.pat) {
    case 'stripes': for (let i = -S; i < S * 2; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 8, 0); x.lineTo(i + 8 - S, S); x.lineTo(i - S, S); x.fill(); } break;
    case 'checker': for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) x.fillRect(i * 16, j * 16, 16, 16); break;
    case 'stitch': x.lineWidth = 3; x.setLineDash([6, 5]); x.strokeRect(6, 6, S - 12, S - 12); break;
    case 'neon': x.lineWidth = 4; x.shadowColor = def.acc; x.shadowBlur = 8; x.beginPath(); x.moveTo(0, 20); x.lineTo(24, 20); x.lineTo(34, 44); x.lineTo(S, 44); x.stroke(); x.strokeRect(4, 4, S - 8, S - 8); break;
    case 'camo': for (let i = 0; i < 14; i++) { x.fillStyle = i % 2 ? def.acc : '#a3b37a'; x.beginPath(); x.ellipse(rnd() * S, rnd() * S, 6 + rnd() * 10, 4 + rnd() * 7, rnd() * 3, 0, 7); x.fill(); } break;
    case 'flames': { const gr = x.createLinearGradient(0, S, 0, 0); gr.addColorStop(0, '#d8341a'); gr.addColorStop(1, def.col); x.fillStyle = gr; x.fillRect(0, 0, S, S); x.fillStyle = def.acc; for (let i = 0; i < 4; i++) { const cx = 8 + i * 16; x.beginPath(); x.moveTo(cx - 8, S); x.quadraticCurveTo(cx - 6, S * 0.5, cx, S * 0.18 + rnd() * 12); x.quadraticCurveTo(cx + 6, S * 0.5, cx + 8, S); x.fill(); } break; }
    case 'stars': for (let i = 0; i < 9; i++) { const cx = rnd() * S, cy = rnd() * S, r = 3 + rnd() * 4; x.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.fill(); } break;
    default: break;
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache.set(def.id, t); return t;
}
export function gloveMaterials(gloveId, playerColor) {
  const def = gloveById(gloveId);
  const col = def.player ? playerColor : def.col, acc = def.player ? C(playerColor).lerp(C('#1a1030'), 0.45) : def.acc;
  let main;
  if (def.metal) main = new THREE.MeshStandardMaterial({ color: col, metalness: 0.85, roughness: 0.28, emissive: C(col).multiplyScalar(0.12) });
  else if (def.glass) main = new THREE.MeshStandardMaterial({ color: col, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.72, emissive: C('#2ad8ff'), emissiveIntensity: 0.35 });
  else main = new THREE.MeshLambertMaterial({ color: def.pat ? '#ffffff' : col, map: gloveTexture(def), emissive: def.glow ? C(def.acc) : C('#000000'), emissiveIntensity: def.glow ? 0.25 : 0 });
  const cuff = new THREE.MeshLambertMaterial({ color: acc, emissive: def.glow ? C(def.acc) : C('#000000'), emissiveIntensity: def.glow ? 0.8 : 0 });
  return { main, cuff };
}

// Une main gantée + avant-bras. Origine = centre de la poignée tenue (axe Y). La main droite tient la crosse,
// le poing fermé ; side = -1 pour la gauche (symétrie).
const geoCache = {};
function handGeos() {
  if (geoCache.fist) return geoCache;
  geoCache.fist = new RoundedBoxGeometry(0.034, 0.05, 0.04, 3, 0.011);
  geoCache.finger = new RoundedBoxGeometry(0.03, 0.0115, 0.018, 2, 0.0055);
  geoCache.thumb = new RoundedBoxGeometry(0.014, 0.014, 0.034, 2, 0.0065);
  geoCache.cuff = new RoundedBoxGeometry(0.048, 0.048, 0.026, 3, 0.012);
  geoCache.arm = new RoundedBoxGeometry(0.042, 0.042, 0.34, 3, 0.014); geoCache.arm.translate(0, 0, 0.17);
  geoCache.rim = new RoundedBoxGeometry(0.047, 0.047, 0.022, 3, 0.012); geoCache.rim.translate(0, 0, 0.01);
  return geoCache;
}
export function makeHand(side, mats, sleeveColor, fistPose = false) {
  const G = handGeos(), h = new THREE.Group();
  const fist = new THREE.Mesh(G.fist, mats.main); fist.position.set(side * 0.01, -0.004, 0.004); h.add(fist);
  // doigts repliés devant la poignée (on voit les phalanges)
  for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(G.finger, mats.main); f.position.set(side * 0.0, 0.016 - k * 0.0118, -0.019); h.add(f); }
  const th = new THREE.Mesh(G.thumb, mats.main);
  if (fistPose) { th.position.set(-side * 0.004, 0.002, -0.03); th.rotation.set(0, side * 1.45, 0.2); } // pouce replié devant les doigts
  else { th.position.set(-side * 0.012, 0.024, -0.006); th.rotation.set(-0.25, -side * 0.15, 0); }
  h.add(th);
  const wrist = new THREE.Group(); wrist.position.set(side * 0.012, -0.012, 0.024); h.add(wrist);
  const cuff = new THREE.Mesh(G.cuff, mats.cuff); cuff.position.z = 0.008; wrist.add(cuff);
  const fore = new THREE.Group(); fore.position.z = 0.018; wrist.add(fore);
  const sleeveMat = new THREE.MeshLambertMaterial({ color: sleeveColor });
  const rimMat = new THREE.MeshLambertMaterial({ color: C(sleeveColor).lerp(C('#ffffff'), 0.55) });
  const arm = new THREE.Mesh(G.arm, sleeveMat); fore.add(arm);
  const rim = new THREE.Mesh(G.rim, rimMat); fore.add(rim);
  h.userData = { wrist, fore, fist };
  return h;
}
export function makeHands(gloveId, playerColor, fistPose = false) {
  const mats = gloveMaterials(gloveId, playerColor);
  const sleeve = '#' + C(playerColor).lerp(C('#2a2140'), 0.55).getHexString();
  const R = makeHand(1, mats, sleeve, fistPose), L = makeHand(-1, mats, sleeve, fistPose);
  return { R, L, mats };
}

// ---------------------------------------------------------------- vue à la 1re personne
// Position des mains selon l'arme (repère de la vue, arme à l'échelle 0,36 ; poignée à l'origine).
const HOLD = {
  aiguille: { pistol: true },
  ruche: { lz: 0.5, ly: -0.016 },
  strate: { lz: 0.52, ly: -0.014 },
  eventail: { lz: 0.5, ly: -0.016 },
  lancier: { lz: 0.42, ly: -0.012 },
  refracteur: { lz: 0.5, ly: -0.014 },
  orage: { lz: 0.5, ly: -0.016 },
  tonnerre: { pistol: true },
  faucheuse: { lz: 0.5, ly: -0.016 },
  vigie: { lz: 0.42, ly: -0.012 },
};
// oriente l'avant-bras d'une main vers une direction donnée dans le repère de la vue
const _Z = new THREE.Vector3(0, 0, 1);
function aimFore(hand, x, y, z) {
  const d = new THREE.Vector3(x, y, z).normalize().applyQuaternion(hand.quaternion.clone().invert());
  hand.userData.fore.quaternion.setFromUnitVectors(_Z, d);
}
// position de repos et de visée de l'arme dans la vue
export const VM_REST = [0.13, -0.125, -0.37], VM_ADS = [0, -0.052, -0.31];
// Construit l'arme + les mains dans le groupe vm. Renvoie les pièces animables.
export function buildViewmodel(vm, key, rarity, gloveId, playerColor, makeWeaponMesh, finish = null) {
  const { R, L } = makeHands(gloveId, playerColor, key === 'fists');
  const out = { R, L, weapon: null, fists: key === 'fists' };
  if (key === 'fists') {
    R.scale.setScalar(1.12); L.scale.setScalar(1.12);
    R.position.set(0.085, -0.078, -0.29); R.rotation.set(-0.15, -0.35, -0.2);
    L.position.set(-0.085, -0.074, -0.28); L.rotation.set(-0.15, 0.35, 0.2);
    aimFore(R, 0.35, -0.75, 1); aimFore(L, -0.35, -0.75, 1);
    vm.add(R, L);
    out.rest = { R: R.position.clone(), L: L.position.clone() };
    return out;
  }
  const w = makeWeaponMesh(key, rarity, finish); w.scale.setScalar(w.userData.len ? 0.36 : 0.45); vm.add(w); out.weapon = w;
  const len = (w.userData.len || 0.6) * 0.36, H = HOLD[key] || { lz: 0.5, ly: -0.015 };
  R.scale.setScalar(1.1); L.scale.setScalar(1.1);
  // main droite sur la poignée, avant-bras vers le bas à droite
  R.position.set(0.002, -0.018, 0.006); R.rotation.set(0.12, 0, 0);
  aimFore(R, 0.5, -0.6, 1);
  if (H.pistol) { // pistolet à deux mains : la gauche englobe la droite
    L.position.set(-0.02, -0.026, 0.006); L.rotation.set(0.1, 0.3, 0.2);
    aimFore(L, -0.65, -0.6, 1);
  } else { // la gauche soutient le canon, paume vers le haut
    L.position.set(-0.006, H.ly, -len * H.lz); L.rotation.set(0, 0.15, 1.15);
    aimFore(L, -0.7, -0.45, 1);
  }
  vm.add(R, L);
  return out;
}
// aperçu (page de test) : pose de repos identique au jeu
export function poseViewmodel(vm, key, gloveId, playerColor, makeWeaponMesh) {
  buildViewmodel(vm, key, 1, gloveId, playerColor, makeWeaponMesh);
  if (key !== 'fists') vm.position.set(VM_REST[0], VM_REST[1], VM_REST[2]);
}
