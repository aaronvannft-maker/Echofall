// Couteaux : six modèles détaillés faits en code (pliant, chasse, baïonnette, karambit, papillon, griffe) et le
// bras de la vue à la 1re personne qui les manie.
// Modèles : unités en mètres réels, poignée centrée sur l'origine, manche selon Y, lame vers +Y, tranchant vers
// l'avant (-Z), épaisseur selon X. Les lames sont générées avec leurs vraies facettes (dos, plat, émouture,
// fil, gouttière) : chaque facette accroche la lumière différemment et le shader de finition sait où il est
// (attribut aBl : position le long de la lame, position du dos au tranchant, facette).
// Bras : avant-bras rigide + poignet aux angles limités (comme un vrai) + doigts articulés autour du manche.
// Les animations (sortie, inspection, coups) sont des images clés interpolées sans à-coups : c'est le bras qui
// bouge, le poignet ne se tord jamais, et les figures (lancer, rotation autour d'un doigt, ouverture du
// papillon…) font bouger le couteau dans la main.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { applyFinish } from './finish.js';
import { knifeById, FINISHES } from './cosmetics.js';
import { gloveMaterials } from './gear.js';

const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const clamp01 = (x) => clamp(x, 0, 1);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (x) => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

// ---------------------------------------------------------------- matériaux et textures
const mats = new Map();
const lam = (c) => { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c })); return mats.get(c); };
const glowMat = (c) => { const k = 'g' + c; if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); return mats.get(k); };
const STEEL = { pat: 'anodise', cols: ['#d4d9e2', '#6e7686'], metal: 0.95 };
const DARK_STEEL = { pat: 'anodise', cols: ['#6a7080', '#23262e'], metal: 0.8 };
const BRASS = { pat: 'anodise', cols: ['#f0c870', '#8a6224'], metal: 0.9 };
const BLACK_OXIDE = { pat: 'anodise', cols: ['#3a3e48', '#121419'], metal: 0.7 };

// textures de manche dessinées une fois (couleur + relief)
const texCache = new Map();
function canvasMat(key, W, H, draw, opt = {}) {
  if (texCache.has(key)) return texCache.get(key);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const bump = document.createElement('canvas'); bump.width = W; bump.height = H;
  draw(cv.getContext('2d'), bump.getContext('2d'), W, H);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bm = new THREE.CanvasTexture(bump); bm.wrapS = bm.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshLambertMaterial({ map, bumpMap: bm, bumpScale: opt.bump ?? 1.2 });
  texCache.set(key, m); return m;
}
const rng = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
// G10 : couches de fibre de verre poncées (lignes de niveau ondulées) + grain antidérapant
function g10(a, b, seed = 3) {
  return canvasMat('g10' + a + b, 256, 512, (x, y, W, H) => {
    const r = rng(seed);
    x.fillStyle = a; x.fillRect(0, 0, W, H); y.fillStyle = '#808080'; y.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      const off = r() * 6.28, amp = 10 + r() * 22, yy = (i / 26) * H * 1.2 - 40;
      x.strokeStyle = i % 2 ? b : a; x.globalAlpha = 0.55; x.lineWidth = 6 + r() * 8; x.beginPath();
      for (let px = 0; px <= W; px += 8) x.lineTo(px, yy + Math.sin(px / 40 + off) * amp + Math.sin(px / 13 + off * 2) * 4);
      x.stroke();
    }
    x.globalAlpha = 1;
    // grain : petites pyramides en relief
    for (let j = 0; j < H; j += 8) for (let i = 0; i < W; i += 8) { const g = 100 + ((i * 7 + j * 13) % 3) * 40; y.fillStyle = `rgb(${g},${g},${g})`; y.fillRect(i + 1, j + 1, 5, 5); }
  }, { bump: 1.6 });
}
// polymère quadrillé (baïonnette, papillon) : losanges en relief
function checker(a) {
  return canvasMat('chk' + a, 256, 256, (x, y, W, H) => {
    x.fillStyle = a; x.fillRect(0, 0, W, H); y.fillStyle = '#404040'; y.fillRect(0, 0, W, H);
    const s = 16;
    for (let j = -1; j < H / s + 1; j++) for (let i = -1; i < W / s + 1; i++) {
      const cx = i * s + (j % 2 ? s / 2 : 0), cy = j * s;
      for (const [c, k] of [[x, 0], [y, 1]]) {
        c.fillStyle = k ? '#e0e0e0' : 'rgba(255,255,255,0.07)';
        c.beginPath(); c.moveTo(cx, cy - s * 0.45); c.lineTo(cx + s * 0.45, cy); c.lineTo(cx, cy + s * 0.45); c.lineTo(cx - s * 0.45, cy); c.fill();
      }
    }
  }, { bump: 2.2 });
}
// fibre de carbone (karambit, griffe)
function carbon(a, b) {
  return canvasMat('cf' + a + b, 256, 256, (x, y, W, H) => {
    const s = 16;
    for (let j = 0; j < H / s; j++) for (let i = 0; i < W / s; i++) {
      const v = (i + j) % 2, gx = x.createLinearGradient(i * s, j * s, v ? i * s + s : i * s, v ? j * s : j * s + s);
      gx.addColorStop(0, a); gx.addColorStop(0.5, b); gx.addColorStop(1, a); x.fillStyle = gx; x.fillRect(i * s, j * s, s, s);
      y.fillStyle = v ? '#a0a0a0' : '#707070'; y.fillRect(i * s, j * s, s, s); y.fillStyle = '#303030'; y.fillRect(i * s, j * s, s, 1); y.fillRect(i * s, j * s, 1, s);
    }
  }, { bump: 0.8 });
}
// cuir empilé (rondelles) : grain de peau
function leather(a) {
  return canvasMat('lt' + a, 128, 128, (x, y, W, H) => {
    const r = rng(11); x.fillStyle = a; x.fillRect(0, 0, W, H); y.fillStyle = '#808080'; y.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { const px = r() * W, py = r() * H, s = 1 + r() * 2.5, g = 60 + r() * 140; y.fillStyle = `rgb(${g},${g},${g})`; y.fillRect(px, py, s, s); x.fillStyle = `rgba(0,0,0,${r() * 0.12})`; x.fillRect(px, py, s * 2, s); }
  }, { bump: 1 });
}

// ---------------------------------------------------------------- géométries
const rbox = (w, h, d, r = 0.002, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
function mesh(geo, mat, x = 0, y = 0, z = 0, parent = null) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; }
// plaque découpée dans une forme 2D (x = vers le tranchant, y = long du manche), épaisse selon X
function slabGeo(shape, depth, bev = 0.0012, segs = 2) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: segs, curveSegments: 18 });
  g.translate(0, 0, -depth / 2); g.rotateY(PI / 2); g.computeVertexNormals();
  // UV : projection sur la face (motif du manche à la bonne échelle)
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, -p.getZ(i) * 9, p.getY(i) * 9);
  return g;
}
// vis à empreinte (tête bombée + étoile sombre), axe selon X
function screw(parent, x, y, z, r = 0.0026, side = 1, mat = null) {
  const head = new THREE.CylinderGeometry(r, r * 1.05, 0.0012, 18); head.rotateZ(PI / 2);
  const m = mesh(head, mat || lam('#b8bec8'), x, y, z, parent); m.userData.noFinish = !mat;
  const star = new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.0006, 6); star.rotateZ(PI / 2);
  const s = mesh(star, lam('#15161b'), x + side * 0.0005, y, z, parent); s.userData.noFinish = true;
  return m;
}
function pin(parent, x, y, z, r = 0.0032, len = 0.016, mat = null) {
  const g = new THREE.CylinderGeometry(r, r, len, 16); g.rotateZ(PI / 2);
  const m = mesh(g, mat || lam('#9aa2b2'), x, y, z, parent); m.userData.noFinish = true; return m;
}
function metal(parent, F) { applyFinish(parent, F, { flat: true, k: 2.4, fx: false }); }

