// Bac à sable créatif : poser des murs, plateformes, rampes, tremplins et portes de course,
// chronométrer un tour de circuit et partager un circuit avec un code.
import * as THREE from 'three';
import { PIECES, PIECE_KEYS, PIECE_MAX } from './world.js';

const QT = Math.PI / 2;
const COL = { wall: '#a594ff', floor: '#62d4ff', ramp: '#ffcf3d', gate: '#ff7ae0' };
const v = new THREE.Vector3();

// rotation d'un vecteur (x, z) d'un nombre de quarts de tour (même sens que le lacet du joueur)
function rotQ(x, z, q) { for (let i = 0; i < (q & 3); i++) { const t = x; x = z; z = -t; } return [x, z]; }
function fmtMs(ms) { const s = ms / 1000, m = Math.floor(s / 60); return (m ? m + ':' + String(Math.floor(s % 60)).padStart(2, '0') : Math.floor(s)) + ',' + String(Math.floor(ms % 1000 / 100)); }
export { fmtMs };

export class Builder {
  constructor(game) {
    this.g = game;
    this.meshes = new Map();
    this.tool = null; this.rot = 0; this.ghost = null; this.ghostK = null; this.place = null;
    this.race = null; this.prev = null; this.best = null;
    this.mats = {};
    for (const k in COL) this.mats[k] = new THREE.MeshLambertMaterial({ color: COL[k], flatShading: true });
    this.edgeMat = new THREE.LineBasicMaterial({ color: '#1a0f3a', transparent: true, opacity: 0.55 });
    this.ghostMat = new THREE.MeshBasicMaterial({ color: '#7af0ff', transparent: true, opacity: 0.42, depthWrite: false });
    this.curtainMat = new THREE.MeshBasicMaterial({ color: '#7af0ff', transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.geos = {};
  }
  // ---------- géométries ----------
  geo(k) {
    if (this.geos[k]) return this.geos[k];
    const P = PIECES[k];
    let g;
    if (k === 'wall' || k === 'floor') g = new THREE.BoxGeometry(P.w, P.h, P.d).translate(0, P.h / 2, 0);
    else if (k === 'ramp') {
      // coin : bas à l'arrière (+Z), haut à l'avant (-Z)
      const s = new THREE.Shape(); s.moveTo(P.d / 2, 0); s.lineTo(-P.d / 2, 0); s.lineTo(-P.d / 2, P.h); s.closePath();
      g = new THREE.ExtrudeGeometry(s, { depth: P.w, bevelEnabled: false }); g.rotateY(-QT); g.translate(P.w / 2, 0, 0);
    } else if (k === 'boost') g = new THREE.PlaneGeometry(P.w, P.d).rotateX(-QT).translate(0, 0.06, 0);
    else g = null;
    this.geos[k] = g;
    return g;
  }
  bannerTex(n, start) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 32;
    const x = c.getContext('2d');
    for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#14102a' : '#ffffff'; x.fillRect(i * 8, j * 8, 8, 8); }
    x.fillStyle = start ? '#ffcf3d' : '#ff7ae0'; x.fillRect(78, 2, 100, 28);
    x.fillStyle = '#14102a'; x.font = '700 20px Fredoka, system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(start ? 'DÉPART' : 'CP ' + n, 128, 17);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  makeMesh(p, ghost) {
    const P = PIECES[p.k], grp = new THREE.Group(), mat = ghost ? this.ghostMat : this.mats[p.k], own = grp.userData.own = [];
    const edgesOf = (geo) => { this.edges = this.edges || new Map(); if (!this.edges.has(geo)) this.edges.set(geo, new THREE.EdgesGeometry(geo, 30)); return this.edges.get(geo); };
    const add = (geo, m, edges) => { const o = new THREE.Mesh(geo, m); o.castShadow = !ghost; o.receiveShadow = !ghost; grp.add(o); if (edges && !ghost) grp.add(new THREE.LineSegments(edgesOf(geo), this.edgeMat)); return o; };
    if (p.k === 'boost') add(this.geo('boost'), ghost ? this.ghostMat : this.g.padMat, false).renderOrder = 2;
    else if (p.k === 'gate') {
      const pil = this.pil || (this.pil = new THREE.CylinderGeometry(0.35, 0.42, P.h, 8).translate(0, P.h / 2, 0));
      for (const s of [-1, 1]) { const o = add(pil, mat, !ghost); o.position.x = s * (P.w / 2 - 0.3); }
      const bg = this.bannerGeo || (this.bannerGeo = new THREE.BoxGeometry(P.w, 0.9, 0.3).translate(0, P.h - 0.45, 0));
      let bm = this.ghostMat;
      if (!ghost) { const tex = this.bannerTex(p.n, this.isStart(p)); bm = new THREE.MeshBasicMaterial({ map: tex }); own.push(tex, bm); }
      add(bg, bm, !ghost);
      if (!ghost) {
        const cg = this.curtGeo || (this.curtGeo = new THREE.PlaneGeometry(P.w - 0.8, P.h - 1.1).translate(0, (P.h - 1.1) / 2, 0));
        const cm = this.curtainMat.clone(); own.push(cm);
        const cur = new THREE.Mesh(cg, cm); cur.renderOrder = 3; grp.add(cur); grp.userData.curtain = cur;
      }
    } else add(this.geo(p.k), mat, true);
    grp.position.set(p.x, p.y, p.z); grp.rotation.y = (p.r & 3) * QT;
    return grp;
  }
  isStart(p) { const G = this.gates(); return G.length > 0 && G[0].id === p.id; }
  gates() { return [...this.g.world.pieces.values()].filter((p) => p.k === 'gate').sort((a, b) => a.n - b.n); }
  // ---------- réseau ----------
  add(list) {
    let gates = false;
    for (const p of list) {
      this.g.world.addPiece(p);
      if (this.meshes.has(p.id)) continue;
      const m = this.makeMesh(p, false); this.g.scene.add(m); this.meshes.set(p.id, m);
      if (p.k === 'gate') gates = true;
    }
    if (gates) this.refreshGates();
  }
  remove(ids) {
    let gates = false;
    for (const id of ids) {
      const p = this.g.world.pieces.get(id); if (p && p.k === 'gate') gates = true;
      this.g.world.removePiece(id);
      const m = this.meshes.get(id); if (!m) continue;
      this.g.scene.remove(m); this.disposeMesh(m); this.meshes.delete(id);
    }
    if (gates) { this.refreshGates(); if (this.race) { this.race = null; this.g.ui.notify('Circuit modifié : chrono annulé', 'small', 2); } }
  }
  // la porte de départ change si on en supprime une : on redessine les bandeaux
  refreshGates() {
    for (const p of this.gates()) {
      const m = this.meshes.get(p.id); if (!m) continue;
      this.g.scene.remove(m); this.disposeMesh(m);
      const n = this.makeMesh(p, false); this.g.scene.add(n); this.meshes.set(p.id, n);
    }
  }
  disposeMesh(m) { for (const r of m.userData.own || []) r.dispose(); }
  // ---------- outil de construction ----------
  setTool(k) {
    this.tool = PIECES[k] ? k : null;
    if (this.ghost) { this.g.scene.remove(this.ghost); this.ghost = null; this.ghostK = null; }
    this.g.ui.buildHint(this.tool ? PIECES[this.tool] : null, this.g);
  }
  // point visé et position accrochée à la grille (1 m, quart de tour)
  aim() {
    const g = this.g, W = g.world, cam = g.camera.position, f = g.forward(v);
    let d = W.raycast(cam.x, cam.y, cam.z, f.x, f.y, f.z, 14);
    if (!(d < 14)) d = 7;
    const hx = cam.x + f.x * d, hy = cam.y + f.y * d, hz = cam.z + f.z * d;
    // pièce touchée (pour empiler ou supprimer)
    let hit = null, best = 1e9;
    for (const p of W.pieces.values()) {
      const b = W.pieceBox(p), e = 0.35;
      if (hx < b.minX - e || hx > b.maxX + e || hz < b.minZ - e || hz > b.maxZ + e || hy < b.minY - e || hy > b.maxY + e) continue;
      const dd = Math.hypot(hx - p.x, hz - p.z); if (dd < best) { best = dd; hit = p; }
    }
    return { hx, hy, hz, d, hit };
  }
  computePlace() {
    const g = this.g, W = g.world, k = this.tool, P = PIECES[k], a = this.aim();
    const r = (Math.round(g.yaw / QT) + this.rot) & 3;
    const x = Math.round(a.hx), z = Math.round(a.hz);
    const odd = (r & 1) === 1, hw = (odd ? P.d : P.w) / 2, hd = (odd ? P.w : P.d) / 2;
    let y;
    if (a.hit) { const b = W.pieceBox(a.hit); y = a.hy < b.maxY - 0.25 && k !== 'floor' ? b.minY : b.maxY; }
    else {
      const gr = W.groundAt(a.hx, a.hz);
      if (a.hy > gr + 0.4) y = Math.round(a.hy * 4) / 4;
      else { y = Infinity; for (const [cx, cz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0]]) y = Math.min(y, W.groundAt(x + cx, z + cz)); }
    }
    const b = g.body, inside = b.x > x - hw - 0.3 && b.x < x + hw + 0.3 && b.z > z - hd - 0.3 && b.z < z + hd + 0.3 && b.y < y + P.h && b.y + 1.8 > y;
    const ok = Number.isFinite(y) && !(inside && (k === 'wall' || k === 'gate')) && W.pieces.size < PIECE_MAX && !!W.hexAt(x, z);
    return { k, x, y: Math.round(y * 100) / 100, z, r, ok, hit: a.hit };
  }
  update(dt, t, I, uiBlock) {
    const g = this.g;
    // course : passage des portes
    this.updateRace(t);
    if (!this.tool) return;
    if (g.meA.st !== 'alive' || g.veh) { this.setTool(null); return; }
    if (uiBlock) { if (this.ghost) this.ghost.visible = false; return; }
    if (I.hit('reload')) { this.rot = (this.rot + 1) & 3; g.audio.play('ui'); }
    const pl = this.place = this.computePlace();
    if (this.ghostK !== pl.k) { if (this.ghost) g.scene.remove(this.ghost); this.ghost = this.makeMesh({ k: pl.k, x: 0, y: 0, z: 0, r: 0, n: 0 }, true); this.ghostK = pl.k; g.scene.add(this.ghost); }
    this.ghost.visible = true; this.ghost.position.set(pl.x, pl.y + 0.02, pl.z); this.ghost.rotation.y = pl.r * QT;
    this.ghostMat.color.set(pl.ok ? '#7af0ff' : '#ff5a6a');
    if (I.hit('fire')) {
      if (pl.ok) { g.net.send({ t: 'build', k: pl.k, x: pl.x, y: pl.y, z: pl.z, r: pl.r }); g.audio.play('pickup'); }
      else g.audio.play('dry');
    }
    if (I.hit('ads')) {
      if (pl.hit) { g.net.send({ t: 'unbuild', id: pl.hit.id }); g.audio.play('ui'); }
    }
  }
  // ---------- course ----------
  racerPos() { const g = this.g; return g.veh ? { x: g.veh.x, y: g.veh.y, z: g.veh.z } : { x: g.body.x, y: g.body.y, z: g.body.z }; }
  crossed(p, a, b) {
    const yaw = (p.r & 3) * QT, fx = -Math.sin(yaw), fz = -Math.cos(yaw), P = PIECES.gate;
    const ua = (a.x - p.x) * fx + (a.z - p.z) * fz, ub = (b.x - p.x) * fx + (b.z - p.z) * fz;
    if ((ua > 0) === (ub > 0)) return false;
    const k = ua / (ua - ub), x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, y = a.y + (b.y - a.y) * k;
    const vv = (x - p.x) * fz - (z - p.z) * fx;
    return Math.abs(vv) < P.w / 2 - 0.2 && y > p.y - 2 && y < p.y + P.h + 1;
  }
  updateRace(t) {
    const g = this.g, now = performance.now();
    const cur = this.racerPos(), prev = this.prev; this.prev = cur;
    const G = this.gates();
    for (const p of G) { const m = this.meshes.get(p.id), c = m && m.userData.curtain; if (c) c.material.opacity = this.race ? (p === G[this.race.next] ? 0.22 + 0.12 * Math.sin(now / 150) : 0.03) : (p === G[0] ? 0.12 : 0.03); }
    if (!prev || !G.length || g.meA.st !== 'alive' || Math.hypot(cur.x - prev.x, cur.z - prev.z) > 15) { this.raceHud(); return; }
    const R = this.race;
    if (!R) {
      if (this.crossed(G[0], prev, cur)) { this.race = { t0: now, next: G.length > 1 ? 1 : 0, n: G.length }; g.audio.play('boost'); g.ui.banner('🏁 C\'EST PARTI !', G.length > 1 ? `${G.length - 1} porte${G.length > 2 ? 's' : ''} puis retour au départ` : 'Un tour, retour au départ', 'round'); }
    } else {
      if (now - R.t0 > 600000) { this.race = null; }
      else {
        const nx = G[R.next];
        if (nx && this.crossed(nx, prev, cur) && (R.next !== 0 || now - R.t0 > 1500)) {
          if (R.next === 0) { // ligne d'arrivée
            const ms = Math.round(now - R.t0);
            g.net.send({ t: 'race', ms });
            this.last = ms; this.race = null; g.audio.play('win');
            // l'arrivée relance aussitôt un nouveau tour
            this.race = { t0: now, next: G.length > 1 ? 1 : 0, n: G.length };
          } else { R.next = R.next + 1 >= G.length ? 0 : R.next + 1; g.audio.play('ui'); g.ui.notify(`Porte ${G.indexOf(nx)}/${G.length - 1}`, 'small', 1); }
        }
      }
    }
    this.raceHud();
  }
  raceHud() {
    const R = this.race;
    this.g.ui.raceHud(R ? { t: performance.now() - R.t0, cp: R.next === 0 ? R.n - 1 : R.next - 1, n: R.n - 1, best: this.best, last: this.last } : null);
  }
  onFinish(m) {
    const g = this.g, a = g.actors.get(m.id), me = m.id === g.me;
    this.best = m.best;
    g.ui.feed(`🏁 <b>${a ? a.name.replace(/</g, '') : '?'}</b> : tour en <b>${fmtMs(m.ms)} s</b>${m.rec ? ' · <span style="color:var(--gold)">RECORD !</span>' : ''}`);
    if (me) g.ui.banner(m.rec ? 'NOUVEAU RECORD !' : 'TOUR BOUCLÉ', `${fmtMs(m.ms)} s · record ${fmtMs(m.best)} s (${m.bestN})`, m.rec ? 'win' : 'round');
  }
  // ---------- partage par code ----------
  // pièces encodées autour du joueur (position et orientation au quart de tour) : 8 octets par pièce
  exportCode() {
    const g = this.g, W = g.world, B = g.body, q = Math.round(g.yaw / QT) & 3;
    const list = [...W.pieces.values()]; if (!list.length) return '';
    const buf = new DataView(new ArrayBuffer(2 + list.length * 8)); buf.setUint16(0, list.length);
    list.forEach((p, i) => {
      const [dx, dz] = rotQ(p.x - B.x, p.z - B.z, (4 - q) & 3);
      const P = PIECES[p.k], odd = (p.r & 1) === 1, hw = (odd ? P.d : P.w) / 2, hd = (odd ? P.w : P.d) / 2;
      let gr = Infinity; for (const [cx, cz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0]]) gr = Math.min(gr, W.groundAt(p.x + cx, p.z + cz));
      const o = 2 + i * 8;
      buf.setUint8(o, (PIECE_KEYS.indexOf(p.k) << 2) | ((p.r - q) & 3));
      buf.setInt16(o + 1, Math.round(dx * 2)); buf.setInt16(o + 3, Math.round(dz * 2));
      buf.setInt16(o + 5, Math.round((p.y - gr) * 4)); buf.setUint8(o + 7, p.k === 'gate' ? Math.min(255, p.n | 0) : 0);
    });
    let s = ''; for (let i = 0; i < buf.byteLength; i++) s += String.fromCharCode(buf.getUint8(i));
    return 'EFC1-' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  importCode(code) {
    const g = this.g, W = g.world, B = g.body, q = Math.round(g.yaw / QT) & 3;
    const m = /EFC1-([A-Za-z0-9_-]+)/.exec(String(code || '').trim()); if (!m) return 0;
    let bin; try { bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')); } catch (e) { return 0; }
    const u8 = Uint8Array.from(bin, (c) => c.charCodeAt(0)), buf = new DataView(u8.buffer);
    if (u8.length < 2) return 0;
    const n = Math.min(buf.getUint16(0), Math.floor((u8.length - 2) / 8), 200), out = [];
    for (let i = 0; i < n; i++) {
      const o = 2 + i * 8, b0 = buf.getUint8(o), k = PIECE_KEYS[b0 >> 2]; if (!k) continue;
      const r = ((b0 & 3) + q) & 3, [dx, dz] = rotQ(buf.getInt16(o + 1) / 2, buf.getInt16(o + 3) / 2, q);
      const x = Math.round((B.x + dx) * 2) / 2, z = Math.round((B.z + dz) * 2) / 2, P = PIECES[k], odd = (r & 1) === 1, hw = (odd ? P.d : P.w) / 2, hd = (odd ? P.w : P.d) / 2;
      let gr = Infinity; for (const [cx, cz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0]]) gr = Math.min(gr, W.groundAt(x + cx, z + cz));
      if (!Number.isFinite(gr)) continue;
      out.push({ k, x, y: Math.round((gr + buf.getInt16(o + 5) / 4) * 100) / 100, z, r, n: buf.getUint8(o + 7) });
    }
    if (out.length) g.net.send({ t: 'buildN', l: out });
    return out.length;
  }
  dispose() {
    for (const m of this.meshes.values()) { this.g.scene.remove(m); this.disposeMesh(m); }
    this.meshes.clear();
    for (const k in this.geos) if (this.geos[k]) this.geos[k].dispose();
    for (const o of [this.pil, this.bannerGeo, this.curtGeo]) if (o) o.dispose();
    if (this.edges) for (const e of this.edges.values()) e.dispose();
    if (this.ghost) this.g.scene.remove(this.ghost);
    for (const k in this.mats) this.mats[k].dispose();
    this.edgeMat.dispose(); this.ghostMat.dispose(); this.curtainMat.dispose();
    this.g.ui.raceHud(null); this.g.ui.buildHint(null);
  }
}
