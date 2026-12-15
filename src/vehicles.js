// Véhicules : tout-terrain, bateau, hélicoptère.
// Physique « arcade » calculée chez le conducteur (comme les déplacements à pied), puis relayée par l'hôte.
import * as THREE from 'three';
import { getModel } from './assets.js';
import { TIDE_H, TIDE_R, rampTop } from './world.js';

export const VEH = {
  car: { name: 'Voiture', verb: 'Conduire la voiture', icon: '🚙', r: 1.25, half: 1.05, max: 30, rev: 9, acc: 12, brake: 24, turn: 1.75, seat: [-0.42, 0.3, 0.15], cam: 8, camY: 2.7, sit: true },
  boat: { name: 'Bateau', verb: 'Piloter le bateau', icon: '🚤', r: 1.2, half: 1.1, max: 31, rev: 7, acc: 11, brake: 13, turn: 1.45, seat: [0, 0.6, 0.35], cam: 7.5, camY: 2.4, sit: false },
  heli: { name: 'Hélicoptère', verb: "Piloter l'hélicoptère", icon: '🚁', r: 1.9, half: 0, max: 34, rev: 0, acc: 0, brake: 0, turn: 0, seat: [0, 0.4, -0.55], cam: 11, camY: 3.2, sit: true, ceil: 165 },
};
export const VEH_KEYS = Object.keys(VEH);
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function newVehicle(id, k, x, y, z, yaw) {
  return { id, k, x, y, z, yaw: yaw || 0, pitch: 0, roll: 0, spd: 0, vx: 0, vy: 0, vz: 0, air: false, rotor: 0, driver: 0 };
}

// surface de l'eau sous un point (hors lave), ou null
export function waterSurface(world, x, z) {
  for (const p of world.ponds) {
    if (p.kind === 2) continue;
    const dx = x - p.x, dz = z - p.z, tk = p.big && world.tideK ? world.tideK(p) : 0, R = p.r * (1 + TIDE_R * tk);
    if (dx * dx + dz * dz > R * R) continue;
    const hx = world.hexes[p.hex]; if (hx.state === 'gone') return null;
    return p.y + hx.offsetY + TIDE_H * tk;
  }
  return null;
}
// sol sous le véhicule : terrain + dessus des obstacles bas (pontons, héliports, dalles)
function groundUnder(world, x, z, maxY, r) {
  let g = world.groundAt(x, z);
  for (const c of world.query(x, z, r)) {
    if (c.type === 'ramp') { const o = world.hexes[c.hex].offsetY, tp = rampTop(c, x, z, r * 0.3); if (tp != null && tp + o <= maxY && tp + o > g) g = tp + o; continue; }
    const top = c.maxY + world.hexes[c.hex].offsetY;
    if (top > maxY || top <= g) continue;
    const inside = c.type === 'box' ? x > c.minX - r * 0.5 && x < c.maxX + r * 0.5 && z > c.minZ - r * 0.5 && z < c.maxZ + r * 0.5 : (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r * 0.5) ** 2;
    if (inside) g = top;
  }
  return g;
}
// un obstacle occupe-t-il le cercle (x, z, r) entre y0 et y1 ?
function blocked(world, x, z, r, y0, y1) {
  for (const c of world.query(x, z, r)) {
    const o = world.hexes[c.hex].offsetY;
    if (c.type === 'ramp') { const tp = rampTop(c, x, z, r * 0.5); if (tp != null && tp + o > y0 && c.minY + o < y1) return true; continue; }
    if (c.maxY + o <= y0 || c.minY + o >= y1) continue;
    if (c.type === 'box') {
      const cx = clamp(x, c.minX, c.maxX), cz = clamp(z, c.minZ, c.maxZ);
      if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true;
    } else if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r) ** 2) return true;
  }
  return false;
}