// Lame à facettes. S = courbe du dos, E = courbe du tranchant (2D : x vers le tranchant, y le long de la lame),
// toutes deux de la base à la pointe. Coupe : dos arrondi, plat, gouttière éventuelle, émouture, micro-fil.
// o.th : demi-épaisseur au dos ; o.grind : part de la largeur émoulue ; o.fuller : [u0, u1, s0, s1, profondeur]
function bladeGeo(S, E, o = {}) {
  const N = o.n || 44, th = o.th || 0.0017, g = o.grind ?? 0.45, eb = o.edge ?? 0.06, fu = o.fuller;
  const sp = S.getSpacedPoints(N), ep = E.getSpacedPoints(N);
  const sS = [0, 0.035], reg = [0];
  if (fu) { sS.push(fu[2], fu[2] + 0.03, fu[3] - 0.03, fu[3]); reg.push(1, 4, 4, 4); }
  sS.push(1 - g, 1 - eb, 1); reg.push(1, 2, 3);
  const hOf = (k, u) => {
    const s = sS[k];
    if (k === 0) return 0.72;
    if (s >= 1) return 0;
    if (k === sS.length - 2) return 0.13;
    if (k === sS.length - 3) return 0.94;
    if (fu && (k === 3 || k === 4)) { const w = smooth(fu[0], fu[0] + 0.06, u) * (1 - smooth(fu[1] - 0.06, fu[1], u)); return 1 - fu[4] * w; }
    return 1;
  };
  const T = (u) => th * (1 - 0.82 * smooth(o.taper ?? 0.55, 1, u)) + 0.00012;
  const pos = [], uvs = [], bl = [], idx = [];
  const P = (i, s, side, k) => {
    const u = i / N, a = sp[i], b = ep[i], h = hOf(k, u) * T(u);
    pos.push(side * h, a.y + (b.y - a.y) * s, -(a.x + (b.x - a.x) * s));
    uvs.push(u, s);
  };
  // facettes des deux côtés
  for (const side of [1, -1]) {
    for (let k = 0; k < sS.length - 1; k++) {
      const base = pos.length / 3;
      for (let i = 0; i <= N; i++) { P(i, sS[k], side, k); P(i, sS[k + 1], side, k + 1); for (let q = 0; q < 2; q++) bl.push(i / N, sS[k + q], reg[k]); }
      for (let i = 0; i < N; i++) {
        const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3;
        if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
      }
    }
  }
  // dos (bande entre les deux côtés)
  let base = pos.length / 3;
  for (let i = 0; i <= N; i++) { P(i, 0, 1, 0); P(i, 0, -1, 0); bl.push(i / N, 0, 0, i / N, 0, 0); }
  for (let i = 0; i < N; i++) { const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d); }
  // talon (fermeture à la base)
  base = pos.length / 3;
  const ring = [];
  for (let k = 0; k < sS.length; k++) ring.push([sS[k], 1, k]);
  for (let k = sS.length - 2; k >= 0; k--) ring.push([sS[k], -1, k]);
  for (const [s, side, k] of ring) { P(0, s, side, k); bl.push(0, s, 0); }
  for (let q = 1; q < ring.length - 1; q++) idx.push(base, base + q + 1, base + q);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aBl', new THREE.Float32BufferAttribute(bl, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
const v2 = (x, y) => new THREE.Vector2(x, y);
function path(...segs) { const c = new THREE.CurvePath(); for (const s of segs) c.add(s); return c; }
const L = (a, b) => new THREE.LineCurve(v2(...a), v2(...b));
const Q = (a, c, b) => new THREE.QuadraticBezierCurve(v2(...a), v2(...c), v2(...b));
const Cb = (a, c1, c2, b) => new THREE.CubicBezierCurve(v2(...a), v2(...c1), v2(...c2), v2(...b));
// crantage (jimping) : petites encoches sombres sur le dos
function jimping(parent, y0, y1, z, n, w = 0.0034) {
  const g = rbox(w, 0.0011, 0.0016, 0.0004);
  for (let i = 0; i < n; i++) { const m = mesh(g, lam('#2a2d35'), 0, y0 + (y1 - y0) * (i / (n - 1)), z, parent); m.userData.noFinish = true; }
}
// lame complète (géométrie + matériau neutre, la finition est posée ensuite)
function bladeMesh(parent, S, E, o) { return mesh(bladeGeo(S, E, o), lam('#c8c8c8'), 0, 0, 0, parent); }

