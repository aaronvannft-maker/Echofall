// Modèles 3D du web (public/models, packs CC0 Kenney / Quaternius) → GLB simples pour Roblox.
//  • décompression meshopt (Roblox ne la lit pas), transformations des nœuds appliquées ;
//  • un maillage par matériau (nommé comme le matériau) : le jeu recolore chaque partie comme le web
//    (feuillage, écorce, roche, herbe, cristal… selon le biome) en changeant la couleur de la MeshPart ;
//  • base du modèle à y = 0, centré en x/z (comme staticGeo dans src/assets.js) ;
//  • variante « _snow » pour les décors des cartes enneigées : faces tournées vers le ciel séparées
//    dans des parties « snow:<matériau> » (comme snowify dans src/render.js).
// Écrit roblox/build/models/*.glb et roblox/src/shared/Gen/models.luau (boîtes et couleurs de chaque partie).
// Usage : node roblox/tools/export-models.mjs [noms…]
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { mkdirSync, writeFileSync, readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const SRC = join(root, 'public', 'models');
const OUT = join(root, 'roblox', 'build', 'models');
mkdirSync(OUT, { recursive: true });
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

// décors posés sur les cartes enneigées : leur version avec neige (render.js : snowify)
export const SNOWY = new Set(['tree_pine', 'tree_pine_tall', 'tree_oak', 'tree_fat', 'tree_dark', 'tree_autumn', 'bush', 'bush_large',
  'rock_large', 'log', 'tent', 'fence', 'barrels', 'rock_tall', 'crystal_rock']);
// modèles animés (personnages) : traités plus tard avec leur squelette
const SKIP = /^mini_/;

const lin2srgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const hex = (rgb) => '#' + rgb.map((c) => Math.round(Math.min(1, Math.max(0, lin2srgb(c))) * 255).toString(16).padStart(2, '0')).join('');

function mul4(m, x, y, z, w) {
  return [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];
}
function normalMatrix(m) {
  // inverse transposée du 3×3 (les modèles n'ont pas de cisaillement : suffisant)
  const a = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]];
  const det = a[0] * (a[4] * a[8] - a[5] * a[7]) - a[3] * (a[1] * a[8] - a[2] * a[7]) + a[6] * (a[1] * a[5] - a[2] * a[4]);
  const inv = [
    (a[4] * a[8] - a[5] * a[7]) / det, (a[2] * a[7] - a[1] * a[8]) / det, (a[1] * a[5] - a[2] * a[4]) / det,
    (a[5] * a[6] - a[3] * a[8]) / det, (a[0] * a[8] - a[2] * a[6]) / det, (a[2] * a[3] - a[0] * a[5]) / det,
    (a[3] * a[7] - a[4] * a[6]) / det, (a[1] * a[6] - a[0] * a[7]) / det, (a[0] * a[4] - a[1] * a[3]) / det,
  ];
  // transposée de l'inverse, appliquée à n : n' = inv^T n
  return (x, y, z) => {
    const nx = inv[0] * x + inv[1] * y + inv[2] * z, ny = inv[3] * x + inv[4] * y + inv[5] * z, nz = inv[6] * x + inv[7] * y + inv[8] * z;
    const l = Math.hypot(nx, ny, nz) || 1;
    return [nx / l, ny / l, nz / l];
  };
}
const el = (acc, i) => { const v = acc.getElement(i, []); return v; };

