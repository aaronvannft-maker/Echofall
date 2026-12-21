// Serveur autoritaire (s'exécute chez l'hôte). Gère salon, partie, bots, butin, dégâts.
import { World, makeSchedule, shipPath, shipPos, hexNorm, otRadius, PIECES, PIECE_MAX } from './world.js';
import { RNG, clamp, r2, angDiff } from './util.js';
import { makeBody, stepBody } from './physics.js';
import { VEH, newVehicle, waterSurface } from './vehicles.js';
import {
  WEAPONS, WEAPON_IDS, WEAPON_KEYS, ITEMS, AMMO, AMMO_KEYS, RARITY, ARMOR_MAX, P, ECHO, RESONANCE,
  BOT_NAMES, PLAYER_COLORS, SHIP, F, ST, RELIC_TIMES, HEX_R, falloff, SECTOR_EVENTS, LAVA_BOMB, ARENA_RULES, ARENA_OT, MAPS, MAP_KEYS,
  ANOMALIES, ANOMALY_KEYS, ANOM, CONTRACTS, CONTRACT_KEYS, CONTRACT,
} from './config.js';

const BOT_SCORE = { fists: 0, aiguille: 2, tonnerre: 4, ruche: 5, eventail: 5, refracteur: 6, faucheuse: 6, vigie: 6, strate: 7, bullpup: 7, lancier: 6, orage: 7 };
// Réglages des bots par niveau : Recrue, Vétéran, Élite, Classé (Diamant), Maître (ECHOMASTER)
const BOT = {
  see: [34, 48, 60, 70, 78],          // distance de repérage (m)
  fire: [24, 36, 46, 55, 60],         // distance de tir max (m), x1.5 avec lunette
  fov: [0.5, 0.5, 0.34, 0.26, 0.17],  // cône de vision (cosinus du demi-angle : 60°, 60°, 70°, 75°, 80°)
  hear: [6, 8, 10, 12, 15],           // entendus / sentis dans le dos à cette distance
  react: [1.0, 0.7, 0.45, 0.32, 0.22],
  turn: [3, 4.5, 6, 7.5, 9.5],
  acc: [0.09, 0.16, 0.22, 0.27, 0.33],
  head: [0.04, 0.06, 0.08, 0.1, 0.14],
};
// valeur du tableau BOT pour un niveau fractionnaire (classé : niveau calé sur la cote ELO du bot)
const bv = (k, l) => { const A = BOT[k], i = Math.max(0, Math.min(A.length - 2, Math.floor(l))), f = Math.max(0, Math.min(1, l - i)); return A[i] + (A[i + 1] - A[i]) * f; };
// cote ELO → niveau de bot, croissant sur toute l'échelle : 1000 ≈ entre Vétéran et Élite,
// 1500 (Diamant) ≈ 2,7, 1800 (ECHOMASTER) ≈ 3,4, 2100 et plus = Maître (4)
export const eloLvl = (e) => Math.max(0.6, Math.min(4, e < 1592 ? 0.8 + (e - 800) / 360 : 3 + (e - 1592) / 500));
// cote de référence des bots d'une partie classée : la moyenne des joueurs, tirée vers le meilleur d'entre eux
// Quelques bots arborent des skins d'armes ou un couteau. Tirage séparé (hachage de l'id) : la suite aléatoire
// du match (butin, coffres…) ne change pas. Un id qui ne correspond à aucun objet ne s'affiche pas.
function botCosmetics(b, seed) {
  const h = (k) => { let n = Math.imul((b.id + 1) * 374761393 + seed * 668265263 + k * 2246822519, 1) ^ 0x5bd1e995; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  b.ws = h(1) < 0.3 ? [1 + ((h(2) * 50) | 0), 1 + ((h(3) * 50) | 0)] : [];
  b.kn = h(4) < 0.12 ? 1 + ((h(5) * 60) | 0) : 0;
}
export const botBaseElo = (elos) => { if (!elos.length) return 1000; const avg = elos.reduce((a, b) => a + b, 0) / elos.length; return Math.round(avg * 0.65 + Math.max(...elos) * 0.35); };
const PREF = { fists: 1.5, aiguille: 18, tonnerre: 16, ruche: 12, eventail: 7, refracteur: 14, faucheuse: 22, vigie: 50, strate: 28, bullpup: 26, lancier: 70, orage: 30 };
const WEAPON_WEIGHTS = { aiguille: 22, tonnerre: 11, ruche: 19, strate: 15, bullpup: 10, faucheuse: 9, eventail: 15, vigie: 8, lancier: 7, refracteur: 11 };
const RAR_WEIGHTS = [[60, 27, 10, 3], [22, 40, 27, 11], [0, 0, 25, 75]];
// Arène : équipement imposé, différent à chaque manche
const ARENA_KITS = [
  [['strate', 2], ['eventail', 2]], [['ruche', 2], ['vigie', 2]], [['faucheuse', 2], ['tonnerre', 2]], [['refracteur', 2], ['eventail', 1]],
  [['strate', 3], ['tonnerre', 2]], [['ruche', 3], ['lancier', 2]], [['vigie', 3], ['faucheuse', 2]], [['bullpup', 2], ['eventail', 2]],
];
function arenaKit(round, rule) {
  if (rule === 'anchor') return { slots: [null, null], ammo: { light: 0, heavy: 0, shells: 0, energy: 0 }, items: { pansement: 3, kit: 0, cellule: 2, batterie: 0, onde: 2, brume: 1 }, armor: 2 };
  const k = rule === 'snipers' ? [['lancier', 3], ['vigie', 3]] : ARENA_KITS[(round - 1) % ARENA_KITS.length];
  const ammo = { light: 0, heavy: 0, shells: 0, energy: 0 };
  for (const [key] of k) ammo[WEAPONS[key].ammo] += AMMO[WEAPONS[key].ammo].pack * 4;
  return { slots: k.map(([key, rarity]) => ({ key, rarity, mag: WEAPONS[key].mag })), ammo, items: { pansement: 3, kit: 0, cellule: 2, batterie: 0, onde: 1, brume: 1 }, armor: 2 };
}

export class Server {
  constructor() {
    this.clients = new Map(); this.nextCid = 1; this.hostCid = null;
    this.phase = 'lobby';
    // game : br | ranked | arena | sandbox
    this.settings = { game: 'br', mode: 1, fill: 30, botLevel: 1, speed: 1, aSize: 1, rounds: 3, sbBots: 1, sbCount: 12, names: 1, creative: 0, map: 'random', anom: 'random' };
    this.mm = null; // classé : recherche de joueurs en cours { size, until }
    this.code = '';
    this.actors = new Map(); this.loot = new Map(); this.crates = new Map(); this.shards = new Map(); this.vehicles = new Map(); this.vehId = 1;
    this.smokes = []; this.world = null; this.time = 0;
    this._last = performance.now();
    this.timer = setInterval(() => this.tick(), 33);
  }
  destroy() { clearInterval(this.timer); this.clients.clear(); }

  // ---------- Connexions ----------
  addClient(send) {
    const cid = this.nextCid++;
    this.clients.set(cid, { cid, send, name: '?', color: 0, skin: 0, glider: 0, title: '', level: 1, joined: false, ready: false, actor: 0, loaded: true, startSent: 0, startTries: 0 });
    if (this.hostCid == null) this.hostCid = cid;
    return cid;
  }
  removeClient(cid) {
    const c = this.clients.get(cid); if (!c) return;
    this.clients.delete(cid);
    if ((this.phase === 'match') && c.actor) {
      const a = this.actors.get(c.actor);
      if (a) { a.cid = null; a.left = true; if (a.st !== 'dead') { a.st = 'alive'; this.kill(a, null, 'leave', false, true); } }
    }
    if (this.phase === 'lobby') { this.checkReady(); this.sendLobby(); }
  }
  send(cid, m) { const c = this.clients.get(cid); if (c) { try { c.send(m); } catch (e) { /* ignore */ } } }
  broadcast(m, except) { for (const c of this.clients.values()) if (c.joined && c.cid !== except) { try { c.send(m); } catch (e) { /* ignore */ } } }

  onMessage(cid, m) {
    const c = this.clients.get(cid); if (!c || !m || typeof m !== 'object') return;
    switch (m.t) {
      case 'probe': // matchmaking : ce salon cherche-t-il des joueurs ?
        this.send(cid, { t: 'probe', ok: this.phase === 'lobby' && !!this.mm && this.mm.size === (m.size | 0) && [...this.clients.values()].filter((x) => x.joined).length < 20, elo: this.avgElo() });
        break;
      case 'hello': {
        if (this.phase !== 'lobby') { this.send(cid, { t: 'reject', reason: 'Une manche est en cours. Réessaie dans quelques minutes.' }); return; }
        const n = [...this.clients.values()].filter((x) => x.joined).length;
        if (n >= 24) { this.send(cid, { t: 'reject', reason: 'Salon plein (24 joueurs max).' }); return; }
        c.name = String(m.name || 'Joueur').replace(/[<>]/g, '').slice(0, 16) || 'Joueur';
        c.color = clamp(m.color | 0, 0, PLAYER_COLORS.length - 1);
        this.setLook(c, m);
        c.joined = true; c.ready = false;
        c.party = typeof m.party === 'string' ? m.party.slice(0, 12) : ''; // amis arrivés ensemble (matchmaking)
        this.cancelCountdown();
        this.send(cid, { t: 'welcome', cid, host: cid === this.hostCid, code: this.code });
        this.sendLobby();
        break;
      }
      case 'cfg':
        if (cid === this.hostCid && this.phase === 'lobby' && !this.mm) {
          const s = m.s || {}, S = this.settings;
          if (['br', 'ranked', 'arena', 'sandbox'].includes(s.game)) S.game = s.game;
          if ([1, 2, 3].includes(s.mode)) S.mode = s.mode;
          if (Number.isFinite(s.fill)) S.fill = clamp(s.fill | 0, 1, 32);
          if ([0, 1, 2].includes(s.botLevel)) S.botLevel = s.botLevel;
          if ([0.7, 1, 1.3].includes(s.speed)) S.speed = s.speed;
          if ([1, 2, 3, 4].includes(s.aSize)) S.aSize = s.aSize;
          if ([1, 3, 5, 7, 9].includes(s.rounds)) S.rounds = s.rounds;
          if ([0, 1].includes(s.sbBots)) S.sbBots = s.sbBots;
          if (Number.isFinite(s.sbCount)) S.sbCount = clamp(s.sbCount | 0, 1, 24);
          if ([0, 1].includes(s.names)) S.names = s.names;
          if ([0, 1].includes(s.creative)) S.creative = s.creative;
          if (s.map === 'random' || MAPS[s.map]) S.map = s.map;
          if (s.anom === 'random' || s.anom === 'none' || ANOMALIES[s.anom]) S.anom = s.anom;
          this.sendLobby();
        }
        break;
      case 'mm': // l'hôte lance (ou annule) la recherche classée
        if (cid === this.hostCid && this.phase === 'lobby') {
          if (m.on) {
            this.settings.game = 'ranked'; this.settings.mode = [1, 2, 3].includes(m.size) ? m.size : 1;
            this.mm = { size: this.settings.mode, until: performance.now() + (m.wait === 'short' ? 8000 : 30000) }; this.cancelCountdown();
            for (const x of this.clients.values()) if (x.joined && !x.party) x.party = 'home';
          } else this.mm = null;
          this.sendLobby();
        }
        break;
      case 'mmove': // matchmaking : tout le groupe part rejoindre un salon classé trouvé
        if (cid === this.hostCid && this.phase === 'lobby' && typeof m.code === 'string') this.broadcast({ t: 'move', code: m.code.slice(0, 16), party: (this.code || 'P') + (Date.now() % 1e5) });
        break;
      case 'go': if (cid === this.hostCid && this.phase === 'lobby' && this.settings.game !== 'ranked') this.startMatch(); break;
      case 'ready':
        if (this.phase === 'lobby' && c.joined && !this.mm && this.settings.game !== 'ranked') { c.ready = !!m.v; this.checkReady(); this.sendLobby(); }
        break;
      case 'look': // skin / couleur / titre changés dans le salon (la cote ELO, elle, peut changer en fin de partie)
        if (Number.isFinite(m.elo) && c.joined) c.elo = clamp(Math.round(m.elo), 100, 4000);
        if (this.phase === 'lobby' && c.joined) { if (Number.isFinite(m.color)) c.color = clamp(m.color | 0, 0, PLAYER_COLORS.length - 1); this.setLook(c, m); this.sendLobby(); }
        break;
      case 'loaded': c.loaded = true; break;
      case 'tolobby': if (cid === this.hostCid && this.phase !== 'lobby') this.toLobby(); break;
      case 'chat': this.broadcast({ t: 'chat', n: c.name, m: String(m.m || '').slice(0, 80) }); break;
      default: if (this.phase === 'match' || this.phase === 'ended') this.onMatchMsg(c, m);
    }
  }
  setLook(c, m) {
    if (Number.isFinite(m.skin)) c.skin = clamp(m.skin | 0, 0, 999);
    if (Number.isFinite(m.glider)) c.glider = clamp(m.glider | 0, 0, 99);
    if (typeof m.title === 'string') c.title = m.title.replace(/[<>]/g, '').slice(0, 28);
    if (Number.isFinite(m.level)) c.level = clamp(m.level | 0, 1, 999);
    if (Number.isFinite(m.elo)) c.elo = clamp(Math.round(m.elo), 100, 4000);
    if (Array.isArray(m.ws)) c.ws = m.ws.filter(Number.isFinite).slice(0, 16).map((x) => clamp(x | 0, 0, 999));
    if (Number.isFinite(m.kn)) c.kn = clamp(m.kn | 0, 0, 999);
  }
  // cote ELO moyenne des joueurs du salon (matchmaking et niveau des bots en classé)
  avgElo() { const l = [...this.clients.values()].filter((c) => c.joined); return l.length ? Math.round(l.reduce((a, c) => a + (c.elo || 1000), 0) / l.length) : 1000; }
  sendLobby() {
    const players = [...this.clients.values()].filter((c) => c.joined).map((c) => ({ cid: c.cid, name: c.name, color: c.color, skin: c.skin, glider: c.glider | 0, kn: c.kn | 0, title: c.title, level: c.level, ready: c.ready, host: c.cid === this.hostCid }));
    const cd = this.countdownAt ? Math.max(0, (this.countdownAt - performance.now()) / 1000) : null;
    const mm = this.mm ? { size: this.mm.size, left: Math.max(0, (this.mm.until - performance.now()) / 1000) } : null;
    this.broadcast({ t: 'lobby', players, settings: this.settings, code: this.code, cd, mm });
  }
  // Quand tous les joueurs sont prêts : compte à rebours de 3 s puis lancement automatique
  checkReady() {
    const humans = [...this.clients.values()].filter((c) => c.joined);
    const all = humans.length > 0 && humans.every((c) => c.ready);
    if (all && !this.countdownAt) this.countdownAt = performance.now() + 3000;
    else if (!all) this.countdownAt = 0;
  }
  cancelCountdown() { this.countdownAt = 0; }
  toLobby() {
    this.phase = 'lobby'; this.countdownAt = 0; this.mm = null;
    for (const c of this.clients.values()) c.ready = false;
    this.actors.clear(); this.loot.clear(); this.crates.clear(); this.shards.clear();
    this.broadcast({ t: 'tolobby' });
    this.sendLobby();
  }

  // ---------- Démarrage ----------
  newActor(id, name, color, bot) {
    return {
      id, name, color, bot, team: 0, cid: null, x: 0, y: SHIP.y, z: 0, yaw: 0, pitch: 0, f: F.ship, w: 0, r: 0,
      hp: 100, sh: 0, shMax: 0, st: 'alive', echoUsed: false, echoHp: 0, echoUntil: 0, shards: 0,
      kills: 0, dmg: 0, place: 0, res: 0, deathT: 0, firingT: -9,
      body: bot ? Object.assign(makeBody(0, SHIP.y, 0), { mode: 'ship' }) : null,
      brain: bot ? this.newBrain() : null,
      inv: bot ? { w: [null, null], active: 0, items: { pansement: 0, kit: 0, cellule: 0, batterie: 0 }, armor: -1 } : null,
    };
  }
  newBrain() {
    return { think: 0, goal: null, target: 0, engage: false, reactT: 0, lastSeen: -9, lastSeenPos: null, fireCd: 0, reloadT: 0, strafe: 1, strafeT: 0,
      stuckT: 0, lastX: 0, lastZ: 0, unstickT: 0, healT: 0, healKind: null, ejectAt: 2 + Math.random() * 15, lootId: null, crateId: null,
      jumpT: 0, hurtBy: 0, hurtT: -9, urgent: false, roamT: 0, crouchT: 0 };
  }
  startMatch() {
    const S = this.settings, G = S.game;
    this.game = G; this.ranked = G === 'ranked'; this.mm = null;
    const br = G === 'br' || G === 'ranked';
    this.seed = (Math.random() * 2 ** 31) | 0;
    // carte : choisie par l'hôte, sinon tirée au hasard (jamais deux fois de suite la même) ; toujours au hasard en classé
    const pickable = MAP_KEYS.filter((k) => k !== this.lastMap);
    this.map = !this.ranked && MAPS[S.map] ? S.map : pickable[(Math.random() * pickable.length) | 0];
    this.lastMap = this.map;
    // anomalie : tirée au hasard (jamais deux fois de suite la même) en battle royale et en classé, au choix de l'hôte sinon
    const anoms = ANOMALY_KEYS.filter((k) => k !== this.lastAnom);
    this.anom = G === 'arena' ? null : this.ranked || (S.anom === 'random' && br) ? anoms[(Math.random() * anoms.length) | 0] : ANOMALIES[S.anom] ? S.anom : null;
    if (this.anom) this.lastAnom = this.anom;
    const AN = this.anom;
    this.world = new World(this.seed, { arena: G === 'arena', map: this.map });
    this.speed = this.ranked ? 1 : S.speed;
    // arène et bac à sable : pas d'effondrement ni de Vide
    this.schedule = br ? makeSchedule(this.world, this.seed, this.speed) : { final: 0, phases: [], voidStart: Infinity };
    this.world.applySchedule(this.schedule);
    this.path = shipPath(this.seed);
    this.rng = new RNG(this.seed ^ 0x1234);
    this.actors.clear(); this.loot.clear(); this.crates.clear(); this.shards.clear(); this.smokes = [];
    this.lootId = 1; this.shardId = 1; this.relicN = 0; this.stormAcc = 0;
    const humans = [...this.clients.values()].filter((c) => c.joined);
    const list = []; let id = 1;
    for (const c of humans) { const a = this.newActor(id++, c.name, c.color, false); a.cid = c.cid; a.skin = c.skin; a.glider = c.glider | 0; a.ws = c.ws || []; a.kn = c.kn | 0; a.title = c.title; a.level = c.level; a.elo = c.elo || 1000; c.actor = a.id; list.push(a); }
    const avg = botBaseElo(humans.map((c) => c.elo || 1000));
    const total = G === 'arena' ? Math.max(2 * S.aSize, humans.length) : G === 'sandbox' ? humans.length + (S.sbBots ? S.sbCount : 0) : G === 'ranked' ? Math.max(30, humans.length) : Math.max(S.fill, humans.length);
    const names = this.rng.shuffle(BOT_NAMES.slice());
    for (let k = humans.length; k < total; k++) {
      const b = this.newActor(id++, names[k % names.length], this.rng.int(0, PLAYER_COLORS.length - 1), true); b.skin = this.rng.int(0, 999); b.glider = this.rng.int(0, 99);
      botCosmetics(b, this.seed);
      // classé : chaque bot a une cote proche de celle des joueurs (plus elle est haute, plus il est fort)
      if (this.ranked) { b.elo = Math.round(avg + this.rng.range(-140, 140) * this.rng.range(0.4, 1)); b.lvl = eloLvl(b.elo); }
      list.push(b);
    }
    const ts = G === 'sandbox' ? 1 : S.mode;
    if (G === 'arena') list.forEach((a, i) => { a.team = (i % 2) + 1; });
    else this.packTeams(list, ts);
    for (const a of list) { this.actors.set(a.id, a); if (!a.bot) { a.ctr = null; a.ctrDone = 0; a.ctrNext = CONTRACT.first * this.speed; } }
    for (const s of this.world.lootSpots) if (this.rng.chance(s.inside ? 0.85 : 0.6)) this.spawnTable(s.x, s.y, s.z, AN === 'or' ? 1 : 0, true);
    this.vehicles = new Map(); this.vehId = 1;
    if (G !== 'arena') for (const sp of this.world.vehicleSpots) this.addVehicle(sp.k, sp.x, sp.z, sp.ry, sp.y);
    for (const cr of this.world.crates) this.crates.set(cr.id, { id: cr.id, x: cr.x, y: cr.y, z: cr.z, sx: cr.sx, sz: cr.sz, tight: cr.tight, hex: cr.hex, opened: false, landAt: 0, q: 1 });
    this.relicTimes = br ? RELIC_TIMES.map((t) => t * this.speed) : [];
    if (AN === 'reliques') { this.relicTimes = []; for (let t = br ? 75 : 40; t < (br ? (this.schedule.voidStart - 20) : 1800); t += 60) this.relicTimes.push(t); }
    this.phase = 'match'; this.t0 = performance.now(); this.time = 0; this.snapAcc = 0; this.ended = false; this.countdownAt = 0;
    this.arena = null; this.world.gravK = AN === 'lune' ? ANOM.moonG : 1; this.world.spdK = AN === 'adrenaline' ? ANOM.speedK : 1;
    this.visK = AN === 'brume' ? ANOM.visK : 1;
    this.bty = { id: 0, next: 0 }; // prime (anomalie « Chasseurs de primes »)
    this.ctrOn = br; // contrats : battle royale et classé
    // événements de secteur : le premier après la phase de largage, puis un toutes les 1 à 2 minutes
    this.events = []; this.bombs = []; this.evId = 1; this.evN = 0;
    this.pieces = new Map(); this.pieceId = 1; this.raceBest = null; // constructions du bac à sable créatif
    this.evKinds = this.rng.shuffle(MAPS[this.map].events.slice());
    this.evNext = G === 'arena' ? Infinity : AN === 'chaos' ? (G === 'sandbox' ? 15 : 50 * this.speed) : (G === 'sandbox' ? 45 : 100 * this.speed);
    if (G === 'arena') { this.arena = { round: 0, score: [0, 0, 0], need: Math.ceil(S.rounds / 2), max: S.rounds, liveAt: 0, nextAt: 0, endAt: 0 }; this.startRound(); }
    this.actorInfo = list.map((a) => ({ id: a.id, name: a.name, color: a.color, team: a.team, bot: a.bot, skin: a.skin | 0, glider: a.glider | 0, title: a.title || '', level: a.level || 0, elo: this.ranked ? a.elo || 1000 : 0, ws: a.ws || [], kn: a.kn | 0 }));
    for (const c of humans) { c.ready = false; c.loaded = c.cid === this.hostCid; c.startTries = 0; this.sendStart(c); }
  }
  // Équipes : les amis venus ensemble restent groupés, puis les bots complètent les équipes incomplètes
  packTeams(list, ts) {
    const groups = new Map(), teams = [];
    for (const a of list) {
      if (a.bot) continue;
      const c = this.clients.get(a.cid), k = (c && c.party) || 'c' + a.cid;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(a);
    }
    const place = (chunk) => { const t = teams.find((x) => x.length + chunk.length <= ts); if (t) t.push(...chunk); else teams.push([...chunk]); };
    for (const g of [...groups.values()].sort((x, y) => y.length - x.length)) for (let i = 0; i < g.length; i += ts) place(g.slice(i, i + ts));
    for (const b of list.filter((a) => a.bot)) place([b]);
    teams.forEach((t, i) => { for (const a of t) a.team = i + 1; });
  }
  botLvl(a) { return this.ranked ? (a && a.lvl != null ? a.lvl : 2) : this.settings.botLevel; }
  // ---------- Véhicules ----------
  addVehicle(k, x, z, yaw, y) {
    if (!VEH[k]) return null;
    const W = this.world;
    if (y == null) { const w = k === 'boat' ? waterSurface(W, x, z) : null; y = w != null ? w + 0.02 : W.groundAt(x, z); }
    if (!Number.isFinite(y)) return null;
    const v = newVehicle(this.vehId++, k, x, y, z, yaw);
    this.vehicles.set(v.id, v);
    return v;
  }
  vehInfo(v) { return [v.id, v.k, r2(v.x), r2(v.y), r2(v.z), r2(v.yaw), v.driver]; }
  spawnVehicle(k, x, z, yaw) { // mode créatif
    if (this.vehicles.size >= 80) return;
    const v = this.addVehicle(k, x, z, yaw); if (v) this.broadcast({ t: 'vadd', v: this.vehInfo(v) });
  }
  releaseVeh(a) {
    const v = this.vehicles.get(a.veh); a.veh = 0;
    if (!v || v.driver !== a.id) return;
    v.driver = 0;
    this.broadcast({ t: 'veh', id: v.id, a: 0, s: [r2(v.x), r2(v.y), r2(v.z), r2(v.yaw)] });
  }
  // ---------- Arène ----------
  startRound() {
    const A = this.arena, W = this.world, t = this.time;
    A.round++;
    // règle de la manche : la première est classique, puis on alterne les variantes
    if (!A.rules || !A.rules.length) A.rules = this.rng.shuffle(['lowgrav', 'anchor', 'snipers', 'normal']);
    A.rule = A.round === 1 ? 'normal' : A.rules.pop();
    W.gravK = A.rule === 'lowgrav' ? 0.38 : 1;
    const side = { 1: W.hexes.find((h) => h.q === -1 && h.r === 0), 2: W.hexes.find((h) => h.q === 1 && h.r === 0) };
    const k = { 1: 0, 2: 0 }, kit = arenaKit(A.round, A.rule);
    for (const a of this.actors.values()) {
      if (a.left) continue;
      const h = side[a.team] || W.hexes[0], i = k[a.team]++;
      const ang = i * 2.39, r = i ? 3 + i * 1.6 : 0;
      const x = h.cx + Math.cos(ang) * r, z = h.cz + Math.sin(ang) * r, y = W.groundAt(x, z) + 0.2;
      const yaw = Math.atan2(x, z); // face au centre de l'arène
      Object.assign(a, { st: 'alive', hp: 100, sh: 100, shMax: 100, x, y, z, yaw, f: 0, echoUsed: true, place: 0, res: 0 });
      a.spawn = { x, y, z, yaw, mode: 'walk', kit, hp: 100, sh: 100, shMax: 100 };
      if (a.bot) {
        a.body = Object.assign(makeBody(x, y, z), { mode: 'walk' }); a.body.yaw = yaw; a.brain = this.newBrain();
        a.inv = { w: kit.slots.map((w) => (w ? { ...w } : null)), active: 0, items: { pansement: 2, kit: 0, cellule: 2, batterie: 0 }, armor: 2 };
      } else if (a.cid && A.round > 1) this.send(a.cid, { t: 'spawn', ...a.spawn });
    }
    for (const [id] of this.shards) this.shards.delete(id);
    A.liveAt = t + 3; A.ot = A.liveAt + ARENA_OT.after;
    if (A.round > 1) this.broadcast({ t: 'round', ...this.roundInfo() });
  }
  roundInfo() { const A = this.arena; return { n: A.round, max: A.max, score: [A.score[1], A.score[2]], need: A.need, live: A.liveAt, rule: A.rule || 'normal', ot: A.ot || 0 }; }
  checkRound() {
    const A = this.arena; if (A.nextAt || A.endAt) return;
    const alive = { 1: 0, 2: 0 };
    for (const o of this.actors.values()) if (o.st !== 'dead' && !o.left) alive[o.team] = (alive[o.team] || 0) + 1;
    if (alive[1] && alive[2]) return;
    const win = alive[1] ? 1 : alive[2] ? 2 : 0;
    if (win) A.score[win]++;
    const over = A.score[1] >= A.need || A.score[2] >= A.need || A.round >= A.max;
    this.broadcast({ t: 'round', ...this.roundInfo(), win, done: true, over });
    A.ot = 0;
    if (over) A.endAt = this.time + 3; else A.nextAt = this.time + 4.5;
  }
  finishArena() {
    const A = this.arena;
    this.phase = 'ended';
    const win = A.score[1] > A.score[2] ? 1 : A.score[2] > A.score[1] ? 2 : 0;
    for (const o of this.actors.values()) o.place = !win || o.team === win ? 1 : 2;
    const stats = [...this.actors.values()].map((o) => ({ id: o.id, name: o.name, team: o.team, kills: o.kills, dmg: Math.round(o.dmg), place: o.place, bot: o.bot }))
      .sort((a, b) => a.place - b.place || b.kills - a.kills);
    this.broadcast({ t: 'end', win, stats, time: Math.round(this.time), arena: [A.score[1], A.score[2]] });
  }
  // ---------- Bac à sable : réapparition en chute libre au-dessus d'un secteur ----------
  respawn(a) {
    const W = this.world, h = this.rng.pick(W.hexes.filter((x) => x.state === 'stable'));
    const x = h.cx + this.rng.range(-30, 30), z = h.cz + this.rng.range(-30, 30), y = Math.max(W.groundAt(x, z), 0) + 70;
    Object.assign(a, { st: 'alive', hp: 100, sh: 0, shMax: 0, x, y, z, f: F.fall, respawnAt: 0, echoUsed: true });
    const kit = { slots: [{ key: 'aiguille', rarity: 1, mag: 14 }, null], ammo: { light: 60, heavy: 0, shells: 0, energy: 0 }, items: { pansement: 1, kit: 0, cellule: 0, batterie: 0, onde: 0, brume: 0 }, armor: -1 };
    if (a.bot) {
      a.body = Object.assign(makeBody(x, y, z), { mode: 'fall' }); a.brain = this.newBrain();
      a.brain.goal = { x: x + this.rng.range(-20, 20), z: z + this.rng.range(-20, 20) };
      a.inv = { w: [{ key: 'aiguille', rarity: 1, mag: 14 }, null], active: 0, items: { pansement: 1, kit: 0, cellule: 0, batterie: 0 }, armor: -1 };
    } else if (a.cid) this.send(a.cid, { t: 'spawn', x, y, z, yaw: this.rng.range(0, 6.28), mode: 'fall', kit, hp: 100, sh: 0, shMax: 0 });
    this.broadcast({ t: 'respawn', id: a.id });
  }
  // Message de départ (renvoyé tant que le joueur n'a pas confirmé être entré en partie)
  sendStart(c) {
    c.startSent = performance.now(); c.startTries++;
    const S = this.settings, a = this.actors.get(c.actor);
    this.send(c.cid, { t: 'start', seed: this.seed, map: this.map, speed: this.speed, mode: this.game === 'sandbox' ? 1 : this.game === 'arena' ? S.aSize : S.mode, me: c.actor, actors: this.actorInfo, loot: [...this.loot.values()], time: this.time || 0,
      game: this.game, ranked: this.ranked, opts: { names: this.game === 'sandbox' ? S.names : 0, creative: this.game === 'sandbox' ? S.creative : 0 },
      spawn: this.arena && a ? a.spawn : null, round: this.arena ? this.roundInfo() : null, veh: [...this.vehicles.values()].map((v) => this.vehInfo(v)), ev: this.events || [], pieces: [...(this.pieces || new Map()).values()], anom: this.anom || null, ctr: a ? a.ctr || null : null });
  }

  // ---------- Butin ----------
  rollRarity(q) { return this.rng.weightedIndex(RAR_WEIGHTS[q]); }
  addLoot(l, quiet) {
    l.id = this.lootId++;
    const h = this.world.hexAt(l.x, l.z);
    l.hx = h ? h.i : -1; l.by = l.y - (h ? h.offsetY : 0);
    this.loot.set(l.id, l);
    if (!quiet) this.broadcast({ t: 'loot+', l: [l] });
    return l;
  }
  spawnTable(x, y, z, q, quiet) {
    const R = this.rng; const roll = R.next();
    const out = [];
    if (roll < 0.34) {
      const key = R.weighted(WEAPON_WEIGHTS); const rar = this.rollRarity(q);
      out.push({ k: 'w', key, rar, n: 1 });
      out.push({ k: 'a', key: WEAPONS[key].ammo, rar: 0, n: AMMO[WEAPONS[key].ammo].pack });
    } else if (roll < 0.56) { const key = R.pick(AMMO_KEYS); out.push({ k: 'a', key, rar: 0, n: AMMO[key].pack }); }
    else if (roll < 0.70) { const key = R.chance(0.72) ? 'pansement' : 'kit'; out.push({ k: 'i', key, rar: key === 'kit' ? 2 : 0, n: key === 'pansement' ? 2 : 1 }); }
    else if (roll < 0.84) { const key = R.chance(0.72) ? 'cellule' : 'batterie'; out.push({ k: 'i', key, rar: key === 'batterie' ? 2 : 1, n: key === 'cellule' ? 2 : 1 }); }
    else if (roll < 0.93) out.push({ k: 'r', key: 'plaque', rar: this.rollRarity(q), n: 1 });
    else { const key = R.chance(0.6) ? 'onde' : 'brume'; out.push({ k: 'i', key, rar: 1, n: 1 }); }
    out.forEach((l, i) => {
      const a = i * 2.1 + R.range(0, 1), d = i ? 0.8 : 0;
      l.x = x + Math.cos(a) * d; l.z = z + Math.sin(a) * d; l.y = y;
      this.addLoot(l, quiet);
    });
  }
  spawnAround(items, x, y, z, tight) {
    const out = [];
    items.forEach((it, i) => {
      const a = (i / Math.max(1, items.length)) * Math.PI * 2, d = (items.length > 1 ? 1.0 + (i % 3) * 0.5 : 0) * (tight ? 0.55 : 1);
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      let gy = this.world.groundAt(px, pz);
      if (gy < -1e9 || Math.abs(gy - y) > 2.5) gy = y;
      out.push(this.addLoot({ k: it.k, key: it.key, rar: it.rar | 0, n: it.n | 0 || 1, x: px, y: Math.max(gy, y - 0.2) + 0.05, z: pz }, true));
    });
    if (out.length) this.broadcast({ t: 'loot+', l: out });
  }
  openCrate(cr) {
    if (cr.opened) return;
    cr.opened = true;
    this.broadcast({ t: 'crate', id: cr.id });
    const R = this.rng; const n = cr.q === 2 ? 4 : R.int(3, 4);
    const items = [];
    if (cr.q === 2) {
      const key = R.chance(0.5) ? 'orage' : R.pick(['lancier', 'strate', 'refracteur', 'ruche']);
      items.push({ k: 'w', key, rar: 3, n: 1 }, { k: 'a', key: WEAPONS[key].ammo, n: AMMO[WEAPONS[key].ammo].pack * 2 },
        { k: 'r', key: 'plaque', rar: R.chance(0.5) ? 3 : 2, n: 1 }, { k: 'i', key: 'batterie', rar: 2, n: 2 }, { k: 'i', key: 'kit', rar: 2, n: 1 });
    } else {
      for (let i = 0; i < n; i++) {
        const roll = R.next();
        const cq = this.anom === 'or' ? 2 : 1;
        if (roll < 0.4) { const key = R.weighted(WEAPON_WEIGHTS); items.push({ k: 'w', key, rar: this.rollRarity(cq), n: 1 }, { k: 'a', key: WEAPONS[key].ammo, n: AMMO[WEAPONS[key].ammo].pack }); i++; }
        else if (roll < 0.6) items.push({ k: 'r', key: 'plaque', rar: this.rollRarity(cq), n: 1 });
        else if (roll < 0.8) items.push(R.chance(0.5) ? { k: 'i', key: 'batterie', rar: 2, n: 1 } : { k: 'i', key: 'kit', rar: 2, n: 1 });
        else items.push({ k: 'i', key: R.pick(['cellule', 'pansement', 'onde', 'brume']), rar: 1, n: 2 });
      }
    }
    const h = this.world.hexes[cr.hex];
    this.spawnAround(items, cr.sx != null ? cr.sx : cr.x, cr.y + (h ? h.offsetY : 0) + 0.1, cr.sz != null ? cr.sz : cr.z, cr.tight);
  }

  // ---------- Messages de partie ----------
  onMatchMsg(c, m) {
    const a = this.actors.get(c.actor); if (!a) return;
    const t = this.time;
    switch (m.t) {
      case 'st':
        if (a.st === 'dead') return;
        if ([m.x, m.y, m.z, m.yaw, m.pitch].every(Number.isFinite)) {
          if (a.veh && a.ctr && a.ctr.k === 'route') { const d = Math.hypot(m.x - a.x, m.z - a.z); if (d < 12) this.ctrProgress(a, 'route', d); }
          a.x = m.x; a.y = m.y; a.z = m.z; a.yaw = m.yaw; a.pitch = m.pitch;
        }
        a.f = m.f | 0; a.w = clamp(m.w | 0, 0, WEAPON_IDS.length - 1); a.r = clamp(m.r | 0, 0, 3); a.gp = m.g || null;
        if (a.veh && Array.isArray(m.v) && m.v[0] === a.veh && m.v.every(Number.isFinite)) {
          const v = this.vehicles.get(a.veh); if (v) { [, v.x, v.y, v.z, v.yaw, v.pitch, v.roll] = m.v; }
        }
        break;
      case 'veh': { // monter / descendre d'un véhicule
        const v = this.vehicles.get(m.id); if (!v) return;
        if (m.on) {
          if (a.st !== 'alive' || a.veh || v.driver || Math.hypot(v.x - a.x, v.z - a.z) > VEH[v.k].r + 4 || Math.abs(v.y - a.y) > 4) return;
          v.driver = a.id; a.veh = v.id;
          this.broadcast({ t: 'veh', id: v.id, a: a.id });
        } else if (a.veh === v.id) {
          if (Array.isArray(m.s) && m.s.length === 4 && m.s.every(Number.isFinite)) [v.x, v.y, v.z, v.yaw] = m.s;
          this.releaseVeh(a);
        }
        break;
      }
      case 'ram': { // renversé par un véhicule
        if (this.phase !== 'match' || a.st !== 'alive' || !a.veh) return;
        const v = this.vehicles.get(a.veh), o = this.actors.get(m.v); if (!v || !o || o.st !== 'alive' || o.team === a.team || o.veh) return;
        if (Math.hypot(o.x - v.x, o.z - v.z) > VEH[v.k].r + 3.5) return;
        const now = this.time; o.ramT = o.ramT || {};
        if (now - (o.ramT[a.id] || -9) < 0.8) return; o.ramT[a.id] = now;
        this.damage(o, clamp((+m.s || 0) * 3.2, 15, 110), a, 'veh');
        break;
      }
      case 'hit': {
        if (this.phase !== 'match' || a.st !== 'alive') return;
        const v = this.actors.get(m.v); if (!v || v === a) return;
        const dmg = clamp(+m.d || 0, 0, 300);
        if (Math.hypot(v.x - a.x, v.y - a.y, v.z - a.z) > 480) return;
        this.damage(v, dmg, a, m.w, !!m.h);
        if (Array.isArray(m.kb) && v.st === 'alive') {
          if (v.bot) { v.body.vx += m.kb[0]; v.body.vy += m.kb[1]; v.body.vz += m.kb[2]; }
          else if (v.cid) this.send(v.cid, { t: 'kb', v: m.kb });
        }
        break;
      }
      case 'shot': case 'proj': m.a = a.id; this.broadcast(m, c.cid); break;
      case 'boom':
        m.a = a.id; this.broadcast(m, c.cid);
        if (m.k === 'brume') this.smokes.push({ x: m.x, y: m.y, z: m.z, r: 6, until: t + 12 });
        break;
      case 'take': {
        const l = this.loot.get(m.id); if (!l) return;
        const ly = l.by + (l.hx >= 0 ? this.world.hexes[l.hx].offsetY : 0);
        if (Math.hypot(l.x - a.x, ly - a.y, l.z - a.z) > 5) return;
        this.loot.delete(l.id); this.broadcast({ t: 'loot-', ids: [l.id] });
        this.send(c.cid, { t: 'got', l });
        break;
      }
      case 'drop': {
        if (!Array.isArray(m.items)) return;
        const items = m.items.slice(0, 20).filter((it) => it && ((it.k === 'w' && WEAPONS[it.key]) || (it.k === 'a' && AMMO[it.key]) || (it.k === 'i' && ITEMS[it.key]) || (it.k === 'r')));
        const x = Number.isFinite(m.x) ? m.x : a.x, y = Number.isFinite(m.y) ? m.y : a.y, z = Number.isFinite(m.z) ? m.z : a.z;
        if (y < P.voidY + 20) return;
        this.spawnAround(items.map((it) => ({ k: it.k, key: it.key, rar: clamp(it.rar | 0, 0, 3), n: clamp(it.n | 0, 1, 400) })), x, y, z);
        break;
      }
      case 'open': {
        const cr = this.crates.get(m.id); if (!cr || cr.opened || t < cr.landAt) return;
        const h = this.world.hexes[cr.hex];
        if (Math.hypot(cr.x - a.x, cr.z - a.z) > 4.5 || Math.abs(cr.y + h.offsetY - a.y) > 4) return;
        this.openCrate(cr);
        this.ctrProgress(a, 'pillage', 1);
        break;
      }
      case 'heal':
        if (a.st !== 'alive') return;
        a.hp = Math.min(100, a.hp + clamp(+m.hp || 0, 0, 100));
        a.sh = Math.min(a.shMax, a.sh + clamp(+m.sh || 0, 0, 125));
        break;
      case 'armor': a.shMax = m.r >= 0 ? ARMOR_MAX[clamp(m.r | 0, 0, 3)] : 0; a.sh = Math.min(a.sh, a.shMax); break;
      case 'void': if (a.st === 'alive') this.kill(a, this.actors.get(a.lastAtk) && t - a.lastAtkT < 8 ? this.actors.get(a.lastAtk) : null, 'void'); break;
      case 'shard': {
        const s = this.shards.get(m.id); if (!s || s.owner !== a.id || a.st !== 'echo') return;
        if (Math.hypot(s.x - a.x, s.y - a.y - 0.8, s.z - a.z) > 7) return;
        this.collectShard(a, s);
        break;
      }
      case 'pulse': {
        if (a.st !== 'alive' || a.res < 100) return;
        a.res = 0;
        const ids = [];
        for (const o of this.actors.values()) if (o.team !== a.team && o.st !== 'dead' && Math.hypot(o.x - a.x, o.z - a.z) < RESONANCE.radius) ids.push(o.id);
        this.broadcast({ t: 'pulse', a: a.id, ids, x: a.x, y: a.y, z: a.z });
        break;
      }
      case 'cspawn': { // mode créatif : faire apparaître n'importe quel objet à ses pieds
        if (this.game !== 'sandbox' || !this.settings.creative || a.st !== 'alive') return;
        const rar = clamp(m.rar | 0, 0, 3), items = [];
        if (m.k === 'w' && WEAPONS[m.key] && m.key !== 'fists') { items.push({ k: 'w', key: m.key, rar }); items.push({ k: 'a', key: WEAPONS[m.key].ammo, n: AMMO[WEAPONS[m.key].ammo].pack * 3 }); }
        else if (m.k === 'a' && AMMO[m.key]) items.push({ k: 'a', key: m.key, n: AMMO[m.key].pack * 3 });
        else if (m.k === 'i' && ITEMS[m.key]) items.push({ k: 'i', key: m.key, rar: 1, n: ITEMS[m.key].max });
        else if (m.k === 'r') items.push({ k: 'r', key: 'plaque', rar });
        else if (m.k === 'v' && VEH[m.key]) { const d = VEH[m.key].r + (m.key === 'heli' ? 6 : 3.5); this.spawnVehicle(m.key, a.x - Math.sin(a.yaw) * d, a.z - Math.cos(a.yaw) * d, a.yaw); return; }
        if (items.length) this.spawnAround(items, a.x - Math.sin(a.yaw) * 1.6, a.y, a.z - Math.cos(a.yaw) * 1.6, true);
        break;
      }
      // ---------- Constructions (bac à sable créatif) ----------
      case 'build': case 'buildN': {
        if (this.game !== 'sandbox' || !this.settings.creative) return;
        const list = m.t === 'build' ? [m] : Array.isArray(m.l) ? m.l.slice(0, 200) : [];
        const now = Date.now(); if (m.t === 'build' && now - (a.buildT || 0) < 60) return; a.buildT = now;
        const b = this.world.bounds, out = [];
        let gn = Math.max(-1, ...[...this.pieces.values()].filter((p) => p.k === 'gate').map((p) => p.n));
        const gates = list.filter((q) => q && q.k === 'gate').sort((p, q) => (p.n | 0) - (q.n | 0));
        for (const q of list) {
          if (!q || !PIECES[q.k] || this.pieces.size >= PIECE_MAX) continue;
          const x = +q.x, y = +q.y, z = +q.z;
          if (![x, y, z].every(Number.isFinite) || x < b.minX - 20 || x > b.maxX + 20 || z < b.minZ - 20 || z > b.maxZ + 20 || y < -60 || y > 400) continue;
          const p = { id: this.pieceId++, k: q.k, x: r2(x), y: r2(y), z: r2(z), r: (q.r | 0) & 3, o: a.id };
          if (p.k === 'gate') p.n = gn + 1 + gates.indexOf(q);
          if (!this.world.addPiece(p)) continue;
          this.pieces.set(p.id, p); out.push(p);
        }
        if (out.length) this.broadcast({ t: 'piece+', l: out });
        break;
      }
      case 'unbuild': case 'clearb': {
        if (this.game !== 'sandbox' || !this.settings.creative) return;
        const ids = m.t === 'unbuild' ? [m.id] : [...this.pieces.values()].filter((p) => p.o === a.id || (m.all && c.cid === this.hostCid)).map((p) => p.id);
        const gone = ids.filter((id) => this.pieces.delete(id) && (this.world.removePiece(id), true));
        if (gone.length) this.broadcast({ t: 'piece-', ids: gone });
        break;
      }
      case 'race': { // tour de circuit terminé : record de la partie
        if (this.game !== 'sandbox') return;
        const ms = Math.round(+m.ms); if (!(ms >= 1500 && ms < 3.6e6)) return;
        const rec = !this.raceBest || ms < this.raceBest.ms; if (rec) this.raceBest = { ms, name: a.name };
        this.broadcast({ t: 'racefin', id: a.id, ms, rec, best: this.raceBest.ms, bestN: this.raceBest.name });
        break;
      }
      case 'ping':
        for (const o of this.actors.values()) if (o.team === a.team && o.cid) this.send(o.cid, { t: 'ping', a: a.id, x: m.x, y: m.y, z: m.z, k: String(m.k || 'go').slice(0, 10) });
        break;
      case 'emote': { // émote : relayée à tout le monde (1 par seconde au plus)
        const now = Date.now(), k = String(m.k || '');
        if (a.st !== 'alive' || !/^[a-z]{2,8}$/.test(k) || now - (a.emoteT || 0) < 1000) return;
        a.emoteT = now; this.broadcast({ t: 'emote', id: a.id, k });
        break;
      }
    }
  }

  // ---------- Dégâts / éliminations ----------
  damage(v, amt, att, w, head) {
    if (this.phase !== 'match' || v.st === 'dead') return;
    if (this.arena && this.time < this.arena.liveAt) return;
    if (att && att !== v && att.team === v.team) return;
    if (v.st === 'echo') {
      v.echoHp -= amt;
      if (att && att.cid) this.send(att.cid, { t: 'hitc', v: v.id, amt: Math.round(amt), head, echo: true, kill: v.echoHp <= 0 });
      if (v.echoHp <= 0) {
        v.st = 'dead'; this.onDead(v);
        for (const [id, s] of this.shards) if (s.owner === v.id) this.shards.delete(id);
        this.broadcast({ t: 'kill', k: att ? att.id : 0, v: v.id, w: 'disperse' });
        this.checkWin();
      }
      return;
    }
    if (v.st !== 'alive') return;
    if (w === 'fists' && this.arena && this.arena.rule === 'anchor') amt *= 1.8;
    let rest = amt, sb = false;
    if (v.sh > 0) { const ab = Math.min(v.sh, rest); v.sh -= ab; rest -= ab; if (v.sh <= 0.01 && ab > 0) { v.sh = 0; sb = true; } }
    v.hp -= rest; v.hurtAt = this.time;
    if (att && att !== v) { this.ctrProgress(att, 'degats', amt); att.dmg += amt; att.res = Math.min(100, att.res + amt * RESONANCE.perDmg); v.lastAtk = att.id; v.lastAtkT = this.time; }
    if (v.cid) this.send(v.cid, { t: 'dmg', a: att ? att.id : 0, amt: Math.round(amt), x: att ? att.x : v.x, z: att ? att.z : v.z, sb, w });
    if (att && att.cid && att !== v) this.send(att.cid, { t: 'hitc', v: v.id, amt: Math.round(amt), head, sb, kill: v.hp <= 0 });
    if (v.bot) { v.brain.hurtBy = att ? att.id : 0; v.brain.hurtT = this.time; }
    if (v.hp <= 0) this.kill(v, att, w, head);
  }
  kill(v, att, w, head, noEcho) {
    if (v.st !== 'alive') return;
    if (v.veh) this.releaseVeh(v);
    v.hp = 0; v.sh = 0;
    const t = this.time;
    const canEcho = !noEcho && (this.game === 'br' || this.game === 'ranked') && !v.echoUsed && w !== 'void' && w !== 'leave' && w !== 'storm' && t < this.schedule.phases[3].warn && this.phase === 'match';
    if (v.bot) this.dropBotInv(v);
    if (canEcho) {
      v.st = 'echo'; v.echoUsed = true; v.echoHp = ECHO.hp; v.echoUntil = t + ECHO.time; v.shards = 0;
      if (v.bot) { v.body.mode = 'echo'; v.body.vy = 2; v.inv.w = [null, null]; v.inv.armor = -1; v.shMax = 0; }
      this.spawnShards(v);
    } else { v.st = 'dead'; this.onDead(v); if (this.game === 'sandbox') v.respawnAt = t + 4; }
    if (att && att !== v) {
      att.kills++; att.res = Math.min(100, att.res + RESONANCE.perKill);
      this.ctrProgress(att, 'chasse', 1);
      // anomalie « Festin » : chaque élimination soigne
      if (this.anom === 'festin' && att.st === 'alive') { att.hp = Math.min(100, att.hp + 50); att.sh = Math.min(att.shMax, att.sh + 25); if (att.cid) this.send(att.cid, { t: 'feast' }); }
    }
    this.broadcast({ t: 'kill', k: att && att !== v ? att.id : 0, v: v.id, w, h: !!head, e: canEcho });
    if (this.anom === 'primes' && this.bty.id === v.id) this.claimBounty(v, att && att !== v ? att : null);
    this.checkWin();
  }
  onDead(a) {
    a.deathT = this.time;
    const teamAlive = [...this.actors.values()].some((o) => o.team === a.team && o.st !== 'dead');
    if (!teamAlive) {
      const teams = new Set(); for (const o of this.actors.values()) if (o.st !== 'dead') teams.add(o.team);
      const place = teams.size + 1;
      for (const o of this.actors.values()) if (o.team === a.team) o.place = place;
    }
  }
  checkWin() {
    if (this.phase !== 'match') return;
    if (this.game === 'sandbox') return;
    if (this.game === 'arena') { this.checkRound(); return; }
    const teams = new Set(); for (const o of this.actors.values()) if (o.st !== 'dead') teams.add(o.team);
    if (teams.size <= 1) {
      this.phase = 'ended';
      const win = [...teams][0] || 0;
      for (const o of this.actors.values()) if (o.team === win) o.place = 1;
      const stats = [...this.actors.values()].map((o) => ({ id: o.id, name: o.name, team: o.team, kills: o.kills, dmg: Math.round(o.dmg), place: o.place || 1, bot: o.bot }))
        .sort((a, b) => a.place - b.place || b.kills - a.kills);
      this.broadcast({ t: 'end', win, stats, time: Math.round(this.time) });
    }
  }
  spawnShards(a) {
    const W = this.world, list = [];
    for (let k = 0; k < ECHO.shards; k++) {
      for (let tries = 0; tries < 30; tries++) {
        const ang = this.rng.range(0, Math.PI * 2), d = this.rng.range(16, 42);
        const x = a.x + Math.cos(ang) * d, z = a.z + Math.sin(ang) * d;
        const h = W.hexAt(x, z);
        if (!h || h.state !== 'stable' || h.warnAt < this.time + ECHO.time) { if (tries < 29) continue; }
        const g = W.groundAt(x, z); if (g < -1e9) continue;
        const s = { id: 's' + this.shardId++, owner: a.id, x, y: g + 1.3, z };
        this.shards.set(s.id, s); list.push(s); break;
      }
    }
    if (list.length < ECHO.shards) { // fallback : autour du centre du secteur final
      const fh = W.hexes[this.schedule.final];
      while (list.length < ECHO.shards) {
        const x = fh.cx + this.rng.range(-20, 20), z = fh.cz + this.rng.range(-20, 20);
        const s = { id: 's' + this.shardId++, owner: a.id, x, y: W.groundAt(x, z) + 1.3, z };
        this.shards.set(s.id, s); list.push(s);
      }
    }
    this.broadcast({ t: 'shards', o: a.id, l: list, until: a.echoUntil });
  }
  collectShard(a, s) {
    this.shards.delete(s.id);
    a.shards++;
    this.broadcast({ t: 'shard-', id: s.id, o: a.id, n: a.shards });
    if (a.shards >= ECHO.shards) {
      for (const [id, o] of this.shards) if (o.owner === a.id) this.shards.delete(id);
      a.st = 'alive'; a.hp = ECHO.reviveHp; a.sh = 0; a.shMax = 0;
      if (a.bot) { a.body.mode = 'walk'; a.inv.w = [{ key: 'aiguille', rarity: 0, mag: 14 }, null]; a.inv.active = 0; }
      this.broadcast({ t: 'revive', id: a.id, x: a.x, y: a.y, z: a.z });
    }
  }
  dropBotInv(a) {
    const items = [];
    for (const w of a.inv.w) if (w) { items.push({ k: 'w', key: w.key, rar: w.rarity, n: 1 }); if (WEAPONS[w.key].ammo) items.push({ k: 'a', key: WEAPONS[w.key].ammo, n: AMMO[WEAPONS[w.key].ammo].pack }); }
    if (a.inv.armor >= 0) items.push({ k: 'r', key: 'plaque', rar: a.inv.armor, n: 1 });
    for (const k in a.inv.items) if (a.inv.items[k] > 0) items.push({ k: 'i', key: k, rar: 1, n: a.inv.items[k] });
    a.inv.items = { pansement: 0, kit: 0, cellule: 0, batterie: 0 };
    if (a.y > P.voidY + 20) this.spawnAround(items, a.x, a.y, a.z);
  }

  // ---------- Boucle ----------
  tick() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this._last) / 1000); this._last = now;
    if (this.phase === 'lobby') {
      if (this.countdownAt && now >= this.countdownAt) { this.countdownAt = 0; this.startMatch(); }
      if (this.mm) {
        const humans = [...this.clients.values()].filter((c) => c.joined).length;
        if (now >= this.mm.until || humans >= 20) this.startMatch();
        else if (now - (this.mmSent || 0) > 1000) { this.mmSent = now; this.sendLobby(); }
      }
      return;
    }
    if (this.phase !== 'match' && this.phase !== 'ended') return;
    this.time = (now - this.t0) / 1000;
    // joueurs qui n'ont pas confirmé leur entrée en partie : on renvoie le départ
    for (const c of this.clients.values()) if (c.joined && !c.loaded && c.actor && c.startTries < 12 && now - c.startSent > 4000) this.sendStart(c);
    const t = this.time;
    this.world.updateHexes(t);
    if (this.phase === 'match') {
      // Reliquaires
      if (this.relicN < this.relicTimes.length && t >= this.relicTimes[this.relicN]) { this.spawnRelic(); this.relicN++; }
      if (this.arena) {
        const A = this.arena;
        if (A.nextAt && t >= A.nextAt) { A.nextAt = 0; this.startRound(); }
        if (A.endAt && t >= A.endAt) { A.endAt = 0; this.finishArena(); }
        // prolongation : hors de la zone qui rétrécit, on perd des PV
        const R = otRadius(A.ot, t, ARENA_OT);
        if (R < Infinity) {
          if (t - (A.otLast || 0) >= 0.5) { A.otLast = t; for (const a of this.actors.values()) if (a.st === 'alive' && Math.hypot(a.x, a.z) > R) this.damage(a, ARENA_OT.dps / 2, null, 'storm'); }
        }
      }
      this.tickEvents(t);
      if (this.game === 'sandbox') for (const a of this.actors.values()) if (a.st === 'dead' && a.respawnAt && t >= a.respawnAt && !a.left) this.respawn(a);
      for (const a of this.actors.values()) if (a.bot) this.updateBot(a, dt, t);
      const storm = t > this.schedule.voidStart;
      if (storm) this.stormAcc += dt;
      const stormTick = this.stormAcc >= 1; if (stormTick) this.stormAcc -= 1;
      for (const a of this.actors.values()) {
        if (a.st === 'alive' && a.y < P.voidY) { const la = this.actors.get(a.lastAtk); this.kill(a, la && t - a.lastAtkT < 8 ? la : null, 'void'); }
        if (a.st === 'alive' && a.f & F.ship) { /* rien */ }
        if (a.st === 'echo' && t > a.echoUntil) {
          a.st = 'dead'; this.onDead(a);
          for (const [id, s] of this.shards) if (s.owner === a.id) this.shards.delete(id);
          this.broadcast({ t: 'kill', k: 0, v: a.id, w: 'fade' }); this.checkWin();
        }
        if (a.st === 'alive') a.res = Math.min(100, a.res + RESONANCE.passive * dt);
        // anomalie « Adrénaline » : on regagne des PV après quelques secondes sans être touché
        if (this.anom === 'adrenaline' && a.st === 'alive' && a.hp < 100 && t - (a.hurtAt ?? -99) > ANOM.regenDelay) a.hp = Math.min(100, a.hp + ANOM.regen * dt);
        if (storm && stormTick && a.st === 'alive') this.damage(a, 2 + Math.floor((t - this.schedule.voidStart) / 8) * 2, null, 'storm');
        // lave du volcan : brûle vite
        if (a.st === 'alive' && this.world.ponds.length && this.world.lavaAt(a.x, a.z, a.y)) { a.lavaAcc = (a.lavaAcc || 0) + dt; if (a.lavaAcc >= 0.25) { a.lavaAcc = 0; this.damage(a, 6, null, 'lava'); } }
        // sources chaudes : on y regagne des PV (5 par seconde)
        if (a.st === 'alive' && a.hp < 100 && this.world.springN && this.world.springAt(a.x, a.z, a.y)) a.hp = Math.min(100, a.hp + 5 * dt);
      }
      this.smokes = this.smokes.filter((s) => s.until > t);
      if (this.anom === 'primes') this.tickBounty(t);
      if (this.ctrOn) this.tickContracts(t);
    }
    this.snapAcc += dt;
    if (this.snapAcc >= 1 / 15) {
      this.snapAcc = 0;
      const arr = [];
      for (const a of this.actors.values()) arr.push([a.id, r2(a.x), r2(a.y), r2(a.z), r2(a.yaw), r2(a.pitch), Math.ceil(a.hp), Math.ceil(a.sh), a.shMax, ST[a.st], a.f | 0, a.w | 0, a.r | 0, Math.floor(a.res), a.gp || 0]);
      const vh = [];
      for (const v of this.vehicles.values()) if (v.driver) vh.push([v.id, r2(v.x), r2(v.y), r2(v.z), r2(v.yaw), r2(v.pitch), r2(v.roll)]);
      this.broadcast(vh.length ? { t: 's', time: Math.round(t * 1000) / 1000, a: arr, vh } : { t: 's', time: Math.round(t * 1000) / 1000, a: arr });
    }
  }
  // ---------- Événements de secteur ----------
  tickEvents(t) {
    const W = this.world;
    if (t >= this.evNext) this.startEvent(t);
    for (const e of this.events) {
      if (e.k !== 'lava' || t < e.t0 || t >= e.t1 || t < (e.nb || 0)) continue;
      e.nb = t + this.rng.range(0.3, 0.65);
      const h = W.hexes[e.hex]; if (h.state !== 'stable' && h.state !== 'warn') continue;
      // une bombe sur deux vise un joueur présent dans le secteur
      const inHex = [...this.actors.values()].filter((a) => a.st === 'alive' && !(a.f & F.ship) && W.hexAt(a.x, a.z) === h);
      let x, z;
      if (inHex.length && this.rng.chance(0.5)) { const a = this.rng.pick(inHex); x = a.x + this.rng.range(-7, 7); z = a.z + this.rng.range(-7, 7); }
      else { for (let k = 0; k < 8; k++) { x = h.cx + this.rng.range(-50, 50); z = h.cz + this.rng.range(-50, 50); if (hexNorm(x - h.cx, z - h.cz) < 0.9) break; } }
      const y = W.groundAt(x, z); if (!Number.isFinite(y)) continue;
      const b = { id: this.evId++, x: r2(x), y: r2(y), z: r2(z), at: t + LAVA_BOMB.fall, hex: h.i };
      this.bombs.push(b);
      this.broadcast({ t: 'evb', ...b });
    }
    if (this.bombs.length) {
      this.bombs = this.bombs.filter((b) => {
        if (t < b.at) return true;
        for (const a of this.actors.values()) {
          if (a.st !== 'alive') continue;
          const d = Math.hypot(a.x - b.x, a.y + 0.9 - b.y, a.z - b.z); if (d > LAVA_BOMB.r) continue;
          const k = 1 - d / LAVA_BOMB.r, kb = [(a.x - b.x) / (d || 1) * 9 * k, 5 + 5 * k, (a.z - b.z) / (d || 1) * 9 * k];
          this.damage(a, LAVA_BOMB.min + LAVA_BOMB.dmg * k, null, 'lava');
          if (a.st === 'alive') { if (a.bot) { a.body.vx += kb[0]; a.body.vy += kb[1]; a.body.vz += kb[2]; a.body.onGround = false; } else if (a.cid) this.send(a.cid, { t: 'kb', v: kb }); }
        }
        return false;
      });
    }
    if (this.events.length) this.events = this.events.filter((e) => t < e.t1 + 5);
  }
  startEvent(t) {
    const W = this.world;
    for (let tries = 0; tries < this.evKinds.length; tries++) {
      const k = this.evKinds[(this.evN + tries) % this.evKinds.length], E = SECTOR_EVENTS[k];
      const t0 = t + 7, t1 = t0 + E.dur;
      const ok = W.hexes.filter((h) => (E.biomes || [E.biome]).includes(h.biome) && h.state === 'stable' && h.warnAt > t1 + 10 && (k !== 'tide' || W.ponds.some((p) => p.big && p.hex === h.i)) && !this.events.some((o) => o.hex === h.i && t < o.t1 + 5));
      if (!ok.length) continue;
      const h = this.rng.pick(ok), e = { id: this.evId++, k, hex: h.i, t0, t1 };
      this.evN += tries + 1;
      this.events.push(e); W.addEvent(e);
      this.broadcast({ t: 'evt', e });
      this.evNext = this.anom === 'chaos' ? t0 + this.rng.range(16, 28) : t1 + this.rng.range(30, 65) * (this.game === 'sandbox' ? 1 : this.speed);
      return;
    }
    this.evNext = t + 40; // aucun secteur disponible pour l'instant
  }
  spawnRelic() {
    const W = this.world, t = this.time;
    const safe = W.hexes.filter((h) => h.state === 'stable' && h.warnAt > t + 50);
    const h = safe.length ? this.rng.pick(safe) : W.hexes[this.schedule.final];
    let x = h.cx, z = h.cz;
    for (let k = 0; k < 20; k++) {
      const px = h.cx + this.rng.range(-35, 35), pz = h.cz + this.rng.range(-35, 35);
      if (hexNorm(px - h.cx, pz - h.cz) > 0.8) continue;
      if (W.query(px, pz, 2).length) continue;
      x = px; z = pz; break;
    }
    const id = 1000 + this.relicN;
    const y = W.terrainH(x, z);
    const cr = { id, x, y, z, hex: h.i, opened: false, landAt: t + 14, q: 2 };
    this.crates.set(id, cr);
    this.broadcast({ t: 'relic', id, x, y, z, hex: h.i, landAt: cr.landAt });
  }

  // ---------- Anomalie « Chasseurs de primes » ----------
  // Le meilleur tueur encore en vie (2 éliminations au moins) est révélé à tous toutes les 5 s
  tickBounty(t) {
    if (t < this.bty.next) return;
    this.bty.next = t + ANOM.bountyEvery;
    let best = null;
    for (const a of this.actors.values()) {
      if (a.st !== 'alive' || (a.f & F.ship) || a.kills < ANOM.bountyKills) continue;
      if (!best || a.kills > best.kills || (a.kills === best.kills && a.id === this.bty.id)) best = a;
    }
    const id = best ? best.id : 0;
    if (id !== this.bty.id || id) this.broadcast({ t: 'bounty', id, x: best ? r2(best.x) : 0, z: best ? r2(best.z) : 0, k: best ? best.kills : 0, nw: id !== this.bty.id ? 1 : 0 });
    this.bty.id = id;
  }
  claimBounty(v, att) {
    this.bty.id = 0; this.bty.next = this.time + 3;
    const R = this.rng, key = R.pick(['orage', 'lancier', 'strate', 'refracteur', 'faucheuse']);
    const items = [{ k: 'w', key, rar: 3, n: 1 }, { k: 'a', key: WEAPONS[key].ammo, n: AMMO[WEAPONS[key].ammo].pack * 2 }, { k: 'r', key: 'plaque', rar: 3, n: 1 }, { k: 'i', key: 'batterie', rar: 2, n: 2 }, { k: 'i', key: 'kit', rar: 2, n: 1 }];
    if (v.y > P.voidY + 20) this.spawnAround(items, v.x, v.y, v.z);
    if (att) att.res = 100;
    this.broadcast({ t: 'bountyk', k: att ? att.id : 0, v: v.id });
  }

  // ---------- Contrats : une mission personnelle à la fois, récompense au sol ----------
  tickContracts(t) {
    for (const a of this.actors.values()) {
      if (a.bot || !a.cid || a.left) continue;
      if (a.st === 'dead') { if (a.ctr) { a.ctr = null; this.send(a.cid, { t: 'ctr', c: null }); } continue; }
      if (a.st !== 'alive' || (a.f & F.ship)) continue;
      const c = a.ctr;
      if (!c) { if (t >= a.ctrNext && t < this.schedule.voidStart - 40) this.offerContract(a, t); continue; }
      if (t > c.until) { a.ctr = null; a.ctrNext = t + 8; this.send(a.cid, { t: 'ctr', c: null, exp: 1 }); continue; }
      if (c.k === 'balise') {
        const h = this.world.hexes[c.hex];
        if (h && h.state !== 'stable') { a.ctr = null; a.ctrNext = t + 4; this.send(a.cid, { t: 'ctr', c: null, exp: 1 }); continue; }
        if (Math.hypot(a.x - c.x, a.z - c.z) < CONTRACT.beaconR && Math.abs(a.y - c.y) < 6) this.ctrProgress(a, 'balise', 1);
      }
    }
  }
  offerContract(a, t) {
    const R = this.rng, W = this.world;
    const kinds = CONTRACT_KEYS.filter((k) => k !== a.ctrLast && (k !== 'route' || this.vehicles.size > 0));
    for (let tries = 0; tries < 6; tries++) {
      const k = R.pick(kinds), C = CONTRACTS[k];
      const c = { k, n: Math.round(C.n[0] + (C.n[1] - C.n[0]) * Math.min(1, a.ctrDone / 2)), p: 0, until: r2(t + CONTRACT.time) };
      if (k === 'balise') {
        const ok = W.hexes.filter((h) => { const d = Math.hypot(h.cx - a.x, h.cz - a.z); return h.state === 'stable' && h.warnAt > t + CONTRACT.time + 20 && d > 110 && d < 420; });
        if (!ok.length) continue;
        const h = R.pick(ok); let x = h.cx, z = h.cz;
        for (let j = 0; j < 24; j++) {
          const px = h.cx + R.range(-40, 40), pz = h.cz + R.range(-40, 40);
          if (hexNorm(px - h.cx, pz - h.cz) > 0.75 || W.query(px, pz, 2.5).length || W.waterDepth(px, pz, W.terrainH(px, pz) + 1) > 0.3) continue;
          x = px; z = pz; break;
        }
        const g = W.groundAt(x, z); if (!Number.isFinite(g) || g < -1e9) continue;
        Object.assign(c, { x: r2(x), y: r2(g), z: r2(z), hex: h.i });
      }
      a.ctr = c; a.ctrLast = k;
      this.send(a.cid, { t: 'ctr', c });
      return;
    }
    a.ctrNext = t + 10;
  }
  ctrProgress(a, k, amt) {
    const c = a.ctr; if (!c || c.k !== k || a.st !== 'alive') return;
    c.p = Math.min(c.n, c.p + amt);
    if (c.p >= c.n) { this.completeContract(a); return; }
    const p = Math.floor(c.p);
    if (a.cid && p !== c.sent) { c.sent = p; this.send(a.cid, { t: 'ctrp', p }); }
  }
  completeContract(a) {
    const c = a.ctr; a.ctr = null; a.ctrDone++; a.ctrNext = this.time + CONTRACT.gap;
    // récompense de plus en plus belle : rare, puis épique, puis légendaire
    const R = this.rng, tier = Math.min(3, a.ctrDone), key = R.pick(WEAPON_KEYS.filter((w) => w !== 'aiguille' && (tier === 3 || w !== 'orage')));
    const items = [{ k: 'w', key, rar: tier, n: 1 }, { k: 'a', key: WEAPONS[key].ammo, n: AMMO[WEAPONS[key].ammo].pack * 2 }];
    if (tier >= 2) items.push({ k: 'r', key: 'plaque', rar: tier, n: 1 });
    items.push(tier >= 2 ? { k: 'i', key: 'batterie', rar: 2, n: 1 } : { k: 'i', key: 'cellule', rar: 1, n: 2 }, tier >= 2 ? { k: 'i', key: 'kit', rar: 2, n: 1 } : { k: 'i', key: 'pansement', rar: 0, n: 3 });
    const fx = -Math.sin(a.yaw || 0) * 1.6, fz = -Math.cos(a.yaw || 0) * 1.6;
    this.spawnAround(items, a.x + fx, a.y, a.z + fz, true);
    a.res = Math.min(100, a.res + 50);
    this.send(a.cid, { t: 'ctrok', k: c.k, n: a.ctrDone, tier });
  }

  // ---------- IA des bots ----------
  botWeapon(a) { const w = a.inv.w[a.inv.active] || a.inv.w[0] || a.inv.w[1]; return w || null; }
  botFireRange(key, a) { const W = WEAPONS[key]; return W.melee ? 2.4 : Math.min(W.range * 1.05, bv('fire', this.botLvl(a)) * (W.scope ? 1.5 : 1) * (this.visK || 1)); }
  updateBot(a, dt, t) {
    const b = a.brain, s = a.body, W = this.world;
    if (a.st === 'dead') return;
    if (s.mode === 'ship') {
      const p = shipPos(this.path, t);
      s.x = p.x; s.y = p.y; s.z = p.z;
      if (t >= b.ejectAt || p.done) {
        s.mode = 'fall'; s.vx = this.path.dx * 8; s.vz = this.path.dz * 8; s.vy = 0;
        const h = this.rng.pick(W.hexes);
        b.goal = { x: h.cx + this.rng.range(-25, 25), z: h.cz + this.rng.range(-25, 25) };
      }
      this.syncBot(a, t); return;
    }
    b.think -= dt;
    if (b.think <= 0) { b.think = 0.2 + Math.random() * 0.1; this.botThink(a, t); }
    const inp = { mx: 0, mz: 0, sprint: false, crouch: false, jump: false, jumpHeld: false, speedMul: 1 };
    let dx = 0, dz = 0;
    const tgt = b.target ? this.actors.get(b.target) : null;
    if (a.st === 'echo') {
      let best = null, bd = 1e9;
      for (const sh of this.shards.values()) if (sh.owner === a.id) { const d = Math.hypot(sh.x - s.x, sh.z - s.z); if (d < bd) { bd = d; best = sh; } }
      if (best) {
        dx = best.x - s.x; dz = best.z - s.z;
        if (best.y > s.y + 0.5) inp.jumpHeld = true; else if (best.y < s.y - 1.5) inp.crouch = true;
        if (Math.hypot(dx, best.y - s.y, dz) < 2) this.collectShard(a, best);
      }
    } else if (b.urgent && b.goal) { dx = b.goal.x - s.x; dz = b.goal.z - s.z; inp.sprint = true; }
    else if (tgt && b.engage && tgt.st !== 'dead') {
      const ex = tgt.x - s.x, ez = tgt.z - s.z, d = Math.hypot(ex, ez) || 1;
      const wk = this.botWeapon(a) ? this.botWeapon(a).key : 'fists';
      const pref = Math.min(PREF[wk], this.botFireRange(wk, a) * 0.7);
      const fwd = d > pref * 1.3 ? 1 : d < pref * 0.6 ? -0.8 : 0;
      b.strafeT -= dt; if (b.strafeT <= 0) { b.strafeT = 0.5 + Math.random() * 1.1; b.strafe = Math.random() < 0.5 ? -1 : 1; if (Math.random() < 0.15) inp.jump = true; }
      dx = ex / d * fwd + (-ez / d) * b.strafe * 0.85; dz = ez / d * fwd + (ex / d) * b.strafe * 0.85;
      inp.sprint = fwd > 0 && d > 25;
      b.crouchT -= dt; if (b.crouchT < -2) b.crouchT = 0.8 + Math.random(); if (b.crouchT > 0 && d > 20) inp.crouch = true;
    } else if (b.goal) {
      dx = b.goal.x - s.x; dz = b.goal.z - s.z;
      const d = Math.hypot(dx, dz); inp.sprint = d > 8 && s.mode === 'walk';
      if (d < 1.2 && !b.lootId && !b.crateId) b.goal = null;
    }
    const dl = Math.hypot(dx, dz);
    if (dl > 0.01) { dx /= dl; dz /= dl; }
    // évitement du vide
    if (s.mode === 'walk' && dl > 0.01 && a.st === 'alive') {
      const ahead = W.groundAt(s.x + dx * 3, s.z + dz * 3);
      if (ahead < s.y - 10) {
        const lx = -dz, lz = dx;
        if (W.groundAt(s.x + lx * 3, s.z + lz * 3) > s.y - 10) { dx = lx; dz = lz; } else if (W.groundAt(s.x - lx * 3, s.z - lz * 3) > s.y - 10) { dx = -lx; dz = -lz; } else { dx = -dx; dz = -dz; }
        if (!b.urgent) b.goal = null;
      }
    }
    // orientation
    let faceYaw = s.yaw, facePitch = 0;
    if (tgt && b.engage && a.st === 'alive' && tgt.st !== 'dead') {
      faceYaw = Math.atan2(-(tgt.x - s.x), -(tgt.z - s.z));
      facePitch = Math.atan2(tgt.y + 1.1 - (s.y + 1.6), Math.hypot(tgt.x - s.x, tgt.z - s.z));
    } else if (dl > 0.01) faceYaw = Math.atan2(-dx, -dz);
    const turn = bv('turn', this.botLvl(a)) * dt;
    s.yaw += clamp(angDiff(s.yaw, faceYaw), -turn, turn);
    s.pitch += clamp(facePitch - s.pitch, -turn, turn);
    // on ne tire que face à la cible (fini les tirs pendant le demi-tour)
    const aimed = Math.abs(angDiff(s.yaw, faceYaw)) < 0.2 && Math.abs(facePitch - s.pitch) < 0.25;
    const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw);
    inp.mz = dx * -sy + dz * -cy; inp.mx = dx * cy + dz * -sy;
    // blocage
    if (s.mode === 'walk' && dl > 0.01) {
      b.stuckT += dt;
      if (b.stuckT > 0.8) {
        const moved = Math.hypot(s.x - b.lastX, s.z - b.lastZ);
        if (moved < 0.6) { b.unstickT = 0.6; b.strafe = Math.random() < 0.5 ? -1 : 1; if (Math.random() < 0.3) b.goal = null; b.lootId = null; }
        b.stuckT = 0; b.lastX = s.x; b.lastZ = s.z;
      }
    }
    if (b.unstickT > 0) { b.unstickT -= dt; inp.mx = b.strafe; inp.mz = 0.6; inp.jump = s.onGround && Math.random() < 0.2; }
    if (b.healT > 0) {
      b.healT -= dt; inp.mx *= 0.4; inp.mz *= 0.4; inp.sprint = false;
      if (b.healT <= 0 && a.st === 'alive') {
        const it = a.inv.items;
        if (b.healKind === 'hp') { if (it.kit > 0 && a.hp < 50) { it.kit--; a.hp = 100; } else if (it.pansement > 0) { it.pansement--; a.hp = Math.min(100, a.hp + 20); } }
        else { if (it.batterie > 0 && a.sh < a.shMax * 0.4) { it.batterie--; a.sh = a.shMax; } else if (it.cellule > 0) { it.cellule--; a.sh = Math.min(a.shMax, a.sh + 25); } }
      }
    }
    if (s.mode === 'fall' || s.mode === 'glide') { if (dl > 0.01) { inp.mz = 1; inp.mx = 0; } }
    stepBody(W, s, inp, dt);
    if (tgt && b.engage && aimed && a.st === 'alive' && t > b.reactT && b.healT <= 0 && s.mode === 'walk') this.botFire(a, tgt, dt, t);
    this.syncBot(a, t, inp);
  }
  syncBot(a, t, inp) {
    const s = a.body;
    a.x = s.x; a.y = s.y; a.z = s.z; a.yaw = s.yaw; a.pitch = s.pitch;
    let f = 0;
    if (s.mode === 'ship') f |= F.ship; if (s.mode === 'fall') f |= F.fall; if (s.mode === 'glide') f |= F.glide;
    if (s.crouch) f |= F.crouch; if (s.slide > 0) f |= F.slide; if (t - a.firingT < 0.15) f |= F.fire;
    if (a.brain.healT > 0) f |= F.heal;
    a.f = f;
    const w = a.inv && this.botWeapon(a);
    a.w = w ? WEAPON_IDS.indexOf(w.key) : 0; a.r = w ? w.rarity : 0;
  }
  safeHexNear(x, z, t) {
    let best = null, bd = 1e9;
    for (const h of this.world.hexes) {
      if (h.state !== 'stable' || h.warnAt < t + 25) continue;
      const d = Math.hypot(h.cx - x, h.cz - z);
      if (d < bd) { bd = d; best = h; }
    }
    return best || this.world.hexes[this.schedule.final];
  }
  wantLoot(a, l) {
    const inv = a.inv;
    if (l.k === 'w') {
      if (l.key === 'orage' && Math.random() < 0.5) return false;
      const sc = BOT_SCORE[l.key] + l.rar * 2;
      if (!inv.w[0] || !inv.w[1]) return !inv.w.some((w) => w && w.key === l.key && w.rarity >= l.rar);
      const worst = Math.min(...inv.w.map((w) => BOT_SCORE[w.key] + w.rarity * 2));
      return sc > worst + 1;
    }
    if (l.k === 'r') return l.rar > inv.armor;
    if (l.k === 'i') { const it = ITEMS[l.key]; if (it.kind === 'throw') return false; return (inv.items[l.key] || 0) < Math.min(3, it.max); }
    return false;
  }
  botTake(a, l) {
    if (!this.wantLoot(a, l)) return;
    const inv = a.inv;
    if (l.k === 'w') {
      const nw = { key: l.key, rarity: l.rar, mag: WEAPONS[l.key].mag };
      let slot = inv.w[0] ? (inv.w[1] ? -1 : 1) : 0;
      if (slot < 0) {
        const sc = inv.w.map((w) => BOT_SCORE[w.key] + w.rarity * 2);
        slot = sc[0] <= sc[1] ? 0 : 1;
        const old = inv.w[slot];
        this.spawnAround([{ k: 'w', key: old.key, rar: old.rarity, n: 1 }], a.x + 0.5, a.y, a.z);
      }
      inv.w[slot] = nw;
    } else if (l.k === 'r') {
      if (inv.armor >= 0) this.spawnAround([{ k: 'r', key: 'plaque', rar: inv.armor, n: 1 }], a.x, a.y, a.z + 0.5);
      inv.armor = l.rar; a.shMax = ARMOR_MAX[l.rar]; a.sh = Math.min(a.sh + 25, a.shMax);
    } else if (l.k === 'i') inv.items[l.key] = (inv.items[l.key] || 0) + l.n;
    this.loot.delete(l.id);
    this.broadcast({ t: 'loot-', ids: [l.id] });
  }
  losTo(a, o) {
    const ex = a.x, ey = a.y + 1.6, ez = a.z;
    const tx = o.x, ty = o.y + 1.1, tz = o.z;
    let dx = tx - ex, dy = ty - ey, dz = tz - ez; const d = Math.hypot(dx, dy, dz); if (d < 0.1) return true;
    dx /= d; dy /= d; dz /= d;
    for (const s of this.smokes) {
      const lx = s.x - ex, ly = s.y - ey, lz = s.z - ez; const tc = lx * dx + ly * dy + lz * dz;
      if (tc > 0 && tc < d && lx * lx + ly * ly + lz * lz - tc * tc < s.r * s.r) return false;
    }
    return this.world.raycast(ex, ey, ez, dx, dy, dz, d) >= d - 0.6;
  }
  botThink(a, t) {
    const s = a.body, W = this.world, b = a.brain, inv = a.inv;
    if (a.st === 'echo' || s.mode === 'fall' || s.mode === 'glide') return;
    const hex = W.hexAt(s.x, s.z);
    const danger = !hex || hex.state !== 'stable' || hex.warnAt - t < 14;
    b.urgent = false;
    if (danger) {
      const safe = this.safeHexNear(s.x, s.z, t);
      if (!b.goal || !b.goalSafe || this.world.hexAt(b.goal.x, b.goal.z) !== safe) b.goal = { x: safe.cx + this.rng.range(-12, 12), z: safe.cz + this.rng.range(-12, 12) };
      b.goalSafe = true; b.urgent = true; b.lootId = null;
    } else b.goalSafe = false;
    // cibles
    const lvl = this.botLvl(a);
    const wk = inv.w[0] || inv.w[1] ? (this.botWeapon(a) || inv.w[0] || inv.w[1]).key : 'fists';
    const armed = wk !== 'fists';
    const range = armed ? Math.min(bv('see', lvl) * (WEAPONS[wk].scope ? 1.4 : 1) * (this.visK || 1), WEAPONS[wk].range * 1.15 + 10) : (b.hurtBy && t - b.hurtT < 2 ? 12 : 7);
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    const cands = [];
    for (const o of this.actors.values()) {
      if (o === a || o.team === a.team || o.st === 'dead' || (o.f & F.ship)) continue;
      if (o.st === 'echo' && Math.random() < 0.6) continue;
      const d = Math.hypot(o.x - s.x, o.y - s.y, o.z - s.z);
      if (d >= range) continue;
      // champ de vision : devant soi, ou tout près, ou trahi par ses tirs, ou déjà suivi, ou c'est lui qui nous touche
      const hd = Math.hypot(o.x - s.x, o.z - s.z) || 1, cs = ((o.x - s.x) * fx + (o.z - s.z) * fz) / hd;
      const known = (b.engage && b.target === o.id) || (b.hurtBy === o.id && t - b.hurtT < 2);
      if (!known && cs < bv('fov', lvl) && d > bv('hear', lvl) && !((o.f & F.fire) && d < 40)) continue;
      cands.push({ o, d });
    }
    cands.sort((p, q) => p.d - q.d);
    let seen = null;
    if (b.hurtBy && t - b.hurtT < 1.5) { const h = cands.find((c) => c.o.id === b.hurtBy); if (h && this.losTo(a, h.o)) seen = h.o; }
    if (!seen) for (let i = 0; i < Math.min(2, cands.length); i++) if (this.losTo(a, cands[i].o)) { seen = cands[i].o; break; }
    if (seen) {
      if (b.target !== seen.id || !b.engage) { b.reactT = t + bv('react', lvl) + Math.random() * 0.35; b.engageT = b.reactT; b.tspd = 0; }
      else if (b.lastSeenPos && t > b.lastSeen) b.tspd = Math.hypot(seen.x - b.lastSeenPos.x, seen.z - b.lastSeenPos.z) / (t - b.lastSeen);
      b.target = seen.id; b.engage = true; b.lastSeen = t; b.lastSeenPos = { x: seen.x, z: seen.z };
    } else if (b.target && t - b.lastSeen < 4 && b.lastSeenPos && !b.urgent) {
      b.engage = false; b.goal = b.lastSeenPos;
    } else { b.target = 0; b.engage = false; }
    if (!seen && b.hurtBy && t - b.hurtT < 2 && !b.urgent) {
      const h = this.actors.get(b.hurtBy); if (h) { b.goal = { x: h.x, z: h.z }; s.yaw = Math.atan2(-(h.x - s.x), -(h.z - s.z)); }
    }
    // choix de l'arme
    if (inv.w[0] || inv.w[1]) {
      const d = seen ? Math.hypot(seen.x - s.x, seen.z - s.z) : 30;
      let best = inv.active, bs = -1;
      inv.w.forEach((w, i) => { if (!w) return; let sc = BOT_SCORE[w.key] + w.rarity * 2; if (d < 12 && (w.key === 'eventail' || w.key === 'ruche')) sc += 5; if (d > 50 && w.key === 'lancier') sc += 5; if (d < 25 && w.key === 'lancier') sc -= 4; if (sc > bs) { bs = sc; best = i; } });
      inv.active = best;
    }
    // soins
    if (!b.engage && b.healT <= 0) {
      if (a.hp < 65 && (inv.items.kit > 0 || inv.items.pansement > 0)) { b.healT = inv.items.kit > 0 && a.hp < 50 ? 5.5 : 2.2; b.healKind = 'hp'; }
      else if (a.sh < a.shMax * 0.6 && (inv.items.batterie > 0 || inv.items.cellule > 0)) { b.healT = inv.items.batterie > 0 && a.sh < a.shMax * 0.4 ? 4.5 : 2.2; b.healKind = 'sh'; }
    }
    // arène : on part à la chasse
    if (this.game === 'arena') {
      if (!b.engage) {
        let e = null, ed = 1e9;
        for (const o of this.actors.values()) if (o.team !== a.team && o.st === 'alive') { const d = Math.hypot(o.x - s.x, o.z - s.z); if (d < ed) { ed = d; e = o; } }
        if (e) b.goal = { x: e.x + this.rng.range(-6, 6), z: e.z + this.rng.range(-6, 6) };
      }
      const R = otRadius(this.arena && this.arena.ot, t, ARENA_OT); // prolongation : rester dans la zone
      if (R < Infinity && Math.hypot(s.x, s.z) > R - 10) b.goal = { x: s.x * 0.2, z: s.z * 0.2 };
      return;
    }
    // butin (pas pendant qu'on fouille l'endroit où l'ennemi a disparu)
    const searching = !b.engage && b.target && b.lastSeenPos && t - b.lastSeen < 4;
    if (!b.engage && !b.urgent && !searching) {
      if (b.lootId && !this.loot.has(b.lootId)) b.lootId = null;
      if (!b.lootId) {
        const unarmed = !inv.w[0] && !inv.w[1];
        let best = null, bd = unarmed ? 70 : 40;
        for (const l of this.loot.values()) {
          if (l.hx >= 0 && W.hexes[l.hx].state !== 'stable') continue;
          if (unarmed && l.k !== 'w') continue;
          const d = Math.hypot(l.x - s.x, l.z - s.z) + Math.abs(l.y - s.y) * 2;
          if (d < bd && this.wantLoot(a, l)) { bd = d; best = l; }
        }
        if (best) b.lootId = best.id;
      }
      if (b.lootId) {
        const l = this.loot.get(b.lootId);
        b.goal = { x: l.x, z: l.z };
        if (Math.hypot(l.x - s.x, l.z - s.z) < 1.8 && Math.abs(l.y - s.y) < 2.5) { this.botTake(a, l); b.lootId = null; b.goal = null; }
      } else {
        if (b.crateId != null) { const c = this.crates.get(b.crateId); if (!c || c.opened) b.crateId = null; }
        if (b.crateId == null && Math.random() < 0.5) {
          let best = null, bd = 32;
          for (const c of this.crates.values()) {
            if (c.opened || t < c.landAt || W.hexes[c.hex].state !== 'stable') continue;
            const d = Math.hypot(c.x - s.x, c.z - s.z); if (d < bd) { bd = d; best = c; }
          }
          if (best) b.crateId = best.id;
        }
        if (b.crateId != null) {
          const c = this.crates.get(b.crateId);
          b.goal = { x: c.x, z: c.z };
          if (Math.hypot(c.x - s.x, c.z - s.z) < 2.4) { this.openCrate(c); b.crateId = null; b.goal = null; }
        } else if (!b.goal) {
          const fin = W.hexes[this.schedule.final];
          const safe = W.hexes.filter((h) => h.state === 'stable' && h.warnAt > t + 30);
          let h = hex && safe.includes(hex) && Math.random() < 0.6 ? hex : this.rng.pick(safe.length ? safe : [fin]);
          if (t > 120 && Math.random() < 0.4) h = fin;
          b.goal = { x: h.cx + this.rng.range(-35, 35), z: h.cz + this.rng.range(-35, 35) };
          if (hexNorm(b.goal.x - h.cx, b.goal.z - h.cz) > 0.85) b.goal = { x: h.cx, z: h.cz };
          // anomalie « Chasseurs de primes » : les bots armés partent souvent traquer la prime
          const bt = this.anom === 'primes' && this.bty.id ? this.actors.get(this.bty.id) : null;
          if (bt && bt.team !== a.team && bt.st === 'alive' && (inv.w[0] || inv.w[1]) && Math.hypot(bt.x - s.x, bt.z - s.z) < 260 && Math.random() < 0.55) b.goal = { x: bt.x + this.rng.range(-10, 10), z: bt.z + this.rng.range(-10, 10) };
        }
      }
    }
  }
  botFire(a, tgt, dt, t) {
    const b = a.brain;
    const wp = this.botWeapon(a);
    const key = wp ? wp.key : 'fists';
    const W = WEAPONS[key];
    if (b.reloadT > 0) { b.reloadT -= dt; if (b.reloadT <= 0 && wp) wp.mag = W.mag; return; }
    b.fireCd -= dt; if (b.fireCd > 0) return;
    const dx = tgt.x - a.x, dy = tgt.y - a.y, dz = tgt.z - a.z;
    const d = Math.hypot(dx, dy, dz);
    const FR = this.botFireRange(key, a);
    if (d > FR) return;
    if (wp && wp.mag <= 0) { b.reloadT = W.reload; return; }
    b.fireCd = 60 / W.rpm * (W.auto ? 1 : 1.3 + Math.random() * 0.7);
    // rafales courtes puis pause pour recaler la visée
    if (W.auto && !W.melee) { b.burst = (b.burst || 0) + 1; if (b.burst >= (b.burstN || 5)) { b.burst = 0; b.burstN = 3 + ((Math.random() * 5) | 0); b.fireCd += 0.35 + Math.random() * 0.55; } }
    if (wp) wp.mag--;
    const lvl = this.botLvl(a);
    let acc = bv('acc', lvl);
    acc *= clamp(1.15 - 0.9 * d / FR, 0.15, 1);                      // de loin, ça rate beaucoup
    acc *= 0.35 + 0.65 * clamp((t - (b.engageT || 0)) / 1.5, 0, 1);  // premières balles imprécises
    if (b.tspd > 6.5) acc *= 0.7; else if (b.tspd > 4) acc *= 0.85;  // cible qui court
    if ((tgt.f & F.slide) || (tgt.f & F.glide)) acc *= 0.6;
    if (tgt.f & F.crouch) acc *= 0.9;
    if (W.pellets) acc *= 1.8;
    if (W.melee) acc = [0.3, 0.4, 0.5, 0.55][lvl];
    if (key === 'orage') acc *= 1.2;
    const pel = W.pellets || 1;
    let total = 0, head = false;
    const mult = wp ? RARITY[wp.rarity].mult : 1;
    for (let i = 0; i < pel; i++) {
      if (Math.random() < acc) {
        let dm = W.dmg * mult * falloff(W, d) * (W.beam ? 1.3 : 1);
        if (!W.melee && Math.random() < bv('head', lvl)) { dm *= W.head; head = true; }
        total += dm;
      }
    }
    a.firingT = t;
    const ox = a.x, oy = a.y + 1.5, oz = a.z;
    const miss = total <= 0;
    const ex = tgt.x + (miss ? (Math.random() - 0.5) * 3 : 0), ey = tgt.y + 1.1 + (miss ? (Math.random() - 0.3) * 2 : 0), ez = tgt.z + (miss ? (Math.random() - 0.5) * 3 : 0);
    if (!W.melee) this.broadcast({ t: 'shot', a: a.id, w: key, o: [r2(ox), r2(oy), r2(oz)], e: [[r2(ex), r2(ey), r2(ez)]], hit: !miss });
    if (total > 0) this.damage(tgt, total, a, key, head);
  }
}
