// Physique partagée joueurs / bots
import { P, GRAPPLE } from './config.js';
import { rampTop } from './world.js';

export function makeBody(x = 0, y = 0, z = 0) {
  return { x, y, z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, onGround: false, crouch: false, slide: 0, mode: 'walk', h: P.height, r: P.radius, gp: null, gt: 0, airT: 0, updraft: false };
}

function groundHeight(world, x, z, maxY, r) {
  let g = world.groundAt(x, z);
  const cols = world.query(x, z, r + 0.1);
  const rr = r * 0.85;
  for (const c of cols) {
    const o = world.hexes[c.hex].offsetY;
    if (c.type === 'ramp') { const tp = rampTop(c, x, z, rr * 0.5); if (tp != null && tp + o <= maxY && tp + o > g) g = tp + o; continue; }
    const top = c.maxY + o;
    if (top > maxY || top <= g) continue;
    if (c.type === 'box') {
      const cx = Math.max(c.minX, Math.min(x, c.maxX)), cz = Math.max(c.minZ, Math.min(z, c.maxZ));
      if ((x - cx) ** 2 + (z - cz) ** 2 < rr * rr) g = top;
    } else if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + rr) ** 2) g = top;
  }
  return g;
}
function ceilingHeight(world, x, z, fromY, r) {
  let ceil = Infinity;
  const cols = world.query(x, z, r + 0.1);
  const rr = r * 0.85;
  for (const c of cols) {
    if (c.type === 'ramp') continue;
    const o = world.hexes[c.hex].offsetY;
    const bot = c.minY + o;
    if (bot < fromY || bot >= ceil) continue;
    if (c.type === 'box') {
      const cx = Math.max(c.minX, Math.min(x, c.maxX)), cz = Math.max(c.minZ, Math.min(z, c.maxZ));
      if ((x - cx) ** 2 + (z - cz) ** 2 < rr * rr) ceil = bot;
    } else if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + rr) ** 2) ceil = bot;
  }
  return ceil;
}
function pushOut(world, s) {
  const r = s.r;
  const cols = world.query(s.x, s.z, r + 0.2);
  for (const c of cols) {
    const o = world.hexes[c.hex].offsetY;
    if (c.type === 'ramp') { // flancs de la rampe : on bute dessus seulement là où la pente est trop haute pour monter
      const tp = rampTop(c, s.x, s.z, r * 0.6);
      if (tp == null || tp + o <= s.y + P.step || c.minY + o >= s.y + s.h || rampTop(c, s.x, s.z) != null) continue;
      const dx = s.x - c.x, dz = s.z - c.z, v = dx * c.fz - dz * c.fx, u = dx * c.fx + dz * c.fz;
      const pv = c.hw + r * 0.6 - Math.abs(v), pu = c.hl + r * 0.6 - Math.abs(u);
      let nx, nz, pen;
      if (pv < pu) { const sg = Math.sign(v) || 1; nx = c.fz * sg; nz = -c.fx * sg; pen = pv; } else { const sg = Math.sign(u) || 1; nx = c.fx * sg; nz = c.fz * sg; pen = pu; }
      s.x += nx * pen; s.z += nz * pen;
      const vn = s.vx * nx + s.vz * nz; if (vn < 0) { s.vx -= vn * nx; s.vz -= vn * nz; }
      continue;
    }
    const minY = c.minY + o, maxY = c.maxY + o;
    if (maxY <= s.y + P.step || minY >= s.y + s.h) continue;
    let nx, nz, pen;
    if (c.type === 'box') {
      const cx = Math.max(c.minX, Math.min(s.x, c.maxX)), cz = Math.max(c.minZ, Math.min(s.z, c.maxZ));
      const dx = s.x - cx, dz = s.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; pen = r - d; }
      else {
        const pl = s.x - c.minX, pr = c.maxX - s.x, pb = s.z - c.minZ, pf = c.maxZ - s.z;
        const m = Math.min(pl, pr, pb, pf);
        if (m === pl) { nx = -1; nz = 0; pen = pl + r; } else if (m === pr) { nx = 1; nz = 0; pen = pr + r; }
        else if (m === pb) { nx = 0; nz = -1; pen = pb + r; } else { nx = 0; nz = 1; pen = pf + r; }
      }
    } else {
      const dx = s.x - c.x, dz = s.z - c.z, d2 = dx * dx + dz * dz, rr = r + c.r;
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 1e-4; nx = dx / d; nz = dz / d; pen = rr - d;
    }
    s.x += nx * pen; s.z += nz * pen;
    const vn = s.vx * nx + s.vz * nz;
    if (vn < 0) { s.vx -= vn * nx; s.vz -= vn * nz; }
  }
}
export function canStand(world, s) {
  return ceilingHeight(world, s.x, s.z, s.y + 0.3, s.r) >= s.y + P.height;
}