// inp : { thr, steer, up, down, aimYaw }  → renvoie des évènements { hit, land, splash }
export function stepVehicle(world, v, inp, dt) {
  const S = VEH[v.k], ev = {};
  if (v.k === 'heli') return stepHeli(world, v, inp, dt, ev);
  const boat = v.k === 'boat';
  // accélérateur / frein / marche arrière
  const t = inp.thr;
  const wet = !boat && world.waterDepth(v.x, v.z, v.y) > 0.6;
  const afloat = boat && waterSurface(world, v.x, v.z) != null;
  const grip = boat ? afloat : !v.air;
  if (grip) {
    if (t > 0.05) v.spd += (v.spd < -0.5 ? S.brake : S.acc) * t * dt;
    else if (t < -0.05) v.spd -= (v.spd > 0.5 ? S.brake : S.acc * 0.6) * -t * dt;
    else v.spd *= Math.exp(-(boat ? 0.5 : 0.8) * dt);
    if (Math.abs(v.spd) < 0.15 && Math.abs(t) < 0.05) v.spd = 0;
    // la pente freine en montée et accélère en descente
    if (!boat) v.spd -= Math.sin(v.pitch) * 9 * dt;
    // plaque turbo : poussée vers l'avant et vitesse max relevée quelques instants
    if (v.boost > 0) { v.boost -= dt; if (t > -0.05) v.spd = Math.max(v.spd, 6) + 30 * dt; }
    v.spd = clamp(v.spd, -S.rev, wet ? 6 : v.boost > 0 || v.spd > S.max ? Math.max(S.max, Math.min(S.max * 1.5, v.spd)) : S.max);
    if (!(v.boost > 0) && v.spd > S.max) v.spd = Math.max(S.max, v.spd - (9 + S.acc) * dt);
    v.yaw -= inp.steer * S.turn * clamp(v.spd / 7, -1, 1) * dt;
  }
  if (boat && !afloat) v.spd *= Math.exp(-4 * dt); // échoué : il glisse à peine
  const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
  const dist = v.spd * dt, n = Math.max(1, Math.ceil(Math.abs(dist) / 0.45));
  for (let i = 0; i < n; i++) {
    const nx = v.x + fx * dist / n, nz = v.z + fz * dist / n;
    const s = Math.sign(dist) || 1;
    const px = nx + fx * S.half * s, pz = nz + fz * S.half * s; // pare-chocs avant (ou arrière en marche arrière)
    let stop = blocked(world, px, pz, S.r * 0.85, v.y + 0.55, v.y + 1.9);
    if (!stop && !boat) { const g = world.groundAt(px, pz); if (g - v.y > 1.1) stop = true; }
    if (!stop && boat && afloat) { const w = waterSurface(world, px, pz); if (w == null || w - world.groundAt(px, pz) < 0.45) stop = true; }
    if (stop) { ev.hit = Math.abs(v.spd); v.spd *= -0.25; break; }
    v.x = nx; v.z = nz;
  }
  // hauteur
  if (boat) {
    const w = waterSurface(world, v.x, v.z);
    if (w != null) {
      const g = w + 0.02;
      if (v.y > g + 0.05) { v.vy -= 20 * dt; v.y += v.vy * dt; if (v.y <= g) { ev.splash = -v.vy; v.y = g; v.vy = 0; } }
      else { v.y += (g - v.y) * Math.min(1, dt * 8); v.vy = 0; }
      v.air = false;
      v.pitch += ((-v.spd / S.max) * 0.09 - v.pitch) * Math.min(1, dt * 3);
      v.roll += (-inp.steer * clamp(v.spd / S.max, -1, 1) * 0.12 - v.roll) * Math.min(1, dt * 3);
      return ev;
    }
  }
  const gy = groundUnder(world, v.x, v.z, v.y + 0.9, 1.2);
  if (v.air || gy === -Infinity || v.y - gy > 0.7) {
    if (!v.air) { v.air = true; }
    v.vy -= 24 * dt; v.y += v.vy * dt;
    if (gy > -Infinity && v.y <= gy) { ev.land = -v.vy; v.y = gy; v.vy = 0; v.air = false; }
    if (v.y < -400) v.y = -400;
  } else {
    const vy = (gy - v.y) / Math.max(dt, 1e-3);
    v.vy = vy > 0 ? Math.min(vy, 14) : 0;
    v.y = gy;
  }
  if (!v.air) {
    // orientation selon le terrain (quatre roues)
    const sx = Math.cos(v.yaw), sz = -Math.sin(v.yaw);
    const hf = world.groundAt(v.x + fx * 1.3, v.z + fz * 1.3), hb = world.groundAt(v.x - fx * 1.3, v.z - fz * 1.3);
    const hr = world.groundAt(v.x + sx * 0.9, v.z + sz * 0.9), hl = world.groundAt(v.x - sx * 0.9, v.z - sz * 0.9);
    if ([hf, hb, hr, hl].every(Number.isFinite)) {
      const p = Math.atan2(hf - hb, 2.6), r = Math.atan2(hr - hl, 1.8);
      v.pitch += (clamp(p, -0.7, 0.7) - v.pitch) * Math.min(1, dt * 10);
      v.roll += (clamp(r, -0.6, 0.6) - v.roll) * Math.min(1, dt * 10);
    }
  }
  return ev;
}

