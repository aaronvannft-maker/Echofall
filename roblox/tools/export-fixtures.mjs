// Calcule avec le code web des résultats de référence (caisses, ELO, niveaux, défis, XP de fin de manche)
// que les tests Lune comparent au portage Luau. Usage : node roblox/tools/export-fixtures.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXED = Date.UTC(2026, 11, 21, 15, 30, 0); // 21/12/2026 15:30 UTC
const RealDate = Date;
let NOW = FIXED;
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(NOW); }
  static now() { return NOW; }
};
globalThis.Date.UTC = RealDate.UTC;
process.env.TZ = 'UTC';

const C = await import(join(root, 'src/cosmetics.js'));
const R = await import(join(root, 'src/ranked.js'));
const U = await import(join(root, 'src/util.js'));
const PR = await import(join(root, 'src/progress.js'));

const fx = { now: Math.floor(FIXED / 1000) };
fx.mulberry = [1, 42, 123456789, 4294967295].map((s) => { const f = U.mulberry32(s); return { seed: s, v: [f(), f(), f(), f(), f()] }; });
fx.odds = {}; fx.pool = {}; fx.rolls = {};
for (const k of Object.keys(C.CASES)) {
  fx.odds[k] = C.caseOdds(k);
  fx.pool[k] = C.casePool(k).map((x) => x.kind + ':' + x.id);
  const f = U.mulberry32(7);
  fx.rolls[k] = Array.from({ length: 40 }, () => { const it = C.rollCase(k, f); return it.kind + ':' + it.id; });
}
fx.levelKinds = Array.from({ length: 100 }, (_, i) => C.levelCaseKinds(i + 1));
fx.rankKinds = Array.from({ length: 10 }, (_, i) => C.rankCaseKinds(i + 1));
fx.levelInfo = [0, 299, 300, 1000, 5000, 25000, 400000].map((xp) => ({ xp, ...PR.levelInfo(xp) }));
fx.elo = [100, 799, 800, 999, 1000, 1133, 1199, 1200, 1350, 1499, 1500, 1700, 1799, 1800, 2400].map((elo) => {
  const r = { elo };
  return { elo, label: R.rankLabel(r), step: R.rankStep(r), tier: R.tierOf(r).id, prog: R.tierProgress(r) };
});
fx.steps = Array.from({ length: 10 }, (_, i) => R.stepLabel(i + 1));
fx.season = [FIXED, Date.UTC(2027, 0, 4), Date.UTC(2027, 5, 1)].map((t) => { const s = R.seasonNow(t); return { t: Math.floor(t / 1000), n: s.n, daysLeft: s.daysLeft }; });
const matches = [
  { place: 1, total: 24, teamSize: 1, kills: 7, seconds: 612, field: [1000, 1100, 950, 1300] },
  { place: 12, total: 24, teamSize: 1, kills: 1, seconds: 203, field: [1500, 1600] },
  { place: 3, total: 8, teamSize: 3, kills: 3, seconds: 900, field: [] },
  { place: 20, total: 24, teamSize: 1, kills: 0, seconds: 30 },
];
fx.delta = [];
for (const [elo, played] of [[1000, 0], [1450, 10], [1790, 40], [2100, 80]]) for (const m of matches) {
  const r = { elo, played, best: 0, wins: 0, history: [], stepMax: undefined };
  const d = R.eloDelta(r, m);
  const a = R.applyRanked(r, m);
  fx.delta.push({ elo, played, m, d: d.d, lines: d.lines, fee: d.fee, avg: d.avg, after: a.after, cases: a.cases.map((c) => c.kind + '@' + c.step), promoted: a.promoted });
}
// profil : défis du jour / de la semaine, puis une manche
const P = new PR.Progress();
P.load({});
fx.challenges = P.challenges().map((c) => ({ id: c.id, text: c.text, goal: c.goal, box: c.box || null, weekly: c.weekly }));
const games = [
  { place: 1, total: 20, mode: 'br', kills: 6, deaths: 0, dmg: 1430, head: 9, grapple: 12, pulse: 5, relics: 2, echo: 1, seconds: 640, wk: { aiguille: 4, ruche: 2 } },
  { place: 7, total: 20, mode: 'br', kills: 2, deaths: 1, dmg: 380, head: 2, grapple: 3, pulse: 1, relics: 0, echo: 0, seconds: 300, wk: { aiguille: 2 } },
  { place: 2, total: 8, mode: 'arena', kills: 3, deaths: 2, dmg: 500, head: 1, grapple: 0, pulse: 0, relics: 0, echo: 0, seconds: 200, ranked: false },
  { place: 1, total: 24, mode: 'ranked', ranked: true, field: [1000, 1200], kills: 12, deaths: 0, dmg: 3000, head: 20, grapple: 40, pulse: 20, relics: 4, echo: 3, seconds: 900 },
];
fx.award = games.map((m) => { const r = P.award(m); return { m, lines: r.lines, gained: r.gained, coins: r.coins, level: r.after.level, cases: r.newCases.map((c) => c.kind + '|' + c.label), xp: P.p.xp, coinsTotal: P.p.coins }; });
// monde : mêmes cartes générées à partir des mêmes graines
const W = await import(join(root, 'src/world.js'));
const CF = await import(join(root, 'src/config.js'));
const r3 = (v) => Math.round(v * 1000) / 1000;
fx.worlds = [];
for (const [seed, opts] of [[12345, { map: 'archipel' }], [987654321, { map: CF.MAP_KEYS[1] }], [424242, { map: CF.MAP_KEYS[2] }], [7, { arena: true, map: 'archipel' }]]) {
  const w = new W.World(seed, opts);
  const sum = (list, fn) => r3(list.reduce((a, x) => a + fn(x), 0));
  const samples = [];
  for (let i = 0; i < 60; i++) { const x = Math.sin(i * 12.9898) * 300, z = Math.cos(i * 78.233) * 300; samples.push([r3(x), r3(z), r3(w.terrainH(x, z))]); }
  fx.worlds.push({
    seed, opts, biomes: w.hexes.map((h) => h.biome).join(','), names: w.hexes.map((h) => h.name).join(','),
    ponds: w.ponds.length, pondSum: sum(w.ponds, (p) => p.x + p.z + p.r + p.kind),
    sites: w.sites.reduce((a, l) => a + l.length, 0),
    cols: w.colliders.length, colSum: sum(w.colliders, (c) => (c.minX || c.x || 0) + (c.maxY || 0) + (c.minZ || c.z || 0)),
    loot: w.lootSpots.length, lootSum: sum(w.lootSpots, (l) => (l.x || 0) + (l.y || 0) + (l.z || 0)),
    crates: w.crates.length, updrafts: w.updrafts.length, vehicles: w.vehicleSpots.length,
    solid: w.parts.reduce((a, p) => a + p.solid.length, 0), glow: w.parts.reduce((a, p) => a + p.glow.length, 0),
    samples,
  });
}
// fissures d'un secteur condamné : le code de buildCracks (src/game.js) exécuté tel quel avec un faux THREE
{
  const src = readFileSync(join(root, 'src/game.js'), 'utf8');
  const a = src.indexOf('  buildCracks(h) {'), b = src.indexOf('\n  hexDust(h, n) {');
  const body = src.slice(a, b).trim().replace(/^buildCracks\(h\) \{/, '').replace(/\}$/, '');
  const THREE = {
    BufferGeometry: class { constructor() { this.attr = {}; } setAttribute(k, v) { this.attr[k] = v; } setIndex() {} },
    Float32BufferAttribute: class { constructor(arr) { this.array = arr; } },
    ShaderMaterial: class {}, Color: class {}, AdditiveBlending: 2,
    Mesh: class { constructor(g) { this.geometry = g; } },
  };
  const fn = new Function('h', 'THREE', 'HEX_R', body);
  fx.cracks = [];
  for (const h of [{ i: 0, cx: 0, cz: 0 }, { i: 5, cx: 120, cz: -40 }, { i: 23, cx: -300, cz: 210 }]) {
    const hh = { ...h, group: { add() {} } };
    fn.call({ world: { terrainH: () => 0 }, pal: { warn: '#ff5a5a' } }, hh, THREE, CF.HEX_R);
    const gv = hh.cracks.geometry.attr.gv.array;
    fx.cracks.push({ h, points: gv.length / 2, gSum: r3(gv.reduce((s, g) => s + g, 0) / 2), pts: hh.crackPts.map(([x, z]) => [r3(x), r3(z)]) });
  }
}
// décor secondaire (addDecor de src/render.js) exécuté tel quel avec des modèles factices
{
  const src = readFileSync(join(root, 'src/render.js'), 'utf8');
  const fnSrc = src.slice(src.indexOf('function addDecor('), src.indexOf('\n}\n', src.indexOf('function addDecor(')) + 3);
  const grabConst = (name) => { const a = src.indexOf(`const ${name} = `); const b = src.indexOf(';\n', a); return new Function(`return ${src.slice(a + name.length + 9, b)};`)(); };
  const WM = await import(join(root, 'src/world.js'));
  const make = new Function('RNG', 'HEX_R', 'hexNorm', 'DECOR', 'FLOWER_COLS', 'hasModel', 'staticGeo', 'snowify', 'placed', 'crystalGeo', '_tc', fnSrc + '\nreturn addDecor;');
  const rec = (geo, x, y, z, ry, sx, sy = sx, sz = sx, n) => ({ m: geo.m + (geo.snow ? '_snow' : ''), x: r3(x), y: r3(y), z: r3(z), ry: r3(ry), sx: r3(sx), sy: r3(sy), sz: r3(sz), n: !!n });
  const addDecor = make(U.RNG, CF.HEX_R, WM.hexNorm, grabConst('DECOR'), grabConst('FLOWER_COLS'), () => true,
    (m) => ({ m }), (g) => ({ ...g, snow: true }), rec, () => ({ m: 'crystal' }), null);
  fx.decor = [];
  for (const [seed, map] of [[12345, 'archipel'], [987654321, 'givre'], [424242, 'dunes']]) {
    const w = new WM.World(seed, { map });
    for (const h of w.hexes) {
      const solid = [], glow = [];
      addDecor(w, h, CF.BIOMES[h.biome], solid, glow, 'ultra');
      fx.decor.push({ seed, map, hex: h.i, list: [...solid, ...glow] });
    }
  }
}
// couleurs : lerp et multiplyScalar de THREE.Color (espace linéaire), résultat en hexadécimal sRGB
{
  const THREE = await import(join(root, 'node_modules', 'three', 'build', 'three.module.js'));
  const cases = [['#a4553c', '#ffffff', 0.6], ['#62c9a0', '#7a5a52', 0.55], ['#3faa5a', '#f4f8ff', 0.88], ['#102030', '#ff00ff', 0.1]];
  fx.tint = {
    lerp: cases.map(([a, b, t]) => [a, b, t, '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()]),
    mul: [['#8b80ad', 0.92], ['#62c9a0', 0.85], ['#ffffff', 0.8], ['#4e9152', 1]].map(([a, k]) => [a, k, '#' + new THREE.Color(a).multiplyScalar(k).getHexString()]),
  };
}
writeFileSync(join(root, 'roblox', 'tests', 'fixtures.json'), JSON.stringify(fx));
console.log('fixtures :', Object.keys(fx).join(', '));
