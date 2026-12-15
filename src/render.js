// Rendu : DA « Crépuscule prismatique » — low-poly, flat shading, ciel dégradé, mer de nuages
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HEX_R, RARITY, AMMO, ITEMS, BIOMES, MAPS } from './config.js';
import { hexCorners, hexNorm, INR } from './world.js';
import { RNG } from './util.js';
import { BldBatch, buildingMaterial } from './bldtex.js';
import { staticGeo, makeGunModel, makeCharAvatar, makeCrateModel, makeShipModel, makeGrenadeModel, makeGliderMount, hasModel } from './assets.js';

const _c = new THREE.Color();
export const SUN_DIR = new THREE.Vector3(-0.55, 0.32, -0.77).normalize();
export const FOG_COLOR = new THREE.Color('#c48aa8');
// couleur écrite en sRGB dans les shaders (convertie ensuite comme le reste)
const srgb = (hex) => new THREE.Color(hex).convertLinearToSRGB();

export function colorize(geo, color, shade = true) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  _c.set(color);
  const nor = g.attributes.normal;
  for (let i = 0; i < n; i++) {
    let k = 1;
    if (shade) { const ny = nor.getY(i); k = 0.82 + 0.25 * ny + 0.12 * (nor.getX(i) * SUN_DIR.x + nor.getZ(i) * SUN_DIR.z); }
    col[i * 3] = _c.r * k; col[i * 3 + 1] = _c.g * k; col[i * 3 + 2] = _c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// ---------- Ciel ----------
// M : ambiance de la carte (couleurs du dégradé, étoiles, aurores boréales)
export function createSky(M = MAPS.archipel) {
  const S = M.sky;
  const geo = new THREE.SphereGeometry(1500, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: SUN_DIR }, time: { value: 0 }, cTop: { value: srgb(S.top) }, cMid: { value: srgb(S.mid) }, cHor: { value: srgb(S.hor) }, cLow: { value: srgb(S.low) },
      cSun: { value: srgb(S.sun) }, stars: { value: S.stars }, aurora: { value: S.aurora } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 sunDir; uniform float time; uniform vec3 cTop, cMid, cHor, cLow, cSun; uniform float stars, aurora;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        float y = vDir.y;
        vec3 c = y > 0.0 ? mix(cHor, cMid, smoothstep(0.0, 0.28, y)) : mix(cHor, cLow, smoothstep(0.0, -0.25, y));
        c = mix(c, cTop, smoothstep(0.28, 0.95, y));
        float s = max(dot(vDir, sunDir), 0.0);
        c += cSun * (pow(s, 600.0) * 3.0 + pow(s, 12.0) * 0.45 + pow(s, 3.0) * 0.12);
        // étoiles au zénith
        vec2 g = floor(vDir.xz / (vDir.y + 1.2) * 260.0);
        float st = step(0.996, h(g)) * smoothstep(0.35, 0.8, y) * (0.6 + 0.4 * sin(time * 2.0 + h(g + 3.0) * 30.0));
        c += vec3(st) * stars;
        // aurores boréales : rideaux fins qui ondulent, stries verticales, vert en bas et violet en haut
        if (aurora > 0.0 && y > 0.04) {
          vec2 q = vDir.xz / (y + 0.3);
          vec3 ac = vec3(0.0);
          for (int i = 0; i < 3; i++) {
            float fi = float(i);
            float wave = sin(q.x * (0.55 + fi * 0.2) + time * (0.05 + fi * 0.02) + fi * 2.3) * 1.6 + vn(q * 0.9 + fi * 5.0 + time * 0.03) * 1.2;
            float d = abs(q.y - (fi - 1.0) * 1.6 - wave);
            float cur = exp(-d * d * 5.0);
            float rays = 0.45 + 0.55 * vn(vec2(q.x * 7.0 + fi * 13.0, time * 0.25));
            ac += mix(vec3(0.22, 1.0, 0.6), vec3(0.55, 0.42, 1.0), smoothstep(0.25, 0.7, y) * 0.8 + fi * 0.1) * cur * rays;
          }
          float k = smoothstep(0.06, 0.3, y) * (1.0 - smoothstep(0.7, 0.95, y));
          c += ac * k * aurora * 0.42;
        }
        gl_FragColor = linearToOutputTexel(vec4(sRGBTransferEOTF(vec4(c, 1.0)).rgb, 1.0));
      }`,
  });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = -10; m.frustumCulled = false;
  return m;
}

export function createClouds(quality, M = MAPS.archipel) {
  const geo = new THREE.PlaneGeometry(4000, 4000, 1, 1); geo.rotateX(-Math.PI / 2);
  const oct = quality === 'low' ? 2 : 4;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { time: { value: 0 }, camPos: { value: new THREE.Vector3() }, fogCol: { value: FOG_COLOR }, cLo: { value: srgb(M.clouds[0]) }, cHi: { value: srgb(M.clouds[1]) } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying vec3 vW; uniform float time; uniform vec3 camPos; uniform vec3 fogCol; uniform vec3 cLo, cHi;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x), mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<${oct};i++){ s+=n(p)*a; p*=2.07; a*=.5; } return s; }
      void main(){
        vec2 p = vW.xz * 0.006 + vec2(time*0.01, time*0.004);
        float f = fbm(p + fbm(p*0.7 + time*0.005));
        vec3 c = mix(cLo, cHi, smoothstep(0.3, 0.8, f));
        float d = length(vW.xz - camPos.xz);
        c = mix(c, fogCol, smoothstep(300.0, 1600.0, d));
        gl_FragColor = linearToOutputTexel(vec4(sRGBTransferEOTF(vec4(c, 1.0)).rgb, 0.97));
      }`,
  });
  const m = new THREE.Mesh(geo, mat); m.position.y = -75; m.renderOrder = -5;
  // (couleurs écrites en sRGB : converties en linéaire puis vers la sortie, juste à l'écran comme en post-traitement)
  return m;
}

// îles lointaines décoratives
export function createDistantIslands(seed, M = MAPS.archipel) {
  const g = new THREE.Group(); const rng = new RNG(seed ^ 0x77);
  const geos = [];
  for (let i = 0; i < 16; i++) {
    const a = rng.range(0, Math.PI * 2), d = rng.range(520, 900), s = rng.range(18, 60);
    const top = new THREE.CylinderGeometry(s, s * 0.9, s * 0.25, 7); top.translate(0, 0, 0);
    const bot = new THREE.ConeGeometry(s * 0.9, s * 1.6, 7); bot.rotateX(Math.PI); bot.translate(0, -s * 0.92, 0);
    const parts = [colorize(top, M.isles[0]), colorize(bot, M.isles[1])];
    const m = mergeGeometries(parts); m.translate(Math.cos(a) * d, rng.range(-30, 60), Math.sin(a) * d);
    geos.push(m);
  }
  const mesh = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshLambertMaterial({ vertexColors: true }));
  g.add(mesh);
  return g;
}

// ---------- Monde ----------
function pushTri(pos, col, a, b, c, color) {
  // assure une normale vers le haut
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const ny = uz * vx - ux * vz;
  if (ny < 0) { const t = b; b = c; c = t; }
  pos.push(...a, ...b, ...c);
  col.push(color.r, color.g, color.b, color.r, color.g, color.b, color.r, color.g, color.b);
}

