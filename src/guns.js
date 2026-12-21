// Armes : onze modèles détaillés faits en code (pistolets, pistolet-mitrailleur, fusils, mitrailleuse, lance-grenades…).
// Chaque arme est décrite pièce par pièce en mètres réels : profils latéraux extrudés (carcasse, crosse, poignée,
// chargeur), tubes (canon, frein de bouche, garde-main) et boîtes arrondies (rails, organes de visée).
// Repère : canon vers -Z, haut vers +Y, épaisseur selon X ; origine au sommet avant de la poignée (là où se pose
// la main droite). u = distance vers la bouche du canon, v = hauteur. L'arme est ensuite mise à l'échelle du jeu.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { applyFinish } from './finish.js';

const PI = Math.PI;
// longueur de chaque arme dans le jeu (m) : les armes de poing sont agrandies pour rester lisibles en main
const THICK = 1.7;
export const GUN_LEN = {
  aiguille: 0.42, tonnerre: 0.46, ruche: 0.55, strate: 0.8, faucheuse: 0.95, eventail: 0.66, vigie: 1.15,
  lancier: 1.08, refracteur: 0.72, orage: 0.7, bullpup: 0.75,
};

// ---------------------------------------------------------------- matières
const COL = { poly: '#2b2d33', dark: '#16171b', tan: '#9a8360', od: '#596046', wood: '#7a4a2a', grey: '#8d939e', white: '#d9dde6' };
const METAL = { pat: 'anodise', cols: ['#5d6370', '#1d2026'], metal: 0.85 };
const mats = new Map();
const lam = (c) => { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c })); return mats.get(c); };
const glow = (c) => { const k = 'g' + c; if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); return mats.get(k); };
const GLASS = new THREE.MeshBasicMaterial({ color: '#7fc4ff', transparent: true, opacity: 0.22, depthWrite: false });

// ---------------------------------------------------------------- géométries (u vers l'avant, v vers le haut)
// profil latéral [u, v] extrudé en épaisseur th, centré en x ; holes : trous (pontet, crosse squelette)
function slab(pts, th, x = 0, bev = 0.0012, holes = []) {
  const shape = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([u, v]) => new THREE.Vector2(u, v))));
  const depth = Math.max(0.0005, th - 2 * bev);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -depth / 2); g.rotateY(PI / 2); g.translate(x, 0, 0);
  return g;
}
// cylindre le long du canon, de u0 à u1, rayon r (r1 à l'avant)
function tube(r, u0, u1, v, x = 0, seg = 16, r1 = r) {
  const g = new THREE.CylinderGeometry(r1, r, u1 - u0, seg);
  g.rotateX(-PI / 2); g.translate(x, v, -(u0 + u1) / 2);
  return g;
}
// boîte de u0 à u1, de v0 à v1, largeur w, arrondie si r > 0
function box(u0, u1, v0, v1, w, x = 0, r = 0.0015) {
  const L = u1 - u0, H = v1 - v0;
  const g = r > 0 ? new RoundedBoxGeometry(w, H, L, 2, Math.min(r, w / 2 - 1e-4, H / 2 - 1e-4, L / 2 - 1e-4)) : new THREE.BoxGeometry(w, H, L);
  g.translate(x, (v0 + v1) / 2, -(u0 + u1) / 2);
  return g;
}