// ---------------------------------------------------------------- modèles
// P.piv : point (repère du couteau) autour duquel le couteau tourne dans la main pendant les figures
// P.grip : demi-axes [x, z] de la section du manche (les doigts l'épousent)
function buildPliant(body, P) {
  // manche : plaquettes G10 texturées, platines d'acier, entretoise, vis Torx, clip de poche, trou de dragonne
  const hs = new THREE.Shape();
  hs.moveTo(-0.0118, -0.058); hs.lineTo(0.0075, -0.058); hs.quadraticCurveTo(0.0135, -0.053, 0.0128, -0.036);
  hs.quadraticCurveTo(0.0092, -0.016, 0.0112, 0.004); hs.quadraticCurveTo(0.0148, 0.026, 0.0128, 0.046); hs.quadraticCurveTo(0.0098, 0.06, -0.002, 0.0605);
  hs.quadraticCurveTo(-0.0135, 0.058, -0.0128, 0.044); hs.lineTo(-0.0118, -0.05); hs.closePath();
  const sc = g10('#1f2633', '#3c4a62', 5);
  for (const sx of [-1, 1]) mesh(slabGeo(hs, 0.0024, 0.0011, 3), sc, sx * 0.0043, 0, 0, body);
  const lin = new THREE.Group(); body.add(lin);
  const lg = slabGeo(hs, 0.0007, 0.0003, 1);
  for (const sx of [-1, 1]) mesh(lg, lam('#8890a0'), sx * 0.0026, 0, 0, lin);
  mesh(rbox(0.0045, 0.082, 0.0034, 0.0012), lam('#8890a0'), 0, -0.012, 0.0102, lin); // entretoise dorsale
  metal(lin, DARK_STEEL);
  // clip de poche (côté droit), vissé en bas
  const clip = new THREE.Group(); body.add(clip);
  mesh(rbox(0.0011, 0.066, 0.0072, 0.0005), lam('#b8bec8'), 0.0072, -0.02, 0.0064, clip);
  mesh(rbox(0.0026, 0.006, 0.0072, 0.0011), lam('#b8bec8'), 0.0062, -0.054, 0.0064, clip);
  metal(clip, STEEL);
  for (const y of [-0.051, -0.056]) screw(body, 0.0074, y, 0.0064, 0.0011, 1);
  // vis du pivot (grosse) et des platines
  for (const sx of [-1, 1]) { screw(body, sx * 0.0058, 0.048, 0, 0.0045, sx); screw(body, sx * 0.0058, -0.049, -0.004, 0.0021, sx); screw(body, sx * 0.0058, -0.004, 0.0072, 0.0019, sx); }
  const lan = new THREE.TorusGeometry(0.0028, 0.0009, 8, 18); lan.rotateY(PI / 2);
  for (const sx of [-1, 1]) mesh(lan, lam('#8890a0'), sx * 0.0057, -0.0535, 0.006, body).userData.noFinish = true;
  // lame « drop point » à émouture plate, crantage sur le dos, ergot d'ouverture (flipper)
  const piv = new THREE.Group(); piv.position.set(0, 0.048, 0); body.add(piv);
  const blade = new THREE.Group(); piv.add(blade);
  const S = path(L([-0.0102, -0.004], [-0.0102, 0.05]), Q([-0.0102, 0.05], [-0.0088, 0.082], [0.0035, 0.1]));
  const E = path(L([0.0105, -0.004], [0.0112, 0.04]), Q([0.0112, 0.04], [0.0122, 0.082], [0.0035, 0.1]));
  bladeMesh(blade, S, E, { th: 0.0016, grind: 0.5, fuller: [0.12, 0.55, 0.16, 0.34, 0.45] });
  // talon (tang) avec le flipper
  const ts = new THREE.Shape();
  ts.moveTo(-0.0102, -0.004); ts.lineTo(-0.0102, -0.009); ts.quadraticCurveTo(0, -0.014, 0.0105, -0.009); ts.lineTo(0.018, -0.002); ts.quadraticCurveTo(0.0185, 0.004, 0.0105, 0.002); ts.closePath();
  mesh(slabGeo(ts, 0.0024, 0.0005, 1), lam('#c8c8c8'), 0, 0, 0, blade);
  jimping(blade, 0.004, 0.02, 0.0103, 7);
  P.bladePiv = piv; P.blades = [blade]; P.piv = new THREE.Vector3(0, 0.0, 0); P.grip = [0.0072, 0.0128]; P.gy = -0.004;
}
function buildChasse(body, P) {
  // manche en rondelles de cuir empilées avec intercalaires rouge et noir, garde et pommeau en laiton
  const n = 17, H = 0.108, h = H / n;
  const lt = leather('#7a4a28'), lt2 = leather('#5a3218');
  for (let i = 0; i < n; i++) {
    const y = -H / 2 + (i + 0.5) * h, k = 1 - Math.pow((i - n / 2) / n, 2) * 0.55;
    const w = mesh(new THREE.CylinderGeometry(0.0128 * k, 0.0128 * k, h * 0.86, 22), i % 2 ? lt : lt2, 0, y, 0, body); w.scale.set(0.82, 1, 1.08);
    if (i % 4 === 0) { const s = mesh(new THREE.CylinderGeometry(0.0131 * k, 0.0131 * k, h * 0.14, 22), lam(i % 8 ? '#8a1a14' : '#111'), 0, y + h * 0.5, 0, body); s.scale.set(0.82, 1, 1.08); }
  }
  const brass = new THREE.Group(); body.add(brass);
  // garde à quillons et boules, plaque de garde
  mesh(rbox(0.0175, 0.0085, 0.078, 0.0035), lam('#c9a050'), 0, 0.058, 0, brass);
  mesh(rbox(0.012, 0.004, 0.03, 0.0015), lam('#c9a050'), 0, 0.0645, 0, brass);
  for (const sz of [-1, 1]) mesh(new THREE.SphereGeometry(0.0065, 16, 12), lam('#c9a050'), 0, 0.058, sz * 0.04, brass);
  // pommeau bombé à trou de dragonne
  mesh(new THREE.CylinderGeometry(0.0118, 0.0135, 0.007, 22), lam('#c9a050'), 0, -0.0575, 0, brass).scale.set(0.82, 1, 1.08);
  mesh(new THREE.SphereGeometry(0.0138, 22, 12, 0, TAU, PI / 2, PI / 2), lam('#c9a050'), 0, -0.061, 0, brass).scale.set(0.82, 0.7, 1.08);
  const ring = new THREE.TorusGeometry(0.004, 0.0011, 8, 18); ring.rotateY(PI / 2); mesh(ring, lam('#c9a050'), 0, -0.07, 0, brass);
  metal(brass, BRASS);
  // lame « clip point » avec contre-tranchant, gouttière et ricasso
  const blade = new THREE.Group(); blade.position.y = 0.062; body.add(blade);
  const S = path(L([-0.0155, 0], [-0.0155, 0.088]), Q([-0.0155, 0.088], [-0.0125, 0.098], [-0.0085, 0.106]), Q([-0.0085, 0.106], [-0.0035, 0.13], [0.0045, 0.155]));
  const E = path(L([0.0128, 0], [0.0125, 0.012]), Q([0.0125, 0.012], [0.0165, 0.02], [0.0172, 0.06]), Q([0.0172, 0.06], [0.0182, 0.125], [0.0045, 0.155]));
  bladeMesh(blade, S, E, { th: 0.0024, grind: 0.42, fuller: [0.06, 0.58, 0.1, 0.3, 0.5], taper: 0.6 });
  P.blades = [blade]; P.piv = new THREE.Vector3(0, 0, 0); P.grip = [0.0105, 0.0138]; P.gy = -0.002;
}
function buildBaionnette(body, P) {
  // poignée polymère quadrillée à cannelures, garde à anneau de canon, pommeau à verrou
  const chk = checker('#262a22');
  const grip = mesh(rbox(0.0205, 0.104, 0.0295, 0.0065, 3), chk, 0, 0, 0, body);
  grip.geometry = grip.geometry.clone(); { const p = grip.geometry.attributes.position, uv = grip.geometry.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getZ(i) + p.getX(i)) * 14, p.getY(i) * 14); }
  for (let i = 0; i < 9; i++) mesh(rbox(0.0215, 0.0022, 0.0305, 0.001), lam('#1a1d17'), 0, -0.04 + i * 0.01, 0, body);
  const st = new THREE.Group(); body.add(st);
  mesh(rbox(0.016, 0.0105, 0.058, 0.003), lam('#888'), 0, 0.057, 0.004, st);
  const mr = new THREE.TorusGeometry(0.0088, 0.0027, 12, 28); mr.rotateX(PI / 2);
  mesh(mr, lam('#888'), 0, 0.057, 0.035, st);
  mesh(rbox(0.0205, 0.013, 0.032, 0.004), lam('#888'), 0, -0.058, 0, st);
  mesh(rbox(0.006, 0.006, 0.034, 0.001), lam('#555'), 0, -0.0655, 0, st);
  metal(st, BLACK_OXIDE);
  for (const sx of [-1, 1]) screw(body, sx * 0.0105, -0.03, 0, 0.0022, sx), screw(body, sx * 0.0105, 0.03, 0, 0.0022, sx);
  const btn = mesh(rbox(0.006, 0.007, 0.007, 0.002), lam('#b0302a'), 0.0105, -0.058, 0.011, body); btn.userData.noFinish = true;
  // lame lancéolée à gouttière et dos en scie
  const blade = new THREE.Group(); blade.position.y = 0.062; body.add(blade);
  const S = path(L([-0.0128, 0], [-0.0128, 0.12]), Q([-0.0128, 0.12], [-0.0105, 0.15], [0.001, 0.17]));
  const E = path(L([0.0138, 0], [0.0142, 0.11]), Q([0.0142, 0.11], [0.0142, 0.145], [0.001, 0.17]));
  bladeMesh(blade, S, E, { th: 0.0021, grind: 0.38, fuller: [0.04, 0.7, 0.16, 0.42, 0.55], taper: 0.65 });
  const tg = new THREE.ConeGeometry(0.0021, 0.0042, 4); tg.rotateX(-PI / 2);
  for (let i = 0; i < 9; i++) { const t = mesh(tg, lam('#c8c8c8'), 0, 0.012 + i * 0.0064, 0.0145, blade); t.scale.set(0.7, 1, 1); t.rotation.x = 0.35; }
  P.blades = [blade]; P.piv = new THREE.Vector3(0, 0.03, 0); P.grip = [0.0098, 0.0148]; P.gy = 0;
}
function buildKarambit(body, P) {
  // silhouette en griffe : manche à trois gorges (majeur, annulaire, auriculaire), crantage sur le dos, garde
  // qui avance sous le tranchant, anneau en goutte au bout du manche (l'index passe dedans, prise inversée)
  const RX = 0.012, RY = -0.05, RO = 0.0165, RI = 0.0105;
  const hs = new THREE.Shape();
  hs.moveTo(-0.0062, -0.043);
  hs.quadraticCurveTo(-0.0118, -0.024, -0.0142, -0.004); hs.quadraticCurveTo(-0.0158, 0.018, -0.0128, 0.034);
  hs.quadraticCurveTo(-0.004, 0.0385, 0.0055, 0.0345); hs.quadraticCurveTo(0.014, 0.031, 0.0192, 0.0355);
  hs.quadraticCurveTo(0.0196, 0.027, 0.0128, 0.024);
  hs.quadraticCurveTo(0.0012, 0.015, 0.0122, 0.003); // gorge de l'auriculaire
  hs.quadraticCurveTo(0.0006, -0.009, 0.0118, -0.021); // gorge de l'annulaire
  hs.quadraticCurveTo(0.006, -0.03, 0.0035, -0.036); hs.closePath();
  const grip = checker('#17181d');
  mesh(slabGeo(hs, 0.0078, 0.0026, 3), grip, 0, 0, 0, body);
  // crantage du dos (deux zones, comme sur la photo de référence)
  const tg = rbox(0.0105, 0.0017, 0.003, 0.0006);
  const back = (y) => -0.0142 - 0.0016 * Math.sin((y + 0.004) * 60) + (y > 0.02 ? 0.0012 : 0);
  for (const [y0, n] of [[-0.03, 6], [0.018, 5]]) for (let i = 0; i < n; i++) { const y = y0 + i * 0.0034, m = mesh(tg, lam('#0c0d10'), 0, y, -back(y) + 0.0006, body); m.userData.noFinish = true; }
  // rivets du manche
  for (const y of [-0.026, 0.008]) for (const sx of [-1, 1]) screw(body, sx * 0.0066, y, -0.001, 0.0019, sx, null);
  // pièce d'acier (finition) : anneau en goutte + lame
  const fin = new THREE.Group(); body.add(fin);
  const T = [RX + 0.0125, RY - 0.0205], dx = T[0] - RX, dy = T[1] - RY, d = Math.hypot(dx, dy), ta = Math.atan2(dy, dx), al = Math.acos(RO / d);
  const rs = new THREE.Shape(); rs.moveTo(T[0], T[1]);
  rs.lineTo(RX + Math.cos(ta + al) * RO, RY + Math.sin(ta + al) * RO); rs.absarc(RX, RY, RO, ta + al, ta - al + TAU, false); rs.closePath();
  const hole = new THREE.Path(); hole.absarc(RX, RY, RI, 0, TAU, true); rs.holes.push(hole);
  mesh(slabGeo(rs, 0.0032, 0.0008, 2), lam('#c8c8c8'), 0, 0, 0, fin);
  const blade = new THREE.Group(); fin.add(blade);
  const S = Cb([-0.0125, 0.033], [-0.0085, 0.07], [0.03, 0.103], [0.086, 0.113]);
  const E = Cb([0.0172, 0.0325], [0.03, 0.056], [0.051, 0.09], [0.086, 0.113]);
  bladeMesh(blade, S, E, { th: 0.0021, grind: 0.58, n: 60, taper: 0.45 });
  P.blades = [fin]; P.ring = new THREE.Vector3(0, RY, -RX); P.piv = P.ring.clone(); P.grip = [0.0072, 0.0118];
  // prise inversée : couteau retourné (lame sous l'auriculaire, courbe vers l'avant), anneau autour de l'index
  P.gq = new THREE.Euler(0, 0, PI); P.gp = new THREE.Vector3(0, 0.022, -0.0103); P.onIndex = true;
  // main plus haute, poing tourné : la lame sort sous l'auriculaire et se courbe vers le centre de l'écran
  P.rest = { p: [-0.005, 0.045, 0], f: [0.3, -0.1, -2.0], w: [0.35, 0.4] };
}
function buildPapillon(body, P) {
  // deux manches squelettisés (vraies découpes) : A reste dans la main, B et la lame pivotent
  const hs = new THREE.Shape();
  hs.moveTo(-0.0108, 0.006); hs.lineTo(-0.0108, -0.108); hs.quadraticCurveTo(-0.0108, -0.114, -0.004, -0.114); hs.lineTo(0.0108, -0.114); hs.lineTo(0.0108, 0.006); hs.quadraticCurveTo(0, 0.012, -0.0108, 0.006);
  for (let i = 0; i < 4; i++) { const h = new THREE.Path(), y = -0.016 - i * 0.022; h.moveTo(-0.0048, y); h.lineTo(-0.0048, y - 0.014); h.quadraticCurveTo(0, y - 0.019, 0.0048, y - 0.014); h.lineTo(0.0048, y); h.quadraticCurveTo(0, y + 0.005, -0.0048, y); hs.holes.push(h); }
  const hg = slabGeo(hs, 0.0042, 0.0009, 2);
  const chan = () => { const g = new THREE.Group(); mesh(hg, lam('#a8afbd'), 0, 0, 0, g); return g; };
  const A = chan(); A.position.set(-0.0052, 0.052, 0); body.add(A);
  const B = chan(); B.position.set(0.0052, 0.052, 0); body.add(B);
  metal(A, STEEL); metal(B, STEEL);
  // loquet (sur B), butées
  const latch = new THREE.Group(); latch.position.set(0.0034, -0.108, 0); B.add(latch);
  mesh(rbox(0.0022, 0.018, 0.0085, 0.0008), lam('#2a2c34'), 0, 0.006, 0, latch).userData.noFinish = true;
  for (const [h, sx] of [[A, -1], [B, 1]]) { screw(h, sx * 0.0026, -0.004, -0.007, 0.0013, sx); screw(h, sx * 0.0026, -0.004, 0.007, 0.0013, sx); screw(h, sx * 0.0026, -0.1, 0, 0.0016, sx); }
  // lame tanto courte à pointe secondaire, broches « zen » et de butée
  const piv = new THREE.Group(); piv.position.set(0, 0.052, 0); body.add(piv);
  const blade = new THREE.Group(); piv.add(blade);
  const S = path(L([-0.0095, -0.006], [-0.0095, 0.074]), Q([-0.0095, 0.074], [-0.008, 0.09], [-0.003, 0.098]));
  const E = path(L([0.0108, -0.006], [0.0112, 0.078]), L([0.0112, 0.078], [0.006, 0.09]), L([0.006, 0.09], [-0.003, 0.098]));
  bladeMesh(blade, S, E, { th: 0.0017, grind: 0.4, taper: 0.7, fuller: [0.1, 0.62, 0.12, 0.3, 0.4] });
  pin(blade, 0, 0.002, 0.0055, 0.0011, 0.009, lam('#d8dde6')); pin(blade, 0, 0.002, -0.0055, 0.0011, 0.009, lam('#d8dde6'));
  pin(body, 0, 0.052, 0, 0.0026, 0.016, lam('#d8dde6'));
  P.bladePiv = piv; P.B = B; P.blades = [blade]; P.piv = new THREE.Vector3(0, 0, 0); P.grip = [0.0085, 0.0125]; P.gy = -0.006;
}
function buildGriffe(body, P, glowC) {
  // création originale : manche hexagonal rainuré, liserés d'énergie, cœur lumineux, deux lames en serre
  const hg = new THREE.CylinderGeometry(0.0128, 0.0118, 0.108, 6); hg.rotateY(PI / 6);
  mesh(hg, carbon('#120f1a', '#2e2440'), 0, 0, 0, body);
  for (let i = 0; i < 6; i++) mesh(new THREE.CylinderGeometry(0.0132, 0.0132, 0.0024, 6).rotateY(PI / 6), lam('#08060c'), 0, -0.04 + i * 0.016, 0, body);
  const gm = glowMat(glowC);
  for (const sx of [-1, 1]) { const l = mesh(new THREE.BoxGeometry(0.0012, 0.09, 0.0026), gm, sx * 0.0112, 0, 0, body); l.userData.noFinish = true; l.userData.glow = true; }
  const core = mesh(new THREE.OctahedronGeometry(0.0055, 0), gm, 0, -0.058, 0, body); core.scale.set(1, 1.6, 1); core.userData.glow = true;
  const pr = new THREE.TorusGeometry(0.011, 0.0028, 8, 24); pr.rotateX(PI / 2);
  const pom = mesh(pr, gm, 0, -0.058, 0, body); pom.userData.glow = true;
  const st = new THREE.Group(); body.add(st);
  mesh(rbox(0.02, 0.008, 0.034, 0.003), lam('#555'), 0, 0.056, 0, st);
  const sp = new THREE.ConeGeometry(0.003, 0.012, 4);
  for (const sz of [-1, 1]) { const s = mesh(sp, lam('#555'), 0, 0.058, sz * 0.021, st); s.rotation.x = sz * 1.9; }
  metal(st, DARK_STEEL);
  const mk = (len, back) => {
    const cx = 0.046 * len, rs = 0.057 * len, re = 0.036 * len, tip = [0.092 * len, 0.044 * len];
    const S = path(new THREE.ArcCurve(cx, 0, rs, PI, 0.75, true), L([cx + Math.cos(0.75) * rs, Math.sin(0.75) * rs], tip));
    const E = path(new THREE.ArcCurve(cx, 0, re, PI, 0.42, true), L([cx + Math.cos(0.42) * re, Math.sin(0.42) * re], tip));
    const piv = new THREE.Group(); piv.position.set(back ? 0.0022 : -0.0022, 0.058, 0); body.add(piv);
    const blade = new THREE.Group(); if (back) blade.rotation.y = PI; piv.add(blade);
    bladeMesh(blade, S, E, { th: 0.0015, grind: 0.55, n: 48, taper: 0.5 });
    // fil d'énergie le long du tranchant
    const pts = []; for (let i = 0; i <= 18; i++) { const a = 0.45 + (PI - 0.45) * (i / 18); pts.push(new THREE.Vector3(0, Math.sin(a) * re * 0.96, -(cx + Math.cos(a) * re * 0.96))); }
    const edge = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0008, 5), gm, 0, 0, 0, blade); edge.userData.noFinish = true; edge.userData.glow = true;
    return { piv, blade };
  };
  const a = mk(0.92, false), b = mk(0.55, true);
  P.fan = [a.piv, b.piv]; P.blades = [a.blade, b.blade]; P.piv = new THREE.Vector3(0, 0, 0); P.grip = [0.0112, 0.0125]; P.gy = -0.004;
}

