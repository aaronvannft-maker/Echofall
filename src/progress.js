// Progression du joueur (sauvegardée dans le navigateur) : XP, niveaux, défis, maîtrise d'armes, titres, succès.
import { SKINS, ACH } from './skins.js';
import { TIERS, blankRanked, tierOf, applyRanked, rollSeason, migrateRanked, rpToElo, stepLabel } from './ranked.js';
import { COINS, CASES, CASE_RENAME, DUPE_REFUND, SKIN_PRICE, wskinById, knifeById, rollCase, levelCaseKinds } from './cosmetics.js';

const KEY = 'echofall.profile.v1';
export const MAX_LVL = 100;
export const MAX_CASES = 300;

// XP pour passer du niveau L au niveau L+1
export const xpToNext = (L) => 300 + 75 * (L - 1);
export function levelInfo(xp) {
  let L = 1, rest = xp;
  while (L < MAX_LVL && rest >= xpToNext(L)) { rest -= xpToNext(L); L++; }
  return { level: L, into: rest, need: L >= MAX_LVL ? 1 : xpToNext(L) };
}

// Titres (affichés sous le nom dans le salon)
export const TITLES = [
  { id: 'voyageur', name: 'Voyageur', lvl: 1 },
  { id: 'plongeur', name: 'Plongeur', lvl: 3 },
  { id: 'chasseur', name: "Chasseur d'Échos", lvl: 8 },
  { id: 'danseur', name: 'Danseur du Vide', lvl: 14 },
  { id: 'ancre', name: "Maître de l'Ancre", lvl: 20 },
  { id: 'brise', name: 'Brise-Îles', lvl: 28 },
  { id: 'gardien', name: "Gardien de l'Arche", lvl: 38 },
  { id: 'legende', name: 'Légende du Vide', lvl: 50 },
  { id: 'premier', name: 'Premier Écho', ach: 'win1' },
  { id: 'faucheur', name: 'Faucheur', ach: 'kills50' },
  { id: 'pilleur', name: 'Pilleur de Reliques', ach: 'relics10' },
  { id: 'inarretable', name: 'Inarrêtable', ach: 'win10' },
];

// Maîtrise d'armes : paliers d'éliminations
export const MASTERY = [[5, 'Bronze', '#d08a4e'], [20, 'Argent', '#cfd6e0'], [50, 'Or', '#ffcf4d'], [100, 'Prisme', '#c77dff'], [200, 'Écho', '#5ef2ff']];
export function masteryOf(kills) { let t = null; for (const m of MASTERY) if (kills >= m[0]) t = m; return t; }

// Défis : [id, texte (N remplacé), statistique suivie, objectif quotidien, objectif hebdo]
export const CH = [
  ['kills', 'Élimine N Voyageurs', 'kills', 3, 15],
  ['dmg', 'Inflige N dégâts', 'dmg', 600, 4000],
  ['top10', 'Termine N manches dans le top 10', 'top10', 2, 8],
  ['relics', 'Ouvre N Reliquaire(s)', 'relics', 1, 4],
  ['grapple', "Utilise l'Ancre N fois", 'grapple', 10, 50],
  ['pulse', 'Lance N Pulsations de Résonance', 'pulse', 4, 20],
  ['echo', "Reviens d'Écho N fois", 'echo', 1, 3],
  ['survive', 'Survis N minutes au total', 'minutes', 10, 60],
  ['head', 'Touche N fois à la tête', 'head', 10, 60],
  ['matches', 'Joue N manches', 'matches', 3, 15],
  ['top3', 'Termine N manches dans le top 3', 'top3', 1, 4],
];
export const WEEK_EXTRA = [['win', 'Gagne N manche(s)', 'wins', 0, 1]];
export const XP_DAILY = 250, XP_WEEKLY = 700;
// Défis qui rapportent une caisse (🎁), rares : le 3e défi du jour un jour sur deux (Arsenal, Héros un jour sur six),
// le 1er défi de la semaine (Arsenal) et « Gagne une manche » de la semaine (Héros, Couteaux une semaine sur quatre)
function chCase(weekly, i, id, key) {
  if (!weekly) { const h = hash('c' + key) % 6; return i === 2 && h < 3 ? (h === 0 ? 'perso' : 'armes') : null; }
  if (id === 'win') return hash('w' + key) % 4 === 0 ? 'couteaux' : 'perso';
  return i === 0 ? 'armes' : null;
}

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function hash(str) { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
function weekKey(d = new Date()) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = t.getUTCFullYear(); const w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7); return `${y}-S${w}`; }
function pick(pool, n, seed) { const r = rng(seed), a = pool.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); }