// Atelier : regroupe les pièces par matière puis fusionne (une poignée de maillages par arme)
class Shop {
  constructor() { this.parts = new Map(); }
  add(mat, g) { if (!this.parts.has(mat)) this.parts.set(mat, []); this.parts.get(mat).push(g); return this; }
  // rail Picatinny : semelle + crans tous les 1 cm
  rail(u0, u1, v, w = 0.021, mat = 'dark') {
    this.add(mat, box(u0, u1, v, v + 0.006, w, 0, 0.001));
    for (let u = u0 + 0.004; u + 0.005 < u1; u += 0.01) this.add(mat, box(u, u + 0.005, v + 0.006, v + 0.0105, w * 0.92, 0, 0));
    return this;
  }
  // fentes symétriques sur les flancs (garde-main, cache-flamme)
  slots(u0, step, n, len, v0, v1, x, mat = 'dark') {
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) this.add(mat, box(u0 + i * step, u0 + i * step + len, v0, v1, 0.003, s * x, 0.0008));
  }
  // viseur holographique (deux montants, toit, vitre, point rouge)
  holo(u0, v, mat = 'dark') {
    this.add(mat, box(u0, u0 + 0.06, v, v + 0.012, 0.026));
    for (const s of [-1, 1]) this.add(mat, box(u0 + 0.004, u0 + 0.056, v + 0.012, v + 0.05, 0.004, s * 0.0135));
    this.add(mat, box(u0, u0 + 0.06, v + 0.048, v + 0.056, 0.031));
    this.add('glass', box(u0 + 0.03, u0 + 0.032, v + 0.013, v + 0.047, 0.023, 0, 0));
    this.add('red', new THREE.SphereGeometry(0.0016, 8, 6).translate(0, v + 0.03, -(u0 + 0.031)));
  }
  // lunette : tube, cloche d'objectif, oculaire, tourelles, colliers
  scope(u0, u1, v, r = 0.015) {
    const L = u1 - u0;
    this.add('steel', tube(r, u0 + L * 0.22, u1 - L * 0.22, v, 0, 18));
    this.add('steel', tube(r * 1.55, u1 - L * 0.22, u1, v, 0, 20, r * 1.75));
    this.add('steel', tube(r * 1.45, u0, u0 + L * 0.22, v, 0, 20, r * 1.1));
    this.add('glass', tube(r * 1.6, u1 - 0.002, u1 + 0.001, v, 0, 20));
    this.add('dark', new THREE.CylinderGeometry(r * 0.75, r * 0.75, r * 1.1, 12).translate(0, v + r * 1.4, -(u0 + L / 2)));
    this.add('dark', new THREE.CylinderGeometry(r * 0.7, r * 0.7, r * 1.1, 12).rotateZ(PI / 2).translate(r * 1.35, v, -(u0 + L / 2)));
    for (const k of [0.32, 0.68]) this.add('dark', box(u0 + L * k - 0.008, u0 + L * k + 0.008, v - r - 0.012, v + r * 0.6, r * 2.3, 0, 0.002));
  }
  // liseré lumineux de rareté sur les deux flancs
  stripe(u0, u1, v0, v1, x) { for (const s of [-1, 1]) this.add('glow', box(u0, u1, v0, v1, 0.002, s * x, 0)); }
  // pontet + détente sous la carcasse, la détente en u = ut
  trigger(ut, v = 0) {
    this.add('steel', slab([[ut - 0.022, v], [ut + 0.032, v], [ut + 0.032, v - 0.004], [ut + 0.012, v - 0.032], [ut - 0.022, v - 0.032]], 0.011, 0, 0.0008,
      [[[ut - 0.017, v - 0.004], [ut + 0.024, v - 0.004], [ut + 0.008, v - 0.027], [ut - 0.017, v - 0.027]]]));
    this.add('dark', slab([[ut - 0.002, v], [ut + 0.004, v], [ut + 0.001, v - 0.02], [ut - 0.004, v - 0.021]], 0.005, 0, 0.0005));
  }
  // poignée pistolet inclinée vers l'arrière, avec plaquettes quadrillées
  grip(mat = 'poly', h = 0.115, back = 0.035) {
    this.add(mat, slab([[0.002, 0], [-0.034, 0], [-0.034 - back, -h], [-0.026 - back, -h - 0.009], [0.004 - back * 0.85, -h - 0.006], [0.004, -0.012]], 0.028));
    for (const s of [-1, 1]) this.add('dark', slab([[-0.006, -0.02], [-0.028, -0.02], [-0.028 - back * 0.75, -h * 0.85], [-0.006 - back * 0.75, -h * 0.85]], 0.002, s * 0.0145, 0.0003));
  }
  // assemblage final : une maille par matière, finition métal sur l'acier
  build() {
    const g = new THREE.Group(), steel = new THREE.Group(); g.add(steel);
    for (const [k, list] of this.parts) {
      const geo = mergeGeometries(list.map((x) => { const y = x.index ? x.toNonIndexed() : x; y.deleteAttribute('uv'); return y; }));
      const mat = k === 'glass' ? GLASS : k === 'glow' ? glow('#ffffff') : k === 'red' ? glow('#ff3030') : k === 'cell' ? glow('#4fe6ff') : k === 'steel' ? lam('#9aa0ab') : lam(COL[k] || k);
      const m = new THREE.Mesh(geo, mat);
      m.userData.part = k;
      if (k === 'glass' || k === 'glow' || k === 'red' || k === 'cell') m.userData.noFinish = true;
      (k === 'steel' ? steel : g).add(m);
    }
    if (steel.children.length) applyFinish(steel, METAL, { flat: true, k: 2.4, fx: false });
    return g;
  }
}

