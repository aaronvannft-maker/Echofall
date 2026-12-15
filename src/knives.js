// Couteaux : six modèles faits en code (pliant, chasse, baïonnette, karambit, papillon, griffe), chacun avec
// son animation de sortie (lame qui jaillit, lancer rattrapé, pirouette, rotation autour du doigt, manches qui
// tournent…). Une lame reçoit une finition (voir finish.js). Unités : mètres réels, poignée centrée sur l'origine,
// manche selon Y, lame vers +Y, tranchant vers l'avant (-Z), épaisseur selon X.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { applyFinish } from './finish.js';
import { knifeById, FINISHES } from './cosmetics.js';
import { makeHands } from './gear.js';

const TAU = Math.PI * 2, PI = Math.PI;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const easeInOut = (x) => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const backOut = (x) => { x = clamp01(x); const c = 2.2; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const seg = (t, a, b) => clamp01((t - a) / (b - a));

// durée de l'animation de sortie (s)
export const DRAW_T = { pliant: 0.6, chasse: 0.85, baionnette: 0.75, karambit: 0.95, papillon: 1.15, griffe: 0.85 };

const mats = new Map();
const lam = (c) => { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c })); return mats.get(c); };
const glowMat = (c) => { const k = 'g' + c; if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); return mats.get(k); };
const STEEL = { pat: 'anodise', cols: ['#d4d9e2', '#6e7686'], metal: 0.95 };
const DARK_STEEL = { pat: 'anodise', cols: ['#6a7080', '#23262e'], metal: 0.8 };
const BRASS = { pat: 'anodise', cols: ['#f0c870', '#8a6224'], metal: 0.9 };
const BLADE_BASE = { color: new THREE.Color('#c0c0c0') };

// lame : forme 2D (X = avant/tranchant, Y = long de la lame) extrudée, bords biseautés comme un fil affûté
function bladeGeo(shape, depth = 0.0012, bev = 0.0026, th = 0.0011) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: th, bevelSize: bev, bevelSegments: 1, curveSegments: 20 });
  g.translate(0, 0, -depth / 2); g.rotateY(PI / 2); g.computeVertexNormals();
  return g;
}
function slabGeo(shape, depth, bev = 0.002, segs = 3) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: segs, curveSegments: 16 });
  g.translate(0, 0, -depth / 2); g.rotateY(PI / 2); g.computeVertexNormals();
  return g;
}
const rbox = (w, h, d, r = 0.002) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
function mesh(geo, mat, x = 0, y = 0, z = 0, parent = null) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; }
function pin(parent, x, y, z, r = 0.0032, len = 0.016, mat = null) {
  const g = new THREE.CylinderGeometry(r, r, len, 14); g.rotateZ(PI / 2);
  const m = mesh(g, mat || lam('#9aa2b2'), x, y, z, parent); m.userData.noFinish = true; return m;
}
function metal(parent, F) { applyFinish(parent, F, { flat: true, k: 2.4, fx: false }); }