// Lit un GLB du web : triangles groupés par matériau, en coordonnées du modèle (nœuds appliqués)
async function readModel(name) {
  const doc = await io.read(join(SRC, name + '.glb'));
  const groups = new Map(); // matériau → { mat, pos[], nor[], uv[] }
  for (const scene of doc.getRoot().listScenes()) {
    scene.traverse((node) => {
      const mesh = node.getMesh(); if (!mesh) return;
      const M = node.getWorldMatrix(), NM = normalMatrix(M);
      for (const prim of mesh.listPrimitives()) {
        const mat = prim.getMaterial();
        const key = mat ? mat.getName() || 'mat' : 'mat';
        if (!groups.has(key)) groups.set(key, { color: mat ? mat.getBaseColorFactor().slice(0, 3) : [1, 1, 1], tex: mat && mat.getBaseColorTexture(), pos: [], nor: [], uv: [] });
        const g = groups.get(key);
        const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), T = prim.getAttribute('TEXCOORD_0'), I = prim.getIndices();
        const n = I ? I.getCount() : P.getCount();
        for (let k = 0; k < n; k++) {
          const i = I ? I.getScalar(k) : k;
          const p = el(P, i); g.pos.push(...mul4(M, p[0], p[1], p[2], 1));
          if (N) { const q = el(N, i); g.nor.push(...NM(q[0], q[1], q[2])); }
          if (T) { const t = el(T, i); g.uv.push(t[0], t[1]); }
        }
      }
    });
  }
  // normales manquantes : normale de face
  for (const g of groups.values()) {
    if (g.nor.length === g.pos.length) continue;
    g.nor = [];
    for (let t = 0; t < g.pos.length; t += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = g.pos.slice(t, t + 9);
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l; g.nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    }
  }
  return { doc, groups };
}

// faces enneigées : même règle que snowify (k = lissage de (n.y - 0,12) / 0,45), une face est « neige » si k moyen > 0,5
function splitSnow(groups) {
  const out = new Map();
  const smooth = (y) => { let k = Math.min(1, Math.max(0, (y - 0.12) / 0.45)); return k * k * (3 - 2 * k); };
  for (const [key, g] of groups) {
    const a = { ...g, pos: [], nor: [], uv: [] }, b = { ...g, pos: [], nor: [], uv: [] };
    for (let t = 0; t < g.pos.length / 9; t++) {
      const k = (smooth(g.nor[t * 9 + 1]) + smooth(g.nor[t * 9 + 4]) + smooth(g.nor[t * 9 + 7])) / 3;
      const dst = k > 0.5 ? b : a;
      dst.pos.push(...g.pos.slice(t * 9, t * 9 + 9)); dst.nor.push(...g.nor.slice(t * 9, t * 9 + 9));
      if (g.uv.length) dst.uv.push(...g.uv.slice(t * 6, t * 6 + 6));
    }
    if (a.pos.length) out.set(key, a);
    if (b.pos.length) out.set('snow:' + key, b);
  }
  return out;
}

// Écrit un GLB : un nœud (et un maillage) par groupe, nommé comme le groupe ; renvoie la description des parties
async function writeModel(file, groups, src, keepOrigin = false) {
  // boîte englobante globale → base à y = 0, centré en x/z
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const g of groups.values()) for (let i = 0; i < g.pos.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], g.pos[i + a]); mx[a] = Math.max(mx[a], g.pos[i + a]); }
  // modèles importés : base à y = 0 et centrés (comme staticGeo) ; formes du web : origine d'origine
  const off = keepOrigin ? [0, 0, 0] : [-(mn[0] + mx[0]) / 2, -mn[1], -(mn[2] + mx[2]) / 2];
  const doc = new Document();
  const buf = doc.createBuffer();
  const scene = doc.createScene('scene');
  const texCache = new Map();
  const parts = [];
  for (const [key, g] of groups) {
    const pos = new Float32Array(g.pos.length);
    const pmn = [Infinity, Infinity, Infinity], pmx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < g.pos.length; i += 3) for (let a = 0; a < 3; a++) { const v = g.pos[i + a] + off[a]; pos[i + a] = v; pmn[a] = Math.min(pmn[a], v); pmx[a] = Math.max(pmx[a], v); }
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(pos).setBuffer(buf))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(g.nor)).setBuffer(buf));
    const base = [...g.color, 1];
    const mat = doc.createMaterial(key).setBaseColorFactor(base).setRoughnessFactor(1).setMetallicFactor(0).setDoubleSided(!!g.double);
    const tex = g.tex;
    if (tex && g.uv.length) {
      prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(g.uv)).setBuffer(buf));
      if (!texCache.has(tex)) texCache.set(tex, doc.createTexture(tex.getName() || 'tex').setImage(tex.getImage()).setMimeType(tex.getMimeType()));
      mat.setBaseColorTexture(texCache.get(tex));
    }
    prim.setMaterial(mat);
    const safe = key.replace(/[^A-Za-z0-9_:]/g, '_');
    const node = doc.createNode(safe).setMesh(doc.createMesh(safe).addPrimitive(prim));
    scene.addChild(node);
    parts.push({
      name: safe, color: hex(base.slice(0, 3)), tex: !!(tex && g.uv.length), glow: !!g.glow,
      c: pmn.map((v, a) => +((v + pmx[a]) / 2).toFixed(4)), s: pmn.map((v, a) => +(pmx[a] - v).toFixed(4)), tris: pos.length / 9,
    });
  }
  const bin = await io.writeBinary(doc);
  writeFileSync(join(OUT, file + '.glb'), bin);
  return { file, hash: createHash('sha1').update(bin).digest('hex').slice(0, 12), size: mx.map((v, a) => +(v - mn[a]).toFixed(4)), parts, src };
}