function stepHeli(world, v, inp, dt, ev) {
  const S = VEH.heli;
  const piloted = !!inp.piloted;
  v.rotor = clamp(v.rotor + (piloted ? dt / 1.8 : -dt / 3), 0, 1);
  const lift = v.rotor > 0.75;
  const gy = groundUnder(world, v.x, v.z, v.y + 1.2, 1.6);
  const landed = gy > -Infinity && v.y <= gy + 0.05;
  if (piloted) v.yaw += angDiff(v.yaw, inp.aimYaw) * Math.min(1, dt * 2.6);
  const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
  let tvx = 0, tvz = 0, tvy = -9;
  if (lift) {
    tvx = fx * inp.thr * S.max + rx * inp.steer * S.max * 0.5;
    tvz = fz * inp.thr * S.max + rz * inp.steer * S.max * 0.5;
    tvy = (inp.up ? 11 : 0) - (inp.down ? 11 : 0);
    if (landed && !inp.up) { tvx = 0; tvz = 0; }
  }
  const k = 1 - Math.exp(-1.5 * dt);
  v.vx += (tvx - v.vx) * k; v.vz += (tvz - v.vz) * k;
  v.vy += (tvy - v.vy) * (lift ? 1 - Math.exp(-2.5 * dt) : 1 - Math.exp(-1.2 * dt));
  // déplacement horizontal avec collisions
  const nx = v.x + v.vx * dt, nz = v.z + v.vz * dt;
  if (blocked(world, nx, nz, S.r, v.y + 0.3, v.y + 2.6)) { ev.hit = Math.hypot(v.vx, v.vz); v.vx *= -0.3; v.vz *= -0.3; }
  else { v.x = nx; v.z = nz; }
  v.y += v.vy * dt;
  const g2 = groundUnder(world, v.x, v.z, v.y + 1.2, 1.6);
  if (g2 > -Infinity && v.y < g2) { if (v.vy < -8) ev.land = -v.vy; v.y = g2; v.vy = Math.max(0, v.vy); }
  // plafond (altitude max au-dessus du sol connu)
  if (v.y > S.ceil) { v.y = S.ceil; v.vy = Math.min(0, v.vy); }
  if (v.y < -400) v.y = -400;
  // inclinaison visuelle
  const fs = v.vx * fx + v.vz * fz, ss = v.vx * rx + v.vz * rz;
  v.pitch += (-fs / S.max * 0.28 - v.pitch) * Math.min(1, dt * 3);
  v.roll += (-ss / S.max * 0.35 - v.roll) * Math.min(1, dt * 3);
  v.spd = Math.hypot(v.vx, v.vz);
  return ev;
}