// ---------------------------------------------------------------- modèles
function buildPliant(body, P) {
  // manche : deux plaquettes G10 + entretoise dorsale, vis, clip de poche
  const hs = new THREE.Shape();
  hs.moveTo(-0.012, -0.056); hs.lineTo(0.009, -0.056); hs.quadraticCurveTo(0.014, -0.05, 0.013, -0.03);
  hs.quadraticCurveTo(0.009, -0.012, 0.012, 0.004); hs.quadraticCurveTo(0.016, 0.03, 0.013, 0.05); hs.quadraticCurveTo(0.008, 0.064, -0.004, 0.062);
  hs.quadraticCurveTo(-0.014, 0.058, -0.013, 0.04); hs.closePath();
  const scale = slabGeo(hs, 0.0026, 0.0012, 2);
  for (const sx of [-1, 1]) mesh(scale, lam('#2a2f3c'), sx * 0.0042, 0, 0, body);
  const liner = slabGeo(hs, 0.0007, 0.0003, 1);
  const lin = new THREE.Group(); body.add(lin);
  for (const sx of [-1, 1]) mesh(liner, lam('#8890a0'), sx * 0.0027, 0, 0, lin);
  metal(lin, DARK_STEEL);
  mesh(rbox(0.004, 0.08, 0.004, 0.0015), lam('#1c1f28'), 0, -0.008, 0.0105, body);
  const clip = mesh(rbox(0.0012, 0.07, 0.007, 0.0006), lam('#b8bec8'), 0.0068, -0.016, 0.006, body);
  metal(clip, STEEL);
  pin(body, 0, 0.05, 0, 0.0036, 0.0125, lam('#c0c6d2')); pin(body, 0, -0.048, 0.004, 0.0026, 0.0122, lam('#c0c6d2'));
  // lame (point de chute) avec ergot d'ouverture, articulée en haut du manche
  const s = new THREE.Shape();
  s.moveTo(-0.009, -0.006); s.lineTo(-0.012, 0.002); s.lineTo(-0.018, 0.006); s.lineTo(-0.011, 0.014);
  s.lineTo(-0.0095, 0.062); s.quadraticCurveTo(-0.0075, 0.088, 0.003, 0.1); s.quadraticCurveTo(0.013, 0.072, 0.0125, 0.034);
  s.lineTo(0.0115, 0.006); s.quadraticCurveTo(0.008, -0.009, -0.002, -0.009); s.closePath();
  const piv = new THREE.Group(); piv.position.set(0, 0.05, 0); body.add(piv);
  const blade = new THREE.Group(); piv.add(blade); mesh(bladeGeo(s), lam('#ccc'), 0, 0, 0, blade);
  P.bladePiv = piv; P.blades = [blade];
}
function buildChasse(body, P) {
  // manche en rondelles de cuir, garde et pommeau en laiton
  const n = 14, h = 0.106 / n;
  const wg = new THREE.CylinderGeometry(0.0128, 0.0128, h * 0.92, 18);
  const sp = new THREE.CylinderGeometry(0.0131, 0.0131, h * 0.18, 18);
  for (let i = 0; i < n; i++) {
    const y = -0.053 + (i + 0.5) * h, k = 1 - Math.abs(i - n / 2) / n * 0.25;
    const w = mesh(wg, lam(i % 2 ? '#6a4428' : '#8a5a34'), 0, y, 0, body); w.scale.set(k * 0.9, 1, k * 1.05);
    if (i % 3 === 0) { const q = mesh(sp, lam('#1a1410'), 0, y + h * 0.5, 0, body); q.scale.set(k * 0.9, 1, k * 1.05); }
  }
  const brass = new THREE.Group(); body.add(brass);
  const guard = mesh(rbox(0.018, 0.009, 0.074, 0.004), lam('#c9a050'), 0, 0.058, 0, brass);
  guard.scale.set(1, 1, 1);
  for (const sz of [-1, 1]) mesh(new THREE.SphereGeometry(0.0062, 14, 10), lam('#c9a050'), 0, 0.058, sz * 0.037, brass);
  mesh(new THREE.SphereGeometry(0.014, 18, 12), lam('#c9a050'), 0, -0.058, 0, brass).scale.set(0.9, 0.55, 1.1);
  metal(brass, BRASS);
  // lame à contre-pointe (clip point)
  const s = new THREE.Shape();
  s.moveTo(-0.016, 0); s.lineTo(-0.016, 0.098); s.lineTo(-0.012, 0.104); s.quadraticCurveTo(-0.006, 0.126, 0.004, 0.152);
  s.quadraticCurveTo(0.019, 0.116, 0.0185, 0.07); s.lineTo(0.0175, 0.014); s.lineTo(0.012, 0.0045); s.lineTo(0.012, 0); s.closePath();
  const blade = new THREE.Group(); blade.position.y = 0.062; body.add(blade);
  mesh(bladeGeo(s, 0.0022, 0.003, 0.0014), lam('#ccc'), 0, 0, 0, blade);
  // gouttière (fuller) sous le dos
  for (const sx of [-1, 1]) { const f = mesh(rbox(0.0007, 0.07, 0.0035, 0.0003), lam('#4a4f5c'), sx * 0.0029, 0.05, 0.0085, blade); f.userData.noFinish = true; }
  P.blades = [blade];
}
function buildBaionnette(body, P) {
  // manche polymère cannelé, garde avec anneau de canon, pommeau à verrou
  mesh(rbox(0.021, 0.104, 0.03, 0.006), lam('#2c3028'), 0, 0, 0, body);
  for (let i = 0; i < 10; i++) mesh(rbox(0.0225, 0.0028, 0.0315, 0.001), lam('#22251f'), 0, -0.042 + i * 0.0093, 0, body);
  const st = new THREE.Group(); body.add(st);
  mesh(rbox(0.016, 0.01, 0.056, 0.003), lam('#888'), 0, 0.057, 0.004, st);
  const ring = new THREE.TorusGeometry(0.0088, 0.0026, 10, 26); ring.rotateX(PI / 2);
  mesh(ring, lam('#888'), 0, 0.057, 0.034, st);
  mesh(rbox(0.02, 0.012, 0.032, 0.004), lam('#888'), 0, -0.058, 0, st);
  metal(st, DARK_STEEL);
  const btn = mesh(rbox(0.006, 0.006, 0.006, 0.002), lam('#b0302a'), 0.0105, -0.058, 0.01, body); btn.userData.noFinish = true;
  // lame lancéolée longue
  const s = new THREE.Shape();
  s.moveTo(-0.013, 0); s.lineTo(-0.013, 0.118); s.quadraticCurveTo(-0.0105, 0.148, 0.0008, 0.168);
  s.quadraticCurveTo(0.0145, 0.142, 0.0142, 0.108); s.lineTo(0.0142, 0.007); s.lineTo(0.009, 0); s.closePath();
  const blade = new THREE.Group(); blade.position.y = 0.062; body.add(blade);
  mesh(bladeGeo(s, 0.0018, 0.0028, 0.0013), lam('#ccc'), 0, 0, 0, blade);
  for (const sx of [-1, 1]) { const f = mesh(rbox(0.0007, 0.09, 0.004, 0.0003), lam('#3a3f4a'), sx * 0.0026, 0.06, 0.0045, blade); f.userData.noFinish = true; }
  // dents de scie sur le dos
  const tg = new THREE.ConeGeometry(0.0022, 0.004, 4); tg.rotateX(-PI / 2);
  for (let i = 0; i < 7; i++) { const t = mesh(tg, lam('#999'), 0, 0.012 + i * 0.0068, 0.0145, blade); t.scale.set(0.6, 1, 1); }
  P.blades = [blade];
}
function buildKarambit(body, P) {
  // manche courbe + anneau pour l'index ; la lame en griffe et l'anneau portent la finition
  const hs = new THREE.Shape();
  hs.moveTo(-0.011, -0.062); hs.quadraticCurveTo(-0.016, -0.01, -0.012, 0.045); hs.lineTo(0.009, 0.045);
  hs.quadraticCurveTo(0.006, 0.01, 0.011, -0.03); hs.quadraticCurveTo(0.012, -0.055, 0.006, -0.062); hs.closePath();
  const hg = slabGeo(hs, 0.0028, 0.0013, 2);
  for (const sx of [-1, 1]) mesh(hg, lam('#1d2027'), sx * 0.0038, 0, 0, body);
  for (let i = 0; i < 3; i++) pin(body, 0, -0.04 + i * 0.03, -0.001, 0.0024, 0.012, lam('#c8a060'));
  const fin = new THREE.Group(); body.add(fin);
  const ring = new THREE.TorusGeometry(0.0165, 0.0046, 12, 32); ring.rotateY(PI / 2);
  mesh(ring, lam('#ccc'), 0, -0.078, 0.001, fin);
  mesh(rbox(0.0045, 0.03, 0.016, 0.0015), lam('#ccc'), 0, -0.05, 0.0, fin);
  // lame en serre : dos (arc extérieur) et tranchant (arc intérieur concave)
  const s = new THREE.Shape(), cx = 0.052, cy = 0;
  s.moveTo(-0.012, 0); s.absarc(cx, cy, 0.064, PI, 0.92, true); s.lineTo(0.098, 0.03);
  s.absarc(cx, cy, 0.041, 0.55, PI, false); s.closePath();
  const blade = new THREE.Group(); blade.position.y = 0.042; fin.add(blade);
  mesh(bladeGeo(s, 0.0016, 0.0026, 0.0012), lam('#ccc'), 0, 0, 0, blade);
  P.blades = [fin]; P.ring = new THREE.Vector3(0, -0.078, 0.001);
}
function buildPapillon(body, P) {
  // deux manches ajourés articulés sur la lame : A reste dans la main, B et la lame pivotent
  const chan = () => {
    const g = new THREE.Group();
    mesh(rbox(0.0052, 0.112, 0.022, 0.0022), lam('#a8afbd'), 0, -0.056, 0, g);
    for (let i = 0; i < 4; i++) { const sl = mesh(rbox(0.0012, 0.016, 0.009, 0.0005), lam('#15161b'), 0, -0.016 - i * 0.022, 0, g); sl.userData.noFinish = true; sl.userData.slot = true; }
    return g;
  };
  const A = chan(); A.position.set(-0.0058, 0.055, 0); body.add(A);
  const B = chan(); B.position.set(0.0058, 0.055, 0); body.add(B);
  for (const [h, sx] of [[A, -1], [B, 1]]) for (const sl of h.children) if (sl.userData.slot) sl.position.x = sx * 0.0027;
  metal(A, STEEL); metal(B, STEEL);
  const latch = mesh(rbox(0.004, 0.012, 0.01, 0.0015), lam('#2a2c34'), 0.003, -0.108, 0, B); latch.userData.noFinish = true;
  // lame « tanto » courte
  const s = new THREE.Shape();
  s.moveTo(-0.0095, -0.008); s.lineTo(-0.0095, 0.072); s.lineTo(-0.004, 0.094); s.lineTo(0.011, 0.084);
  s.lineTo(0.0115, 0.006); s.quadraticCurveTo(0.008, -0.01, -0.002, -0.011); s.closePath();
  const piv = new THREE.Group(); piv.position.set(0, 0.055, 0); body.add(piv);
  const blade = new THREE.Group(); piv.add(blade);
  mesh(bladeGeo(s, 0.0016, 0.0024, 0.0011), lam('#ccc'), 0, 0, 0, blade);
  pin(body, 0, 0.055, 0, 0.0028, 0.02, lam('#d8dde6'));
  P.bladePiv = piv; P.B = B; P.blades = [blade];
}
function buildGriffe(body, P, glowC) {
  // manche hexagonal sombre à liserés lumineux, deux lames en serre qui s'ouvrent en éventail
  const hg = new THREE.CylinderGeometry(0.0128, 0.0118, 0.108, 6); hg.rotateY(PI / 6);
  mesh(hg, lam('#17141f'), 0, 0, 0, body);
  const gm = glowMat(glowC);
  for (const sx of [-1, 1]) { const l = mesh(new THREE.BoxGeometry(0.0012, 0.09, 0.0026), gm, sx * 0.0112, 0, 0, body); l.userData.noFinish = true; l.userData.glow = true; }
  const pr = new THREE.TorusGeometry(0.011, 0.0028, 8, 24); pr.rotateX(PI / 2);
  const pom = mesh(pr, gm, 0, -0.058, 0, body); pom.userData.glow = true;
  const st = new THREE.Group(); body.add(st);
  mesh(rbox(0.02, 0.008, 0.034, 0.003), lam('#555'), 0, 0.056, 0, st);
  metal(st, DARK_STEEL);
  const mk = (len, back) => {
    const s = new THREE.Shape(), cx = 0.046 * len, cy = 0;
    s.moveTo(-0.011 * len, 0); s.absarc(cx, cy, 0.057 * len, PI, 0.75, true); s.lineTo(0.092 * len, 0.044 * len);
    s.absarc(cx, cy, 0.036 * len, 0.42, PI, false); s.closePath();
    const piv = new THREE.Group(); piv.position.set(back ? 0.0022 : -0.0022, 0.058, 0); body.add(piv);
    const blade = new THREE.Group(); if (back) blade.rotation.y = PI; piv.add(blade);
    mesh(bladeGeo(s, 0.0014, 0.0024, 0.0011), lam('#ccc'), 0, 0, 0, blade);
    // fil d'énergie le long du tranchant
    const pts = []; for (let i = 0; i <= 18; i++) { const a = 0.45 + (PI - 0.45) * (i / 18); pts.push(new THREE.Vector3(0, Math.sin(a) * 0.0345 * len, -(cx + Math.cos(a) * 0.0345 * len))); }
    const edge = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0009, 5), gm, 0, 0, 0, blade); edge.userData.noFinish = true; edge.userData.glow = true;
    return { piv, blade };
  };
  const a = mk(0.92, false), b = mk(0.55, true);
  P.fan = [a.piv, b.piv]; P.blades = [a.blade, b.blade];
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