// ---------------------------------------------------------------- assemblage
const BUILD = { pliant: buildPliant, chasse: buildChasse, baionnette: buildBaionnette, karambit: buildKarambit, papillon: buildPapillon, griffe: buildGriffe };
export function makeKnife(id, opt = {}) {
  const k = knifeById(id) || knifeById(1);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const P = { type: k.type };
  const fin = k.f;
  BUILD[k.type](body, P, fin === 'acier' ? '#ff4fd8' : FINISHES[fin].cols[1]);
  // finition sur la ou les lames (les particules sur la plus grande)
  P.blades.forEach((b, i) => applyFinish(b, fin, { flat: true, k: 2.6, fx: i === 0 && opt.fx !== false, fxSize: 0.45, fxN: 18 }));
  body.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.userData.ownGeo = true; } });
  root.userData = { knife: k, body, P };
  poseKnife(root, Infinity);
  return root;
}
// pièces mobiles : o = ouverture de la lame (0 fermée, 1 ouverte), b = angle du manche B du papillon, fa = éventail
function setParts(P, o, b, fa0, fa1) {
  if (P.type === 'pliant') P.bladePiv.rotation.x = PI * (1 - o);
  if (P.type === 'papillon') { P.bladePiv.rotation.x = PI * (1 - o); P.B.rotation.x = b; }
  if (P.type === 'griffe') { P.fan[0].rotation.x = PI * (1 - fa0); P.fan[1].rotation.x = -PI * (1 - fa1); }
}

