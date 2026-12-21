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
  { id: 8, name: 'Ailes de démon', desc: 'Membrane tendue sur des os, veines de braise qui pulsent', lvl: 14 },
  { id: 9, name: 'Jet-aile', desc: 'Aile en carbone, deux réacteurs qui crachent leurs flammes', lvl: 22 },
  { id: 10, name: 'Drone porteur', desc: 'Quatre rotors, anneau de LED à ta couleur', lvl: 30 },
  { id: 11, name: 'Phénix', desc: 'Ailes de flammes vivantes et longue traîne de feu', lvl: 34 },
  { id: 12, name: 'Faille', desc: 'Un portail tourbillonnant zébré d’éclairs', lvl: 45 },
  { id: 13, name: 'Mécha-ailes', desc: 'Lames d’acier qui se déploient, réacteur central', lvl: 50 },
  { id: 14, name: 'Méduse astrale', desc: 'Ombrelle lumineuse qui pulse, tentacules d’étoiles', lvl: 60 },
  { id: 15, name: 'Spectre', desc: 'Lambeaux de suaire, crâne et flammes spectrales', lvl: 70 },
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
    case 8: { // Ailes de démon : doigts osseux, membrane festonnée, veines de braise, battement lourd
      const bone = lam('#2a1d22'), claw = lam('#efe2cc');
      const memA = C('#3a0710'), memB = C('#8a1020');
      const vein = new THREE.LineBasicMaterial({ color: '#ff5a2a', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
      const mkWing = (sd) => {
        const w = new THREE.Group(), V = (a) => new THREE.Vector3(sd * a[0], a[1], a[2]);
        const sh = [0.22, 0.05, -0.05], el = [0.95, 0.38, -0.2];
        const rays = [[0.3, 0.02, 0.05], [1.9, 0.42, -0.4], [1.85, 0.1, 0.25], [1.45, -0.12, 0.75], [0.85, -0.2, 1.0], [0.25, -0.12, 0.6]];
        w.add(tube(V(sh).toArray(), V(el).toArray(), 0.05, bone));
        rays.slice(1, 5).forEach((t) => {
          w.add(tube(V(el).toArray(), V(t).toArray(), 0.024, bone));
          const c = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 6), claw); c.position.copy(V(t));
          c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(t).sub(V(el)).normalize()); w.add(c);
        });
        const n = rays.length - 1, E = V(el);
        const geo = gridSurface(n * 6, 6, (u, v) => {
          const k = Math.min(n - 1, Math.floor(u * n)), f = u * n - k;
          const a = V(rays[k]), b = V(rays[k + 1]), tip = a.lerp(b, f);
          const sc = 1 - 0.22 * Math.sin(Math.PI * f) * (k > 0 && k < n - 1 ? 1 : 0.4);
          const p = E.clone().lerp(tip, v * sc); p.y -= Math.sin(Math.PI * v) * 0.08; return [p.x, p.y, p.z];
        }, (u, v) => memA.clone().lerp(memB, v * 0.8).lerp(C('#ff3a1a'), Math.max(0, 1 - Math.abs((u * n) % 1 - 0.5) * 2) * 0.0));
        w.add(new THREE.Mesh(geo, vmat()));
        // veines : de l'articulation vers le bord, entre les doigts
        const vp = [];
        for (let k = 1; k < n - 1; k++) { const a = V(rays[k]), b = V(rays[k + 1]); for (const f of [0.33, 0.66]) { const t = a.clone().lerp(b, f); let prev = E.clone(); for (let j = 1; j <= 5; j++) { const q = E.clone().lerp(t, (j / 5) * 0.78); q.y -= Math.sin(Math.PI * j / 5) * 0.06 + 0.01; q.x += Math.sin(j * 2.1 + k) * 0.03; vp.push(prev.x, prev.y, prev.z, q.x, q.y, q.z); prev = q; } } }
        const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3)); w.add(new THREE.LineSegments(vg, vein));
        return w;
      };
      const L = mkWing(-1), Rw = mkWing(1); g.add(L, Rw);
      const spine = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.14, 0.55, 2, 0.06), bone); g.add(spine);
      for (let k = 0; k < 4; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 5), claw); sp.position.set(0, 0.1, -0.2 + k * 0.14); g.add(sp); }
      g.add(lines([-0.6, 0.2, 0, -0.28, HANDS_Y, 0, 0.6, 0.2, 0, 0.28, HANDS_Y, 0, -0.2, 0, 0.3, -0.28, HANDS_Y, 0, 0.2, 0, 0.3, 0.28, HANDS_Y, 0], '#ff8a6a', 0.55));
      ticks.push((dt, t) => { const a = Math.sin(t * 2.4) * 0.3 + 0.05; L.rotation.z = -a; Rw.rotation.z = a; vein.opacity = 0.55 + 0.45 * Math.sin(t * 3.1); });
      break;
    }
    case 9: { // Jet-aile : aile delta en carbone, deux réacteurs, flammes et LED à ta couleur
      const carbon = new THREE.MeshStandardMaterial({ color: '#1b1e26', metalness: 0.55, roughness: 0.35 });
      const steel = new THREE.MeshStandardMaterial({ color: '#9aa3b6', metalness: 0.9, roughness: 0.25 });
      const led = new THREE.MeshBasicMaterial({ color: pc, toneMapped: false });
      const s = new THREE.Shape(); s.moveTo(0, -1.0); s.lineTo(1.8, 0.32); s.lineTo(1.66, 0.55); s.lineTo(0.42, 0.34); s.lineTo(0, 0.6); s.lineTo(-0.42, 0.34); s.lineTo(-1.66, 0.55); s.lineTo(-1.8, 0.32); s.closePath();
      const wg = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2 }); wg.rotateX(Math.PI / 2);
      g.add(new THREE.Mesh(wg, carbon));
      for (const sd of [-1, 1]) {
        g.add(tube([0, 0.035, -0.98], [sd * 1.78, 0.035, 0.32], 0.018, led));
        const fin = new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.38, 0.32, 1, 0.015), carbon); fin.position.set(sd * 1.72, 0.17, 0.42); fin.rotation.x = -0.25; g.add(fin);
        const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.75, 14), steel); eng.rotation.x = Math.PI / 2; eng.position.set(sd * 0.55, -0.12, 0.12); g.add(eng);
        const inl = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 6, 16), led); inl.position.set(sd * 0.55, -0.12, -0.26); g.add(inl);
        const fl = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.7, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ff9a3a', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
        fl.rotation.x = Math.PI / 2; fl.position.set(sd * 0.55, -0.12, 0.84); g.add(fl);
        const core = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.4, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#fff4d0', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
        core.rotation.x = Math.PI / 2; core.position.set(sd * 0.55, -0.12, 0.68); g.add(core);
        ticks.push((dt, t) => { const k = 1 + Math.sin(t * 41 + sd) * 0.12 + Math.sin(t * 23) * 0.08; fl.scale.set(1, k, 1); core.scale.set(1, 0.9 + (k - 1) * 1.5, 1); fl.material.opacity = 0.65 + 0.25 * Math.sin(t * 37); });
      }
      const pod = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.18, 0.9, 3, 0.08), carbon); pod.position.set(0, 0.06, -0.15); g.add(pod);
      const cock = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshStandardMaterial({ color: '#0a0c12', metalness: 0.2, roughness: 0.05, emissive: pc, emissiveIntensity: 0.25 })); cock.scale.set(1, 0.6, 2); cock.position.set(0, 0.16, -0.35); g.add(cock);
      g.add(tube([-0.3, -0.05, 0], [-0.3, HANDS_Y + 0.05, 0], 0.02, steel), tube([0.3, -0.05, 0], [0.3, HANDS_Y + 0.05, 0], 0.02, steel), tube([-0.36, HANDS_Y + 0.05, 0], [0.36, HANDS_Y + 0.05, 0], 0.024, steel));
      break;
    }
    case 10: { // Drone porteur : châssis en X, rotors qui tournent, anneau de LED, barre de prise
      const frame = new THREE.MeshStandardMaterial({ color: '#232733', metalness: 0.5, roughness: 0.4 });
      const led = new THREE.MeshBasicMaterial({ color: pc, toneMapped: false });
      const body = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.2, 0.62, 3, 0.08), frame); body.position.y = 0.05; g.add(body);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 8, 28), led); ring.rotation.x = Math.PI / 2; ring.position.y = 0.05; g.add(ring);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff3a4a', toneMapped: false })); eye.position.set(0, -0.02, -0.3); g.add(eye);
      const props = [];
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + k * Math.PI / 2, x = Math.cos(a) * 1.25, z = Math.sin(a) * 1.25;
        g.add(tube([0, 0.05, 0], [x, 0.12, z], 0.045, frame));
        const mot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.16, 12), frame); mot.position.set(x, 0.14, z); g.add(mot);
        const tipL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: k < 2 ? '#3aff7a' : '#ff3a4a', toneMapped: false })); tipL.position.set(x, 0.05, z); g.add(tipL);
        const pr = new THREE.Group(); pr.position.set(x, 0.24, z); g.add(pr);
        for (const r of [0, Math.PI]) { const b = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.012, 0.09, 1, 0.005), frame); b.position.x = Math.cos(r) * 0.3; b.rotation.x = 0.18 * (r ? -1 : 1); pr.add(b); }
        const blur = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), new THREE.MeshBasicMaterial({ color: '#c8d4ff', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })); blur.rotation.x = -Math.PI / 2; blur.position.set(x, 0.245, z); g.add(blur);
        const guard = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.02, 6, 28), frame); guard.rotation.x = Math.PI / 2; guard.position.set(x, 0.24, z); g.add(guard);
        props.push([pr, k % 2 ? 1 : -1]);
      }
      g.add(lines([-0.2, -0.05, 0, -0.32, HANDS_Y + 0.05, 0, 0.2, -0.05, 0, 0.32, HANDS_Y + 0.05, 0], '#d8deff', 0.8));
      g.add(tube([-0.36, HANDS_Y + 0.05, 0], [0.36, HANDS_Y + 0.05, 0], 0.024, frame));
      ticks.push((dt, t) => { for (const [pr, d] of props) pr.rotation.y = d * t * 47; ring.material.color.copy(pc).multiplyScalar(0.7 + 0.3 * Math.sin(t * 4)); });
      break;
    }
    case 11: { // Phénix : plumes de flammes (dégradé blanc → or → rouge), traîne de feu, battement
      const fireMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const flame = (len, wid) => {
        const sh = new THREE.Shape(); sh.moveTo(-wid / 2, 0); sh.quadraticCurveTo(-wid * 0.7, len * 0.5, 0, len); sh.quadraticCurveTo(wid * 0.25, len * 0.62, wid * 0.12, len * 0.5); sh.quadraticCurveTo(wid * 0.7, len * 0.35, wid / 2, 0); sh.closePath();
        const geo = new THREE.ShapeGeometry(sh, 8), P = geo.attributes.position, cc = [];
        for (let i = 0; i < P.count; i++) { const v = P.getY(i) / len, c = v < 0.35 ? C('#fff6c8').lerp(C('#ffb020'), v / 0.35) : C('#ffb020').lerp(C('#ff2a00'), Math.min(1, (v - 0.35) / 0.65)); cc.push(c.r, c.g, c.b); }
        geo.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); geo.rotateX(-Math.PI / 2); return geo;
      };
      const all = [];
      const mkWing = (sd) => {
        const w = new THREE.Group();
        for (let row = 0; row < 3; row++) {
          const n = 8 - row * 2;
          for (let k = 0; k < n; k++) {
            const u = (k + 0.5) / n, len = (0.75 + row * 0.25) * (1.05 - u * 0.45), m = new THREE.Mesh(flame(len, 0.22), fireMat);
            const piv = new THREE.Group(); piv.position.set(sd * (0.2 + u * 1.55 * (1 - row * 0.18)), 0.03 * row - u * 0.16, -0.3 + row * 0.1);
            piv.rotation.y = sd * (0.15 + u * 0.55) + Math.PI; piv.add(m); w.add(piv); all.push([m, k * 1.7 + row]);
          }
        }
        return w;
      };
      const L = mkWing(-1), Rw = mkWing(1); g.add(L, Rw);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffd080', toneMapped: false })); core.scale.set(1, 0.7, 1.6); g.add(core);
      const tail = new THREE.Group(); g.add(tail);
      for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(flame(1.4 - Math.abs(k - 2) * 0.25, 0.2), fireMat); const piv = new THREE.Group(); piv.position.set(0, -0.05, 0.25); piv.rotation.y = Math.PI + (k - 2) * 0.22; piv.add(m); tail.add(piv); all.push([m, k * 2.3 + 9]); }
      g.add(lines([-0.6, 0, 0.1, -0.28, HANDS_Y, 0, 0.6, 0, 0.1, 0.28, HANDS_Y, 0], '#ffb347', 0.7));
      ticks.push((dt, t) => { const a = Math.sin(t * 2.2) * 0.2; L.rotation.z = a; Rw.rotation.z = -a; for (const [m, ph] of all) { const k = 1 + Math.sin(t * 9 + ph) * 0.1 + Math.sin(t * 15.3 + ph * 2) * 0.05; m.scale.set(1 + (k - 1) * 0.5, 1, k); } tail.rotation.y = Math.sin(t * 1.3) * 0.12; });
      break;
    }
    case 12: { // Faille : portail incliné au-dessus de la tête, tourbillon, éclairs entre les bords
      const frame = new THREE.MeshStandardMaterial({ color: '#16131f', metalness: 0.7, roughness: 0.3 });
      const glowC = pc.clone().lerp(C('#b06aff'), 0.4);
      const R = 1.45, holder = new THREE.Group(); holder.rotation.x = -Math.PI / 2 + 0.22; holder.position.y = 0.25; g.add(holder);
      holder.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.09, 10, 48), frame));
      holder.add(new THREE.Mesh(new THREE.TorusGeometry(R - 0.1, 0.03, 8, 48), new THREE.MeshBasicMaterial({ color: glowC, toneMapped: false })));
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 4), frame); sp.position.set(Math.cos(a) * (R + 0.14), Math.sin(a) * (R + 0.14), 0); sp.rotation.z = a - Math.PI / 2; holder.add(sp); }
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
      const gr = x.createRadialGradient(128, 128, 4, 128, 128, 128); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.15, '#' + glowC.getHexString()); gr.addColorStop(0.6, '#2a0a4a'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 256, 256); x.globalCompositeOperation = 'lighter';
      for (let arm = 0; arm < 5; arm++) { x.strokeStyle = arm % 2 ? 'rgba(255,255,255,0.5)' : 'rgba(180,120,255,0.55)'; x.lineWidth = 5; x.beginPath(); for (let i = 0; i < 80; i++) { const r = i * 1.6, a = arm * 1.2566 + i * 0.09; x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } x.stroke(); }
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const vort = new THREE.Mesh(new THREE.CircleGeometry(R - 0.08, 40), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); holder.add(vort);
      const vort2 = vort.clone(); vort2.scale.setScalar(0.6); holder.add(vort2);
      const arcG = new THREE.BufferGeometry(); arcG.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6 * 3 * 7), 3));
      const arcs = new THREE.LineSegments(arcG, new THREE.LineBasicMaterial({ color: '#e8d8ff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); holder.add(arcs);
      g.add(lines([-0.9, 0.1, 0.1, -0.28, HANDS_Y, 0, 0.9, 0.1, 0.1, 0.28, HANDS_Y, 0], '#' + glowC.getHexString(), 0.75));
      let next = 0;
      ticks.push((dt, t) => {
        vort.rotation.z = -t * 1.6; vort2.rotation.z = t * 2.4;
        if (t > next || t < next - 1) { next = t + 0.07; const P = arcG.attributes.position; let i = 0;
          for (let a = 0; a < 3; a++) { const a0 = Math.random() * Math.PI * 2; let px = Math.cos(a0) * (R - 0.1), py = Math.sin(a0) * (R - 0.1);
            for (let s2 = 0; s2 < 7; s2++) { const f = (s2 + 1) / 7, nx = Math.cos(a0) * (R - 0.1) * (1 - f) + (Math.random() - 0.5) * 0.35, ny = Math.sin(a0) * (R - 0.1) * (1 - f) + (Math.random() - 0.5) * 0.35; P.setXYZ(i++, px, py, 0.02); P.setXYZ(i++, nx, ny, 0.02); px = nx; py = ny; } }
          P.needsUpdate = true; }
      });
      break;
    }
    case 13: { // Mécha-ailes : lames d'acier en éventail qui respirent, liserés néon, réacteur central
      const plate = new THREE.MeshStandardMaterial({ color: '#4a5266', metalness: 0.85, roughness: 0.28 });
      const dark = new THREE.MeshStandardMaterial({ color: '#191c25', metalness: 0.6, roughness: 0.4 });
      const neon = new THREE.MeshBasicMaterial({ color: pc, toneMapped: false });
      const blades = [];
      const mkWing = (sd) => {
        const w = new THREE.Group(); w.position.set(sd * 0.28, 0.05, 0);
        for (let k = 0; k < 6; k++) {
          const len = 1.75 - k * 0.17, s = new THREE.Shape(); s.moveTo(0, -0.06); s.lineTo(len * 0.9, -0.1); s.lineTo(len, 0.04); s.lineTo(len * 0.85, 0.12); s.lineTo(0, 0.08); s.closePath();
          const geo = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 }); geo.rotateX(Math.PI / 2); if (sd < 0) geo.scale(-1, 1, 1);
          const piv = new THREE.Group(); const m = new THREE.Mesh(geo, k % 2 ? dark : plate); piv.add(m);
          const strip = new THREE.Mesh(new THREE.BoxGeometry(len * 0.8, 0.012, 0.018), neon); strip.position.set(sd * len * 0.45, 0.03, 0.1); piv.add(strip);
          w.add(piv); blades.push([piv, sd, k]);
        }
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12), dark); w.add(hub);
        return w;
      };
      g.add(mkWing(-1), mkWing(1));
      const pack = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.22, 0.5, 2, 0.06), dark); g.add(pack);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.25, 16), new THREE.MeshBasicMaterial({ color: pc, toneMapped: false })); core.position.y = 0.12; g.add(core);
      const cage = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 6, 20), plate); cage.rotation.x = Math.PI / 2; cage.position.y = 0.16; g.add(cage);
      g.add(lines([-0.3, -0.05, 0, -0.28, HANDS_Y, 0, 0.3, -0.05, 0, 0.28, HANDS_Y, 0], '#c8d0ff', 0.7));
      ticks.push((dt, t) => { const open = 0.85 + 0.15 * Math.sin(t * 1.1); for (const [piv, sd, k] of blades) piv.rotation.y = sd * (-0.25 + k * 0.17 * open) + Math.sin(t * 2 + k) * 0.015; core.scale.y = 0.85 + 0.15 * Math.sin(t * 5); cage.rotation.z = t * 2; });
      break;
    }
    case 14: { // Méduse astrale : ombrelle translucide qui pulse, bord lumineux, tentacules ondulants
      const glowC = pc.clone().lerp(C('#7ff6ff'), 0.4);
      const bell = new THREE.Mesh(new THREE.SphereGeometry(1.5, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: glowC, emissive: glowC, emissiveIntensity: 0.35, transparent: true, opacity: 0.5, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false }));
      bell.scale.y = 0.55; g.add(bell);
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); inner.scale.y = 0.7; g.add(inner);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.035, 8, 48), new THREE.MeshBasicMaterial({ color: glowC, toneMapped: false })); rim.rotation.x = Math.PI / 2; g.add(rim);
      const NT = 14, NP = 14, tl = [];
      const tMat = new THREE.LineBasicMaterial({ color: glowC, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
      for (let k = 0; k < NT; k++) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NP * 3), 3)); const ln = new THREE.Line(geo, tMat); g.add(ln); tl.push([ln, (k / NT) * Math.PI * 2, k % 3 === 0 ? 0.6 : 1.35]); }
      const stars = []; for (let k = 0; k < 40; k++) { const a = Math.random() * Math.PI * 2, r = Math.random() * 1.3; stars.push(Math.cos(a) * r, 0.05 + Math.random() * 0.5 * (1 - r / 1.5), Math.sin(a) * r); }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
      g.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.06, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })));
      g.add(lines([-0.5, 0, 0, -0.28, HANDS_Y, 0, 0.5, 0, 0, 0.28, HANDS_Y, 0], '#' + glowC.getHexString(), 0.6));
      ticks.push((dt, t) => {
        const p = Math.sin(t * 2.2), sc = 1 - 0.07 * p; bell.scale.set(sc, 0.55 + 0.06 * p, sc); rim.scale.setScalar(sc); inner.scale.set(sc, 0.7 + 0.08 * p, sc);
        for (const [ln, a, ln2] of tl) { const P = ln.geometry.attributes.position, r0 = ln2 > 1 ? 1.35 * sc : 0.4; for (let j = 0; j < NP; j++) { const f = j / (NP - 1); P.setXYZ(j, Math.cos(a) * r0 * (1 - f * 0.3) + Math.sin(t * 2.4 + f * 5 + a) * 0.12 * f, -0.02 - f * ln2 * 1.1, Math.sin(a) * r0 * (1 - f * 0.3) + Math.cos(t * 2 + f * 4 + a) * 0.12 * f); } P.needsUpdate = true; }
      });
      break;
    }
    case 15: { // Spectre : suaire en lambeaux qui flotte, crâne aux yeux verts, chaînes spectrales
      const ghost = C('#7dffb0');
      const mk = (sd) => {
        const nu = 16, nv = 8, base = [];
        const geo = gridSurface(nu, nv, (u, v) => { const x = sd * (0.2 + u * 1.7), jag = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(u * 23.0 + sd * 3)) * (0.6 + 0.4 * Math.sin(u * 7.0)); const z = -0.35 + v * (0.6 + jag * 0.9) + u * u * 0.25; const y = -u * u * 0.25 - v * 0.15; base.push(x, y, z); return [x, y, z]; },
          (u, v) => C('#0b0910').lerp(C('#2c2538'), 0.3 + 0.5 * (1 - v)).lerp(ghost, v > 0.85 ? 0.18 : 0));
        const m = new THREE.Mesh(geo, vmat()); g.add(m);
        ticks.push((dt, t) => { const P = geo.attributes.position; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * (nu + 1) + i, u = i / nu, v = j / nv; P.setY(k, base[k * 3 + 1] + Math.sin(t * 3.1 + u * 6 + v * 4) * 0.09 * v + Math.sin(t * 1.7 + u * 3) * 0.05 * u); } P.needsUpdate = true; geo.computeVertexNormals(); });
      };
      mk(-1); mk(1);
      const bone = lam('#e6dcc6'), eyeM = new THREE.MeshBasicMaterial({ color: ghost, toneMapped: false });
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), bone); skull.scale.set(1, 0.95, 1.1); skull.position.set(0, 0.12, -0.3); g.add(skull);
      const jaw = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.08, 0.16, 2, 0.03), bone); jaw.position.set(0, -0.03, -0.38); g.add(jaw);
      for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), eyeM); e.position.set(sd * 0.075, 0.13, -0.49); g.add(e); }
      const flames = [];
      for (let k = 0; k < 12; k++) { const sd = k % 2 ? 1 : -1, u = Math.floor(k / 2) / 6; const f = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 6, 1, true), new THREE.MeshBasicMaterial({ color: ghost, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); f.position.set(sd * (0.25 + u * 1.6), 0.1 - u * u * 0.25, -0.38 + u * u * 0.25); g.add(f); flames.push([f, k]); }
      g.add(lines([-0.5, 0, 0, -0.28, HANDS_Y, 0, 0.5, 0, 0, 0.28, HANDS_Y, 0, -0.9, -0.1, 0.1, -0.28, HANDS_Y, 0, 0.9, -0.1, 0.1, 0.28, HANDS_Y, 0], '#7dffb0', 0.6));
      ticks.push((dt, t) => { for (const [f, k] of flames) { const s2 = 0.8 + 0.35 * Math.abs(Math.sin(t * 7 + k * 1.3)); f.scale.set(1, s2, 1); f.material.opacity = 0.45 + 0.35 * Math.sin(t * 9 + k); } eyeM.color.copy(ghost).multiplyScalar(0.7 + 0.3 * Math.sin(t * 5)); skull.position.y = 0.12 + Math.sin(t * 1.5) * 0.02; });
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
  bullpup: { lz: 0.62, ly: -0.016 },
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
  out.adsY = adsHeight(vm);
  return out;
}
// Hauteur de visée : l'arme (et les mains) restent juste sous le réticule, qu'elles ne doivent jamais masquer.
// Chaque sommet est ramené sous la ligne de visée d'au moins ADS_GAP (pente vue depuis l'œil).
const ADS_GAP = 0.055, _v = new THREE.Vector3(), _toVm = new THREE.Matrix4();
function adsHeight(vm) {
  vm.updateMatrixWorld(true);
  const inv = vm.matrixWorld.clone().invert();
  let y = VM_ADS[1];
  vm.traverse((o) => {
    const pos = o.isMesh && o.geometry.attributes.position; if (!pos) return;
    _toVm.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(_toVm);
      const d = -(_v.z + VM_ADS[2]);
      if (d > 0.02) y = Math.min(y, -ADS_GAP * d - _v.y);
    }
  });
  return y;
}
// aperçu (page de test) : pose de repos identique au jeu
export function poseViewmodel(vm, key, gloveId, playerColor, makeWeaponMesh) {
  buildViewmodel(vm, key, 1, gloveId, playerColor, makeWeaponMesh);
  if (key !== 'fists') vm.position.set(VM_REST[0], VM_REST[1], VM_REST[2]);
}