// Pose du couteau à l'instant t de l'animation de sortie (t = Infinity : couteau prêt).
// Renvoie le déplacement de la main à appliquer (secousse du poignet).
export function poseKnife(K, t) {
  const { body, P } = K.userData, T = DRAW_T[P.type];
  const u = t === Infinity ? 1 : clamp01(t / T);
  body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
  const hand = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  switch (P.type) {
    case 'pliant': { // coup de pouce : la lame jaillit et claque en butée
      const o = backOut(seg(u, 0.18, 0.55));
      P.bladePiv.rotation.x = PI * (1 - o);
      hand.rz = Math.sin(seg(u, 0.12, 0.5) * PI) * 0.35; hand.rx = -Math.sin(seg(u, 0.3, 0.7) * PI) * 0.18;
      break;
    }
    case 'chasse': { // lancé en l'air en vrille, rattrapé par le manche
      const a = seg(u, 0.05, 0.85), h = Math.sin(a * PI);
      body.position.y = h * 0.16; body.position.z = -h * 0.03;
      body.rotation.x = -TAU * easeInOut(a);
      hand.y = -Math.sin(seg(u, 0, 0.25) * PI) * 0.01 + Math.sin(seg(u, 0.8, 1) * PI) * -0.012;
      break;
    }
    case 'baionnette': { // pirouette complète autour de l'index
      const a = easeOut(seg(u, 0.05, 0.9));
      body.rotation.x = TAU * a;
      hand.rz = Math.sin(seg(u, 0, 0.9) * PI) * -0.25; hand.y = Math.sin(seg(u, 0.85, 1) * PI) * -0.008;
      break;
    }
    case 'karambit': { // deux tours autour de l'anneau
      const a = easeOut(seg(u, 0.0, 0.92)), ang = -2 * TAU * a, r = P.ring;
      // rotation autour de l'anneau : on décale le corps pour que l'anneau reste fixe
      body.rotation.x = ang;
      const c = Math.cos(ang), s = Math.sin(ang);
      body.position.set(0, r.y - (r.y * c - r.z * s), r.z - (r.y * s + r.z * c));
      hand.rz = -Math.sin(seg(u, 0, 0.9) * PI) * 0.3;
      break;
    }
    case 'papillon': { // le manche B fait le tour, la lame bascule, puis une vrille de toute la main
      const b1 = easeInOut(seg(u, 0.0, 0.55));
      P.B.rotation.x = -TAU * b1;
      P.bladePiv.rotation.x = PI * (1 - easeInOut(seg(u, 0.2, 0.5)));
      body.rotation.y = -TAU * easeInOut(seg(u, 0.55, 0.95));
      hand.rz = Math.sin(seg(u, 0, 0.5) * PI) * 0.3; hand.rx = -Math.sin(seg(u, 0.55, 1) * PI) * 0.2;
      break;
    }
    case 'griffe': { // les deux lames s'ouvrent en éventail, puis un tour sur l'axe du manche
      const a = backOut(seg(u, 0.1, 0.5)), b = backOut(seg(u, 0.22, 0.62));
      P.fan[0].rotation.x = PI * (1 - a); P.fan[1].rotation.x = -PI * (1 - b);
      body.rotation.y = TAU * easeInOut(seg(u, 0.5, 1));
      hand.rx = -Math.sin(seg(u, 0.1, 0.6) * PI) * 0.2;
      break;
    }
    default: break;
  }
  return hand;
}

