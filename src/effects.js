// Effets visuels : traçantes, étincelles, explosions, fumée, projectiles, rayons
import * as THREE from 'three';
import { RARITY } from './config.js';

export class Effects {
  constructor(scene, world) {
    this.scene = scene; this.world = world;
    this.tracers = []; this.flashes = []; this.booms = []; this.smokes = []; this.projs = []; this.rings = [];
    // particules
    this.maxP = 600;
    this.pGeo = new THREE.BufferGeometry();
    this.pPos = new Float32Array(this.maxP * 3); this.pCol = new Float32Array(this.maxP * 3);
    this.pGeo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    this.pGeo.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    this.pts = new THREE.Points(this.pGeo, new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.pts.frustumCulled = false; scene.add(this.pts);
    this.parts = []; for (let i = 0; i < this.maxP; i++) this.parts.push({ life: 0 });
    this.pi = 0;
    this.tracerMat = new THREE.LineBasicMaterial({ color: '#fff2c4', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
    this.smokeGeo = new THREE.IcosahedronGeometry(1, 1);
    this.smokeMat = new THREE.MeshLambertMaterial({ color: '#e9e1f5', transparent: true, opacity: 0.92, depthWrite: false, flatShading: true });
    this.beamGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 6, 1, true); this.beamGeo.rotateX(Math.PI / 2); this.beamGeo.translate(0, 0, -0.5);
  }
  spark(x, y, z, color = '#ffd28a', n = 8, speed = 6, life = 0.35, grav = 9) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const p = this.parts[this.pi]; this.pi = (this.pi + 1) % this.maxP;
      p.x = x; p.y = y; p.z = z;
      const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      p.vx = Math.cos(a) * Math.cos(b) * s; p.vy = Math.abs(Math.sin(b)) * s + 1; p.vz = Math.sin(a) * Math.cos(b) * s;
      p.life = life * (0.6 + Math.random() * 0.6); p.max = p.life; p.r = c.r; p.g = c.g; p.b = c.b; p.grav = grav;
    }
  }
  tracer(o, e, color, beam) {
    if (beam) {
      const m = new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      const d = Math.hypot(e[0] - o[0], e[1] - o[1], e[2] - o[2]);
      m.position.set(o[0], o[1], o[2]); m.lookAt(e[0], e[1], e[2]); m.scale.set(1.4, 1.4, d);
      this.scene.add(m); this.tracers.push({ obj: m, life: 0.06, max: 0.06 });
      return;
    }
    const g = new THREE.BufferGeometry();
    // traçante courte qui avance
    g.setAttribute('position', new THREE.Float32BufferAttribute([o[0], o[1], o[2], e[0], e[1], e[2]], 3));
    const mat = this.tracerMat.clone(); if (color) mat.color.set(color);
    const l = new THREE.Line(g, mat); l.frustumCulled = false;
    this.scene.add(l); this.tracers.push({ obj: l, life: 0.09, max: 0.09 });
  }
  boom(x, y, z, kind) {
    if (kind === 'brume') { this.smoke(x, y, z); return; }
    const col = kind === 'onde' ? '#ffd86a' : '#c58bff';
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set(x, y, z); this.scene.add(m);
    this.booms.push({ obj: m, life: 0.5, max: 0.5, r: kind === 'onde' ? 5 : 5.5 });
    this.spark(x, y, z, col, 40, 14, 0.7, 6);
    this.spark(x, y, z, '#ffffff', 20, 8, 0.4, 3);
  }
  ring(x, y, z, color, maxR, life = 1.2) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = Math.PI / 2; m.position.set(x, y, z); this.scene.add(m);
    this.rings.push({ obj: m, life, max: life, r: maxR });
  }
  smoke(x, y, z) {
    const g = new THREE.Group();
    for (let i = 0; i < 16; i++) {
      const s = new THREE.Mesh(this.smokeGeo, this.smokeMat);
      s.position.set((Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6);
      s.userData.s = 1.6 + Math.random() * 1.6; s.scale.setScalar(0.1);
      g.add(s);
    }
    g.position.set(x, y, z); this.scene.add(g);
    this.smokes.push({ obj: g, life: 12, max: 12 });
  }
  // projectile visuel (simulé localement)
  proj(o, v, kind, owner, onHit) {
    let mesh;
    if (kind === 'orage') {
      mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), new THREE.MeshBasicMaterial({ color: '#d59bff' }));
    } else {
      mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), new THREE.MeshLambertMaterial({ color: kind === 'onde' ? '#ffcf5a' : '#c9d3e6' }));
    }
    mesh.position.set(o[0], o[1], o[2]); this.scene.add(mesh);
    this.projs.push({ mesh, x: o[0], y: o[1], z: o[2], vx: v[0], vy: v[1], vz: v[2], kind, owner, onHit, t: 0, fuse: kind === 'orage' ? 6 : 2.2, grav: kind === 'orage' ? 6 : 16 });
  }
  update(dt) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i]; t.life -= dt;
      t.obj.material.opacity = Math.max(0, t.life / t.max) * 0.9;
      if (t.life <= 0) { this.scene.remove(t.obj); t.obj.geometry !== this.beamGeo && t.obj.geometry.dispose(); t.obj.material.dispose(); this.tracers.splice(i, 1); }
    }
    for (let i = this.booms.length - 1; i >= 0; i--) {
      const b = this.booms[i]; b.life -= dt; const k = 1 - b.life / b.max;
      b.obj.scale.setScalar(0.5 + k * b.r); b.obj.material.opacity = (1 - k) * 0.8;
      if (b.life <= 0) { this.scene.remove(b.obj); b.obj.geometry.dispose(); b.obj.material.dispose(); this.booms.splice(i, 1); }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const b = this.rings[i]; b.life -= dt; const k = 1 - b.life / b.max;
      b.obj.scale.setScalar(1 + k * b.r); b.obj.material.opacity = (1 - k);
      if (b.life <= 0) { this.scene.remove(b.obj); b.obj.geometry.dispose(); b.obj.material.dispose(); this.rings.splice(i, 1); }
    }
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i]; s.life -= dt; const age = s.max - s.life;
      for (const c of s.obj.children) { const tgt = c.userData.s * (s.life < 2 ? s.life / 2 : 1); c.scale.setScalar(c.scale.x + (tgt - c.scale.x) * Math.min(1, dt * 3)); c.position.y += dt * 0.15; }
      if (age < 0.1) this.spark(s.obj.position.x, s.obj.position.y, s.obj.position.z, '#ffffff', 10, 4, 0.5, 1);
      if (s.life <= 0) { this.scene.remove(s.obj); this.smokes.splice(i, 1); }
    }
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i]; p.t += dt;
      p.vy -= p.grav * dt;
      const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
      const dx = nx - p.x, dy = ny - p.y, dz = nz - p.z, d = Math.hypot(dx, dy, dz) || 1e-6;
      const hitT = this.world.raycast(p.x, p.y, p.z, dx / d, dy / d, dz / d, d);
      let hit = false;
      if (hitT < d) {
        if (p.kind === 'orage') { p.x += dx / d * hitT; p.y += dy / d * hitT; p.z += dz / d * hitT; hit = true; }
        else { // rebond
          p.vx *= -0.35; p.vz *= -0.35; p.vy = Math.abs(p.vy) * 0.35;
          if (this.world.groundAt(nx, nz) > ny - 0.2) { p.vx *= -1; p.vz *= -1; }
        }
      } else { p.x = nx; p.y = ny; p.z = nz; }
      if (p.kind === 'orage' && p.onHit && p.onHit.check && p.onHit.check(p)) hit = true;
      if (p.kind === 'orage' && Math.random() < 0.6) this.spark(p.x, p.y, p.z, '#d59bff', 1, 1, 0.3, 0);
      p.mesh.position.set(p.x, p.y, p.z); p.mesh.rotation.x += dt * 5;
      if (hit || p.t > p.fuse || p.y < -120) {
        this.scene.remove(p.mesh); p.mesh.geometry.dispose();
        this.projs.splice(i, 1);
        if (p.onHit && p.y > -120) p.onHit.done(p);
      }
    }
    // particules
    let n = 0;
    for (const p of this.parts) {
      if (p.life <= 0) continue;
      p.life -= dt; if (p.life <= 0) continue;
      p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = p.life / p.max;
      this.pPos[n * 3] = p.x; this.pPos[n * 3 + 1] = p.y; this.pPos[n * 3 + 2] = p.z;
      this.pCol[n * 3] = p.r * k; this.pCol[n * 3 + 1] = p.g * k; this.pCol[n * 3 + 2] = p.b * k;
      n++;
    }
    this.pGeo.setDrawRange(0, n);
    this.pGeo.attributes.position.needsUpdate = true; this.pGeo.attributes.color.needsUpdate = true;
  }
  dispose() {
    for (const t of this.tracers) this.scene.remove(t.obj);
    for (const t of this.smokes) this.scene.remove(t.obj);
    for (const t of this.projs) this.scene.remove(t.mesh);
    this.scene.remove(this.pts);
  }
}
export const rarityColor = (r) => RARITY[r || 0].color;