// ---------- Formes construites en code par le web (src/render.js), exécutées telles quelles ----------
// Chaque forme canonique (taille 1, sans rotation, à l'origine) est découpée par couleur : une partie par
// couleur, nommée c_<couleur> (éclairée) ou g_<couleur> (lumineuse, rendue en Neon) ; « tint » = couleur
// donnée par la carte (arche, orbe), appliquée par le jeu.
const THREE = await import(join(root, 'node_modules', 'three', 'build', 'three.module.js'));
const srgbToLin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }; // THREE.Color stocke en linéaire
function webFunctions() {
  const src = readFileSync(join(root, 'src', 'render.js'), 'utf8');
  const grab = (name) => { const a = src.indexOf(`function ${name}(`); const b = src.indexOf('\n}\n', a); return src.slice(a, b + 3); };
  const code = ['cactusGeos', 'snowmanGeos', 'iglooGeos', 'archGeos'].map(grab).join('\n');
  return new Function('THREE', 'prim', code + '\nreturn { cactusGeos, snowmanGeos, iglooGeos, archGeos };');
}
// prim du web, sans la coloration des sommets : on garde la couleur de base pour la partie Roblox
const prim = (g, color, x, y, z, ry = 0) => { g.rotateY(ry); g.translate(x, y, z); g.userData.color = color; return g; };
const shape = (g, color, glow = false) => { g.userData.color = color; g.userData.glow = glow; return g; };
function groupsOf(geos, tint) {
  const groups = new Map();
  for (const geo0 of geos) {
    const geo = geo0.index ? geo0.toNonIndexed() : geo0;
    geo.computeVertexNormals();
    const col = geo0.userData.color, glow = !!geo0.userData.glow;
    const key = tint && col === tint ? 'tint' : (glow ? 'g_' : 'c_') + col.replace('#', '');
    if (!groups.has(key)) groups.set(key, { color: key === 'tint' ? [1, 1, 1] : srgbToLin(col), tex: null, glow, double: !!geo0.userData.double, pos: [], nor: [], uv: [] });
    const g = groups.get(key), P = geo.attributes.position, N = geo.attributes.normal;
    for (let i = 0; i < P.count; i++) { g.pos.push(P.getX(i), P.getY(i), P.getZ(i)); g.nor.push(N.getX(i), N.getY(i), N.getZ(i)); }
  }
  return groups;
}
function procedural() {
  const W = webFunctions()(THREE, prim);
  const out = {};
  const O = { x: 0, y: 0, z: 0, s: 1, ry: 0 };
  for (const v of [0, 1, 2]) for (const fl of [false, true]) out[`cactus_${v}${fl ? 'f' : ''}`] = [W.cactusGeos({ ...O, v, fl }), null];
  out.snowman = [W.snowmanGeos(O), null];
  out.igloo = [W.iglooGeos(O), null];
  for (const R of [5.5, 6, 6.5, 7, 7.5]) out['arch_' + String(R).replace('.', '_')] = [W.archGeos({ ...O, R, c: '#ffffff' }), '#ffffff'];
  // lampadaire (render.js, branche « lamp ») : pas de rotation sur le web
  const pole = new THREE.CylinderGeometry(0.08, 0.12, 4.4, 6); pole.translate(0, 2.2, 0);
  const arm = new THREE.BoxGeometry(0.9, 0.12, 0.16); arm.translate(0.4, 4.35, 0);
  const head = new THREE.BoxGeometry(0.5, 0.14, 0.32); head.translate(0.8, 4.24, 0);
  out.lamp = [[shape(pole, '#4a4560'), shape(arm, '#4a4560'), shape(head, '#fff2c0', true)], null];
  // héliport
  const ring = new THREE.RingGeometry(2.6, 3.0, 32); ring.rotateX(-Math.PI / 2); ring.translate(0, 0.01, 0);
  const hp = [shape(ring, '#ffe08a', true)];
  for (const b of [[-0.9, 0, 0.32, 2.6], [0.9, 0, 0.32, 2.6], [0, 0, 1.5, 0.32]]) { const g = new THREE.PlaneGeometry(b[2], b[3]); g.rotateX(-Math.PI / 2); g.translate(b[0], 0.012, b[1]); hp.push(shape(g, '#f4f0ff', true)); }
  out.helipad = [hp, null];
  // fontaine : jet (cylindre ouvert, visible des deux côtés) et bassin
  const jet = new THREE.CylinderGeometry(0.15, 0.45, 2.6, 8, 1, true); jet.translate(0, 1.3, 0); jet.userData.double = true;
  const pool = new THREE.CircleGeometry(2.1, 24); pool.rotateX(-Math.PI / 2); pool.translate(0, 0.02, 0);
  out.fountain = [[shape(jet, '#9ff6ff', true), shape(pool, '#6ad8f0', true)], null];
  // orbe : couleur de la carte
  const orb = new THREE.IcosahedronGeometry(0.42, 1); const tor = new THREE.TorusGeometry(0.75, 0.06, 6, 28); tor.rotateX(Math.PI / 2);
  out.orb = [[shape(orb, '#ffffff', true), shape(tor, '#ffffff', true)], '#ffffff'];
  return out;
}