// position du siège du conducteur dans le monde
export function seatPos(v, out = {}) {
  const S = VEH[v.k], [sx, sy, sz] = S.seat;
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  out.x = v.x + sx * c + sz * s; out.z = v.z - sx * s + sz * c; out.y = v.y + sy;
  return out;
}
// point de sortie : à gauche du véhicule
export function exitPos(world, v) {
  const S = VEH[v.k];
  for (const side of [1, -1]) {
    const d = (S.r + 1.1) * side;
    const x = v.x - Math.cos(v.yaw) * d, z = v.z + Math.sin(v.yaw) * d;
    const g = world.groundAt(x, z);
    if (g > -Infinity && Math.abs(g - v.y) < 3 && !blocked(world, x, z, 0.5, g + 0.3, g + 1.8)) return { x, y: g + 0.05, z };
  }
  return { x: v.x, y: v.y + 2.2, z: v.z };
}
// hauteur de repos d'un véhicule sans conducteur (il retombe au sol / sur l'eau)
export function restY(world, v) {
  if (v.k === 'boat') { const w = waterSurface(world, v.x, v.z); if (w != null) return w + 0.02; }
  return groundUnder(world, v.x, v.z, v.y + 0.9, 1.2);
}

// ---------- Modèles ----------
const MAT = new Map();
const lam = (c, o = {}) => { const k = c + JSON.stringify(o); if (!MAT.has(k)) MAT.set(k, new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o })); return MAT.get(k); };
const box = (w, h, d, x, y, z, c, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(c, o)); m.position.set(x, y, z); m.castShadow = true; return m; };
const cyl = (r1, r2, h, x, y, z, c, seg = 10) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), lam(c)); m.position.set(x, y, z); m.castShadow = true; return m; };

function fromGLB(name, len) {
  const g = getModel(name); if (!g) return null;
  const s = g.scene.clone(true);
  s.traverse((o) => { if (o.isMesh) { const m = o.material; o.material = new THREE.MeshLambertMaterial({ color: m.color, map: m.map || null }); o.castShadow = true; } });
  const b = new THREE.Box3().setFromObject(s), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const k = len / Math.max(sz.x, sz.z);
  s.scale.setScalar(k);
  s.position.set(-c.x * k, -b.min.y * k, -c.z * k);
  const wrap = new THREE.Group(); wrap.add(s);
  if (sz.x > sz.z) wrap.rotation.y = Math.PI / 2; // on veut l'avant vers -Z
  else wrap.rotation.y = Math.PI;
  return wrap;
}