// ---------------------------------------------------------------- animations (images clés)
// Canaux (décalages par rapport à la pose de repos) :
// p[3] position du poignet · f[3] avant-bras (lacet, tangage, roulis) · w[2] poignet (inclinaison, flexion)
// k[6] couteau dans la main (position, rotation autour de P.piv) · c doigts (1 serrés) · o ouverture · b manche B · fa[2]
const CH = [['p', 3], ['f', 3], ['w', 2], ['k', 6], ['c', 1], ['o', 1], ['b', 1], ['fa', 2], ['ci', 1]];
const NCH = 20, OFF = {}; { let o = 0; for (const [n, d] of CH) { OFF[n] = o; o += d; } }
const BASE = new Float32Array(NCH); BASE[OFF.c] = 1; BASE[OFF.o] = 1; BASE[OFF.fa] = 1; BASE[OFF.fa + 1] = 1; BASE[OFF.ci] = 1;
const WRAP = [OFF.k + 3, OFF.k + 4, OFF.k + 5, OFF.b]; // angles ramenés au plus court lors des enchaînements
function track(keys) {
  const T = [], V = [];
  let cur = BASE.slice();
  for (const k of keys) {
    cur = cur.slice();
    for (const [n, d] of CH) if (k[n] != null) { const v = Array.isArray(k[n]) ? k[n] : [k[n]]; for (let i = 0; i < d; i++) cur[OFF[n] + i] = v[i] ?? 0; }
    if (k.c != null && k.ci == null) cur[OFF.ci] = k.c; // l'index suit les autres doigts sauf avis contraire
    T.push(k.t); V.push(cur);
  }
  // pentes monotones (Fritsch-Carlson) : aucun dépassement entre deux clés, les paliers restent des paliers
  const n = T.length, M = [];
  for (let c = 0; c < NCH; c++) {
    const d = [], m = new Float32Array(n);
    for (let i = 0; i < n - 1; i++) d.push((V[i + 1][c] - V[i][c]) / Math.max(1e-6, T[i + 1] - T[i]));
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
      const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) { const tt = 3 / Math.sqrt(s); m[i] = tt * a * d[i]; m[i + 1] = tt * b * d[i]; }
    }
    M.push(m);
  }
  return { T, V, M, dur: T[n - 1] };
}
function sample(tr, t, out) {
  const { T, V, M } = tr, n = T.length;
  if (t <= T[0]) { out.set(V[0]); return out; }
  if (t >= T[n - 1]) { out.set(V[n - 1]); return out; }
  let i = 0; while (i < n - 2 && t > T[i + 1]) i++;
  const h = T[i + 1] - T[i], s = (t - T[i]) / h, s2 = s * s, s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
  for (let c = 0; c < NCH; c++) out[c] = h00 * V[i][c] + h10 * h * M[c][i] + h01 * V[i + 1][c] + h11 * h * M[c][i + 1];
  return out;
}
// montée commune : la main arrive du bas de l'écran, avant-bras incliné, et se pose
const RISE = [{ t: 0, p: [0.035, -0.17, 0.06], f: [0.28, 0.5, 0.35], w: [0.2, 0.1] }, { t: 0.2, p: [0.004, -0.012, 0.006], f: [0.05, 0.07, 0.08], w: [0.03, 0.02] }];
const R2 = (t, o = {}) => ({ t, p: [0, 0, 0], f: [0, 0, 0], w: [0, 0], ...o });
const DRAW = {
  // pliant : coup de pouce sur le flipper, la lame jaillit, claque en butée et rebondit à peine
  pliant: [{ ...RISE[0], o: 0 }, { ...RISE[1], o: 0 }, { t: 0.27, w: [-0.06, 0.12], o: 0.03 }, { t: 0.34, w: [0.14, 0.02], o: 1.1 }, { t: 0.4, o: 0.95, w: [0.05, 0] }, { t: 0.46, o: 1 }, R2(0.62)],
  // chasse : petit élan, lancé en vrille, rattrapé au vol par le manche
  chasse: [RISE[0], RISE[1], { t: 0.3, p: [0, -0.022, 0.004], w: [0.16, 0], f: [0.02, 0.1, 0.05] }, { t: 0.37, p: [0, 0.012, 0], w: [-0.12, 0], c: 0.35, k: [0, 0.025, 0, -0.9, 0, 0] },
    { t: 0.52, c: 0.15, k: [0, 0.1, -0.004, -3.4, 0, 0] }, { t: 0.68, c: 0.45, k: [0, 0.03, 0, -5.6, 0, 0] }, { t: 0.74, p: [0, -0.02, 0.004], c: 1, w: [0.14, 0], k: [0, 0, 0, -TAU, 0, 0] }, R2(0.95, { k: [0, 0, 0, -TAU, 0, 0] })],
  // baïonnette : les doigts s'ouvrent, la lame fait un tour complet autour de l'index
  baionnette: [RISE[0], RISE[1], { t: 0.27, c: 0.5, w: [0.1, 0] }, { t: 0.44, k: [0, 0, 0, -PI, 0, 0], w: [0, 0.05] }, { t: 0.6, k: [0, 0, 0, -TAU, 0, 0], c: 0.5, w: [-0.08, 0] }, { t: 0.66, c: 1, w: [0.08, 0] }, R2(0.85, { k: [0, 0, 0, -TAU, 0, 0] })],
  // karambit : deux tours autour de l'anneau, main ouverte
  karambit: [{ ...RISE[0], c: 1.2, ci: 0.3 }, { t: 0.1, k: [0, 0, 0, -0.3, 0, 0] }, { ...RISE[1], k: [0, 0, 0, -0.9, 0, 0] }, { t: 0.36, k: [0, 0, 0, -PI * 1.55, 0, 0], w: [-0.05, 0] },
    { t: 0.52, k: [0, 0, 0, -PI * 2.85, 0, 0] }, { t: 0.66, k: [0, 0, 0, -PI * 3.7, 0, 0], c: 1.2, ci: 0.3 }, { t: 0.74, k: [0, 0, 0, -2 * TAU, 0, 0], ci: 1, w: [0.08, 0] }, { t: 0.8, c: 1 }, R2(1.0, { k: [0, 0, 0, -2 * TAU, 0, 0] })],
  // papillon : le manche B se libère et fait le tour, la lame sort, le poignet roule, puis un « rollover »
  papillon: [{ ...RISE[0], o: 0, b: 0 }, { ...RISE[1], o: 0, b: 0 }, { t: 0.25, c: 0.7 }, { t: 0.4, b: -PI, o: 0.45, f: [0, 0.02, 0.35] }, { t: 0.56, b: -TAU, o: 1, f: [0, 0, -0.2] }, { t: 0.62, c: 1, f: [0, 0, 0] },
    { t: 0.66, k: [0, 0, 0, 0, 0, 0] }, { t: 0.8, c: 0.6 }, { t: 0.95, k: [0, 0, 0, 0, TAU, 0], c: 1 }, R2(1.15, { b: -TAU, k: [0, 0, 0, 0, TAU, 0] })],
  // griffe : les deux lames s'ouvrent en éventail (avec rebond), puis un tour sur l'axe du manche
  griffe: [{ ...RISE[0], fa: [0, 0] }, { ...RISE[1], fa: [0, 0] }, { t: 0.31, fa: [1.14, 0.25] }, { t: 0.38, fa: [0.96, 1.14] }, { t: 0.45, fa: [1, 0.96] }, { t: 0.5, fa: [1, 1] },
    { t: 0.56, k: [0, 0, 0, 0, 0, 0], c: 1 }, { t: 0.66, c: 0.7 }, { t: 0.82, k: [0, 0, 0, 0, TAU, 0], c: 1 }, R2(0.95, { k: [0, 0, 0, 0, TAU, 0] })],
};
// inspection : on amène la lame au centre, on montre une face, on roule l'avant-bras pour montrer l'autre,
// puis la figure du modèle, et retour
export const INSPECT_T = 3.2;
const SHOW = [R2(0), { t: 0.45, p: [-0.04, 0.035, 0.022], f: [-0.32, -0.12, -0.5], w: [0.18, -0.12] }, { t: 1.0, p: [-0.045, 0.04, 0.02], f: [-0.36, -0.14, -0.58], w: [0.2, -0.14] },
  { t: 1.45, p: [-0.04, 0.03, 0.016], f: [-0.3, -0.1, 0.95], w: [0.1, 0.12] }, { t: 1.85, p: [-0.042, 0.032, 0.018], f: [-0.32, -0.1, 1.02], w: [0.1, 0.14] }, { t: 2.05, p: [-0.02, 0.012, 0.01], f: [-0.12, 0, 0.2], w: [0.05, 0] }];