// ---------- Armes du web (src/guns.js), construites telles quelles ----------
// Une partie par matière (acier, polymère, sombre…) ; « glow » = liseré de rareté (couleur donnée par le jeu),
// « glass » = vitre (transparente), « red » / « cell » = lumineuses. Origine sur la poignée, canon vers -Z.
const { buildGun, GUN_LEN } = await import(join(root, 'src', 'guns.js'));
const GLOWS = new Set(['glow', 'red', 'cell']);
function gunGroups(key) {
  const g = buildGun(key, '#ffffff');
  g.updateMatrixWorld(true);
  const groups = new Map();
  g.traverse((o) => {
    if (!o.isMesh) return;
    const part = o.userData.part || 'mat';
    const name = part.replace('#', 'c_');
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    geo.computeVertexNormals();
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const col = part === 'glow' ? [1, 1, 1] : [m.color.r, m.color.g, m.color.b];
    if (!groups.has(name)) groups.set(name, { color: col, tex: null, glow: GLOWS.has(part), double: part === 'glass', pos: [], nor: [], uv: [] });
    const G = groups.get(name), P = geo.attributes.position, N = geo.attributes.normal;
    for (let i = 0; i < P.count; i++) { G.pos.push(P.getX(i), P.getY(i), P.getZ(i)); G.nor.push(N.getX(i), N.getY(i), N.getZ(i)); }
  });
  // une MeshPart Roblox accepte au plus 20 000 triangles : les grosses matières sont coupées en morceaux
  const out = new Map();
  const LIM = 18000 * 9;
  for (const [name, G] of groups) {
    if (G.pos.length <= LIM) { out.set(name, G); continue; }
    for (let i = 0, k = 1; i < G.pos.length; i += LIM, k++) out.set(`${name}_${k}`, { ...G, pos: G.pos.slice(i, i + LIM), nor: G.nor.slice(i, i + LIM) });
  }
  return out;
}