// ---------------------------------------------------------------- plateformes communes
// carcasse de fusil moderne (inférieure + supérieure + tube de crosse) de ur (arrière) à uf (avant)
function rifleBody(S, o) {
  const { ur = -0.085, uf = 0.125, h = 0.075, top = true } = o;
  S.add('steel', slab([[ur + 0.01, 0], [uf - 0.01, 0], [uf - 0.01, 0.03], [ur + 0.01, 0.03]], 0.03));
  S.add('steel', slab([[ur, 0.03], [uf, 0.03], [uf, h], [ur, h]], 0.031));
  S.add('dark', box(0.0, 0.065, 0.04, 0.062, 0.004, 0.0157, 0.0008)); // fenêtre d'éjection
  S.add('steel', tube(0.0065, -0.03, 0.0, 0.058, 0.019, 10)); // assistance de fermeture
  S.add('dark', box(ur - 0.016, ur + 0.004, h - 0.012, h - 0.002, 0.032)); // levier d'armement
  if (top) S.rail(ur + 0.002, uf - 0.002, h);
}
// chargeur courbe de munitions lourdes
function curvedMag(S, u, len = 0.18, mat = 'poly') {
  S.add('steel', slab([[u - 0.004, 0.012], [u + 0.06, 0.012], [u + 0.062, -0.02], [u - 0.006, -0.02]], 0.035)); // puits
  S.add(mat, slab([[u, -0.02], [u + 0.052, -0.02], [u + 0.07, -len], [u + 0.018, -len - 0.008]], 0.024));
  S.add('dark', slab([[u + 0.014, -len - 0.004], [u + 0.074, -len + 0.004], [u + 0.072, -len - 0.006], [u + 0.012, -len - 0.016]], 0.027, 0, 0.0008));
}
// crosse réglable sur tube
function stockAdj(S, u, v, len = 0.16, mat = 'poly') {
  S.add('steel', tube(0.0155, u - len - 0.02, u, v, 0, 14));
  S.add(mat, slab([[u - 0.07, v - 0.03], [u - len - 0.02, v - 0.085], [u - len - 0.032, v - 0.08], [u - len - 0.032, v + 0.03], [u - 0.085, v + 0.03], [u - 0.07, v + 0.016]], 0.036));
  S.add('dark', box(u - len - 0.045, u - len - 0.03, v - 0.085, v + 0.032, 0.04, 0, 0.004)); // plaque de couche
}