// ---------------------------------------------------------------- vue à la 1re personne
// Main droite qui tient le couteau ; la gauche reste hors champ comme dans les jeux de tir.
// axis : direction de la lame dans la vue, face : vers où regarde le plat de la lame (vers la caméra)
export const KNIFE_REST = { p: [0.1, -0.085, -0.28], axis: [-0.45, 0.7, -0.55], face: [0.3, 0.2, 1], fore: [0.5, -1, 0.7], ks: 0.8 };
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Zv = new THREE.Vector3(), _M = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
function restQuat(rest) {
  _Y.set(...rest.axis).normalize(); _X.set(...rest.face); _X.addScaledVector(_Y, -_X.dot(_Y)).normalize(); _Zv.crossVectors(_X, _Y);
  return new THREE.Quaternion().setFromRotationMatrix(_M.makeBasis(_X, _Y, _Zv));
}
export function knifeViewmodel(vm, knifeId, gloveId, playerColor) {
  const { R } = makeHands(gloveId, playerColor, true);
  R.scale.setScalar(1.12);
  const q = restQuat(KNIFE_REST);
  R.position.set(...KNIFE_REST.p); R.quaternion.copy(q);
  R.userData.fore.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...KNIFE_REST.fore).normalize().applyQuaternion(q.clone().invert()));
  const K = makeKnife(knifeId); K.scale.setScalar(KNIFE_REST.ks / 1.12); R.add(K);
  vm.add(R);
  return { R, knife: K, fists: false, rest: { p: R.position.clone(), q } };
}
// anime la main + le couteau : draw = temps depuis la sortie, slash = 0..1 (coup en cours), inspect = temps depuis l'inspection (-1 sinon)
// Les rotations s'appliquent dans le repère du couteau : x = dans le plan de la lame, y = autour de la lame, z = bascule latérale.
export const INSPECT_T = 2.6;
export const SL = [0.3, -0.3, -1.0];
export function animKnifeVM(parts, { draw, slash, inspect, t, bob = 0 }) {
  const { R, knife: K, rest } = parts, type = K.userData.P.type;
  let h;
  let ix = 0, iy = 0, iz = 0, irx = 0, iry = 0, irz = 0;
  if (inspect >= 0 && inspect < INSPECT_T) {
    // inspection : on présente le plat de la lame, on la retourne, puis le geste fétiche du modèle
    const u = inspect / INSPECT_T, show = Math.sin(seg(u, 0, 0.55) * PI), flip = easeInOut(seg(u, 0.18, 0.42)) - easeInOut(seg(u, 0.42, 0.55));
    iry = show * 0.5 + flip * 2.4; irz = show * 0.35; ix = -show * 0.05; iy = show * 0.03; iz = show * 0.03;
    h = poseKnife(K, u > 0.55 ? (u - 0.55) / 0.45 * DRAW_T[type] : Infinity);
  } else h = poseKnife(K, draw);
  // sortie : la main monte depuis le bas de l'écran
  const up = draw < Infinity ? 1 - easeOut(draw / 0.3) : 0;
  // coup de taille : de la droite vers la gauche en diagonale, lame qui balaie
  const k = slash > 0 ? Math.sin(slash * PI) : 0, k2 = slash > 0 ? Math.sin(Math.min(1, slash * 1.4) * PI) : 0;
  const breath = Math.sin(t * 2.0) * 0.003;
  R.position.set(rest.p.x + h.x + ix - k * 0.08, rest.p.y + h.y + iy - up * 0.14 + k * 0.02 + breath - bob, rest.p.z + h.z + iz - k2 * 0.05);
  _e.set(h.rx + irx + k * SL[0] - up * 0.5, h.ry + iry + k * SL[1], h.rz + irz + k * SL[2]);
  R.quaternion.copy(rest.q).multiply(_q.setFromEuler(_e));
  // l'avant-bras reste orienté vers le bas à droite de l'écran, quoi que fasse le poignet
  _X.set(KNIFE_REST.fore[0] - k * 0.6, KNIFE_REST.fore[1], KNIFE_REST.fore[2]).normalize().applyQuaternion(_q.copy(R.quaternion).invert());
  R.userData.fore.quaternion.setFromUnitVectors(_Zf, _X);
}
const _Zf = new THREE.Vector3(0, 0, 1);