const INSP = {
  pliant: [...SHOW, { t: 2.15, o: 1 }, { t: 2.32, o: 0, w: [0.1, 0.05] }, { t: 2.5, o: 0, w: [-0.06, 0.12] }, { t: 2.58, o: 1.1, w: [0.14, 0] }, { t: 2.65, o: 0.95 }, { t: 2.72, o: 1 }, R2(3.2)],
  chasse: [...SHOW, { t: 2.2, p: [0, -0.012, 0], w: [0.12, 0] }, { t: 2.28, p: [0, 0.01, 0], c: 0.35, k: [0, 0.02, 0, -0.9, 0, 0] }, { t: 2.45, c: 0.15, k: [0, 0.085, 0, -3.5, 0, 0] }, { t: 2.6, k: [0, 0.02, 0, -5.7, 0, 0], c: 0.5 },
    { t: 2.66, p: [0, -0.016, 0.003], c: 1, k: [0, 0, 0, -TAU, 0, 0] }, R2(3.2, { k: [0, 0, 0, -TAU, 0, 0] })],
  baionnette: [...SHOW, { t: 2.12, c: 0.5 }, { t: 2.45, k: [0, 0, 0, -TAU, 0, 0] }, { t: 2.52, c: 1 }, { t: 2.6, c: 0.5 }, { t: 2.92, k: [0, 0, 0, 0, 0, 0] }, { t: 3.0, c: 1 }, R2(3.2)],
  karambit: [...SHOW, { t: 2.1, c: 1, ci: 1 }, { t: 2.2, c: 1.2, ci: 0.3, k: [0, 0, 0, -0.25, 0, 0] }, { t: 2.38, k: [0, 0, 0, -PI * 1.3, 0, 0] }, { t: 2.56, k: [0, 0, 0, -PI * 2.8, 0, 0] },
    { t: 2.72, k: [0, 0, 0, -PI * 3.75, 0, 0], ci: 0.3 }, { t: 2.8, k: [0, 0, 0, -2 * TAU, 0, 0], ci: 1 }, { t: 2.86, c: 1 }, R2(3.2, { k: [0, 0, 0, -2 * TAU, 0, 0] })],
  papillon: [...SHOW.map((k) => ({ ...k, b: 0 })), { t: 2.12, c: 0.7 }, { t: 2.32, b: PI, o: 0.5 }, { t: 2.48, b: TAU, o: 0 }, { t: 2.64, b: TAU + PI, o: 0.5, f: [0, 0, 0.3] }, { t: 2.8, b: 2 * TAU, o: 1, f: [0, 0, 0] }, { t: 2.86, c: 1 }, R2(3.2, { b: 2 * TAU })],
  griffe: [...SHOW, { t: 2.12, fa: [1, 1] }, { t: 2.3, fa: [0.05, 0.05], w: [0.08, 0] }, { t: 2.5, fa: [0.05, 0.05] }, { t: 2.6, fa: [1.12, 0.3] }, { t: 2.67, fa: [0.97, 1.12] }, { t: 2.74, fa: [1, 1] }, { t: 2.78, k: [0, 0, 0, 0, 0, 0] }, { t: 3.05, k: [0, 0, 0, 0, -TAU, 0] }, R2(3.2, { k: [0, 0, 0, 0, -TAU, 0] })],
};
// coups : diagonale de droite à gauche, puis revers de gauche à droite (en alternance)
const SLASH = [
  [R2(0), { t: 0.16, p: [0.02, 0.022, 0.02], f: [0.34, -0.12, 0.2], w: [0.22, 0.28] }, { t: 0.48, p: [-0.09, -0.03, -0.065], f: [-0.6, 0.26, -0.52], w: [-0.3, -0.5] }, { t: 0.72, p: [-0.06, -0.035, -0.03], f: [-0.42, 0.2, -0.36], w: [-0.2, -0.32] }, R2(1)],
  [R2(0), { t: 0.16, p: [-0.035, 0.03, 0.012], f: [-0.42, -0.06, -0.42], w: [-0.22, -0.3] }, { t: 0.48, p: [0.065, -0.04, -0.055], f: [0.48, 0.22, 0.38], w: [0.28, 0.42] }, { t: 0.72, p: [0.04, -0.03, -0.025], f: [0.3, 0.16, 0.25], w: [0.18, 0.26] }, R2(1)],
].map(track);
const TR = {}; for (const k of Object.keys(DRAW)) TR[k] = { draw: track(DRAW[k]), insp: track(INSP[k]) };
export const DRAW_T = Object.fromEntries(Object.keys(TR).map((k) => [k, TR[k].draw.dur]));