function integrate(world, s, dt, ev) {
  const sp = Math.hypot(s.vx, s.vy, s.vz);
  const n = Math.min(8, Math.max(1, Math.ceil(sp * dt / 0.3)));
  const h = dt / n;
  const wasGround = s.onGround;
  let grounded = false;
  for (let i = 0; i < n; i++) {
    s.x += s.vx * h; s.z += s.vz * h;
    pushOut(world, s);
    s.y += s.vy * h;
    const gy = groundHeight(world, s.x, s.z, s.y + P.step, s.r);
    if (s.y <= gy) { s.y = gy; if (s.vy < 0) s.vy = 0; grounded = true; }
    else if (wasGround && s.vy <= 0.01 && s.y - gy < 0.5) { s.y = gy; s.vy = 0; grounded = true; }
    const ceil = ceilingHeight(world, s.x, s.z, s.y + s.h * 0.5, s.r);
    if (s.y + s.h > ceil) { s.y = ceil - s.h; if (s.vy > 0) s.vy = 0; }
  }
  if (grounded && !wasGround) { ev.land = s.airT; }
  s.onGround = grounded;
  s.airT = grounded ? 0 : s.airT + dt;
}

// inp : {mx, mz, sprint, crouch, jump, jumpHeld, speedMul}
export function stepBody(world, s, inp, dt) {
  const ev = {};
  const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw);
  let wx = -sy * inp.mz + cy * inp.mx, wz = -cy * inp.mz - sy * inp.mx;
  let wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; wl = 1; }

  if (s.mode === 'echo') {
    const k = 1 - Math.exp(-6 * dt);
    s.vx += (wx * 10 - s.vx) * k; s.vz += (wz * 10 - s.vz) * k;
    const ty = inp.jumpHeld ? 7 : inp.crouch ? -7 : 0;
    s.vy += (ty - s.vy) * k;
    s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt;
    const g = world.groundAt(s.x, s.z);
    if (g > -1e9) { if (s.y < g + 0.3) s.y = g + 0.3; if (s.y > g + 30) s.y = g + 30; }
    else if (s.y < -40) s.y = -40;
    s.onGround = false; s.h = P.height;
    return ev;
  }

  if (s.mode === 'grapple' && s.gp) {
    s.gt += dt;
    const dx = s.gp.x - s.x, dy = s.gp.y - (s.y + 1), dz = s.gp.z - s.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 2.2 || s.gt > GRAPPLE.maxTime || (inp.jump && s.gt > 0.15)) {
      s.mode = 'walk'; s.gp = null; ev.grappleEnd = true;
      if (inp.jump) s.vy = Math.max(s.vy, 0) + 5;
      else s.vy = Math.min(s.vy, 6);
    } else {
      const k = Math.min(1, 9 * dt);
      s.vx += (dx / d * GRAPPLE.speed - s.vx) * k;
      s.vy += (dy / d * GRAPPLE.speed + 2 - s.vy) * k;
      s.vz += (dz / d * GRAPPLE.speed - s.vz) * k;
    }
    s.h = P.height; s.crouch = false;
    integrate(world, s, dt, ev);
    return ev;
  }

  const up = world.updraftAt(s.x, s.z, s.y);
  if (up && s.mode !== 'fall') { s.mode = 'glide'; s.updraft = true; }
  else s.updraft = false;

  if (s.mode === 'fall' || s.mode === 'glide') {
    const fwdX = -sy, fwdZ = -cy;
    if (s.mode === 'fall') {
      s.vy = Math.max(s.vy - 30 * dt, -42);
      const k = 1 - Math.exp(-2.5 * dt);
      s.vx += (wx * 20 - s.vx) * k; s.vz += (wz * 20 - s.vz) * k;
      const g = world.groundAt(s.x, s.z);
      if ((g > -1e9 && s.y - g < 55) || (g < -1e9 && s.y < 60) || (inp.jump && s.airT > 0.4)) { s.mode = 'glide'; ev.glide = true; }
    } else {
      const k = 1 - Math.exp(-2 * dt);
      const target = s.updraft ? 17 : -4.5;
      s.vy += (target - s.vy) * (s.updraft ? Math.min(1, 3 * dt) : Math.min(1, 2.5 * dt));
      s.vx += (wx * 13 + fwdX * 3 - s.vx) * k; s.vz += (wz * 13 + fwdZ * 3 - s.vz) * k;
      if (inp.crouch && !s.updraft) s.vy = Math.max(s.vy - 25 * dt, -16);
    }
    s.h = P.height; s.crouch = false;
    integrate(world, s, dt, ev);
    if (s.onGround) { s.mode = 'walk'; ev.landGlide = true; }
    return ev;
  }

  // --- marche / course / glissade ---
  const hs = Math.hypot(s.vx, s.vz);
  if (inp.crouch && !s.crouch && s.onGround && hs > 6.5 && s.slide <= 0) {
    s.slide = P.slideTime;
    const f = Math.max(P.slideBoost, hs) / hs; s.vx *= f; s.vz *= f; ev.slide = true;
  }
  if (inp.crouch) s.crouch = true;
  else if (s.crouch && canStand(world, s)) s.crouch = false;
  if (!s.crouch) s.slide = 0;
  s.h = s.crouch ? P.crouchHeight : P.height;

  let speed = s.crouch ? P.crouch : (inp.sprint && inp.mz > 0.2 ? P.sprint : P.walk);
  speed *= (inp.speedMul || 1) * (world.spdK || 1); // anomalie « Adrénaline »
  if (s.onGround && world.waterDepth(s.x, s.z, s.y) > 0.35) speed *= 0.72; // on patauge
  if (s.slide > 0) {
    s.slide -= dt;
    const fr = Math.exp(-1.1 * dt); s.vx *= fr; s.vz *= fr;
    s.vx += wx * 3 * dt; s.vz += wz * 3 * dt;
    if (Math.hypot(s.vx, s.vz) < 4) s.slide = 0;
  } else if (s.onGround) {
    // sur la glace : on glisse (adhérence très faible)
    const k = 1 - Math.exp(-(world.iceN && world.slick(s.x, s.z) ? 2.4 : 14) * dt);
    s.vx += (wx * speed - s.vx) * k; s.vz += (wz * speed - s.vz) * k;
  } else if (wl > 0.1) {
    const k = 1 - Math.exp(-2.2 * dt);
    const tx = wx * Math.max(speed, hs), tz = wz * Math.max(speed, hs);
    s.vx += (tx - s.vx) * k; s.vz += (tz - s.vz) * k;
  }
  if (inp.jump && s.onGround) {
    s.vy = P.jump; s.onGround = false; ev.jump = true;
    if (s.crouch && canStand(world, s)) { s.crouch = false; s.h = P.height; }
    s.slide = 0;
  }
  s.vy -= P.gravity * (world.gravK || 1) * dt; if (s.vy < -55) s.vy = -55;
  integrate(world, s, dt, ev);
  return ev;
}

export function startGrapple(s, point) {
  s.mode = 'grapple'; s.gp = point; s.gt = 0; s.onGround = false; s.slide = 0;
}