const CARS = ['suv', 'sedan', 'suv_luxury'];
function carModel(id) {
  const g = new THREE.Group();
  const real = fromGLB(CARS[(id | 0) % CARS.length], 4.3) || fromGLB('suv', 4.3);
  if (real) { g.add(real); return g; }
  g.add(box(2, 0.7, 4.2, 0, 0.75, 0, '#e8573c'), box(1.8, 0.7, 2.2, 0, 1.45, 0.3, '#2b2440'), box(1.84, 0.12, 2.3, 0, 1.85, 0.3, '#e8573c'));
  for (const [x, z] of [[-0.95, -1.3], [0.95, -1.3], [-0.95, 1.3], [0.95, 1.3]]) { const w = cyl(0.42, 0.42, 0.32, x, 0.42, z, '#222', 12); w.rotation.z = Math.PI / 2; g.add(w); }
  return g;
}
function boatModel() {
  const g = new THREE.Group();
  // coque : contour pointé vers l'avant (-Z), extrudé vers le bas
  const sh = new THREE.Shape();
  sh.moveTo(0, -2.6); sh.lineTo(0.95, -1.2); sh.lineTo(1.05, 1.6); sh.lineTo(-1.05, 1.6); sh.lineTo(-0.95, -1.2); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.75, bevelEnabled: false });
  geo.rotateX(Math.PI / 2); geo.translate(0, 0.55, 0);
  const hull = new THREE.Mesh(geo, lam('#f4f1ea')); hull.castShadow = true; g.add(hull);
  const stripe = new THREE.Mesh(geo.clone(), lam('#ff7a3c')); stripe.scale.set(1.03, 0.25, 1.02); stripe.position.y = 0.2; g.add(stripe);
  g.add(box(1.7, 0.08, 2.6, 0, 0.56, 0.15, '#c9a27a')); // pont
  g.add(box(0.9, 0.5, 0.5, 0, 0.8, -0.5, '#3b8fd9'), box(0.86, 0.4, 0.06, 0, 1.2, -0.72, '#9fe8ff', { transparent: true, opacity: 0.6 })); // console + pare-brise
  g.add(box(1.2, 0.35, 0.55, 0, 0.75, 0.95, '#3b8fd9')); // banquette
  g.add(box(0.36, 0.7, 0.36, 0, 0.65, 1.78, '#2b2440'), box(0.14, 0.5, 0.14, 0, 0.2, 1.8, '#2b2440')); // moteur hors-bord
  return g;
}
function heliModel() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), lam('#ffcf3d')); body.scale.set(1.15, 1, 1.7); body.position.set(0, 1.25, 0); body.castShadow = true; g.add(body);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), lam('#7fd8ff', { transparent: true, opacity: 0.65 }));
  glass.scale.set(1.0, 0.85, 1.1); glass.rotation.x = -Math.PI / 2.4; glass.position.set(0, 1.35, -0.75); g.add(glass);
  g.add(box(0.45, 0.45, 3.6, 0, 1.45, 2.9, '#ffcf3d'), box(0.12, 1.1, 0.7, 0, 2.0, 4.55, '#e85a8a'), box(1.4, 0.1, 0.5, 0, 1.55, 4.4, '#e85a8a'));
  g.add(box(2.2, 0.14, 0.14, 0, 0.12, -0.8, '#2b2440'), box(2.2, 0.14, 0.14, 0, 0.12, 0.8, '#2b2440'));
  for (const x of [-1.05, 1.05]) { g.add(box(0.12, 0.12, 2.6, x, 0.07, 0, '#2b2440')); }
  g.add(cyl(0.12, 0.12, 0.5, 0, 2.4, 0, '#2b2440', 8));
  const rotor = new THREE.Group(); rotor.position.set(0, 2.68, 0);
  for (let i = 0; i < 4; i++) { const b = box(0.32, 0.05, 4.4, 0, 0, 2.2, '#3a3352'); const p = new THREE.Group(); p.rotation.y = i * Math.PI / 2; p.add(b); rotor.add(p); }
  g.add(rotor);
  const tail = new THREE.Group(); tail.position.set(0.28, 2.05, 4.6);
  for (let i = 0; i < 2; i++) { const b = box(0.05, 1.1, 0.16, 0, 0, 0, '#3a3352'); b.rotation.x = i * Math.PI / 2; tail.add(b); }
  g.add(tail);
  g.userData.rotor = rotor; g.userData.tail = tail;
  return g;
}
export function makeVehicleMesh(k, id) {
  const inner = k === 'car' ? carModel(id) : k === 'boat' ? boatModel() : heliModel();
  const g = new THREE.Group(); g.add(inner);
  g.userData.inner = inner; g.userData.rotor = inner.userData.rotor; g.userData.tail = inner.userData.tail;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
// pose le maillage selon l'état (lacet, tangage, roulis)
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
export function poseVehicleMesh(m, v, dt, t) {
  m.position.set(v.x, v.y, v.z);
  _e.set(v.pitch, v.yaw, v.roll); m.quaternion.setFromEuler(_e);
  if (v.k === 'boat' && !v.air) m.position.y += Math.sin(t * 1.7 + v.id) * 0.05;
  if (m.userData.rotor) { const sp = (v.rotor || 0) * 26 * dt; m.userData.rotor.rotation.y += sp; m.userData.tail.rotation.x += sp * 1.4; }
}