// Pose du couteau seul à l'instant t de l'animation de sortie (vitrine du casier ; t = Infinity : couteau prêt).
const _V = new Float32Array(NCH);
export function poseKnife(K, t) {
  const { body, P } = K.userData;
  const V = t === Infinity ? _V.set(BASE) || _V : sample(TR[P.type].draw, t, _V);
  setParts(P, V[OFF.o], V[OFF.b], V[OFF.fa], V[OFF.fa + 1]);
  // rotation autour du point de figure (pour la vitrine, sans le lancer en hauteur)
  const pv = P.piv;
  body.rotation.set(V[OFF.k + 3], V[OFF.k + 4], V[OFF.k + 5]);
  const q = body.quaternion; const off = pv.clone().applyQuaternion(q);
  body.position.set(pv.x - off.x, pv.y - off.y, pv.z - off.z);
  return null;
}

// ---------------------------------------------------------------- bras de la vue à la 1re personne
// Repère de la main H : origine au centre du manche tenu, manche selon Y (lame vers +Y), avant-bras vers +Z,
// dos de la main vers +X (main droite). Les doigts s'enroulent par l'avant (-Z) vers la paume (-X).
// Repère de l'avant-bras F : origine au poignet ; poignet neutre = mêmes axes que la main.
const WRIST = new THREE.Vector3(0.0125, -0.004, 0.06); // poignet dans le repère de la main
const FINGERS = [ // y, longueur relative, largeur
  [0.0262, 1, 0.0158], [0.0088, 1.06, 0.0162], [-0.0088, 1.0, 0.0154], [-0.0258, 0.84, 0.0138],
];
const geoC = {};
const cg = (k, f) => geoC[k] || (geoC[k] = f());
function makeArm(gloveId, playerColor) {
  const { main, cuff } = gloveMaterials(gloveId, playerColor);
  const sleeveCol = new THREE.Color(playerColor).lerp(new THREE.Color('#2a2140'), 0.55);
  const sleeve = new THREE.MeshLambertMaterial({ color: sleeveCol }), rim = new THREE.MeshLambertMaterial({ color: sleeveCol.clone().lerp(new THREE.Color('#ffffff'), 0.5) });
  const F = new THREE.Group(), H = new THREE.Group(); F.add(H);
  // avant-bras : manche de veste conique, revers, manchette du gant
  const arm = cg('arm', () => { const g = new THREE.CylinderGeometry(0.0255, 0.033, 0.34, 18, 4); g.rotateX(PI / 2); g.translate(0, 0, 0.2); return g; });
  mesh(arm, sleeve, 0, 0, 0, F).scale.set(0.82, 1.05, 1);
  const rg = cg('rim', () => { const g = new THREE.TorusGeometry(0.0265, 0.0048, 8, 22); return g; });
  mesh(rg, rim, 0, 0, 0.034, F).scale.set(0.84, 1.06, 1.2);
  const cf = cg('cuff', () => { const g = new THREE.CylinderGeometry(0.0238, 0.0252, 0.05, 18, 1); g.rotateX(PI / 2); g.translate(0, 0, 0.008); return g; });
  mesh(cf, cuff, 0, 0, 0, F).scale.set(0.84, 1.05, 1);
  // main : paume (métacarpes), dos de la main, jointures, doigts articulés, pouce
  mesh(cg('palm', () => rbox(0.025, 0.08, 0.064, 0.0095, 3)), main, 0.0138, -0.0015, 0.029, H).rotation.y = -0.12;
  mesh(cg('heel', () => rbox(0.03, 0.05, 0.03, 0.011, 3)), main, 0.0105, -0.006, 0.052, H);
  const knk = cg('knk', () => rbox(0.0105, 0.0145, 0.011, 0.0048, 2));
  const fingers = [];
  for (const [y, ln, w] of FINGERS) {
    mesh(knk, main, 0.0205, y, -0.0055, H);
    const j1 = new THREE.Group(); j1.position.set(0.0198, y, -0.0062); H.add(j1);
    const segs = [0.0215, 0.0172, 0.0158].map((l) => l * ln), joints = [j1];
    let par = j1;
    segs.forEach((l, i) => {
      const g = cg('f' + w + ':' + l.toFixed(4), () => rbox(i === 2 ? 0.0094 : 0.0102, w * (i === 2 ? 0.92 : 1), l + 0.004, 0.0044, 2));
      mesh(g, main, 0, 0, -l / 2, par);
      if (i < 2) { const j = new THREE.Group(); j.position.z = -l; par.add(j); joints.push(j); par = j; }
    });
    fingers.push(joints);
  }
  // pouce : base dans la paume, deux phalanges qui passent par-dessus l'index
  const t0 = new THREE.Group(); t0.position.set(0.0015, 0.031, 0.034); t0.rotation.set(0.12, 0.5, 0); H.add(t0);
  mesh(cg('tm', () => rbox(0.0128, 0.0145, 0.03, 0.006, 2)), main, 0, 0, -0.012, t0);
  const t1 = new THREE.Group(); t1.position.z = -0.026; t0.add(t1);
  mesh(cg('tp', () => rbox(0.0118, 0.0135, 0.022, 0.0055, 2)), main, 0, 0, -0.009, t1);
  const t2 = new THREE.Group(); t2.position.z = -0.019; t1.add(t2);
  mesh(cg('td', () => rbox(0.0108, 0.0125, 0.018, 0.0052, 2)), main, 0, 0, -0.007, t2);
  F.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return { F, H, fingers, thumb: [t0, t1, t2] };
}
// angles des doigts serrés autour d'une section elliptique [ax, az] (axes du manche + épaisseur du doigt)
function gripAngles(ax, az) {
  const K = [0.0198, -0.0062], ex = ax + 0.0054, ez = az + 0.0054;
  const pt = (deg) => [ex * Math.cos(deg * PI / 180), ez * Math.sin(deg * PI / 180)];
  const Q = [K, pt(-82), pt(-160), pt(-212)];
  const beta = []; let prev = 0;
  for (let i = 0; i < 3; i++) { const dx = Q[i + 1][0] - Q[i][0], dz = Q[i + 1][1] - Q[i][1]; let b = Math.atan2(-dx, -dz); while (b - prev < -PI) b += TAU; while (b - prev > PI) b -= TAU; beta.push(b - prev); prev = b; }
  return beta;
}
function setCurl(parts, c, ci = c) {
  const G = parts.gripB, OPEN = [0.12, 0.18, 0.12];
  parts.fingers.forEach((j, f) => { const k = f === 0 ? ci : c; for (let i = 0; i < 3; i++) j[i].rotation.y = OPEN[i] + (G[i] - OPEN[i]) * k; });
  const [t0, t1, t2] = parts.thumb, o = 1 - c;
  t0.rotation.set(0.12 + o * 0.35, 0.5 - o * 0.4, -o * 0.3); t1.rotation.y = -0.55 * c - 0.05; t2.rotation.y = -0.45 * c;
}

