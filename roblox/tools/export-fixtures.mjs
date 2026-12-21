// Calcule avec le code web des résultats de référence (caisses, ELO, niveaux, défis, XP de fin de manche)
// que les tests Lune comparent au portage Luau. Usage : node roblox/tools/export-fixtures.mjs
import { writeFileSync } from 'node:fs';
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
writeFileSync(join(root, 'roblox', 'tests', 'fixtures.json'), JSON.stringify(fx));
console.log('fixtures :', Object.keys(fx).join(', '));