// ---------------------------------------------------------------- les armes
const BUILD = {
  // Pistolet tactique : carcasse polymère, culasse striée, rail sous le canon
  aiguille(S) {
    S.add('steel', slab([[-0.05, 0.026], [0.136, 0.026], [0.136, 0.058], [0.128, 0.063], [-0.044, 0.063], [-0.05, 0.057]], 0.026));
    for (let i = 0; i < 6; i++) S.add('dark', box(-0.046 + i * 0.0065, -0.043 + i * 0.0065, 0.031, 0.059, 0.0015, 0.0131, 0)).add('dark', box(-0.046 + i * 0.0065, -0.043 + i * 0.0065, 0.031, 0.059, 0.0015, -0.0131, 0));
    S.add('dark', box(0.015, 0.055, 0.052, 0.0635, 0.014, 0.004, 0.001));
    S.add('poly', slab([[-0.046, 0], [0.13, 0], [0.13, 0.027], [-0.046, 0.027]], 0.024));
    S.add('poly', box(0.07, 0.128, -0.008, 0.001, 0.02, 0, 0.001));
    S.slots(0.078, 0.013, 3, 0.006, -0.006, -0.001, 0.0101);
    S.grip('poly', 0.1, 0.026);
    S.add('poly', box(-0.072, -0.018, -0.111, -0.102, 0.027, 0, 0.002));
    S.trigger(0.02);
    S.add('dark', box(-0.042, -0.032, 0.063, 0.071, 0.018)).add('dark', box(0.118, 0.125, 0.063, 0.07, 0.005));
    S.add('dark', tube(0.0068, 0.12, 0.1375, 0.044, 0, 12));
    S.stripe(-0.02, 0.1, 0.012, 0.017, 0.0122);
    return 0.19;
  },
  // Pistolet lourd : longue culasse, compensateur à évents, chien, plaquettes en bois
  tonnerre(S) {
    S.add('steel', slab([[-0.06, 0.03], [0.16, 0.03], [0.16, 0.07], [0.15, 0.076], [-0.052, 0.076], [-0.06, 0.068]], 0.031));
    for (let i = 0; i < 7; i++) S.add('dark', box(-0.055 + i * 0.007, -0.0515 + i * 0.007, 0.035, 0.07, 0.0016, 0.0156, 0)).add('dark', box(-0.055 + i * 0.007, -0.0515 + i * 0.007, 0.035, 0.07, 0.0016, -0.0156, 0));
    S.add('steel', box(0.16, 0.2, 0.03, 0.074, 0.032, 0, 0.003)); // compensateur
    S.slots(0.168, 0.01, 3, 0.005, 0.06, 0.072, 0.0161);
    S.add('dark', tube(0.009, 0.198, 0.2012, 0.052, 0, 14));
    S.add('steel', slab([[-0.052, 0], [0.15, 0], [0.15, 0.031], [-0.052, 0.031]], 0.028));
    S.add('steel', slab([[-0.052, 0.012], [-0.075, 0.0], [-0.07, -0.006], [-0.045, 0.004]], 0.024)); // queue de castor
    S.add('dark', slab([[-0.062, 0.05], [-0.07, 0.072], [-0.064, 0.074], [-0.055, 0.056]], 0.008)); // chien
    S.grip('steel', 0.112, 0.03);
    for (const s of [-1, 1]) S.add('wood', slab([[-0.004, -0.012], [-0.03, -0.012], [-0.056, -0.1], [-0.03, -0.1]], 0.004, s * 0.015, 0.001));
    S.trigger(0.022);
    S.add('dark', box(-0.05, -0.036, 0.076, 0.086, 0.022)).add('dark', box(0.135, 0.145, 0.076, 0.086, 0.006));
    S.add('red', box(0.138, 0.142, 0.083, 0.086, 0.0065, 0, 0));
    S.stripe(-0.02, 0.12, 0.014, 0.019, 0.0142);
    return 0.24;
  },
  // Pistolet-mitrailleur : carcasse compacte, chargeur droit, crosse squelette repliable, viseur holo
  ruche(S) {
    S.add('steel', slab([[-0.09, 0], [0.2, 0], [0.2, 0.068], [-0.09, 0.068]], 0.034));
    S.add('dark', box(0.01, 0.07, 0.035, 0.058, 0.004, 0.0172, 0.0008));
    S.add('dark', box(-0.06, -0.04, 0.054, 0.062, 0.05)); // levier d'armement
    S.rail(-0.085, 0.195, 0.068);
    S.add('poly', box(0.2, 0.3, 0.01, 0.066, 0.036, 0, 0.004)); // garde-main
    S.slots(0.215, 0.02, 4, 0.01, 0.028, 0.046, 0.0181);
    S.add('steel', tube(0.008, 0.3, 0.33, 0.038, 0, 12));
    S.add('steel', tube(0.012, 0.33, 0.37, 0.038, 0, 6)); // cache-flamme
    S.add('poly', slab([[0.06, 0], [0.098, 0], [0.104, -0.18], [0.066, -0.18]], 0.022)); // chargeur droit
    S.add('dark', box(0.062, 0.108, -0.188, -0.178, 0.025));
    S.grip();
    S.trigger(0.025);
    // crosse squelette : deux tiges et une plaque
    for (const v of [0.012, 0.055]) S.add('steel', tube(0.005, -0.27, -0.09, v, 0, 8));
    S.add('poly', box(-0.29, -0.268, -0.03, 0.07, 0.034, 0, 0.004));
    S.holo(0.0, 0.0785);
    S.stripe(-0.05, 0.18, 0.004, 0.01, 0.0175);
    return 0.66;
  },
  // Fusil d'assaut : plateforme moderne, garde-main octogonal à fentes, frein de bouche, viseur holo
  strate(S) {
    rifleBody(S, {});
    S.add('poly', tube(0.028, 0.125, 0.43, 0.05, 0, 8));
    S.rail(0.127, 0.425, 0.075);
    S.slots(0.15, 0.065, 4, 0.035, 0.04, 0.052, 0.0262);
    S.add('steel', tube(0.0085, 0.43, 0.53, 0.05, 0, 12));
    S.add('steel', box(0.445, 0.47, 0.04, 0.064, 0.024));
    S.add('steel', tube(0.0135, 0.53, 0.585, 0.05, 0, 12));
    S.slots(0.54, 0.014, 3, 0.007, 0.054, 0.062, 0.012);
    stockAdj(S, -0.085, 0.052);
    S.grip();
    S.trigger(0.02);
    curvedMag(S, 0.045);
    S.holo(0.0, 0.0855);
    S.stripe(-0.06, 0.1, 0.034, 0.04, 0.0157);
    return 0.93;
  },
  // Mitrailleuse légère : carcasse lourde, couvercle d'alimentation, caisse à bande, manchon refroidisseur, bipied
  faucheuse(S) {
    S.add('steel', slab([[-0.15, 0], [0.24, 0], [0.24, 0.09], [-0.15, 0.09]], 0.044));
    S.add('steel', slab([[-0.12, 0.09], [0.14, 0.09], [0.14, 0.11], [-0.1, 0.11]], 0.04)); // couvercle
    S.rail(-0.1, 0.13, 0.11);
    S.add('dark', box(-0.02, 0.06, 0.045, 0.07, 0.004, 0.0222, 0.0008));
    S.add('od', box(0.0, 0.13, -0.17, -0.005, 0.075, -0.012, 0.006)); // caisse à bande
    S.add('dark', box(0.03, 0.1, -0.03, -0.012, 0.077, -0.012, 0.001));
    S.add('steel', tube(0.012, 0.24, 0.72, 0.05, 0, 14));
    S.add('steel', tube(0.022, 0.24, 0.55, 0.05, 0, 14)); // manchon
    for (let i = 0; i < 8; i++) S.add('dark', box(0.26 + i * 0.035, 0.278 + i * 0.035, 0.064, 0.07, 0.03, 0, 0.0015));
    S.add('steel', tube(0.018, 0.72, 0.77, 0.05, 0, 6));
    S.add('dark', box(0.36, 0.4, 0.072, 0.13, 0.014)).add('poly', box(0.3, 0.46, 0.125, 0.14, 0.022, 0, 0.005)); // poignée de transport
    for (const s of [-1, 1]) S.add('steel', tube(0.004, 0.36, 0.64, 0.022, s * 0.012, 8)); // bipied replié
    S.add('poly', slab([[-0.15, 0.08], [-0.37, 0.05], [-0.39, 0.06], [-0.39, -0.07], [-0.33, -0.07], [-0.15, 0.0]], 0.042));
    S.add('dark', box(-0.405, -0.388, -0.072, 0.062, 0.046, 0, 0.004));
    S.grip();
    S.trigger(0.02);
    S.stripe(-0.12, 0.2, 0.06, 0.068, 0.0222);
    return 1.17;
  },
  // Fusil à pompe : carcasse acier, magasin tubulaire, pompe en bois rainurée, crosse en bois, bande ventilée
  eventail(S) {
    S.add('steel', slab([[-0.06, 0], [0.15, 0], [0.15, 0.065], [-0.05, 0.065], [-0.06, 0.055]], 0.034));
    S.add('dark', box(0.01, 0.08, 0.02, 0.05, 0.004, 0.0172, 0.001));
    S.add('steel', tube(0.012, 0.15, 0.62, 0.048, 0, 16));
    S.add('steel', tube(0.011, 0.15, 0.53, 0.018, 0, 14));
    S.add('steel', box(0.5, 0.53, 0.012, 0.055, 0.022, 0, 0.004));
    S.add('steel', box(0.15, 0.61, 0.06, 0.066, 0.008, 0, 0.001)); // bande ventilée
    S.add('red', new THREE.SphereGeometry(0.003, 8, 6).translate(0, 0.068, -0.607));
    S.add('wood', tube(0.021, 0.22, 0.38, 0.022, 0, 16));
    for (let i = 0; i < 6; i++) S.add('dark', tube(0.0215, 0.235 + i * 0.024, 0.241 + i * 0.024, 0.022, 0, 16));
    S.add('wood', slab([[-0.04, 0.058], [-0.42, 0.03], [-0.43, -0.105], [-0.38, -0.105], [-0.14, -0.045], [-0.07, -0.11], [-0.04, -0.1], [-0.02, -0.04], [0.0, 0.0], [-0.04, 0.0]], 0.036));
    S.add('dark', box(-0.445, -0.428, -0.108, 0.034, 0.04, 0, 0.004));
    S.trigger(0.03);
    S.stripe(-0.03, 0.13, 0.03, 0.036, 0.0172);
    return 1.0;
  },
  // Carabine spéciale : plateforme longue, canon flotté, lunette x2,6, accessoires couleur sable
  vigie(S) {
    rifleBody(S, {});
    S.add('tan', tube(0.027, 0.125, 0.5, 0.05, 0, 8));
    S.rail(0.127, 0.495, 0.075);
    S.slots(0.16, 0.07, 5, 0.035, 0.04, 0.052, 0.025);
    S.add('steel', tube(0.009, 0.5, 0.68, 0.05, 0, 12));
    S.add('steel', tube(0.014, 0.68, 0.73, 0.05, 0, 6));
    stockAdj(S, -0.085, 0.052, 0.17, 'tan');
    S.grip('tan');
    S.trigger(0.02);
    curvedMag(S, 0.045, 0.13, 'tan');
    S.scope(-0.06, 0.15, 0.115, 0.014);
    S.stripe(-0.06, 0.1, 0.034, 0.04, 0.0157);
    return 1.08;
  },
  // Fusil de précision : culasse à verrou, canon lourd, gros frein de bouche, grande lunette, appui-joue, bipied
  lancier(S) {
    S.add('poly', slab([[-0.12, -0.005], [0.3, -0.005], [0.32, 0.03], [0.3, 0.06], [-0.1, 0.06], [-0.12, 0.04]], 0.042)); // châssis
    S.add('steel', tube(0.02, -0.1, 0.16, 0.06, 0, 18)); // boîtier de culasse
    S.add('steel', new THREE.CylinderGeometry(0.005, 0.005, 0.032, 10).rotateZ(PI / 2).translate(0.034, 0.056, 0.035)); // levier
    S.add('steel', new THREE.SphereGeometry(0.009, 12, 8).translate(0.052, 0.054, 0.035));
    S.add('steel', tube(0.012, 0.16, 0.75, 0.06, 0, 16, 0.0095));
    S.add('steel', box(0.75, 0.82, 0.045, 0.075, 0.034, 0, 0.004)); // frein de bouche
    S.slots(0.758, 0.018, 3, 0.009, 0.05, 0.07, 0.0172);
    S.rail(-0.09, 0.15, 0.08);
    S.scope(-0.08, 0.2, 0.125, 0.018);
    S.add('poly', slab([[-0.12, 0.05], [-0.42, 0.06], [-0.44, 0.05], [-0.44, -0.08], [-0.37, -0.08], [-0.25, -0.03], [-0.12, -0.005]], 0.04, 0, 0.0012,
      [[[-0.3, 0.0], [-0.22, 0.0], [-0.22, 0.03], [-0.3, 0.035]]]));
    S.add('dark', box(-0.4, -0.27, 0.06, 0.082, 0.034, 0, 0.004)); // appui-joue
    S.add('dark', box(-0.455, -0.438, -0.085, 0.062, 0.044, 0, 0.004));
    S.add('poly', box(0.03, 0.1, -0.05, -0.005, 0.026)); // chargeur
    for (const s of [-1, 1]) S.add('steel', tube(0.004, 0.27, 0.5, 0.0, s * 0.013, 8));
    S.grip();
    S.trigger(0.02, -0.005);
    S.stripe(-0.08, 0.25, 0.02, 0.027, 0.0212);
    return 1.28;
  },
  // Fusil laser : coque claire, bobines d'émission lumineuses, cellule d'énergie visible, prisme à la bouche
  refracteur(S) {
    S.add('white', slab([[-0.1, 0], [0.22, 0], [0.26, 0.03], [0.22, 0.08], [-0.08, 0.085], [-0.1, 0.07]], 0.04));
    S.add('dark', slab([[-0.08, 0.03], [0.2, 0.03], [0.2, 0.05], [-0.08, 0.05]], 0.042, 0, 0.0008));
    S.add('cell', box(-0.07, 0.03, 0.035, 0.045, 0.043, 0, 0)); // cellule d'énergie
    S.add('steel', tube(0.012, 0.22, 0.42, 0.04, 0, 12));
    for (let i = 0; i < 4; i++) S.add('cell', tube(0.022, 0.26 + i * 0.04, 0.268 + i * 0.04, 0.04, 0, 18));
    for (let i = 0; i < 4; i++) S.add('steel', tube(0.019, 0.25 + i * 0.04, 0.26 + i * 0.04, 0.04, 0, 18));
    S.add('cell', new THREE.OctahedronGeometry(0.018).scale(1, 1, 1.6).translate(0, 0.04, -0.44));
    S.rail(-0.06, 0.18, 0.083);
    S.holo(0.0, 0.0935);
    S.add('white', slab([[-0.1, 0.06], [-0.33, 0.04], [-0.34, -0.07], [-0.29, -0.07], [-0.1, 0.0]], 0.038, 0, 0.0012, [[[-0.27, -0.01], [-0.16, 0.01], [-0.16, 0.04], [-0.27, 0.03]]]));
    S.grip('dark');
    S.trigger(0.02);
    S.stripe(-0.06, 0.18, 0.058, 0.064, 0.0202);
    return 0.82;
  },
  // Lance-grenades : barillet à six chambres, gros tube rainuré, poignée avant, crosse repliable
  orage(S) {
    S.add('steel', slab([[-0.1, 0], [0.06, 0], [0.06, 0.07], [-0.1, 0.07]], 0.04));
    S.add('steel', tube(0.062, 0.06, 0.18, 0.045, 0, 18)); // barillet
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; S.add('dark', tube(0.016, 0.1795, 0.1815, 0.045 + Math.sin(a) * 0.038, Math.cos(a) * 0.038, 12)); }
    for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * PI * 2; S.add('dark', box(0.07, 0.17, 0.056, 0.064, 0.008, 0, 0).rotateZ(a).translate(0, 0.045, 0)); }
    S.add('steel', tube(0.03, 0.18, 0.44, 0.045, 0, 16));
    for (let i = 0; i < 5; i++) S.add('dark', tube(0.0305, 0.22 + i * 0.045, 0.235 + i * 0.045, 0.045, 0, 16));
    S.add('steel', tube(0.034, 0.44, 0.46, 0.045, 0, 16));
    S.add('dark', tube(0.024, 0.459, 0.4605, 0.045, 0, 16));
    S.rail(-0.08, 0.05, 0.07).rail(0.2, 0.42, 0.075);
    S.holo(0.24, 0.0855);
    S.add('poly', slab([[0.3, 0.015], [0.33, 0.015], [0.335, -0.09], [0.302, -0.09]], 0.03)); // poignée avant
    for (const v of [0.01, 0.055]) S.add('steel', tube(0.005, -0.3, -0.1, v, 0, 8));
    S.add('poly', box(-0.32, -0.298, -0.04, 0.075, 0.04, 0, 0.004));
    S.grip();
    S.trigger(0.02);
    S.stripe(-0.09, 0.05, 0.03, 0.036, 0.0202);
    return 0.78;
  },
  // Fusil bullpup : coque monobloc, chargeur derrière la poignée, poignée de transport-rail, canon court
  bullpup(S) {
    S.add('od', slab([[-0.4, -0.06], [-0.4, 0.075], [-0.2, 0.085], [0.18, 0.085], [0.22, 0.06], [0.22, 0.0], [0.06, 0.0], [0.04, -0.03], [-0.12, -0.03], [-0.16, -0.06]], 0.042));
    S.add('dark', slab([[-0.38, 0.03], [0.2, 0.03], [0.2, 0.038], [-0.38, 0.038]], 0.0435, 0, 0.0005)); // ligne de joint
    S.add('dark', box(-0.2, -0.13, 0.045, 0.07, 0.004, 0.0217, 0.0008));
    S.add('od', slab([[-0.3, 0.085], [-0.28, 0.12], [0.12, 0.12], [0.14, 0.085]], 0.026, 0, 0.0012, [[[-0.25, 0.092], [0.1, 0.092], [0.1, 0.108], [-0.25, 0.108]]]));
    S.rail(-0.27, 0.12, 0.12);
    S.add('steel', tube(0.009, 0.22, 0.34, 0.045, 0, 12));
    S.add('steel', tube(0.013, 0.34, 0.385, 0.045, 0, 6));
    S.slots(0.08, 0.03, 4, 0.016, 0.01, 0.022, 0.0217);
    S.add('poly', slab([[-0.115, -0.03], [-0.06, -0.03], [-0.045, -0.16], [-0.098, -0.168]], 0.024)); // chargeur arrière
    S.add('dark', box(-0.105, -0.04, -0.175, -0.162, 0.027, 0, 0.002));
    S.add('dark', box(-0.415, -0.398, -0.065, 0.078, 0.046, 0, 0.004));
    S.grip('poly', 0.1, 0.02);
    S.trigger(0.025);
    S.holo(-0.05, 0.1305);
    S.stripe(-0.2, 0.15, 0.05, 0.056, 0.0217);
    return 0.79;
  },
};

// Construit l'arme key à la longueur du jeu, liseré de la couleur de rareté. Origine sur la poignée, canon vers -Z.
export function buildGun(key, rarColor = '#d9d4ea') {
  const f = BUILD[key]; if (!f) return null;
  const S = new Shop();
  const real = f(S);
  const g = S.build();
  // épaisseur accentuée : une arme aux proportions réelles paraît trop fine dans la vue à la 1re personne
  const k = GUN_LEN[key] / real; g.scale.set(k * THICK, k, k);
  const root = new THREE.Group(); root.add(g);
  // le liseré de rareté est le 2e enfant : les icônes et la vitrine l'enlèvent
  const stripe = g.children.find((m) => m.userData.part === 'glow');
  if (stripe) { const st = new THREE.Group(); st.scale.copy(g.scale); stripe.material = glow(rarColor); st.add(stripe); root.add(st); }
  root.userData.len = GUN_LEN[key];
  return root;
}