// pose de repos du bras (repère de la vue) : poignet en bas à droite, avant-bras qui part vers le coin
export const KNIFE_REST = { W: [0.12, -0.108, -0.18], F: [0.15, 0.5, 1.0], Wr: [-0.5, -0.4], ks: 1.0, arm: 1.0 };
export function knifeViewmodel(vm, knifeId, gloveId, playerColor) {
  const A = makeArm(gloveId, playerColor);
  const K = makeKnife(knifeId), P = K.userData.P;
  K.scale.setScalar(KNIFE_REST.ks);
  const kp = new THREE.Group(); kp.add(K);
  A.F.scale.setScalar(KNIFE_REST.arm);
  vm.add(A.F);
  const parts = {
    R: A.F, F: A.F, H: A.H, knife: K, kp, fingers: A.fingers, thumb: A.thumb, P, type: P.type, fists: false,
    gripB: gripAngles(P.grip[0] * KNIFE_REST.ks, P.grip[1] * KNIFE_REST.ks), V: new Float32Array(NCH), from: null, bt: 0, mode: 'rest', lastT: null, sl: 0, slN: 0,
  };
  if (P.onIndex) {
    // karambit : le couteau est accroché à l'index (l'anneau suit le doigt quand il s'ouvre, et tourne autour)
    const j1 = A.fingers[0][0]; setCurl(parts, 1); j1.updateMatrix();
    const gq = new THREE.Quaternion().setFromEuler(P.gq || new THREE.Euler());
    const G = new THREE.Matrix4().compose(P.gp, gq, new THREE.Vector3(1, 1, 1));
    const ka = new THREE.Group(); ka.matrixAutoUpdate = false; ka.matrix.copy(j1.matrix.clone().invert().multiply(G)); j1.add(ka); ka.add(kp);
    P._gq = new THREE.Quaternion(); P._gp = new THREE.Vector3();
  } else A.H.add(kp);
  animKnifeVM(parts, { draw: Infinity, slash: 0, inspect: -1, t: 0 });
  return parts;
}
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _w = new THREE.Vector3(), _S = new Float32Array(NCH);
const NO_REST = { p: [0, 0, 0], f: [0, 0, 0], w: [0, 0] };
// draw = temps depuis la sortie (Infinity sinon), slash = 0..1 (coup en cours), inspect = temps d'inspection (-1 sinon)
export function animKnifeVM(parts, { draw, slash, inspect, t, bob = 0 }) {
  const { F, H, kp, knife: K, P } = parts, R = KNIFE_REST, V = parts.V;
  const dt = parts.lastT == null ? 0 : clamp(t - parts.lastT, 0, 0.1); parts.lastT = t;
  const mode = inspect >= 0 ? 'insp' : draw < Infinity ? 'draw' : 'rest';
  // pose cible
  if (mode === 'insp') sample(TR[parts.type].insp, inspect, V);
  else if (mode === 'draw') sample(TR[parts.type].draw, draw, V);
  else V.set(BASE);
  // enchaînement doux quand on change d'état (inspection interrompue…)
  if (mode !== parts.mode) {
    if (parts.cur) { parts.from = parts.cur.slice(); for (const c of WRAP) { while (parts.from[c] - V[c] > PI) parts.from[c] -= TAU; while (parts.from[c] - V[c] < -PI) parts.from[c] += TAU; } }
    parts.bt = 0; parts.mode = mode;
  }
  if (parts.from && mode !== 'draw') {
    parts.bt += dt; const a = easeInOut(parts.bt / 0.16);
    for (let c = 0; c < NCH; c++) V[c] = parts.from[c] + (V[c] - parts.from[c]) * a;
    if (a >= 1) parts.from = null;
  } else if (mode === 'draw') parts.from = null;
  parts.cur = parts.cur || new Float32Array(NCH); parts.cur.set(V);
  // coup : piste ajoutée par-dessus (alternance des deux coups)
  if (slash > 0) {
    if (parts.sl === 0 || slash < parts.sl) parts.slN++;
    sample(SLASH[parts.slN % 2], slash, _S);
    for (let c = 0; c < 8; c++) V[c] += _S[c];
  }
  parts.sl = slash;
  // respiration et balancement de la marche
  const br = Math.sin(t * 2.0) * 0.0025, sw = Math.sin(t * 1.3) * 0.012;
  // avant-bras (P.rest : décalage de la pose de repos propre au modèle)
  const O = P.rest || NO_REST;
  F.position.set(R.W[0] + O.p[0] + V[0], R.W[1] + O.p[1] + V[1] + br - bob, R.W[2] + O.p[2] + V[2]);
  _e.set(R.F[1] + O.f[1] + V[4] + sw * 0.4, R.F[0] + O.f[0] + V[3], R.F[2] + O.f[2] + V[5], 'YXZ');
  F.quaternion.setFromEuler(_e);
  // poignet : angles limités comme un vrai (inclinaison -40°/+25°, flexion ±60°)
  const dev = clamp(R.Wr[0] + O.w[0] + V[6], -0.72, 0.45), flex = clamp(R.Wr[1] + O.w[1] + V[7], -1.05, 1.05);
  H.quaternion.setFromEuler(_e.set(dev, flex, 0, 'XYZ'));
  _w.copy(WRIST).applyQuaternion(H.quaternion); H.position.set(-_w.x, -_w.y, -_w.z);
  // couteau dans la main : rotation autour du point de figure
  // P.gp : point de figure dans la main au repos, P.gq : orientation du couteau dans la main (prise inversée…)
  const s = R.ks, pv = P.piv;
  if (!P._gq) { P._gq = new THREE.Quaternion().setFromEuler(P.gq || new THREE.Euler()); P._gp = P.gp ? P.gp.clone() : new THREE.Vector3(pv.x * s, (pv.y + (P.gy || 0)) * s, pv.z * s); }
  kp.position.set(P._gp.x + V[OFF.k], P._gp.y + V[OFF.k + 1], P._gp.z + V[OFF.k + 2]);
  kp.quaternion.copy(P._gq).multiply(_q.setFromEuler(_e.set(V[OFF.k + 3], V[OFF.k + 4], V[OFF.k + 5], 'XYZ')));
  K.position.set(-pv.x * s, -pv.y * s, -pv.z * s);
  setParts(P, V[OFF.o], V[OFF.b], V[OFF.fa], V[OFF.fa + 1]);
  setCurl(parts, clamp(V[OFF.c], 0, 1.25), clamp(V[OFF.ci], 0, 1.25));
}