const only = process.argv.slice(2);
const names = readdirSync(SRC).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)).filter((n) => !SKIP.test(n) && (!only.length || only.includes(n)));
const lib = {};
for (const name of names) {
  const { groups } = await readModel(name);
  lib[name] = await writeModel(name, groups, name);
  if (SNOWY.has(name)) lib[name + '_snow'] = await writeModel(name + '_snow', splitSnow(groups), name);
}
for (const [name, [geos, tint]] of Object.entries(procedural())) {
  if (only.length && !only.includes(name)) continue;
  // la partie « tint » des formes à couleur variable est blanche : le jeu lui donne la couleur de la carte
  const groups = groupsOf(geos, tint);
  lib[name] = await writeModel(name, groups, 'render.js', true);
}
for (const key of Object.keys(GUN_LEN)) {
  const name = 'gun_' + key;
  if (only.length && !only.includes(name)) continue;
  lib[name] = await writeModel(name, gunGroups(key), 'guns.js', true);
}
// table Luau : taille du modèle (mètres) et, pour chaque partie, son centre, sa taille et sa couleur d'origine
const lua = (v) => Array.isArray(v) ? '{ ' + v.map(lua).join(', ') + ' }' : typeof v === 'string' ? JSON.stringify(v) : typeof v === 'boolean' ? String(v) : String(v);
let out = '--!strict\n-- Généré par roblox/tools/export-models.mjs depuis public/models : ne pas modifier à la main.\n';
out += '-- Pour chaque modèle : taille (m), empreinte du fichier envoyé, parties { nom, couleur, texturée, centre (m), taille (m) }.\n';
out += 'export type Part = { name: string, color: string, tex: boolean, glow: boolean, c: { number }, s: { number } }\n';
out += 'export type Model = { file: string, hash: string, size: { number }, parts: { Part } }\n';
out += 'local M: { [string]: Model } = {\n';
for (const k of Object.keys(lib).sort()) {
  const m = lib[k];
  out += `\t[${JSON.stringify(k)}] = { file = ${lua(m.file)}, hash = ${lua(m.hash)}, size = ${lua(m.size)}, parts = {\n`;
  for (const p of m.parts) out += `\t\t{ name = ${lua(p.name)}, color = ${lua(p.color)}, tex = ${lua(p.tex)}, glow = ${lua(p.glow)}, c = ${lua(p.c)}, s = ${lua(p.s)} },\n`;
  out += '\t} },\n';
}
out += '}\n';
// tables de placement du web (src/render.js), recopiées telles quelles : modèles d'arbres par biome, hauteurs,
// décor secondaire par biome, couleurs des fleurs
{
  const src = readFileSync(join(root, 'src', 'render.js'), 'utf8');
  const grabConst = (name) => { const a = src.indexOf(`const ${name} = `); const b = src.indexOf(';\n', a); return new Function(`return ${src.slice(a + name.length + 9, b)};`)(); };
  const web = { TREE_MODELS: grabConst('TREE_MODELS'), TREE_H: grabConst('TREE_H'), DECOR: grabConst('DECOR'), FLOWER_COLS: grabConst('FLOWER_COLS') };
  const luaV = (v) => Array.isArray(v) ? '{ ' + v.map(luaV).join(', ') + ' }' : v && typeof v === 'object' ? '{ ' + Object.entries(v).map(([k, x]) => `${/^[A-Za-z_]\w*$/.test(k) ? k : `[${JSON.stringify(k)}]`} = ${luaV(x)}`).join(', ') + ' }' : JSON.stringify(v);
  out += 'local web: any = {\n' + Object.entries(web).map(([k, v]) => `\t${k} = ${luaV(v)},`).join('\n') + '\n}\n';
}
out += 'return { models = M, web = web }\n';
if (!only.length) writeFileSync(join(root, 'roblox', 'src', 'shared', 'Gen', 'models.luau'), out);
console.log(Object.keys(lib).length, 'modèles :', Object.entries(lib).map(([k, m]) => `${k}(${m.parts.length})`).join(' '));