const blank = () => ({
  xp: 0, title: 'voyageur', lastDay: '',
  stats: { matches: 0, wins: 0, top3: 0, top10: 0, kills: 0, deaths: 0, dmg: 0, head: 0, grapple: 0, pulse: 0, relics: 0, echo: 0, seconds: 0, bestKills: 0, bestPlace: 0 },
  wk: {}, ch: null, seen: [], ranked: blankRanked(),
  // boutique et cosmétiques : Éclats, objets possédés, caisses à ouvrir, objets équipés
  coins: 0, owned: { skins: [], ws: [], knives: [] }, cases: [], equip: { ws: {}, knife: 0 }, welcome: false,
});

// Lien admin (« ?admin=CODE ») : seul le hash SHA-256 du code est dans le code source.
const ADMIN_HASH = '55ea7120b57496007c0c8903f0359c22c891a10c035e8bac2cd58eb2774666e0';
const ADMIN_KEY = 'echofall.admin';
function adminDevice() { try { return localStorage.getItem(ADMIN_KEY) === ADMIN_HASH; } catch (e) { return false; } }
export async function checkAdminLink(progress) {
  const u = new URL(location.href), code = u.searchParams.get('admin');
  if (code == null) return null;
  u.searchParams.delete('admin'); history.replaceState(null, '', u.pathname + u.search + u.hash); // le code ne reste pas dans l'adresse
  if (code === 'off') { try { localStorage.removeItem(ADMIN_KEY); } catch (e) { /* ignore */ } delete progress.p.all; progress.save(); return 'off'; }
  if (!crypto.subtle) return 'bad';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code.trim()));
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (hex !== ADMIN_HASH) return 'bad';
  try { localStorage.setItem(ADMIN_KEY, ADMIN_HASH); } catch (e) { /* ignore */ }
  progress.p.all = true; progress.save();
  return 'on';
}
export class Progress {
  constructor() {
    let raw = {};
    try { raw = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { /* profil illisible : on repart de zéro */ }
    this.load(raw);
  }
  // Charge un profil (local ou venu du compte en ligne) en le complétant et en le migrant si besoin
  load(raw) {
    this.p = Object.assign(blank(), raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {});
    const st0 = this.p.stats || {};
    this.p.stats = Object.assign(blank().stats, st0);
    if (st0.deaths == null) this.p.stats.deaths = Math.max(0, (st0.matches | 0) - (st0.wins | 0)); // anciens profils : une mort par manche perdue
    const oldR = this.p.ranked || {};
    this.p.ranked = Object.assign(blankRanked(), oldR);
    if (oldR.elo == null) this.p.ranked.elo = rpToElo(oldR.rp || 0); // ancien profil en PC → cote ELO
    migrateRanked(this.p.ranked);
    const P = this.p, b = blank();
    P.coins = Math.max(0, Math.floor(+P.coins || 0));
    P.owned = Object.assign(b.owned, P.owned && typeof P.owned === 'object' ? P.owned : {});
    for (const k of ['skins', 'ws', 'knives']) P.owned[k] = Array.isArray(P.owned[k]) ? P.owned[k].filter((x) => Number.isInteger(x)) : [];
    P.cases = Array.isArray(P.cases) ? P.cases.filter((c) => c && typeof c === 'object') : [];
    for (const c of P.cases) if (CASE_RENAME[c.kind]) c.kind = CASE_RENAME[c.kind]; // anciennes caisses (rang, prestige, bienvenue)
    P.cases = P.cases.filter((c) => CASES[c.kind]).slice(-MAX_CASES);
    for (const c of P.cases) if (Number.isInteger(c.step)) c.label = stepLabel(c.step); // libellé recalculé (divisions désormais croissantes)
    P.equip = Object.assign(b.equip, P.equip && typeof P.equip === 'object' ? P.equip : {});
    if (!P.equip.ws || typeof P.equip.ws !== 'object') P.equip.ws = {};
    if (adminDevice()) P.all = true; // appareil du créateur : le mode reste actif même si une copie du compte arrive
    if (!P.welcome) { P.welcome = true; P.cv2 = true; P.cases.unshift({ kind: 'armes', label: 'Cadeau de bienvenue' }, { kind: 'perso', label: 'Cadeau de bienvenue' }); }
    if (!P.cv2) { P.cv2 = true; P.cases.push({ kind: 'perso', label: 'Cadeau : nouvelles caisses' }, { kind: 'couteaux', label: 'Cadeau : nouvelles caisses' }); }
    this.seasonDone = rollSeason(this.p.ranked); if (this.seasonDone && !this.seasonDone.played) this.seasonDone = null;
    this.save();
    this.refreshChallenges();
  }
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.p)); } catch (e) { /* ignore */ }
    if (this.onSave) this.onSave(); // compte en ligne : sauvegarde différée
  }
  // copie du profil local d'invité, mise de côté quand on se connecte à un compte
  static stash(p) { try { localStorage.setItem(KEY + '.guest', JSON.stringify(p)); } catch (e) { /* ignore */ } }
  static unstash() { try { const j = localStorage.getItem(KEY + '.guest'); localStorage.removeItem(KEY + '.guest'); return j ? JSON.parse(j) : null; } catch (e) { return null; } }
  get level() { return levelInfo(this.p.xp).level; }
  info() { return levelInfo(this.p.xp); }
  achieved(a) {
    const s = this.p.stats;
    return { win1: s.wins >= 1, win10: s.wins >= 10, kills50: s.kills >= 50, relics10: s.relics >= 10 }[a] || false;
  }
  // mode « tout débloqué » (compte du créateur du jeu, activé par le lien admin) : tout le casier est ouvert
  get all() { return !!this.p.all; }
  gearUnlocked(d) { return this.all || this.level >= ((d && d.lvl) || 1); }
  skinUnlocked(sk) { if (this.all) return true; return sk.shop || sk.cas ? this.ownsSkin(sk.id) : sk.rank ? (this.p.ranked.best || 0) >= sk.rank : sk.ach ? this.achieved(sk.ach) : this.level >= (sk.lvl || 1); }
  get tier() { return tierOf(this.p.ranked); }
  // ratio éliminations / morts (K/D) de carrière
  get kd() { const s = this.p.stats; return s.kills / Math.max(1, s.deaths || 0); }
  titleUnlocked(t) { if (this.all) return true; return t.ach ? this.achieved(t.ach) : this.level >= (t.lvl || 1); }
  titleName() { const t = TITLES.find((x) => x.id === this.p.title && this.titleUnlocked(x)) || TITLES[0]; return t.name; }
  unlockText(o) { return o.cas ? 'Exclusif caisse (Héros, Légendaire)' : o.shop ? 'En boutique' : o.rank ? `Rang ${TIERS[o.rank].name} en classé` : o.ach ? ACH[o.ach] : `Niveau ${o.lvl}`; }

  // Défis du jour (3) et de la semaine (3), tirés au sort selon la date — identiques pour tout le monde le même jour
  refreshChallenges() {
    const d = dayKey(), w = weekKey();
    let ch = this.p.ch || {};
    if (ch.day !== d) ch = { ...ch, day: d, daily: pick(CH, 3, hash('d' + d)).map((c) => ({ id: c[0], n: 0, done: false })) };
    if (ch.week !== w) ch = { ...ch, week: w, weekly: [...pick(CH, 2, hash('w' + w)), ...WEEK_EXTRA].map((c) => ({ id: c[0], n: 0, done: false })) };
    this.p.ch = ch; this.save();
  }
  challenges() {
    this.refreshChallenges();
    const all = [...CH, ...WEEK_EXTRA];
    const fmt = (list, weekly) => list.map((c, i) => { const def = all.find((x) => x[0] === c.id); const goal = weekly ? def[4] : def[3]; return { ...c, text: def[1].replace('N', goal), goal, stat: def[2], xp: weekly ? XP_WEEKLY : XP_DAILY, coins: weekly ? COINS.weekly : COINS.daily, weekly, box: chCase(weekly, i, c.id, weekly ? this.p.ch.week : this.p.ch.day) }; });
    return [...fmt(this.p.ch.daily, false), ...fmt(this.p.ch.weekly, true)];
  }
  // temps restant avant le renouvellement des défis du jour (minuit, heure locale)
  resetIn() { const n = new Date(), t = new Date(n); t.setHours(24, 0, 0, 0); const h = Math.floor((t - n) / 36e5), m = Math.floor(((t - n) % 36e5) / 6e4); return `${h} h ${m} min`; }

  // Fin de manche : calcule l'XP, met à jour stats / défis / maîtrise et renvoie le détail pour l'écran de fin
  award(m) {
    const p = this.p, s = p.stats;
    const before = levelInfo(p.xp);
    const lockedSkins = SKINS.filter((k) => !this.skinUnlocked(k)).map((k) => k.id);
    const lockedTitles = TITLES.filter((t) => !this.titleUnlocked(t)).map((t) => t.id);
    const lines = [];
    const add = (label, xp) => { if (xp > 0) lines.push([label, Math.round(xp)]); };
    const n = Math.max(2, m.total || 20), place = m.place || n;
    const br = !m.mode || m.mode === 'br' || m.mode === 'ranked';
    add('Participation', 60);
    add(`Survie (${Math.floor(m.seconds / 60)} min ${String(Math.floor(m.seconds % 60)).padStart(2, '0')})`, Math.min(120, m.seconds / 4));
    if (!br) { if (m.mode === 'arena' && place === 1) add('Victoire en arène', 160); }
    else if (place === 1) add('Victoire !', 300);
    else if (place <= 3) add(`Top 3 (#${place})`, 140);
    else if (place <= 5) add(`Top 5 (#${place})`, 90);
    else if (place <= 10) add(`Top 10 (#${place})`, 45);
    add(`Éliminations ×${m.kills}`, m.kills * 45);
    add(`Dégâts (${Math.round(m.dmg)})`, m.dmg / 12);
    add(`Tirs à la tête ×${m.head}`, m.head * 4);
    add(`Retour d'Écho ×${m.echo}`, m.echo * 60);
    add(`Reliquaires ×${m.relics}`, m.relics * 40);
    add(`Contrats réussis ×${m.ctr || 0}`, (m.ctr || 0) * 70);
    add(`Primes encaissées ×${m.bty || 0}`, (m.bty || 0) * 120);
    const today = dayKey();
    if (p.lastDay !== today) { add('Première manche du jour', 150); p.lastDay = today; }
    // stats de carrière
    s.matches++; if (br) { if (place === 1) s.wins++; if (place <= 3) s.top3++; if (place <= 10) s.top10++; }
    s.kills += m.kills; s.deaths = (s.deaths || 0) + (m.deaths || 0); s.dmg += Math.round(m.dmg); s.head += m.head; s.grapple += m.grapple; s.pulse += m.pulse; s.relics += m.relics; s.echo += m.echo; s.contracts = (s.contracts || 0) + (m.ctr || 0); s.bounties = (s.bounties || 0) + (m.bty || 0); s.seconds += Math.round(m.seconds);
    s.bestKills = Math.max(s.bestKills, m.kills); if (br) s.bestPlace = s.bestPlace ? Math.min(s.bestPlace, place) : place;
    const masteryUp = [];
    for (const [k, v] of Object.entries(m.wk || {})) {
      const t0 = masteryOf(p.wk[k] || 0); p.wk[k] = (p.wk[k] || 0) + v; const t1 = masteryOf(p.wk[k]);
      if (t1 && t1 !== t0) masteryUp.push([k, t1]);
    }
    // défis
    const inc = { kills: m.kills, dmg: Math.round(m.dmg), top10: br && place <= 10 ? 1 : 0, top3: br && place <= 3 ? 1 : 0, relics: m.relics, grapple: m.grapple, pulse: m.pulse, echo: m.echo, minutes: m.seconds / 60, head: m.head, matches: 1, wins: br && place === 1 ? 1 : 0 };
    const done = [], newCases = [];
    let coins = 0;
    const dailyLeft0 = p.ch.daily.filter((x) => !x.done).length;
    for (const c of this.challenges()) {
      const ref = (c.weekly ? p.ch.weekly : p.ch.daily).find((x) => x.id === c.id);
      if (!ref || ref.done) continue;
      ref.n = Math.min(c.goal, ref.n + (inc[c.stat] || 0));
      if (ref.n >= c.goal) { ref.done = true; done.push(c); add(`Défi : ${c.text}`, c.xp); coins += c.coins; if (c.box) newCases.push({ kind: c.box, label: 'Défi : ' + c.text }); }
    }
    if (dailyLeft0 > 0 && p.ch.daily.every((x) => x.done)) coins += COINS.allDaily; // bonus : tous les défis du jour
    p.coins += coins;
    // classé : points de classement
    let ranked = null;
    if (m.ranked) { rollSeason(p.ranked); ranked = applyRanked(p.ranked, { place, total: n, teamSize: m.teamSize || 1, kills: m.kills, seconds: m.seconds, field: m.field }); add('Partie classée', 40); }
    if (ranked && ranked.cases) newCases.push(...ranked.cases);
    const gained = lines.reduce((a, l) => a + l[1], 0);
    p.xp += gained;
    const after = levelInfo(p.xp);
    // caisses de niveau : paliers 4, 10, 30 et 50 (voir levelCaseKinds)
    for (let L = before.level + 1; L <= after.level; L++) for (const kind of levelCaseKinds(L)) newCases.push({ kind, label: 'Niveau ' + L });
    this.addCases(newCases, false);
    const newSkins = SKINS.filter((k) => lockedSkins.includes(k.id) && this.skinUnlocked(k));
    const newTitles = TITLES.filter((t) => lockedTitles.includes(t.id) && this.titleUnlocked(t));
    this.save();
    return { lines, gained, before, after, newSkins, newTitles, done, masteryUp, ranked, coins, newCases };
  }

  // ---------- Boutique, skins d'armes, couteaux, caisses ----------
  get coins() { return this.p.coins | 0; }
  ownsSkin(id) { return this.all || this.p.owned.skins.includes(id); }
  ownsWs(id) { return this.all || this.p.owned.ws.includes(id); }
  knifeUnlocked(k) { return !!k && (this.all || (k.lvl ? this.level >= k.lvl : this.p.owned.knives.includes(k.id))); }
  // ajoute des caisses à l'inventaire (les plus anciennes sautent au-delà de MAX_CASES)
  addCases(list, save = true) {
    for (const c of list) this.p.cases.push(c);
    if (this.p.cases.length > MAX_CASES) this.p.cases.splice(0, this.p.cases.length - MAX_CASES);
    if (save) this.save();
  }
  // nombre de caisses par type
  caseCounts() { const n = {}; for (const c of this.p.cases) n[c.kind] = (n[c.kind] || 0) + 1; return n; }
  buyKnife(k) {
    if (!k || k.lvl) return 'Objet introuvable.';
    if (!k.price) return 'Ce couteau ne s’obtient que dans les caisses.';
    if (this.knifeUnlocked(k)) return 'Tu possèdes déjà ce couteau.';
    if (this.coins < k.price) return 'Pas assez d’Éclats.';
    this.p.coins -= k.price; this.p.owned.knives.push(k.id); this.save(); return null;
  }
  skinPrice(sk) { return sk.shop ? (sk.price != null ? sk.price : SKIN_PRICE[sk.rar] || 0) : null; }
  // achat : renvoie un message d'erreur, ou null si c'est fait
  buySkin(sk) {
    if (!sk || !sk.shop) return 'Objet introuvable.';
    if (this.ownsSkin(sk.id)) return 'Tu possèdes déjà ce skin.';
    const price = this.skinPrice(sk);
    if (this.coins < price) return 'Pas assez d’Éclats.';
    this.p.coins -= price; this.p.owned.skins.push(sk.id); this.save(); return null;
  }
  buyWs(ws) {
    if (!ws || !ws.price) return 'Ce skin ne s’obtient que dans les caisses.';
    if (this.ownsWs(ws.id)) return 'Tu possèdes déjà ce skin.';
    if (this.coins < ws.price) return 'Pas assez d’Éclats.';
    this.p.coins -= ws.price; this.p.owned.ws.push(ws.id); this.save(); return null;
  }
  equipWs(weapon, id) { if (id && !this.ownsWs(id)) return; if (id) this.p.equip.ws[weapon] = id; else delete this.p.equip.ws[weapon]; this.save(); }
  wsFor(weapon) { const id = this.p.equip.ws[weapon] | 0; return id && this.ownsWs(id) ? wskinById(id) : null; }
  equipKnife(id) { if (id && !this.knifeUnlocked(knifeById(id))) return; this.p.equip.knife = id | 0; this.save(); }
  get knife() { const k = knifeById(this.p.equip.knife | 0); return k && this.knifeUnlocked(k) ? k : null; }
  // ouvre la caisse n° i : tirage, ajout à l'inventaire (un doublon est remboursé en Éclats)
  openCase(i, rnd = Math.random) {
    const c = this.p.cases[i]; if (!c) return null;
    const item = rollCase(c.kind, rnd);
    const list = item.kind === 'ws' ? this.p.owned.ws : item.kind === 'skin' ? this.p.owned.skins : this.p.owned.knives;
    const dupe = list.includes(item.id), refund = dupe ? DUPE_REFUND[item.rar] || 0 : 0;
    if (dupe) this.p.coins += refund; else list.push(item.id);
    this.p.cases.splice(i, 1); this.save();
    return { ...item, dupe, refund, caseKind: c.kind };
  }
  // prochain déblocage (pour motiver)
  nextUnlock() {
    if (this.all) return null;
    const L = this.level;
    const sk = SKINS.filter((k) => !k.ach && !k.rank && !k.shop && !k.cas && (k.lvl || 1) > L).sort((a, b) => a.lvl - b.lvl)[0];
    return sk ? { name: sk.name, lvl: sk.lvl, rar: sk.rar } : null;
  }
}