export function buildWorldMeshes(world, quality) {
  const root = new THREE.Group();
  const n0 = quality === 'low' ? 14 : quality === 'med' ? 18 : quality === 'ultra' ? 26 : 22;
  const rockCol = new THREE.Color();
  const wet = new THREE.Color('#4a9a92'), sand = new THREE.Color('#e9d6a8');
  const snowC = new THREE.Color('#f2f4ff'), asphalt = new THREE.Color('#6f6a84'), walk = new THREE.Color('#bdb6cc'), parkC = new THREE.Color('#5fbf86'), lavaRim = new THREE.Color('#ff6a2a'), stripe = new THREE.Color('#f4f0ff');
  const iceC = new THREE.Color('#a8d8f2'), iceDeep = new THREE.Color('#6fb4e0'), springC = new THREE.Color('#8f9aa8'), strata = new THREE.Color('#7a3a2a'), saltLine = new THREE.Color('#c8bca8');
  const M = world.M || MAPS.archipel;
  for (const h of world.hexes) {
    const B = BIOMES[h.biome];
    const n = h.biome === 'ville' ? Math.round(n0 * 1.7) : n0;
    const grp = new THREE.Group();
    const pos = [], col = [];
    const corners = hexCorners(h.cx, h.cz);
    const P = (x, z) => [x, world.terrainH(x, z), z];
    const base = B.ground.map((c) => new THREE.Color(c));
    const edge = new THREE.Color(B.ground[0]).lerp(new THREE.Color('#ffffff'), 0.35);
    rockCol.set(B.rock);
    for (let k = 0; k < 6; k++) {
      const v1 = corners[k], v2 = corners[(k + 1) % 6];
      const pt = (i, j) => { const x = h.cx + (v1[0] - h.cx) * (i / n) + (v2[0] - v1[0]) * (j / n); const z = h.cz + (v1[1] - h.cz) * (i / n) + (v2[1] - v1[1]) * (j / n); return P(x, z); };
      for (let i = 0; i < n; i++) {
        for (let j = 0; j <= i; j++) {
          const tris = [[pt(i, j), pt(i + 1, j), pt(i + 1, j + 1)]];
          if (j < i) tris.push([pt(i, j), pt(i + 1, j + 1), pt(i, j + 1)]);
          for (const [a, b, c] of tris) {
            const cx = (a[0] + b[0] + c[0]) / 3, cz = (a[2] + b[2] + c[2]) / 3, cy = (a[1] + b[1] + c[1]) / 3;
            const nv = world.noise.n2(cx * 0.05, cz * 0.05);
            const bc = base[nv < -0.25 ? 1 : nv > 0.3 ? 2 : 0];
            _c.copy(bc);
            // pente
            const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
            let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; ny = Math.abs(ny / nl);
            if (ny < 0.82) _c.lerp(rockCol, Math.min(1, (0.82 - ny) * 4));
            _c.multiplyScalar(0.9 + 0.12 * Math.sin(cx * 12.9898 + cz * 78.233) + Math.max(-0.15, Math.min(0.1, (cy - 4) * 0.012)));
            if ((h.biome === 'montagne' || h.biome === 'pics') && cy > h.snowY - 1.5) _c.lerp(snowC, Math.min(1, (cy - h.snowY + 1.5) / 2.5) * (ny > 0.55 ? 1 : 0.55));
            else if (B.snowy && ny > 0.7) _c.lerp(snowC, 0.35 * (ny - 0.7) / 0.3);
            // falaises du canyon : strates de grès
            if (h.biome === 'canyon' && ny < 0.8) _c.lerp(strata, 0.25 + 0.2 * Math.sin(cy * 2.2 + world.noise.n2(cx * 0.1, cz * 0.1) * 2));
            // dunes : rides de sable
            if (h.biome === 'dunes') _c.multiplyScalar(0.96 + 0.06 * Math.sin((cx * 0.8 + cz * 0.55) * 1.4 + world.noise.n2(cx * 0.2, cz * 0.2) * 3));
            // croûte de sel : polygones craquelés
            if (h.biome === 'salines' && Math.abs(world.noise.n2(cx * 0.22, cz * 0.22)) < 0.05) _c.lerp(saltLine, 0.6);
            if (h.biome === 'ville' && hexNorm(cx - h.cx, cz - h.cz) < 0.84) {
              // rues, trottoirs autour des immeubles, parcs
              let k = 0;
              for (const st of world.sites[h.i]) { const dx = Math.abs(cx - st.x) - st.w / 2, dz = Math.abs(cz - st.z) - st.d / 2; if (dx < 2.6 && dz < 2.6) { k = 1; break; } }
              let pk = false; for (const q of h.parks || []) if (Math.hypot(cx - q.x, cz - q.z) < 9.5) pk = true;
              if (pk) _c.copy(parkC);
              else if (k) _c.copy(walk);
              else {
                _c.copy(asphalt);
                const md = (u, P) => { const r = ((u % P) + P) % P; return Math.min(r, P - r); };
                const rx = md(cx - h.cx - 14, 28), rz = md(cz - h.cz - 12.5, 25);
                if ((rx < 0.9 && ((cz * 0.5) & 1)) || (rz < 0.9 && ((cx * 0.5) & 1))) _c.lerp(stripe, 0.55);
              }
              _c.multiplyScalar(0.95 + 0.06 * Math.sin(cx * 12.9898 + cz * 78.233));
            }
            if (hexNorm(cx - h.cx, cz - h.cz) > 0.965) _c.lerp(edge, 0.5);
            for (const pd of world.ponds) {
              if (pd.hex !== h.i && !pd.big) continue;
              const dd = Math.hypot(cx - pd.x, cz - pd.z) / pd.r;
              if (dd > 1.5) continue;
              if (pd.kind === 2) { if (dd < 1.5) _c.lerp(lavaRim, 0.6 * (1 - Math.max(0, dd - 0.9) / 0.6)); continue; }
              if (pd.kind === 3) {
                // glace : bleue au centre, craquelures, bord enneigé
                if (dd < 1) { _c.copy(iceC).lerp(iceDeep, Math.max(0, 0.7 - dd) * 0.7); if (Math.abs(world.noise.n2(cx * 0.3, cz * 0.3)) < 0.035) _c.lerp(snowC, 0.7); _c.multiplyScalar(0.97 + 0.05 * Math.sin(cx * 12.9898 + cz * 78.233)); }
                else if (dd < 1.2) _c.lerp(snowC, 0.6 * (1 - (dd - 1) / 0.2));
                continue;
              }
              if (pd.kind === 4 && dd < 1.45 && dd > 0.9) { _c.lerp(springC, 0.5 * (1 - Math.abs(dd - 1.15) / 0.3)); }
              if (cy < pd.y - 0.05) _c.lerp(wet, Math.min(1, (pd.y - cy) * 0.8 + 0.3));
              else if (dd < 1.25) _c.lerp(sand, 0.35 * (1 - Math.max(0, dd - 0.9) / 0.35));
            }
            pushTri(pos, col, a, b, c, _c);
          }
        }
      }
    }
    // dessous rocheux
    const ring0 = [], ring1 = [], ring2 = [];
    const rng = new RNG(world.seed + h.i * 17);
    for (let k = 0; k < 6; k++) {
      const v1 = corners[k], v2 = corners[(k + 1) % 6];
      for (let j = 0; j < n; j++) {
        const x = v1[0] + (v2[0] - v1[0]) * (j / n), z = v1[1] + (v2[1] - v1[1]) * (j / n);
        ring0.push([x, world.terrainH(x, z), z]);
        ring1.push([h.cx + (x - h.cx) * 0.97, world.terrainH(x, z) - 5 - rng.range(0, 3), h.cz + (z - h.cz) * 0.97]);
        ring2.push([h.cx + (x - h.cx) * rng.range(0.55, 0.68), -24 - rng.range(0, 10), h.cz + (z - h.cz) * rng.range(0.55, 0.68)]);
      }
    }
    const tip = [h.cx + rng.range(-8, 8), -62 - rng.range(0, 20), h.cz + rng.range(-8, 8)];
    const N = ring0.length;
    const cA = new THREE.Color(B.rock).multiplyScalar(0.8), cB = new THREE.Color(M.under[0]), cC = new THREE.Color(M.under[1]);
    const side = (a, b, c, color) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx;
      const mx = (a[0] + b[0] + c[0]) / 3 - h.cx, mz = (a[2] + b[2] + c[2]) / 3 - h.cz;
      if (nx * mx + nz * mz < 0) { const t = b; b = c; c = t; }
      pos.push(...a, ...b, ...c);
      _c.copy(color).multiplyScalar(0.85 + rng.range(0, 0.25));
      col.push(_c.r, _c.g, _c.b, _c.r, _c.g, _c.b, _c.r, _c.g, _c.b);
    };
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      side(ring0[i], ring0[j], ring1[j], cA); side(ring0[i], ring1[j], ring1[i], cA);
      side(ring1[i], ring1[j], ring2[j], cB); side(ring1[i], ring2[j], ring2[i], cB);
      side(ring2[i], ring2[j], tip, cC);
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    tg.computeVertexNormals();
    const tmat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color('#000000') });
    const terrain = new THREE.Mesh(tg, tmat); terrain.receiveShadow = true;
    grp.add(terrain);

    // Décor
    const solid = [], glow = [], bld = new BldBatch();
    for (const p of world.parts[h.i].solid) {
      if (p.t === 'box' && p.m) { bld.add(p); continue; }
      if (p.t === 'box') {
        const [x0, y0, z0, x1, y1, z1] = p.a;
        const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        solid.push(colorize(g, p.c, false));
      } else if (p.t === 'tree') {
        const m = (TREE_MODELS[h.biome] || TREE_MODELS.verdance)[p.v % 3];
        const geo = hasModel(m) && (B.snowy ? snowify(treeGeo(m, p.c1, B.trunk), m + p.c1 + B.trunk) : treeGeo(m, p.c1, B.trunk));
        if (geo) {
          const hgt = geo.boundingBox.max.y, k = (TREE_H[m] || 4.6) * p.s / hgt;
          solid.push(placed(geo, p.x, p.y - 0.15, p.z, p.ry, k));
          continue;
        }
        const s = p.s;
        const tr = new THREE.CylinderGeometry(0.18 * s, 0.3 * s, 2.2 * s, 5); tr.translate(p.x, p.y + 1.1 * s, p.z); solid.push(colorize(tr, p.trunk, false));
        if (p.v === 0) {
          const c1 = new THREE.ConeGeometry(1.7 * s, 2.8 * s, 6); c1.rotateY(p.ry); c1.translate(p.x, p.y + 2.8 * s, p.z); solid.push(colorize(c1, p.c1, false));
          const c2 = new THREE.ConeGeometry(1.2 * s, 2.2 * s, 6); c2.rotateY(p.ry + 0.5); c2.translate(p.x, p.y + 4.0 * s, p.z); solid.push(colorize(c2, p.c2, false));
        } else if (p.v === 1) {
          const b = new THREE.IcosahedronGeometry(1.6 * s, 0); b.scale(1, 0.85, 1); b.rotateY(p.ry); b.translate(p.x, p.y + 3.0 * s, p.z); solid.push(colorize(b, p.c1, false));
          const b2 = new THREE.IcosahedronGeometry(1.0 * s, 0); b2.translate(p.x + 0.6 * s, p.y + 3.9 * s, p.z - 0.3 * s); solid.push(colorize(b2, p.c2, false));
        } else {
          const b = new THREE.DodecahedronGeometry(1.4 * s, 0); b.scale(0.8, 1.5, 0.8); b.rotateY(p.ry); b.translate(p.x, p.y + 3.3 * s, p.z); solid.push(colorize(b, p.c1, false));
        }
      } else if (p.t === 'prop') {
        let geo = hasModel(p.m) && (p.tint ? staticGeo(p.m, (mt, c) => c.lerp(_tc.set(p.tint), 0.6), p.m + p.tint) : staticGeo(p.m));
        if (geo && B.snowy && (p.m === 'rock_large' || p.m === 'log' || p.m === 'tent' || p.m === 'fence' || p.m === 'barrels')) geo = snowify(geo, 'p' + p.m + (p.tint || ''));
        if (geo) solid.push(placed(geo, p.x, p.y, p.z, p.ry, p.s, p.s, p.s, p.n));
      } else if (p.t === 'cactus') {
        solid.push(...cactusGeos(p));
      } else if (p.t === 'snowman') {
        solid.push(...snowmanGeos(p));
      } else if (p.t === 'igloo') {
        solid.push(...iglooGeos(p));
      } else if (p.t === 'arch') {
        solid.push(...archGeos(p));
      } else if (p.t === 'lamp') {
        const pole = new THREE.CylinderGeometry(0.08, 0.12, 4.4, 6); pole.translate(p.x, p.y + 2.2, p.z); solid.push(colorize(pole, '#4a4560', false));
        const arm = new THREE.BoxGeometry(0.9, 0.12, 0.16); arm.translate(p.x + 0.4, p.y + 4.35, p.z); solid.push(colorize(arm, '#4a4560', false));
        const head = new THREE.BoxGeometry(0.5, 0.14, 0.32); head.translate(p.x + 0.8, p.y + 4.24, p.z); glow.push(colorize(head, '#fff2c0', true));
      } else if (p.t === 'palm') {
        const geo = hasModel('tree_palm') && staticGeo('tree_palm');
        if (geo) solid.push(placed(geo, p.x, p.y - 0.1, p.z, p.ry, TREE_H.tree_palm * p.s / (geo.boundingBox.max.y || 1.36)));
      } else if (p.t === 'rock') {
        const alt = Math.abs(Math.sin(p.x * 3.1 + p.z * 1.7)) > 0.5;
        const m = alt ? 'rock_tall' : 'crystal_rock';
        const geo = hasModel(m) && rockGeo(m, p.c, B.ground[1], B.crystal[0]);
        if (geo) {
          const bb = geo.boundingBox;
          if (m === 'crystal_rock') solid.push(placed(geo, p.x, p.y - 0.12 * p.s, p.z, p.ry, 2.05 * p.s));
          else solid.push(placed(geo, p.x, p.y - 0.1 * p.s, p.z, p.ry, 1.75 * p.s / (bb.max.x - bb.min.x), 1.15 * p.s / bb.max.y, 1.75 * p.s / (bb.max.z - bb.min.z)));
          continue;
        }
        const g = new THREE.DodecahedronGeometry(p.s, 0); g.scale(1, 0.7, 1.15); g.rotateY(p.ry); g.translate(p.x, p.y + 0.25 * p.s, p.z);
        solid.push(colorize(g, p.c, false));
      }
    }
    for (const p of world.parts[h.i].glow) {
      if (p.t === 'fire') { grp.add(makeFire(p.x, p.y, p.z)); continue; }
      if (p.t === 'helipad') {
        const ring = new THREE.RingGeometry(2.6, 3.0, 32); ring.rotateX(-Math.PI / 2); ring.translate(p.x, p.y + 0.01, p.z); glow.push(colorize(ring, '#ffe08a', true));
        for (const b of [[-0.9, 0, 0.32, 2.6], [0.9, 0, 0.32, 2.6], [0, 0, 1.5, 0.32]]) { const g = new THREE.PlaneGeometry(b[2], b[3]); g.rotateX(-Math.PI / 2); g.translate(p.x + b[0], p.y + 0.012, p.z + b[1]); glow.push(colorize(g, '#f4f0ff', true)); }
        continue;
      }
      if (p.t === 'fountain') {
        const jet = new THREE.CylinderGeometry(0.15, 0.45, 2.6, 8, 1, true); jet.translate(p.x, p.y + 1.3, p.z); glow.push(colorize(jet, '#9ff6ff', true));
        const pool = new THREE.CircleGeometry(2.1, 24); pool.rotateX(-Math.PI / 2); pool.translate(p.x, p.y + 0.02, p.z); glow.push(colorize(pool, '#6ad8f0', true));
        continue;
      }
      if (p.t === 'orb') {
        const g = new THREE.IcosahedronGeometry(0.42, 1); g.translate(p.x, p.y, p.z); glow.push(colorize(g, p.c, true));
        const r2 = new THREE.TorusGeometry(0.75, 0.06, 6, 28); r2.rotateX(Math.PI / 2); r2.translate(p.x, p.y, p.z); glow.push(colorize(r2, p.c, true));
        continue;
      }
      const cg = hasModel('crystal') && crystalGeo(p.c);
      if (cg) {
        const r = new RNG(p.seed);
        const hgt = cg.boundingBox.max.y, wid = cg.boundingBox.max.x - cg.boundingBox.min.x;
        const ky = (p.big ? 26 : 3.4 * p.s) / hgt, kx = (p.big ? 7 : 1.5 * p.s) / wid;
        glow.push(placed(cg, p.x, p.y - 0.25, p.z, r.range(0, 6.28), kx, ky, kx));
        continue;
      }
      const r = new RNG(p.seed);
      for (let k = 0; k < p.n; k++) {
        const len = p.s * (k === 0 ? 3.2 : r.range(1.4, 2.6)) * (p.big ? 1.6 : 1);
        const g = new THREE.OctahedronGeometry(1, 0); g.scale(0.32 * p.s, len * 0.5, 0.32 * p.s);
        g.translate(0, len * 0.45, 0);
        if (k > 0) { g.rotateZ(r.range(-0.6, 0.6)); g.rotateX(r.range(-0.6, 0.6)); }
        g.rotateY(r.range(0, 6.28));
        g.translate(p.x + (k ? r.range(-0.5, 0.5) * p.s : 0), p.y - 0.3, p.z + (k ? r.range(-0.5, 0.5) * p.s : 0));
        glow.push(colorize(g, p.c, true));
      }
    }
    addDecor(world, h, B, solid, glow, quality);
    if (solid.length) {
      const m = new THREE.Mesh(mergeGeometries(solid), new THREE.MeshLambertMaterial({ vertexColors: true }));
      m.castShadow = true; m.receiveShadow = true; grp.add(m);
    }
    if (bld.n) {
      // bâtiments texturés (briques, crépi, béton, pierre, bois, tuiles…) avec relief
      const m = new THREE.Mesh(bld.geometry(), buildingMaterial(quality));
      m.castShadow = true; m.receiveShadow = true; grp.add(m);
    }
    if (glow.length) {
      const m = new THREE.Mesh(mergeGeometries(glow), new THREE.MeshBasicMaterial({ vertexColors: true }));
      grp.add(m);
    }
    // Rideau d'alerte (visible en phase d'avertissement)
    const cpos = [], ccol = [];
    const CH = 26;
    for (let k = 0; k < 6; k++) {
      const v1 = corners[k], v2 = corners[(k + 1) % 6];
      const seg = 12;
      for (let j = 0; j < seg; j++) {
        const xa = v1[0] + (v2[0] - v1[0]) * (j / seg), za = v1[1] + (v2[1] - v1[1]) * (j / seg);
        const xb = v1[0] + (v2[0] - v1[0]) * ((j + 1) / seg), zb = v1[1] + (v2[1] - v1[1]) * ((j + 1) / seg);
        const ya = world.terrainH(xa, za) - 1, yb = world.terrainH(xb, zb) - 1;
        cpos.push(xa, ya, za, xb, yb, zb, xb, yb + CH, zb, xa, ya, za, xb, yb + CH, zb, xa, ya + CH, za);
        ccol.push(1, 1, 1, 0.75, 1, 1, 1, 0.75, 1, 1, 1, 0, 1, 1, 1, 0.75, 1, 1, 1, 0, 1, 1, 1, 0);
      }
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(cpos, 3));
    cg.setAttribute('color', new THREE.Float32BufferAttribute(ccol, 4));
    const cmat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, color: '#ff4a5a', blending: THREE.AdditiveBlending, fog: false });
    const curtain = new THREE.Mesh(cg, cmat); curtain.visible = false; curtain.renderOrder = 5;
    grp.add(curtain);
    h.group = grp; h.terrainMat = tmat; h.curtain = curtain;
    root.add(grp);
  }
  // Courants ascendants
  for (const u of world.updrafts) {
    const h = world.hexes[u.hex];
    const y = world.terrainH(u.x, u.z);
    const g = new THREE.CylinderGeometry(u.r, u.r * 1.2, u.h, 16, 1, true);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vUv; uniform float time; void main(){ float s = fract(vUv.y*6. - time*1.2 + vUv.x*2.); float a = smoothstep(0.0,0.5,s)*(1.0-smoothstep(0.5,1.0,s)); a *= (1.-vUv.y) * 0.5; gl_FragColor = linearToOutputTexel(vec4(sRGBTransferEOTF(vec4(0.55,0.95,1.0,1.0)).rgb, a)); }`,
    });
    const m = new THREE.Mesh(g, mat); m.position.set(u.x, y + u.h / 2, u.z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(u.r, 0.15, 6, 24), new THREE.MeshBasicMaterial({ color: '#8ff4ff' }));
    ring.rotation.x = Math.PI / 2; ring.position.set(u.x, y + 0.3, u.z);
    h.group.add(m); h.group.add(ring);
    u.mat = mat;
  }
  return root;
}


// Feu de camp : flammes en shader (plans croisés, additif) partagées par tous les feux
export const FIRE_MAT = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: { time: { value: 0 } },
  vertexShader: `varying vec2 vUv; varying float vS; void main(){ vUv = uv; vS = position.x * 3.1 + position.z * 1.7; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec2 vUv; varying float vS; uniform float time;
    float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
    void main(){
      vec2 p = vUv; float n = vn(vec2(p.x*4.0 + vS, p.y*3.0 - time*3.2)) * 0.6 + vn(vec2(p.x*9.0 - vS, p.y*7.0 - time*5.0)) * 0.4;
      float w = (1.0 - p.y) * 0.5 + 0.05; float d = abs(p.x - 0.5 + (n - 0.5) * 0.25 * p.y);
      float a = (1.0 - smoothstep(w * 0.35, w, d)) * (1.0 - smoothstep(0.25, 1.0, p.y + n * 0.35)) * smoothstep(0.0, 0.08, p.y);
      vec3 c = mix(vec3(1.0, 0.35, 0.08), vec3(1.0, 0.86, 0.45), smoothstep(0.2, 0.9, a));
      gl_FragColor = linearToOutputTexel(vec4(sRGBTransferEOTF(vec4(c, 1.0)).rgb * a * 0.85, a));
    }`,
});
function makeFire(x, y, z) {
  const g = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.5), FIRE_MAT);
    pl.position.set(0, 0.85, 0); pl.rotation.y = k * Math.PI / 3; g.add(pl);
  }
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: '#ff9a4a', transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.06; g.add(glow);
  g.position.set(x, y, z);
  return g;
}

// ---------- Modèles du décor (Kenney / Quaternius, CC0) ----------
const TREE_MODELS = {
  verdance: ['tree_pine', 'tree_oak', 'tree_fat'], cristaux: ['tree_pine_tall', 'tree_dark', 'tree_pine'],
  ruines: ['tree_autumn', 'tree_fat', 'tree_oak'], cite: ['tree_pine', 'tree_oak', 'tree_fat'], braise: ['tree_dark', 'tree_autumn', 'tree_pine_tall'],
  montagne: ['tree_pine', 'tree_pine_tall', 'tree_pine'], jungle: ['tree_fat', 'tree_oak', 'tree_dark'], lagon: ['tree_oak', 'tree_fat', 'tree_oak'],
  ville: ['tree_oak', 'tree_fat', 'tree_oak'], volcan: ['tree_dark', 'tree_pine_tall', 'tree_dark'],
  toundra: ['tree_pine', 'tree_pine_tall', 'tree_pine'], sapins: ['tree_pine_tall', 'tree_pine', 'tree_pine_tall'], pics: ['tree_pine', 'tree_pine_tall', 'tree_pine'],
  glacier: ['tree_pine', 'tree_pine_tall', 'tree_pine'], village: ['tree_pine', 'tree_pine_tall', 'tree_oak'], sources: ['tree_pine', 'tree_pine_tall', 'tree_pine'],
  dunes: ['tree_dark', 'tree_autumn', 'tree_dark'], canyon: ['tree_autumn', 'tree_dark', 'tree_autumn'], oasis: ['tree_oak', 'tree_fat', 'tree_oak'],
  kasbah: ['tree_oak', 'tree_fat', 'tree_oak'], salines: ['tree_dark', 'tree_dark', 'tree_dark'],
};
const TREE_H = { tree_pine: 5.4, tree_pine_tall: 6.2, tree_oak: 4.6, tree_fat: 4.4, tree_dark: 5, tree_autumn: 5, tree_palm: 5 };
const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pv = new THREE.Vector3(), _ps = new THREE.Vector3(), _pe = new THREE.Euler();
const _up = new THREE.Vector3(0, 1, 0), _pn = new THREE.Vector3(), _pq2 = new THREE.Quaternion();
// n (optionnel) : normale du terrain, l'objet s'incline pour épouser la pente
function placed(geo, x, y, z, ry, sx, sy = sx, sz = sx, n) {
  const g = geo.clone();
  _pq.setFromEuler(_pe.set(0, ry, 0));
  if (n && n.y < 0.999) { _pq2.setFromUnitVectors(_up, _pn.set(n.x, n.y, n.z).normalize()); _pq.premultiply(_pq2); }
  _pm.compose(_pv.set(x, y, z), _pq, _ps.set(sx, sy, sz));
  g.applyMatrix4(_pm);
  return g;
}
const _tc = new THREE.Color();
function treeGeo(name, leaf, trunk) {
  return staticGeo(name, (mat, c) => {
    if (/leaf|leafs/i.test(mat)) c.set(leaf);
    else if (/wood|bark/i.test(mat)) c.lerp(_tc.set(trunk), 0.55);
  }, leaf + trunk);
}
function rockGeo(name, rock, ground, crystal) {
  return staticGeo(name, (mat, c) => {
    if (/grass/i.test(mat)) c.set(ground).multiplyScalar(0.92);
    else if (/crystal/i.test(mat)) c.set(crystal);
    else c.set(rock).multiplyScalar(/track/i.test(mat) ? 0.8 : 1);
  }, rock + ground + crystal);
}
const crystalCache = new Map();
function crystalGeo(color) {
  if (crystalCache.has(color)) return crystalCache.get(color);
  const base = staticGeo('crystal'); if (!base) return null;
  const g = base.clone();
  const n = g.attributes.normal, p = g.attributes.position, c = g.attributes.color.clone();
  const top = g.boundingBox.max.y || 1;
  _tc.set(color);
  for (let i = 0; i < c.count; i++) {
    const k = 0.62 + 0.28 * n.getY(i) + 0.14 * (n.getX(i) * SUN_DIR.x + n.getZ(i) * SUN_DIR.z) + 0.35 * (p.getY(i) / top);
    c.setXYZ(i, _tc.r * k, _tc.g * k, _tc.b * k);
  }
  g.setAttribute('color', c);
  crystalCache.set(color, g);
  return g;
}
const FLOWER_COLS = ['#ff7ae0', '#ffd27a', '#9ff6ff', '#ff8a8a', '#c9a4ff'];
const DECOR = {
  verdance: { bush: 48, flower: 20, mushroom: 8, pebble: 6, stump: 4 },
  cristaux: { bush: 18, flower: 6, pebble: 12, shard: 12 },
  ruines: { bush: 22, flower: 5, pebble: 14, stump: 5 },
  cite: { bush: 24, flower: 12, pebble: 4 },
  braise: { bush: 12, pebble: 18, stump: 3, shard: 6 },
  montagne: { bush: 22, flower: 6, pebble: 16, stump: 5 },
  jungle: { bush: 80, flower: 16, mushroom: 16, stump: 6 },
  lagon: { bush: 16, flower: 6, pebble: 8 },
  ville: { bush: 14, flower: 10 },
  volcan: { pebble: 26, stump: 4, shard: 10 },
  toundra: { bush: 16, pebble: 12, stump: 4 },
  sapins: { bush: 26, pebble: 8, stump: 8, mushroom: 4 },
  pics: { bush: 8, pebble: 18, stump: 3 },
  glacier: { pebble: 8, shard: 16 },
  village: { bush: 10, pebble: 4 },
  sources: { bush: 14, pebble: 16, flower: 6 },
  dunes: { bush: 4, pebble: 10 },
  canyon: { bush: 10, pebble: 22, stump: 3 },
  oasis: { bush: 30, flower: 14, pebble: 4 },
  kasbah: { bush: 8, flower: 6, pebble: 4 },
  salines: { pebble: 14, shard: 10 },
};
function addDecor(world, h, B, solid, glow, quality) {
  if (!hasModel('bush')) return;
  const rng = new RNG((world.seed * 7 + h.i * 104729 + 3) >>> 0);
  const occ = (world.hexOcc && world.hexOcc[h.i]) || [];
  const mine = [];
  const parks = h.biome === 'ville' ? (h.parks || []) : null;
  const spot = (r) => {
    for (let t = 0; t < 14; t++) {
      let x = h.cx + rng.range(-HEX_R, HEX_R), z = h.cz + rng.range(-HEX_R, HEX_R);
      if (parks) { if (!parks.length) return null; const q = parks[rng.int(0, parks.length - 1)]; x = q.x + rng.range(-8, 8); z = q.z + rng.range(-8, 8); }
      if (hexNorm(x - h.cx, z - h.cz) > 0.9) continue;
      if ((h.biome === 'montagne' || h.biome === 'pics') && world.terrainH(x, z) > h.snowY) continue;
      if (world.slick(x, z)) continue;
      if (world.waterDepth(x, z, world.terrainH(x, z) + 0.05) > 0) continue;
      let ok = true;
      for (const o of occ) if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + r + 0.4) ** 2) { ok = false; break; }
      if (ok) for (const o of mine) if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + r) ** 2) { ok = false; break; }
      if (!ok) continue;
      mine.push({ x, z, r });
      return { x, z, y: world.lowH(x, z, r * 0.8), n: world.normalAt(x, z) };
    }
    return null;
  };
  const D = DECOR[h.biome] || {};
  const q = quality === 'low' ? 0.5 : quality === 'med' ? 0.75 : quality === 'ultra' ? 1.35 : 1;
  const leafOf = () => B.leaf[rng.int(0, B.leaf.length - 1)];
  for (let k = 0; k < Math.round((D.bush || 0) * q); k++) {
    const p = spot(0.6); if (!p) continue;
    const big = rng.chance(0.4), leaf = leafOf();
    let geo = staticGeo(big ? 'bush_large' : 'bush', (m, c) => c.set(leaf).multiplyScalar(0.85), leaf);
    if (geo && B.snowy) geo = snowify(geo, (big ? 'bl' : 'b') + leaf);
    const sc = h.biome === 'jungle' ? rng.range(2.4, 3.6) : rng.range(1.9, 2.8);
    if (geo) solid.push(placed(geo, p.x, p.y - 0.05, p.z, rng.range(0, 6.28), sc, sc, sc, p.n));
  }
  for (let k = 0; k < Math.round((D.flower || 0) * q); k++) {
    const p = spot(0.3); if (!p) continue;
    const fc = FLOWER_COLS[rng.int(0, FLOWER_COLS.length - 1)], leaf = leafOf();
    const geo = staticGeo('flower_red', (m, c) => { if (/grass/i.test(m)) c.set(leaf); else c.set(fc); }, fc + leaf);
    if (geo) solid.push(placed(geo, p.x, p.y - 0.03, p.z, rng.range(0, 6.28), rng.range(1.8, 2.6)));
  }
  for (let k = 0; k < Math.round((D.mushroom || 0) * q); k++) {
    const p = spot(0.3); if (!p) continue;
    const fc = FLOWER_COLS[rng.int(0, FLOWER_COLS.length - 1)];
    const geo = staticGeo('mushroom_red', (m, c) => { if (/red/i.test(m)) c.set(fc); }, fc);
    if (geo) solid.push(placed(geo, p.x, p.y - 0.03, p.z, rng.range(0, 6.28), rng.range(1.8, 2.8)));
  }
  for (let k = 0; k < Math.round((D.pebble || 0) * q); k++) {
    const p = spot(0.4); if (!p) continue;
    const geo = staticGeo('rock_small', (m, c) => { if (/grass/i.test(m)) c.set(B.ground[1]).multiplyScalar(0.9); else c.set(B.rock); }, B.rock + B.ground[1]);
    if (geo) solid.push(placed(geo, p.x, p.y - 0.06, p.z, rng.range(0, 6.28), rng.range(1.1, 1.8)));
  }
  for (let k = 0; k < Math.round((D.stump || 0) * q); k++) {
    const p = spot(0.5); if (!p) continue;
    const geo = staticGeo('stump', (m, c) => { if (/bark/i.test(m)) c.lerp(_tc.set(B.trunk), 0.55); }, B.trunk);
    if (geo) solid.push(placed(geo, p.x, p.y - 0.08, p.z, rng.range(0, 6.28), rng.range(1.6, 2.1)));
  }
  for (let k = 0; k < Math.round((D.shard || 0) * q); k++) {
    const p = spot(0.4); if (!p) continue;
    const cg = crystalGeo(B.crystal[rng.int(0, B.crystal.length - 1)]);
    if (cg) glow.push(placed(cg, p.x, p.y - 0.1, p.z, rng.range(0, 6.28), rng.range(0.25, 0.4), rng.range(0.3, 0.55), rng.range(0.25, 0.4)));
  }
}

// Neige posée : les faces tournées vers le ciel blanchissent (sapins, buissons, rochers des cartes enneigées)
const snowCache = new Map(), _snow = new THREE.Color('#f4f8ff');
function snowify(geo, key) {
  if (!geo) return geo;
  if (snowCache.has(key)) return snowCache.get(key);
  const g = geo.clone(), n = g.attributes.normal, c = g.attributes.color && g.attributes.color.clone();
  if (!n || !c) return geo;
  for (let i = 0; i < c.count; i++) {
    let k = Math.min(1, Math.max(0, (n.getY(i) - 0.12) / 0.45)); k = k * k * (3 - 2 * k);
    if (k <= 0) continue;
    _tc.setRGB(c.getX(i), c.getY(i), c.getZ(i)).lerp(_snow, k * 0.88);
    c.setXYZ(i, _tc.r, _tc.g, _tc.b);
  }
  g.setAttribute('color', c);
  snowCache.set(key, g);
  return g;
}
// formes construites en code (cactus, bonhomme de neige, igloo, arche) : géométries colorées et posées
function prim(g, color, x, y, z, ry = 0, shade = true) { g.rotateY(ry); g.translate(x, y, z); return colorize(g, color, shade); }
function cactusGeos(p) {
  const s = p.s, out = [], col = p.v === 2 ? '#5f9e58' : '#4e9152', ry = p.ry;
  const ca = Math.cos(ry), sa = Math.sin(ry);
  const at = (dx, dz) => [p.x + dx * ca + dz * sa, p.z - dx * sa + dz * ca];
  out.push(prim(new THREE.CylinderGeometry(0.34 * s, 0.4 * s, 3.1 * s, 8), col, p.x, p.y + 1.5 * s, p.z, ry));
  out.push(prim(new THREE.SphereGeometry(0.34 * s, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), col, p.x, p.y + 3.05 * s, p.z, ry));
  // côtes verticales plus claires
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, [rx, rz] = at(Math.cos(a) * 0.37 * s, Math.sin(a) * 0.37 * s); out.push(prim(new THREE.BoxGeometry(0.06 * s, 2.9 * s, 0.06 * s), '#7cc276', rx, p.y + 1.5 * s, rz, ry)); }
  const arms = p.v === 0 ? [[1, 1.4, 1.0]] : p.v === 1 ? [[1, 1.2, 0.9], [-1, 1.8, 0.7]] : [[-1, 1.5, 1.1]];
  for (const [side, hgt, len] of arms) {
    const [hx, hz] = at(side * 0.55 * s, 0);
    const hor = new THREE.CylinderGeometry(0.2 * s, 0.22 * s, 0.6 * s, 7); hor.rotateZ(Math.PI / 2); out.push(prim(hor, col, hx, p.y + hgt * s, hz, ry));
    const [vx, vz] = at(side * 0.82 * s, 0);
    out.push(prim(new THREE.CylinderGeometry(0.2 * s, 0.22 * s, len * s, 7), col, vx, p.y + (hgt + len / 2 - 0.05) * s, vz, ry));
    out.push(prim(new THREE.SphereGeometry(0.2 * s, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), col, vx, p.y + (hgt + len - 0.05) * s, vz, ry));
  }
  if (p.fl) for (let k = 0; k < 3; k++) { const [fx, fz] = at(Math.cos(k * 2.1) * 0.18 * s, Math.sin(k * 2.1) * 0.18 * s); out.push(prim(new THREE.IcosahedronGeometry(0.11 * s, 0), k ? '#ff7ab0' : '#ffd27a', fx, p.y + 3.32 * s, fz, 0, false)); }
  return out;
}
function snowmanGeos(p) {
  const s = p.s, out = [], ry = p.ry, ca = Math.cos(ry), sa = Math.sin(ry);
  const at = (dx, dz) => [p.x + dx * ca + dz * sa, p.z - dx * sa + dz * ca];
  out.push(prim(new THREE.IcosahedronGeometry(0.62 * s, 2), '#f4f8ff', p.x, p.y + 0.5 * s, p.z));
  out.push(prim(new THREE.IcosahedronGeometry(0.45 * s, 2), '#f4f8ff', p.x, p.y + 1.25 * s, p.z));
  out.push(prim(new THREE.IcosahedronGeometry(0.32 * s, 2), '#f4f8ff', p.x, p.y + 1.8 * s, p.z));
  const [nx, nz] = at(0, -0.36 * s); const nose = new THREE.ConeGeometry(0.06 * s, 0.32 * s, 6); nose.rotateX(-Math.PI / 2); out.push(prim(nose, '#ff8a3a', nx, p.y + 1.8 * s, nz, ry, false));
  for (const e of [-0.11, 0.11]) { const [ex, ez] = at(e * s, -0.28 * s); out.push(prim(new THREE.BoxGeometry(0.06 * s, 0.06 * s, 0.04 * s), '#2a2540', ex, p.y + 1.9 * s, ez, ry, false)); }
  for (let k = 0; k < 3; k++) { const [bx, bz] = at(0, -0.44 * s + k * 0.03 * s); out.push(prim(new THREE.BoxGeometry(0.07 * s, 0.07 * s, 0.05 * s), '#2a2540', bx, p.y + (1.05 + k * 0.18) * s, bz, ry, false)); }
  const scarf = new THREE.TorusGeometry(0.3 * s, 0.07 * s, 5, 12); scarf.rotateX(Math.PI / 2); out.push(prim(scarf, '#ff5e7a', p.x, p.y + 1.55 * s, p.z, ry));
  out.push(prim(new THREE.CylinderGeometry(0.2 * s, 0.22 * s, 0.32 * s, 8), '#2a2540', p.x, p.y + 2.18 * s, p.z, ry));
  out.push(prim(new THREE.CylinderGeometry(0.32 * s, 0.32 * s, 0.04 * s, 10), '#2a2540', p.x, p.y + 2.03 * s, p.z, ry));
  for (const sd of [-1, 1]) { const [ax, az] = at(sd * 0.62 * s, 0); const arm = new THREE.CylinderGeometry(0.03 * s, 0.03 * s, 0.75 * s, 4); arm.rotateZ(sd * 1.0); out.push(prim(arm, '#6b4a32', ax, p.y + 1.4 * s, az, ry, false)); }
  return out;
}
function iglooGeos(p) {
  const out = [], ry = p.ry, ca = Math.cos(ry), sa = Math.sin(ry);
  out.push(prim(new THREE.SphereGeometry(2.3, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), '#eef4ff', p.x, p.y - 0.1, p.z, ry));
  // rangées de blocs de glace
  for (let k = 1; k < 4; k++) { const r = 2.32 * Math.cos(k * 0.36), yy = 2.32 * Math.sin(k * 0.36); const ring = new THREE.TorusGeometry(r, 0.05, 4, 20); ring.rotateX(Math.PI / 2); out.push(prim(ring, '#c8d8ee', p.x, p.y - 0.1 + yy, p.z, ry)); }
  // tunnel d'entrée (demi-cylindre) et porte sombre
  const tun = new THREE.CylinderGeometry(0.85, 0.85, 1.6, 10, 1, false, -Math.PI / 2, Math.PI); tun.rotateX(-Math.PI / 2);
  out.push(prim(tun, '#e6eefc', p.x - 2.2 * sa, p.y - 0.1, p.z - 2.2 * ca, ry));
  out.push(prim(new THREE.CircleGeometry(0.62, 10, 0, Math.PI), '#2a3458', p.x - 3.02 * sa, p.y - 0.08, p.z - 3.02 * ca, ry + Math.PI, false));
  return out;
}
function archGeos(p) {
  const out = [], R = p.R, col = p.c, dx = Math.cos(p.ry), dz = -Math.sin(p.ry);
  // arc : demi-tore épais, piliers évasés à la base, blocs éboulés
  const arc = new THREE.TorusGeometry(R, 1.35, 6, 14, Math.PI); arc.scale(1, 1.08, 1.25);
  out.push(prim(arc, col, p.x, p.y, p.z, p.ry));
  for (const sg of [-1, 1]) {
    out.push(prim(new THREE.CylinderGeometry(1.5, 2.3, 2.6, 7), col, p.x + dx * R * sg, p.y + 0.6, p.z + dz * R * sg, p.ry + sg));
    const rb = new THREE.DodecahedronGeometry(0.9, 0); rb.scale(1, 0.7, 1.2); out.push(prim(rb, col, p.x + dx * (R + 2.6) * sg + dz * 1.2, p.y + 0.2, p.z + dz * (R + 2.6) * sg - dx * 1.2, sg * 2));
  }
  return out;
}

// ---------- Modèles ----------
const boxG = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const MAT_CACHE = new Map();
function lam(color) { const k = 'l' + color; if (!MAT_CACHE.has(k)) MAT_CACHE.set(k, new THREE.MeshLambertMaterial({ color })); return MAT_CACHE.get(k); }
function basic(color) { const k = 'b' + color; if (!MAT_CACHE.has(k)) MAT_CACHE.set(k, new THREE.MeshBasicMaterial({ color })); return MAT_CACHE.get(k); }

const WSHAPES = {
  fists: () => [],
  aiguille: () => [[boxG(0.07, 0.11, 0.26, 0, 0.02, -0.08), 'b'], [boxG(0.06, 0.14, 0.07, 0, -0.08, 0), 'd'], [boxG(0.075, 0.02, 0.2, 0, 0.085, -0.08), 'a']],
  ruche: () => [[boxG(0.09, 0.13, 0.42, 0, 0.02, -0.12), 'b'], [boxG(0.06, 0.2, 0.07, 0, -0.12, -0.12), 'd'], [boxG(0.07, 0.13, 0.07, 0, -0.08, 0.02), 'd'], [boxG(0.04, 0.04, 0.16, 0, 0.04, -0.4), 'd'], [boxG(0.095, 0.025, 0.3, 0, 0.1, -0.1), 'a']],
  strate: () => [[boxG(0.09, 0.14, 0.62, 0, 0.02, -0.2), 'b'], [boxG(0.07, 0.22, 0.09, 0, -0.13, -0.16), 'd'], [boxG(0.06, 0.12, 0.2, 0, -0.01, 0.17), 'd'], [boxG(0.045, 0.045, 0.3, 0, 0.04, -0.62), 'd'], [boxG(0.06, 0.06, 0.12, 0, 0.13, -0.16), 'a'], [boxG(0.1, 0.02, 0.4, 0, 0.09, -0.25), 'a']],
  eventail: () => [[boxG(0.11, 0.13, 0.5, 0, 0.02, -0.18), 'b'], [boxG(0.08, 0.08, 0.34, 0, 0.07, -0.58), 'd'], [boxG(0.1, 0.07, 0.18, 0, -0.04, -0.48), 'a'], [boxG(0.07, 0.15, 0.24, 0, -0.03, 0.18), 'd']],
  lancier: () => [[boxG(0.08, 0.13, 0.7, 0, 0.02, -0.2), 'b'], [boxG(0.04, 0.04, 0.55, 0, 0.04, -0.8), 'd'], [boxG(0.07, 0.07, 0.26, 0, 0.14, -0.2), 'a'], [boxG(0.06, 0.16, 0.24, 0, -0.02, 0.24), 'd'], [boxG(0.06, 0.16, 0.08, 0, -0.12, -0.12), 'd']],
  refracteur: () => [[boxG(0.1, 0.12, 0.5, 0, 0.02, -0.15), 'b'], [boxG(0.13, 0.13, 0.04, 0, 0.02, -0.28), 'a'], [boxG(0.13, 0.13, 0.04, 0, 0.02, -0.38), 'a'], [boxG(0.13, 0.13, 0.04, 0, 0.02, -0.48), 'a'], [boxG(0.06, 0.18, 0.08, 0, -0.1, -0.05), 'd']],
  orage: () => [[boxG(0.16, 0.16, 0.62, 0, 0.04, -0.2), 'b'], [boxG(0.2, 0.2, 0.1, 0, 0.04, -0.52), 'a'], [boxG(0.07, 0.18, 0.09, 0, -0.1, -0.05), 'd'], [boxG(0.08, 0.08, 0.08, 0, 0.16, -0.25), 'a']],
};
export function makeWeaponMesh(key, rarity, finish = null) {
  const real = makeGunModel(key, rarity, RARITY[rarity || 0].color, finish);
  if (real) return real;
  const g = new THREE.Group();
  const acc = RARITY[rarity || 0].color;
  for (const [geo, k] of (WSHAPES[key] || WSHAPES.aiguille)()) {
    const m = new THREE.Mesh(geo, k === 'a' ? basic(acc) : k === 'd' ? lam('#2a2540') : lam('#4a4466'));
    g.add(m);
  }
  return g;
}

// Butin au sol : gros objets lisibles de loin (caisses de munitions, soins, boucliers…)
const _ammoGeo = {};
function ammoGeos() {
  if (_ammoGeo.body) return _ammoGeo;
  _ammoGeo.body = new THREE.BoxGeometry(0.78, 0.42, 0.5);
  _ammoGeo.lid = new THREE.BoxGeometry(0.82, 0.08, 0.54); _ammoGeo.lid.translate(0, 0.25, 0);
  _ammoGeo.band = new THREE.BoxGeometry(0.8, 0.12, 0.52); _ammoGeo.band.translate(0, -0.02, 0);
  _ammoGeo.handle = new THREE.BoxGeometry(0.26, 0.05, 0.08); _ammoGeo.handle.translate(0, 0.32, 0);
  const round = new THREE.CylinderGeometry(0.045, 0.045, 0.2, 8); round.translate(0, 0.39, 0);
  const tip = new THREE.ConeGeometry(0.045, 0.08, 8); tip.translate(0, 0.53, 0);
  _ammoGeo.round = mergeGeometries([round, tip]);
  _ammoGeo.shell = new THREE.CylinderGeometry(0.06, 0.06, 0.22, 10); _ammoGeo.shell.translate(0, 0.4, 0);
  _ammoGeo.cell = new THREE.CylinderGeometry(0.07, 0.07, 0.24, 6); _ammoGeo.cell.translate(0, 0.41, 0);
  return _ammoGeo;
}
export function makeLootMesh(l) {
  const g = new THREE.Group();
  if (l.k === 'w') { const w = makeWeaponMesh(l.key, l.rar); w.scale.setScalar(w.userData.len ? 1.7 : 2.0); w.rotation.y = Math.PI / 2; g.add(w); }
  else if (l.k === 'a') {
    const A = ammoGeos(), col = AMMO[l.key].color;
    g.add(new THREE.Mesh(A.body, lam('#3a3354')), new THREE.Mesh(A.lid, lam('#4b4370')), new THREE.Mesh(A.band, basic(col)), new THREE.Mesh(A.handle, lam('#2a2540')));
    const geo = l.key === 'shells' ? A.shell : l.key === 'energy' ? A.cell : A.round;
    const mat = l.key === 'energy' ? basic(col) : l.key === 'shells' ? lam(col) : lam('#ffcf6a');
    const n = l.key === 'shells' ? 3 : 4;
    for (let i = 0; i < n; i++) { const r = new THREE.Mesh(geo, mat); r.position.x = (i - (n - 1) / 2) * (l.key === 'shells' ? 0.16 : 0.13); g.add(r); }
    g.scale.setScalar(1.15);
  }
  else if (l.k === 'r') { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 6), basic(RARITY[l.rar].color)); m.rotation.x = Math.PI / 2; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 6), lam('#2a2540')); b.rotation.x = Math.PI / 2; g.add(m, b); g.scale.setScalar(2.2); }
  else if (l.k === 'i') {
    const it = ITEMS[l.key];
    if (it.kind === 'heal') { const m = new THREE.Mesh(new THREE.BoxGeometry(l.key === 'kit' ? 0.4 : 0.22, 0.16, 0.26), lam(l.key === 'kit' ? '#ff4d6d' : '#f4f0f8')); const c = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.17, 0.04), basic(l.key === 'kit' ? '#ffffff' : '#ff4d6d')); c.position.z = 0.135; const c2 = c.clone(); c2.scale.set(2.2, 0.45, 1); g.add(m, c, c2); }
    else if (it.kind === 'shield') { const r = l.key === 'batterie' ? 0.17 : 0.1; const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.32, 8), basic(it.color)); const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.1, r * 1.1, 0.06, 8), lam('#2a2540')); c.position.y = 0.16; const c2 = c.clone(); c2.position.y = -0.16; g.add(m, c, c2); }
    else if (hasModel('grenade')) { g.add(makeGrenadeModel(it.color)); }
    else { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), lam(it.color)); const c = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.06), lam('#2a2540')); c.position.y = 0.15; g.add(m, c); }
    g.scale.setScalar(2.2);
  }
  return g;
}

const beamGeo = new THREE.CylinderGeometry(0.05, 0.12, 3, 6, 1, true); beamGeo.translate(0, 1.5, 0);
export function makeBeam(color) {
  const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  return m;
}

export function makeAvatar(color, skin = 0, glider = 0) {
  const real = makeCharAvatar(skin, color, glider);
  if (real) return real;
  return makeBoxAvatar(color, glider);
}
function makeBoxAvatar(color, gliderId = 0) {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color });
  const dark = new THREE.MeshLambertMaterial({ color: '#2b2440' });
  const visorMat = new THREE.MeshBasicMaterial({ color: '#9ff6ff' });
  const mk = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; return o; };
  const hipL = new THREE.Group(); hipL.position.set(-0.13, 0.88, 0);
  const hipR = new THREE.Group(); hipR.position.set(0.13, 0.88, 0);
  hipL.add(mk(new THREE.BoxGeometry(0.2, 0.86, 0.22), dark, 0, -0.43, 0));
  hipR.add(mk(new THREE.BoxGeometry(0.2, 0.86, 0.22), dark, 0, -0.43, 0));
  const body = new THREE.Group();
  body.add(mk(new THREE.BoxGeometry(0.56, 0.62, 0.32), mat, 0, 1.22, 0));
  body.add(mk(new THREE.BoxGeometry(0.58, 0.1, 0.34), dark, 0, 0.94, 0));
  body.add(mk(new THREE.BoxGeometry(0.4, 0.45, 0.18), dark, 0, 1.26, 0.24));
  const head = mk(new THREE.IcosahedronGeometry(0.22, 0), dark, 0, 1.7, 0);
  const visor = mk(new THREE.BoxGeometry(0.3, 0.09, 0.08), visorMat, 0, 1.72, -0.18);
  body.add(head, visor);
  const armR = new THREE.Group(); armR.position.set(0.33, 1.45, 0);
  armR.add(mk(new THREE.BoxGeometry(0.15, 0.55, 0.15), mat, 0, -0.25, 0));
  armR.rotation.x = -1.25;
  const armL = new THREE.Group(); armL.position.set(-0.33, 1.45, 0);
  armL.add(mk(new THREE.BoxGeometry(0.15, 0.55, 0.15), mat, 0, -0.25, 0));
  armL.rotation.x = -1.35; armL.rotation.z = -0.5;
  body.add(armR, armL);
  const hold = new THREE.Group(); hold.position.set(0.18, 1.3, -0.48); body.add(hold);
  // planeur
  const glider = makeGliderMount(gliderId, color);
  glider.position.y = 2.5; glider.visible = false;
  g.add(hipL, hipR, body, glider);
  g.rotation.order = 'YXZ'; // inclinaison dans l'axe du personnage, après le cap
  let phase = 0;
  return {
    group: g, hipL, hipR, body, armR, armL, hold, glider, mats: [mat, dark, visorMat], kind: 'box',
    setColor(c) { mat.color.set(c); glider.userData.rebuild(c); },
    setEcho(on, col) { for (const m of this.mats) { m.transparent = on; m.opacity = on ? 0.35 : 1; m.depthWrite = !on; } mat.color.set(on ? col : color); },
    playEmote() {}, stopEmote() {}, emoting: false,
    animate(dt, st) {
      phase += dt * st.spd * 1.7;
      const sw = Math.sin(phase) * 0.7 * Math.min(1, st.spd / 5);
      hipL.rotation.x = st.fall ? 0.3 : sw; hipR.rotation.x = st.fall ? -0.3 : -sw;
      armR.rotation.x = -1.35 + st.pitch * 0.8; armL.rotation.x = -1.4 + st.pitch * 0.8;
      g.scale.y = st.crouch ? 0.68 : 1;
      g.rotation.x = st.fall ? -1.2 : st.glide ? -0.1 : 0;
      hold.visible = st.armed;
    },
    dispose() {},
  };
}

export function makeShip() {
  const real = makeShipModel();
  if (real) return real;
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 46, 8), new THREE.MeshLambertMaterial({ color: '#3d3270', flatShading: true }));
  hull.rotation.x = Math.PI / 2; g.add(hull);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(4, 12, 8), new THREE.MeshLambertMaterial({ color: '#5a4aa0', flatShading: true }));
  nose.rotation.x = -Math.PI / 2; nose.position.z = -29; g.add(nose);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(44, 0.8, 9), new THREE.MeshLambertMaterial({ color: '#4c3f88', flatShading: true })); wing.position.z = 4; g.add(wing);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9, 7), new THREE.MeshLambertMaterial({ color: '#4c3f88' })); fin.position.set(0, 6, 18); g.add(fin);
  for (const x of [-15, -7, 7, 15]) {
    const eng = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.5, 6, 12), new THREE.MeshBasicMaterial({ color: '#7af0ff' }));
    eng.position.set(x, -0.5, 9); g.add(eng);
  }
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 40), new THREE.MeshBasicMaterial({ color: '#ff7ae0' })); stripe.position.set(0, 4.6, 0); g.add(stripe);
  return g;
}

export function makeCrateMesh(relic) {
  const real = makeCrateModel(relic);
  if (real) return real;
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.6, 0.9), lam(relic ? '#4a3a20' : '#3d3566')); base.position.y = 0.3;
  const lid = new THREE.Group(); lid.position.set(0, 0.6, 0.45);
  const lidM = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.3, 0.92), lam(relic ? '#6a5430' : '#51468a')); lidM.position.set(0, 0.15, -0.45); lid.add(lidM);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.08, 0.94), new THREE.MeshBasicMaterial({ color: relic ? '#ffc24a' : '#7af0ff' })); stripe.position.y = 0.55;
  g.add(base, lid, stripe);
  g.userData = {
    open() { lid.rotation.x = -1.9; stripe.material = new THREE.MeshBasicMaterial({ color: '#4a4466' }); },
    tick() {},
  };
  return g;
}
export function makeShardMesh() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), new THREE.MeshBasicMaterial({ color: '#9ff6ff' }));
  m.scale.y = 1.6; g.add(m);
  const b = makeBeam('#7af0ff'); b.scale.set(2, 8, 2); g.add(b);
  return g;
}

export { INR, HEX_R };
