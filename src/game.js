// Client de jeu : rendu, joueur local, armes, objets, interpolation réseau
import { Post } from './post.js';
import { buildViewmodel, VM_REST, VM_ADS } from './gear.js';
import { knifeViewmodel, animKnifeVM, INSPECT_T, makeKnife } from './knives.js';
import { wskinById, knifeById } from './cosmetics.js';
import * as THREE from 'three';
import { World, makeSchedule, shipPath, shipPos, otRadius, TIDE_H, TIDE_R } from './world.js';
import { makeBody, stepBody, startGrapple } from './physics.js';
import {
  P, WEAPONS, WEAPON_IDS, ITEMS, AMMO, RARITY, ARMOR_MAX, GRAPPLE, RESONANCE, ECHO, F, ST_NAMES, PLAYER_COLORS, falloff, HEX_R, HITBOX, BIOMES,
  SECTOR_EVENTS, LAVA_BOMB, ARENA_RULES, ARENA_OT, ANOMALIES, ANOM, CONTRACTS, CONTRACT,
} from './config.js';
import { clamp, lerp, raySphere, angDiff, fmtTime, esc } from './util.js';
import {
  createSky, createClouds, createDistantIslands, buildWorldMeshes, makeAvatar, makeWeaponMesh, makeLootMesh, makeBeam, makeShip,
  makeCrateMesh, makeShardMesh, SUN_DIR, FOG_COLOR,
} from './render.js';
import { Grass, buildWater, Motes, Weather } from './nature.js';
import { FIRE_MAT } from './render.js';
import { EMOTES } from './assets.js';
import { Effects } from './effects.js';
import { Builder } from './build.js';
import { PALETTES } from './settings.js';
import { VEH, newVehicle, stepVehicle, makeVehicleMesh, poseVehicleMesh, seatPos, exitPos, restY, waterSurface } from './vehicles.js';

const v3 = new THREE.Vector3();
const KILL_TXT = { veh: 'a été renversé', lava: 'a fondu dans la lave', void: 'est tombé dans le Vide', storm: 'a été dévoré par le Vide', leave: 'a quitté la partie', fade: "— son Écho s'est dissipé", disperse: 'a dispersé l’Écho de' };

// Objet tenu par un autre joueur : son arme (avec le skin qu'il a équipé pour elle) ou, à mains nues, son couteau.
function heldMesh(a) {
  const key = WEAPON_IDS[a.w];
  if (a.w > 0) {
    const sk = (a.ws || []).map(wskinById).find((s) => s && s.w === key);
    const m = makeWeaponMesh(key, a.r, sk ? sk.f : null); if (!m.userData.len) m.scale.setScalar(1.3);
    return m;
  }
  if (!a.kn || !knifeById(a.kn)) return null;
  const k = makeKnife(a.kn); k.rotation.x = -Math.PI / 2; // lame vers l'avant, tranchant vers le bas
  return k;
}

export class Game {
  constructor(app, start, sharedWorld) {
    this.app = app; this.net = app.net; this.settings = app.settings; this.audio = app.audio; this.input = app.input; this.ui = app.ui;
    this.seed = start.seed; this.speed = start.speed; this.me = start.me; this.teamMode = start.mode;
    // mode de jeu : br | ranked | arena | sandbox
    this.mode = start.game || 'br'; this.ranked = !!start.ranked; this.opts = start.opts || {};
    this.isBR = this.mode === 'br' || this.mode === 'ranked';
    this.round = start.round || null;
    this.anom = start.anom || null; this.ctr = start.ctr || null; this.bounty = null; // anomalie de la partie, contrat en cours, prime
    this.world = sharedWorld || new World(start.seed, { arena: this.mode === 'arena', map: start.map });
    this.M = this.world.M; // ambiance de la carte (ciel, lumière, météo)
    this.schedule = this.isBR ? makeSchedule(this.world, start.seed, start.speed) : { final: 0, phases: [], voidStart: Infinity };
    if (!sharedWorld) this.world.applySchedule(this.schedule);
    this.path = shipPath(start.seed);
    this.timeOffset = (start.time || 0) - performance.now() / 1000; this.synced = false;
    this.pal = PALETTES[this.settings.colorblind] || PALETTES.none;
    const q = this.settings.quality;

    // --- scène ---
    this.scene = new THREE.Scene();
    this.fogColor = new THREE.Color(this.M.fog);
    // anomalie « Brume épaisse » : brouillard laiteux très proche
    if (this.anom === 'brume') this.fogColor.lerp(new THREE.Color('#dde2ea'), 0.55);
    this.setFogDist();
    this.scene.fog = new THREE.Fog(this.fogColor.clone(), this.fogNear, this.fogFar);
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, innerWidth / innerHeight, 0.08, 1800);
    this.camera.rotation.order = 'YXZ';
    this.sky = createSky(this.M); this.scene.add(this.sky);
    if (this.anom === 'brume') { const u = this.sky.material.uniforms, fc = this.fogColor.clone().convertLinearToSRGB(); u.cHor.value.copy(fc); u.cLow.value.copy(fc); u.cMid.value.lerp(fc, 0.75); u.cTop.value.lerp(fc, 0.45); u.stars.value = 0; }
    this.clouds = createClouds(q, this.M); this.scene.add(this.clouds);
    this.clouds.material.uniforms.fogCol.value = this.fogColor.clone().convertLinearToSRGB();
    this.scene.add(createDistantIslands(this.seed, this.M));
    this.hemiI = this.M.hemi[2]; this.sunI = this.M.sun[1];
    this.hemi = new THREE.HemisphereLight(this.M.hemi[0], this.M.hemi[1], this.hemiI); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(this.M.sun[0], this.sunI);
    this.sun.position.copy(SUN_DIR).multiplyScalar(120);
    if (q === 'high' || q === 'ultra') {
      const U = q === 'ultra', S = U ? 90 : 70;
      app.renderer.shadowMap.enabled = true; app.renderer.shadowMap.type = THREE.PCFShadowMap; if (U) this.sun.shadow.radius = 2.5;
      this.sun.castShadow = true; this.sun.shadow.mapSize.set(U ? 4096 : 2048, U ? 4096 : 2048);
      const c = this.sun.shadow.camera; c.left = -S; c.right = S; c.top = S; c.bottom = -S; c.near = 1; c.far = 400;
      this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.05;
    } else app.renderer.shadowMap.enabled = false;
    this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.worldMesh = buildWorldMeshes(this.world, q); this.scene.add(this.worldMesh);
    // herbe animée, bassins, lucioles
    const mobile = matchMedia('(pointer: coarse)').matches;
    this.grass = new Grass(this.world, q, mobile); this.scene.add(this.grass.group);
    this.water = buildWater(this.world);
    for (const w of this.water) w.hex.group.add(w.mesh);
    if ((q === 'ultra' || q === 'high') && this.M.weather === 'motes') { this.motes = new Motes(this.world, q === 'ultra' ? 520 : 320); this.scene.add(this.motes.points); }
    // météo de la carte : neige qui tombe, sable porté par le vent
    if (this.M.weather === 'snow' || this.M.weather === 'dust') { this.weather = new Weather(this.M.weather, { ultra: 3400, high: 2600, med: 1500, low: 800 }[q] || 2000); this.scene.add(this.weather.points); }
    this.springs = this.world.ponds.filter((p) => p.kind === 4); this.storm = 0;
    this._pp = new THREE.Vector3();
    this.ship = makeShip(); this.scene.add(this.ship);
    this.ship.rotation.y = Math.atan2(-this.path.dx, -this.path.dz);
    this.fx = new Effects(this.scene, this.world);

    // viewmodel
    this.vmScene = new THREE.Scene();
    this.vmCam = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.01, 10);
    this.vmScene.add(new THREE.HemisphereLight('#e6dcff', '#ff9f80', 2.6));
    const vd = new THREE.DirectionalLight('#ffffff', 1.5); vd.position.set(-1, 2, 1); this.vmScene.add(vd);
    this.vm = new THREE.Group(); this.vmCam.add(this.vm); this.vmScene.add(this.vmCam);
    this.vmKey = null; this.inspectT = -1; this.knifeDraw = Infinity;

    // --- acteurs ---
    this.actors = new Map();
    for (const a of start.actors) {
      const av = makeAvatar(PLAYER_COLORS[a.color] || '#ffffff', a.skin ?? a.color, a.glider | 0);
      av.group.visible = false; this.scene.add(av.group);
      this.actors.set(a.id, { ...a, av, buf: [], st: 'alive', hp: 100, sh: 0, shMax: 0, f: F.ship, w: 0, r: 0, res: 0, gp: null,
        pos: new THREE.Vector3(), yaw: 0, pitch: 0, phase: 0, wkey: null, line: null, lastPos: new THREE.Vector3(), spd: 0, kills: 0 });
    }
    this.meA = this.actors.get(this.me);
    this.myTeam = this.meA.team;

    // --- butin / caisses / éclats ---
    this.loot = new Map();
    this.addLoot(start.loot);
    this.crates = new Map();
    for (const c of this.world.crates) this.addCrate(c, false);
    this.shards = new Map();
    this.pings = []; this.revealed = new Map();
    // --- véhicules ---
    this.vehicles = new Map(); this.veh = null;
    for (const d of start.veh || []) this.addVehicle(d);
    this.buildBoostPads();
    // événements de secteur et règles d'arène
    for (const e of start.ev || []) this.world.addEvent(e);
    this.bombs = []; this.dark = 0; this.evSeen = new Set(); this.applyRule(this.round);
    this.builder = new Builder(this); this.builder.add(start.pieces || []);
    if (this.ctr && this.ctr.k === 'balise') this.placeBeacon(this.ctr); // contrat repris après reconnexion
    this.wash = new THREE.Vector4(0, -999, 0, 0);

    // --- joueur local ---
    this.body = makeBody(0, 190, 0); this.body.mode = 'ship';
    this.yaw = Math.atan2(-this.path.dx, -this.path.dz); this.pitch = -0.3;
    this.inv = { slots: [null, null], active: 2, ammo: { light: 0, heavy: 0, shells: 0, energy: 0 }, items: { pansement: 0, kit: 0, cellule: 0, batterie: 0, onde: 0, brume: 0 }, armor: -1 };
    this.ws = { cd: 0, reload: 0, reloadMax: 1, swap: 0, ads: 0, bloom: 0, heat: 0, semiReady: true, kick: 0, punch: 0, throwCd: 0 };
    this.use = null;
    this.grap = { charges: GRAPPLE.charges, rech: 0 };
    this.eyeY = P.eye; this.bob = 0; this.shake = 0; this.stepAcc = 0; this.fovKick = 0;
    this.sendAcc = 0; this.voidSent = false; this.spectate = 0; this.dead = false; this.ended = false;
    this.lastHex = -1; this.phaseIdx = { warn: -1, fall: -1, voidT: false, final: false };
    // statistiques de la manche pour la progression (XP, défis, maîtrise)
    this.ms = { kills: 0, deaths: 0, dmg: 0, head: 0, grapple: 0, pulse: 0, relics: 0, echo: 0, ctr: 0, bty: 0, wk: {} }; this.awarded = null;
    this.kills = 0; this.lastHitT = -9; this.aimTarget = null; this.hpView = 100;
    this.myAv = makeAvatar(PLAYER_COLORS[this.meA.color], this.meA.skin ?? this.meA.color, this.meA.glider | 0); this.myAv.group.visible = false; this.scene.add(this.myAv.group);
    this.grapLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#9ff6ff' }));
    this.grapLine.frustumCulled = false; this.grapLine.visible = false; this.scene.add(this.grapLine);
    this.tips = !this.settings.tutorialDone;
    this.slowT = 0;
    // « juice » : arrêt sur image, ralenti visuel, killcam
    this.hitstop = 0; this.slowK = 1; this.slowUntil = 0; this.killcam = null; this.fallVis = null;
    this.audio.onSpatial = (pos, kind) => this.onSoundViz(pos, kind);
    this.ui.startMatch(this);
    this.resize();
    if (this.mode === 'arena') this.ship.visible = false;
    if (start.spawn) this.applySpawn(start.spawn, true);
    if (this.round) setTimeout(() => this.onRound(this.round), 400);
  }
  // Réapparition / début de manche : position imposée par le serveur, équipement éventuel
  applySpawn(m, first) {
    const b = this.body;
    if (this.veh) this.leaveVehicle(false);
    b.x = m.x; b.y = m.y; b.z = m.z; b.vx = b.vy = b.vz = 0; b.mode = m.mode || 'walk'; b.onGround = false;
    if (Number.isFinite(m.yaw)) this.yaw = m.yaw;
    this.pitch = m.mode === 'fall' ? -0.6 : 0;
    this.dead = false; this.voidSent = false; this.deathT = null; this.use = null; this.spectate = 0;
    if (this.meA) { this.meA.st = 'alive'; this.meA.hp = m.hp ?? 100; this.meA.sh = m.sh ?? 0; this.meA.shMax = m.shMax ?? 0; }
    if (m.kit) {
      const k = m.kit;
      this.inv = { slots: k.slots.map((w) => (w ? { ...w } : null)), active: k.slots[0] ? 0 : 2, ammo: { ...k.ammo }, items: { pansement: 0, kit: 0, cellule: 0, batterie: 0, onde: 0, brume: 0, ...k.items }, armor: k.armor };
      this.net.send({ t: 'armor', r: k.armor });
      this.ws.reload = 0; this.ws.swap = 0.3;
    }
    this.ui.hideOverlay(); this.ui.refreshInv(this);
    if (!first && !this.app.paused) this.app.relock();
    if (!first) { this.audio.play('echo'); this.fx.ring(b.x, b.y + 0.3, b.z, '#9ff6ff', 4, 0.8); }
  }
  onRound(m) {
    this.round = m;
    const sc = `${m.score[0]} – ${m.score[1]}`;
    const myS = m.score[this.myTeam - 1], othS = m.score[2 - this.myTeam];
    if (m.done) {
      const won = m.win === this.myTeam;
      this.ui.banner(m.win ? (won ? 'MANCHE GAGNÉE' : 'MANCHE PERDUE') : 'ÉGALITÉ', `${myS} – ${othS}${m.over ? ' · fin du match' : ' · manche suivante…'}`, won ? 'win' : 'lose');
      this.audio.play(won ? 'win' : 'warn');
    } else {
      this.applyRule(m);
      const R = ARENA_RULES[m.rule] || ARENA_RULES.normal;
      this.ui.banner(`MANCHE ${m.n}`, `${m.rule && m.rule !== 'normal' ? `${R.name} : ${R.desc.toLowerCase()} · ` : ''}${myS} – ${othS}`, 'round');
      this.audio.play('warn');
    }
    void sc;
  }

  time() { return performance.now() / 1000 + this.timeOffset; }

  // ---------- Réseau ----------
  onMsg(m) {
    switch (m.t) {
      case 's': this.onSnap(m); break;
      case 'shot': this.onShot(m); break;
      case 'proj': { this.fx.proj(m.o, m.v, m.k, m.a, null); this.audio.play(m.k === 'orage' ? 'shot_orage' : 'throw', m.o); break; }
      case 'boom': this.fx.boom(m.x, m.y, m.z, m.k); this.audio.play(m.k === 'brume' ? 'smoke' : 'boom', [m.x, m.y, m.z]); this.nearShake(m.x, m.y, m.z, 0.5); break;
      case 'loot+': this.addLoot(m.l); break;
      case 'loot-': for (const id of m.ids) this.removeLoot(id); break;
      case 'got': this.applyLoot(m.l); break;
      case 'crate': this.openCrateView(m.id); break;
      case 'relic': this.onRelic(m); break;
      case 'kill': this.onKill(m); break;
      case 'dmg': this.onDamaged(m); break;
      case 'hitc': this.onHitConfirm(m); break;
      case 'kb': this.body.vx += m.v[0]; this.body.vy += m.v[1]; this.body.vz += m.v[2]; this.body.onGround = false; break;
      case 'shards': for (const s of m.l) this.addShard(s); if (m.o === this.me) { this.echoUntil = m.until; } break;
      case 'shard-': this.removeShard(m.id); if (m.o === this.me) { this.audio.play('shard'); this.ui.notify(`Éclat d'Écho ${m.n}/${ECHO.shards}`, 'echo', 1.5); } break;
      case 'revive': this.onRevive(m); break;
      case 'pulse': this.onPulse(m); break;
      case 'ping': this.onPing(m); break;
      case 'evt': this.onEvent(m.e); break;
      case 'evb': this.onBomb(m); break;
      case 'bounty': this.onBounty(m); break;
      case 'bountyk': this.onBountyKill(m); break;
      case 'feast': this.audio.play('heal'); this.ui.notify('🍖 FESTIN · +50 PV +25 bouclier', 'small', 1.6); this.ui.flash('rgba(120,255,140,0.18)'); break;
      case 'ctr': this.setContract(m.c, m.exp); break;
      case 'ctrp': if (this.ctr) { this.ctr.p = m.p; this.ui.contractPulse(); } break;
      case 'ctrok': this.onContractDone(m); break;
      case 'piece+': this.builder.add(m.l); break;
      case 'piece-': this.builder.remove(m.ids); break;
      case 'racefin': this.builder.onFinish(m); break;
      case 'emote': { const a = m.id !== this.me && this.actors.get(m.id); if (a && a.av.playEmote && a.st !== 'dead') a.av.playEmote(m.k); break; }
      case 'end': this.onEnd(m); break;
      case 'spawn': this.applySpawn(m); break;
      case 'vadd': this.addVehicle(m.v); break;
      case 'veh': this.onVeh(m); break;
      case 'round': this.onRound(m); break;
      case 'respawn': { const a = this.actors.get(m.id); if (a) { a.st = 'alive'; a.deadAt = 0; a.burst = false; a.buf.length = 0; } if (m.id === this.me && this.killcam) this.endKillcam(true); break; }
    }
  }
  onSnap(m) {
    const target = m.time - performance.now() / 1000;
    if (!this.synced) { this.timeOffset = target; this.synced = true; } else this.timeOffset += (target - this.timeOffset) * 0.08;
    let alive = 0; const teams = new Set();
    for (const e of m.a) {
      const a = this.actors.get(e[0]); if (!a) continue;
      const prevSt = a.st;
      a.hp = e[6]; a.sh = e[7]; a.shMax = e[8]; a.st = ST_NAMES[e[9]]; a.f = e[10]; a.w = e[11]; a.r = e[12]; a.res = e[13]; a.gp = e[14] || null;
      if (a.st !== 'dead') { alive++; teams.add(a.team); }
      if (a.id === this.me) {
        if (prevSt !== a.st) this.onMyState(prevSt, a.st);
        continue;
      }
      a.buf.push({ t: m.time, x: e[1], y: e[2], z: e[3], yaw: e[4], pitch: e[5] });
      if (a.buf.length > 30) a.buf.shift();
    }
    this.alive = alive; this.teamsAlive = teams.size;
    if (m.vh) for (const e of m.vh) {
      const v = this.vehicles.get(e[0]); if (!v || v === this.veh) continue;
      v.buf.push({ t: m.time, x: e[1], y: e[2], z: e[3], yaw: e[4], pitch: e[5], roll: e[6] });
      if (v.buf.length > 30) v.buf.shift();
    }
  }
  // ---------- Véhicules ----------
  // plaques turbo : chevrons lumineux qui défilent, posés sur la chaussée (ils tombent avec leur secteur)
  buildBoostPads() {
    this.padMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      uniforms: { time: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec2 vU; uniform float time;
        void main(){ vec2 u = vU; float y = fract(u.y * 3.0 - time * 1.6); float c = abs(u.x - 0.5) * 1.3;
          float chev = smoothstep(0.1, 0.0, abs(y - 0.55 - c * 0.9 + 0.25)) ; float edge = smoothstep(0.06, 0.0, min(min(u.x, 1.0 - u.x), min(u.y, 1.0 - u.y)));
          vec3 col = mix(vec3(0.25, 0.95, 1.0), vec3(1.0, 0.55, 0.95), u.y);
          gl_FragColor = vec4(col * (chev * 1.2 + edge * 0.8 + 0.12), 1.0); }`,
    });
    const geo = new THREE.PlaneGeometry(3.4, 6.5); geo.rotateX(-Math.PI / 2);
    for (const p of this.world.boostPads || []) {
      const h = this.world.hexes[p.hex]; if (!h.group) continue;
      const m = new THREE.Mesh(geo, this.padMat); m.position.set(p.x, p.y + 0.06, p.z); m.rotation.y = p.ry; m.renderOrder = 2;
      h.group.add(m);
    }
  }
  padAt(x, z) {
    for (const p of this.world.boostPads || []) {
      const h = this.world.hexes[p.hex]; if (h.state === 'gone') continue;
      const dx = x - p.x, dz = z - p.z, c = Math.cos(p.ry), sn = Math.sin(p.ry);
      const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      if (Math.abs(lx) < 2.2 && Math.abs(lz) < 3.8) return p;
    }
    return null;
  }
  // effets d'un véhicule (le mien comme ceux des autres) : traces, poussière, écume, souffle des pales
  vehFx(v, dt) {
    const cam = this.camera.position;
    if (dt <= 0 || !v.mesh.visible || Math.hypot(v.x - cam.x, v.z - cam.z) > 130) { v.fxp = null; return; }
    const p = v.fxp; v.fxp = { x: v.x, z: v.z, yaw: v.yaw, sp: p ? p.sp : 0 };
    if (!p) return;
    const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), rx = -fz, rz = fx;
    let sp = ((v.x - p.x) * fx + (v.z - p.z) * fz) / dt;
    if (Math.abs(sp) > 90) return; // téléportation
    sp = p.sp + (sp - p.sp) * Math.min(1, dt * 10); v.fxp.sp = sp;
    const yr = angDiff(p.yaw, v.yaw) / dt, acc = (Math.abs(sp) - Math.abs(p.sp)) / dt, as = Math.abs(sp);
    const W = this.world, F = this.fx;
    if (v.k === 'car') {
      const g = W.groundAt(v.x, v.z), onG = v.y - g < 0.7 && W.waterDepth(v.x, v.z, v.y + 0.3) < 0.3;
      const skid = onG && as > 6 && (Math.abs(yr * sp) > 16 || acc < -16 || v.boostFx > 0);
      v.boostFx = Math.max(0, (v.boostFx || 0) - dt);
      const hx = W.hexAt(v.x, v.z), B = hx && BIOMES[hx.biome], city = hx && hx.biome === 'ville';
      const dust = city ? '#b9b2c8' : (B && B.ground ? B.ground[2] : '#d8c6a0');
      v.sk = v.sk || [null, null];
      for (let i = 0; i < 2; i++) {
        const sx = (i ? 0.78 : -0.78), wx = v.x - fx * 1.35 + rx * sx, wz = v.z - fz * 1.35 + rz * sx;
        if (onG && as > 7 && Math.random() < dt * as * (city ? 0.25 : 0.7)) F.puff(wx, W.groundAt(wx, wz) + 0.1, wz, dust, 1, 0.5, 0.6, 1.1 + as * 0.03, 1.1, 0.35, city ? 0.25 : 0.42, -fx * sp * 0.15, -fz * sp * 0.15);
        if (skid) {
          const wy = W.groundAt(wx, wz) + 0.05, q = v.sk[i];
          if (q && Math.hypot(wx - q[0], wz - q[2]) > 0.3) { if (Math.hypot(wx - q[0], wz - q[2]) < 4) F.skid(q[0], q[1], q[2], wx, wy, wz); v.sk[i] = [wx, wy, wz]; } else if (!q) v.sk[i] = [wx, wy, wz];
          if (Math.random() < dt * 14) F.puff(wx, wy + 0.1, wz, '#e8e4ee', 1, 0.4, 0.8, 1.3, 1.4, 0.5, 0.4);
        } else v.sk[i] = null;
      }
      if (skid && v === this.veh) { v.skidSnd = (v.skidSnd || 0) - dt; if (v.skidSnd <= 0) { v.skidSnd = 0.22; this.audio.play('skid', [v.x, v.y, v.z]); } }
    } else if (v.k === 'boat') {
      const w = waterSurface(W, v.x, v.z);
      if (w != null && v.y - w < 1 && as > 2.5) {
        const n = dt * (4 + as * 1.1);
        for (const sx of [-1, 1]) {
          if (Math.random() < n) F.puff(v.x - fx * 1.9 + rx * sx * 0.7, w + 0.08, v.z - fz * 1.9 + rz * sx * 0.7, '#ffffff', 1, 0.3, 0.05, 1 + as * 0.04, 2.2, 0, 0.75, rx * sx * (1.5 + as * 0.12) - fx * as * 0.2, rz * sx * (1.5 + as * 0.12) - fz * as * 0.2);
          if (as > 12 && Math.random() < n * 0.4) F.puff(v.x + fx * 1.6 + rx * sx * 0.9, w + 0.3, v.z + fz * 1.6 + rz * sx * 0.9, '#e8fbff', 1, 0.2, 2.2, 0.7, 0.7, -3, 0.6, rx * sx * 3, rz * sx * 3);
        }
      }
    } else if (v.k === 'heli' && v.rotor > 0.55) {
      const wy = waterSurface(W, v.x, v.z), g = W.groundAt(v.x, v.z), top = wy != null ? Math.max(wy, g) : g;
      const hgt = v.y - top;
      if (hgt < 22 && top > -Infinity) {
        const k = v.rotor * (1 - Math.max(0, hgt - 2) / 20);
        const d2 = Math.hypot(v.x - cam.x, v.z - cam.z);
        if (!this.washV || d2 < this.washD) { this.washV = v; this.washD = d2; this.wash.set(v.x, v.y, v.z, k); }
        const col = wy != null && wy >= g ? '#f2fbff' : (() => { const hx = W.hexAt(v.x, v.z); return hx && BIOMES[hx.biome] ? BIOMES[hx.biome].ground[2] : '#d8c6a0'; })();
        if (Math.random() < dt * 30 * k) {
          const a = Math.random() * Math.PI * 2, r = 2.5 + Math.random() * 4, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r;
          const y = (wy != null && wy >= g ? wy : W.groundAt(x, z)) + 0.15;
          F.puff(x, y, z, col, 1, 0.5, 0.3, 1.6, 1.1, 0.2, 0.38 * k + 0.1, Math.cos(a) * (6 + 6 * k), Math.sin(a) * (6 + 6 * k));
        }
      }
    }
  }
  addVehicle(d) {
    const [id, k, x, y, z, yaw, driver] = d;
    if (!VEH[k] || this.vehicles.has(id)) return;
    const v = newVehicle(id, k, x, y, z, yaw); v.driver = driver || 0; v.buf = [];
    v.mesh = makeVehicleMesh(k, id); this.scene.add(v.mesh);
    poseVehicleMesh(v.mesh, v, 0, 0);
    this.vehicles.set(id, v);
  }
  onVeh(m) {
    const v = this.vehicles.get(m.id); if (!v) return;
    const prev = v.driver;
    v.driver = m.a || 0;
    const pa = this.actors.get(prev); if (pa && pa.vehId === v.id) pa.vehId = 0;
    const na = this.actors.get(v.driver); if (na) na.vehId = v.id;
    if (Array.isArray(m.s) && v !== this.veh) { [v.x, v.y, v.z, v.yaw] = m.s; v.pitch = v.roll = 0; v.buf.length = 0; v.vy = 0; }
    if (v.driver === this.me && this.veh !== v) this.enterVehicle(v);
    else if (prev === this.me && v.driver !== this.me && this.veh === v) this.leaveVehicle(false);
    if (v.driver === 0) { v.buf.length = 0; v.spd = 0; }
  }
  enterVehicle(v) {
    if (this.meA.st !== 'alive') return;
    const b = this.body;
    this.veh = v; b.mode = 'veh'; b.vx = b.vy = b.vz = 0; b.gp = null;
    this.use = null; this.ws.reload = 0; this.ws.ads = 0;
    v.spd = 0; v.vx = v.vy = v.vz = 0; v.air = false; v.buf.length = 0;
    this.yaw = v.yaw; this.pitch = -0.2;
    this.audio.play('ui');
    const k = (a) => this.keyName(a);
    this.ui.tip(v.k === 'heli'
      ? `Hélicoptère : ${k('forward')}${k('back')} avancer/reculer, ${k('left')}${k('right')} glisser, la vue oriente l'appareil, ${k('jump')} monter, ${k('crouch')} descendre. ${k('interact')} pour sortir.`
      : `${VEH[v.k].name} : ${k('forward')} accélérer, ${k('back')} freiner / reculer, ${k('left')}${k('right')} tourner. ${k('interact')} pour sortir.`, 7);
  }
  // sortie du véhicule (send : prévenir l'hôte et garer le véhicule)
  leaveVehicle(send = true) {
    const v = this.veh; if (!v) return;
    this.veh = null;
    const b = this.body, p = exitPos(this.world, v);
    b.x = p.x; b.y = p.y; b.z = p.z; b.vx = v.vx || -Math.sin(v.yaw) * v.spd * 0.3; b.vz = v.vz || -Math.cos(v.yaw) * v.spd * 0.3; b.vy = 0;
    const g = this.world.groundAt(b.x, b.z);
    b.mode = g === -Infinity || b.y - g > 4 ? 'fall' : 'walk'; b.onGround = false; b.airT = 0;
    if (send) {
      const ry = restY(this.world, v);
      this.net.send({ t: 'veh', id: v.id, on: false, s: [v.x, Number.isFinite(ry) ? Math.min(v.y, ry) : v.y, v.z, v.yaw].map((n) => Math.round(n * 100) / 100) });
    }
    v.driver = 0; v.spd = 0; v.buf.length = 0;
    this.ui.setPrompt(null);
  }
  updateDriving(dt, t, uiBlock) {
    const I = this.input, v = this.veh, b = this.body;
    const mv = I.move();
    const inp = uiBlock ? { thr: 0, steer: 0, up: false, down: false, aimYaw: v.yaw, piloted: true }
      : { thr: mv.y, steer: mv.x, up: I.down('jump'), down: I.down('crouch'), aimYaw: this.yaw, piloted: true };
    // plaque turbo
    if (v.k === 'car' && !v.air && !(v.boost > 0.3)) {
      const pad = this.padAt(v.x, v.z);
      if (pad && pad !== v.lastPad) {
        v.boost = 1.6; v.boostFx = 0.4; v.spd = Math.max(v.spd, 18);
        this.audio.play('boost'); this.input.rumble(0.6, 0.6, 250); this.ui.vibrate(this.settings, 60);
        this.ui.boost(1.6);
        this.fx.spark(v.x, v.y + 0.5, v.z, '#7ff4ff', 24, 8, 0.5, 2);
      }
      v.lastPad = pad;
    } else if (v.k === 'car') v.lastPad = this.padAt(v.x, v.z);
    const ev = stepVehicle(this.world, v, inp, dt);
    if (ev.hit > 7) { this.audio.play('land', [v.x, v.y, v.z]); if (!this.settings.reduceMotion) this.shake = Math.min(0.6, this.shake + ev.hit * 0.02); }
    if (ev.land > 8) this.audio.play('land', [v.x, v.y, v.z]);
    const sp = seatPos(v); b.x = sp.x; b.y = sp.y; b.z = sp.z; b.vx = b.vz = b.vy = 0; b.onGround = true;
    // percuter un adversaire
    const spd = Math.abs(v.spd);
    if (spd > 9 && v.k !== 'heli') {
      const now = performance.now();
      for (const a of this.actors.values()) {
        if (a.id === this.me || a.team === this.myTeam || a.st === 'dead' || a.vehId) continue;
        if (Math.hypot(a.pos.x - v.x, a.pos.z - v.z) < VEH[v.k].r + 1.1 && Math.abs(a.pos.y - v.y) < 2.2 && (!a.ramT || now - a.ramT > 900)) {
          a.ramT = now; this.net.send({ t: 'ram', v: a.id, s: Math.round(spd) }); v.spd *= 0.75;
          this.ui.hitmarker(); this.audio.play('hit');
        }
      }
    }
    if (v.y < P.voidY && !this.voidSent) { this.voidSent = true; this.net.send({ t: 'void' }); }
    // sortir
    this.ui.setPrompt(`Sortir : ${VEH[v.k].name} <small>${Math.round(Math.abs(v.spd) * 3.6)} km/h</small>`, this.input.lastDevice === 'touch' ? '' : this.input.lastDevice === 'pad' ? this.input.padLabel(this.input.padIdx('interact')) : this.input.keyLabel(this.settings.binds.interact));
    if (I.touch) I.touch.showInteract(true);
    if (!uiBlock && I.hit('interact')) this.leaveVehicle(true);
  }
  updateVehicles(dt, t) {
    const rt = t - 0.11;
    for (const v of this.vehicles.values()) {
      if (v === this.veh) { poseVehicleMesh(v.mesh, v, dt, t); continue; }
      if (v.driver && v.buf.length) {
        const buf = v.buf; let i = buf.length - 1;
        while (i > 0 && buf[i - 1].t > rt) i--;
        const s1 = buf[i], s0 = buf[Math.max(0, i - 1)];
        let k = s1.t === s0.t ? 1 : clamp((rt - s0.t) / (s1.t - s0.t), 0, 1);
        if (rt > buf[buf.length - 1].t) k = 1;
        v.x = lerp(s0.x, s1.x, k); v.y = lerp(s0.y, s1.y, k); v.z = lerp(s0.z, s1.z, k);
        v.yaw = s0.yaw + angDiff(s0.yaw, s1.yaw) * k; v.pitch = lerp(s0.pitch, s1.pitch, k); v.roll = lerp(s0.roll, s1.roll, k);
        if (v.k === 'heli') v.rotor = Math.min(1, v.rotor + dt / 1.8);
      } else if (!v.driver) {
        // véhicule garé : il retombe au sol (ou sur l'eau, ou dans le Vide si le secteur s'effondre)
        if (v.k === 'heli') v.rotor = Math.max(0, v.rotor - dt / 3);
        v.restT = (v.restT || 0) - dt;
        if (v.restT <= 0) { v.restT = 0.25; v.rest = restY(this.world, v); }
        if (v.y > v.rest + 0.02 || v.rest === -Infinity) {
          v.vy = (v.vy || 0) - 22 * dt; v.y += v.vy * dt;
          if (v.y <= v.rest) { v.y = v.rest; v.vy = 0; }
        } else if (v.y < v.rest - 0.02) v.y += (v.rest - v.y) * Math.min(1, dt * 6);
        v.pitch *= Math.exp(-3 * dt); v.roll *= Math.exp(-3 * dt);
      }
      v.mesh.visible = v.y > -300;
      if (v.mesh.visible) poseVehicleMesh(v.mesh, v, dt, t);
    }
    this.washV = null; this.washD = 1e9; this.wash.w = 0;
    for (const v of this.vehicles.values()) this.vehFx(v, dt);
    if (this.padMat) this.padMat.uniforms.time.value = t;
  }
  onShot(m) {
    const a = this.actors.get(m.a);
    const W = WEAPONS[m.w] || WEAPONS.aiguille;
    let o = m.o;
    if (a && a.av.group.visible) { a.av.hold.getWorldPosition(v3); o = [v3.x, v3.y + 0.05, v3.z]; a.flashT = 0.06; }
    for (const e of m.e || []) {
      this.fx.tracer(o, e, W.beam ? '#8ff4ff' : RARITY[a ? a.r : 0].color === '#c3cad6' ? '#fff2c4' : RARITY[a ? a.r : 0].color, W.beam);
      if (!m.hit) this.fx.spark(e[0], e[1], e[2], '#ffd28a', 3, 3, 0.2);
    }
    this.audio.play('shot_' + m.w, o);
    // balle qui frôle
    if (m.e && m.e[0] && this.meA.st === 'alive') {
      const e = m.e[0]; const dx = e[0] - o[0], dy = e[1] - o[1], dz = e[2] - o[2]; const L = Math.hypot(dx, dy, dz) || 1;
      const px = this.body.x - o[0], py = this.body.y + 1.2 - o[1], pz = this.body.z - o[2];
      const tc = (px * dx + py * dy + pz * dz) / L;
      if (tc > 0 && tc < L + 5) { const d2 = px * px + py * py + pz * pz - tc * tc; if (d2 < 4) this.ui.damageDir(this.dirAngle(o[0], o[2]), 'miss'); }
    }
  }

  // ---------- Butin ----------
  addLoot(list) {
    for (const l of list) {
      if (this.loot.has(l.id)) continue;
      const mesh = makeLootMesh(l);
      const glow = (l.k === 'w' || l.k === 'r') ? makeBeam(RARITY[l.rar].color) : null;
      if (glow) { glow.scale.set(1, l.rar >= 2 ? 1.6 : 1, 1); mesh.add(glow); }
      mesh.position.set(l.x, l.y + 0.35, l.z); mesh.visible = false;
      this.scene.add(mesh);
      this.loot.set(l.id, { d: l, mesh, glow, ph: Math.random() * 6 });
    }
  }
  removeLoot(id) { const l = this.loot.get(id); if (!l) return; this.scene.remove(l.mesh); this.loot.delete(id); }
  addCrate(c, relic, landAt) {
    const mesh = makeCrateMesh(relic);
    mesh.position.set(c.x, c.y, c.z); mesh.rotation.y = c.ry || 0; this.scene.add(mesh);
    // capsule posée dehors : elle épouse la pente
    if (c.n && c.n.y < 0.999) { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(c.n.x, c.n.y, c.n.z)); mesh.quaternion.premultiply(q); }
    let beam = null;
    if (relic) { beam = makeBeam('#ffc24a'); beam.scale.set(4, 40, 4); mesh.add(beam); }
    this.crates.set(c.id, { d: c, mesh, opened: false, relic, landAt: landAt || 0, beam });
  }
  openCrateView(id) {
    const c = this.crates.get(id); if (!c) return;
    c.opened = true; c.mesh.userData.open();
    if (c.beam) c.beam.visible = false;
    this.audio.play('crate', [c.d.x, c.d.y, c.d.z]);
    this.fx.spark(c.d.x, c.d.y + 1, c.d.z, c.relic ? '#ffc24a' : '#7af0ff', 16, 4, 0.6, 2);
  }
  onRelic(m) {
    this.addCrate({ id: m.id, x: m.x, y: m.y, z: m.z, hex: m.hex }, true, m.landAt);
    const hx = this.world.hexes[m.hex];
    this.ui.notify(`Un Reliquaire tombe sur ${hx.name} !`, 'relic', 4);
    this.ui.feed(`<span class="gold">✦ Reliquaire</span> en approche : ${esc(hx.name)}`);
    this.audio.play('relic');
  }
  addShard(s) {
    const mesh = makeShardMesh(); mesh.position.set(s.x, s.y, s.z); this.scene.add(mesh);
    this.shards.set(s.id, { d: s, mesh });
  }
  removeShard(id) { const s = this.shards.get(id); if (!s) return; this.scene.remove(s.mesh); this.shards.delete(id); this.fx.spark(s.d.x, s.d.y, s.d.z, '#9ff6ff', 20, 5, 0.6, 1); }

  activeW() { return this.inv.active === 2 ? null : this.inv.slots[this.inv.active]; }
  activeKey() { const w = this.activeW(); return w ? w.key : 'fists'; }
  dropItems(items) { if (items.length) this.net.send({ t: 'drop', items, x: this.body.x, y: this.body.y, z: this.body.z }); }
  applyLoot(l) {
    const inv = this.inv;
    if (l.k === 'w') {
      for (const s of inv.slots) {
        if (s && s.key === l.key && s.rarity === l.rar && l.rar < 3) {
          s.rarity++; this.audio.play('fusion');
          this.ui.notify(`FUSION ! ${WEAPONS[s.key].name} → ${RARITY[s.rarity].name}`, 'fusion r' + s.rarity, 2.5);
          this.fx.spark(this.body.x, this.body.y + 1.2, this.body.z, RARITY[s.rarity].color, 30, 5, 0.8, 1);
          return;
        }
      }
      const nw = { key: l.key, rarity: l.rar, mag: 0 };
      const empty = !inv.slots[0] ? 0 : !inv.slots[1] ? 1 : -1;
      if (empty >= 0) { inv.slots[empty] = nw; if (inv.active === 2 || !inv.slots[inv.active]) this.switchTo(empty); }
      else {
        const idx = inv.active === 2 ? 0 : inv.active;
        const old = inv.slots[idx];
        const Wo = WEAPONS[old.key];
        if (Wo.ammo && old.mag > 0) inv.ammo[Wo.ammo] = Math.min(AMMO[Wo.ammo].max, inv.ammo[Wo.ammo] + old.mag * (Wo.ammoPer || 1));
        this.dropItems([{ k: 'w', key: old.key, rar: old.rarity, n: 1 }]);
        inv.slots[idx] = nw; this.switchTo(idx);
      }
      this.audio.play('pickup');
      this.ui.feedSelf(`+ ${WEAPONS[l.key].name} <b class="r${l.rar}">${RARITY[l.rar].name}</b>`);
      const W = WEAPONS[l.key];
      if (this.activeW() === nw && W.ammo && inv.ammo[W.ammo] > 0) this.startReload();
    } else if (l.k === 'a') {
      const cur = inv.ammo[l.key], add = Math.min(l.n, AMMO[l.key].max - cur);
      inv.ammo[l.key] = cur + add;
      if (l.n - add > 0) this.dropItems([{ k: 'a', key: l.key, n: l.n - add }]);
      this.audio.play('pickup');
      const w = this.activeW(); if (w && WEAPONS[w.key].ammo === l.key && w.mag === 0) this.startReload();
    } else if (l.k === 'i') {
      const cur = inv.items[l.key], add = Math.min(l.n, ITEMS[l.key].max - cur);
      inv.items[l.key] = cur + add;
      if (l.n - add > 0) this.dropItems([{ k: 'i', key: l.key, rar: l.rar, n: l.n - add }]);
      this.audio.play('pickup');
    } else if (l.k === 'r') {
      if (l.rar > inv.armor) {
        if (inv.armor >= 0) this.dropItems([{ k: 'r', key: 'plaque', rar: inv.armor, n: 1 }]);
        inv.armor = l.rar; this.net.send({ t: 'armor', r: l.rar });
        this.ui.feedSelf(`+ Plaque <b class="r${l.rar}">${RARITY[l.rar].name}</b> (bouclier ${ARMOR_MAX[l.rar]})`);
      } else this.dropItems([{ k: 'r', key: 'plaque', rar: l.rar, n: 1 }]);
      this.audio.play('pickup');
    }
    this.ui.refreshInv(this);
  }
  canTake(l) {
    const inv = this.inv;
    if (l.k === 'a') return inv.ammo[l.key] < AMMO[l.key].max;
    if (l.k === 'i') return inv.items[l.key] < ITEMS[l.key].max;
    if (l.k === 'r') return l.rar > inv.armor;
    return true;
  }
  lootLabel(l) {
    if (l.k === 'w') {
      const fuse = this.inv.slots.find((s) => s && s.key === l.key && s.rarity === l.rar && l.rar < 3);
      return `${WEAPONS[l.key].name} <b class="r${l.rar}">${RARITY[l.rar].name}</b>` + (fuse ? ` <span class="fuse">⟶ FUSION ${RARITY[l.rar + 1].name}</span>` : (this.inv.slots[0] && this.inv.slots[1] ? ' <small>(échange)</small>' : ''));
    }
    if (l.k === 'a') return `${AMMO[l.key].name} ×${l.n}`;
    if (l.k === 'r') return `Plaque d'armure <b class="r${l.rar}">${RARITY[l.rar].name}</b> (${ARMOR_MAX[l.rar]})`;
    return `${ITEMS[l.key].name}${l.n > 1 ? ' ×' + l.n : ''}`;
  }

  // ---------- Combat ----------
  switchTo(i) {
    if (i !== 2 && !this.inv.slots[i]) return;
    if (this.inv.active === i) return;
    this.inv.active = i; this.ws.swap = 0.35; this.ws.reload = 0; this.ws.heat = 0; this.use = null;
    this.ui.refreshInv(this);
  }
  cycleWeapon(dir) {
    const order = [0, 1, 2].filter((i) => i === 2 || this.inv.slots[i]);
    const k = order.indexOf(this.inv.active);
    this.switchTo(order[(k + dir + order.length) % order.length]);
  }
  startReload() {
    const w = this.activeW(); if (!w) return;
    const W = WEAPONS[w.key];
    if (w.mag >= W.mag || this.ws.reload > 0) return;
    if (this.inv.ammo[W.ammo] < (W.ammoPer || 1)) { this.ui.notify(`Plus de ${AMMO[W.ammo].short.toLowerCase()} !`, 'small', 1.2); return; }
    this.ws.reload = W.reload; this.ws.reloadMax = W.reload; this.use = null;
    this.audio.play('reload', null, 1, W.reload * 0.7);
  }
  finishReload() {
    const w = this.activeW(); if (!w) return;
    const W = WEAPONS[w.key], per = W.ammoPer || 1;
    const can = Math.min(W.mag - w.mag, Math.floor(this.inv.ammo[W.ammo] / per));
    w.mag += can; this.inv.ammo[W.ammo] -= can * per;
  }
  forward(out = v3) { const cp = Math.cos(this.pitch); return out.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp); }
  shootRay(o, d, max, meleeBoost = 0) {
    let best = this.world.raycast(o.x, o.y, o.z, d.x, d.y, d.z, max);
    const worldT = best;
    let actor = null, head = false;
    for (const a of this.actors.values()) {
      if (a.id === this.me || a.st === 'dead' || !a.av.group.visible) continue;
      if (a.team === this.myTeam) continue;
      const p = a.pos, cf = (a.f & (F.crouch | F.slide)) ? 0.66 : 1;
      const th = raySphere(o.x, o.y, o.z, d.x, d.y, d.z, p.x, p.y + HITBOX.head[0] * cf, p.z, HITBOX.head[1] + meleeBoost);
      const tb = raySphere(o.x, o.y, o.z, d.x, d.y, d.z, p.x, p.y + HITBOX.body[0] * cf, p.z, HITBOX.body[1] + meleeBoost);
      const tl = raySphere(o.x, o.y, o.z, d.x, d.y, d.z, p.x, p.y + HITBOX.legs[0] * cf, p.z, HITBOX.legs[1] + meleeBoost);
      const t = Math.min(th, tb, tl);
      if (t < best) { best = t; actor = a; head = th <= tb && th <= tl && !meleeBoost; }
    }
    return { dist: best, actor, head, worldHit: !actor && worldT < max, point: [o.x + d.x * best, o.y + d.y * best, o.z + d.z * best] };
  }
  muzzle() {
    const f = this.forward(new THREE.Vector3());
    const r = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const adsK = this.ws.ads;
    return this.camera.position.clone().addScaledVector(f, 0.7).addScaledVector(r, 0.22 * (1 - adsK)).add(new THREE.Vector3(0, -0.16 * (1 - adsK) - 0.05, 0));
  }
  fire() {
    const w = this.activeW(); const key = w ? w.key : 'fists'; const W = WEAPONS[key];
    const ws = this.ws;
    ws.cd = 60 / W.rpm; this.use = null; this.inspectT = -1;
    if (this.input.lastDevice === 'pad') this.input.rumble(0.15, 0.35, 60);
    const o = this.camera.position.clone();
    const fwd = this.forward(new THREE.Vector3());
    if (W.melee) {
      ws.punch = 0.25;
      const r = this.shootRay(o, fwd, W.range, 0.25);
      this.audio.play('punch');
      if (r.actor) this.sendHit(r.actor, W.dmg, false, key, r.point);
      else if (r.worldHit) this.fx.spark(r.point[0], r.point[1], r.point[2], '#ffffff', 4, 2, 0.2);
      return;
    }
    w.mag--;
    const mult = RARITY[w.rarity].mult;
    const mz = this.muzzle();
    if (W.proj) {
      const v = fwd.clone().multiplyScalar(W.proj.speed);
      const owner = this;
      this.fx.proj([mz.x, mz.y, mz.z], [v.x, v.y, v.z], 'orage', this.me, {
        check: (p) => { for (const a of owner.actors.values()) { if (a.id === owner.me || a.team === owner.myTeam || a.st === 'dead' || !a.av.group.visible) continue; if (Math.hypot(a.pos.x - p.x, a.pos.y + 1 - p.y, a.pos.z - p.z) < 1.3) return true; } return false; },
        done: (p) => owner.explode(p.x, p.y, p.z, 'orage', W.dmg * mult, W.splash),
      });
      this.net.send({ t: 'proj', o: [mz.x, mz.y, mz.z], v: [v.x, v.y, v.z], k: 'orage' });
      this.audio.play('shot_orage');
    } else {
      const spread = lerp(W.hip, W.ads, ws.ads) * (Math.hypot(this.body.vx, this.body.vz) > 4 ? 1.4 : 1) * (this.body.onGround ? 1 : 2) + ws.bloom;
      const pel = W.pellets || 1;
      const hits = new Map(); const ends = [];
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
      if (W.beam) ws.heat = Math.min(1.6, ws.heat + 60 / W.rpm);
      const beamMult = W.beam ? 1 + (W.ramp - 1) * Math.min(1, ws.heat / 1.5) : 1;
      for (let i = 0; i < pel; i++) {
        const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * spread;
        const d = fwd.clone().addScaledVector(right, Math.cos(a) * rr).addScaledVector(up, Math.sin(a) * rr).normalize();
        const r = this.shootRay(o, d, W.range * 1.6);
        ends.push(r.point.map((v) => Math.round(v * 100) / 100));
        if (r.actor) {
          const dm = W.dmg * mult * falloff(W, r.dist) * (r.head ? W.head : 1) * beamMult;
          const h = hits.get(r.actor) || { d: 0, head: false, p: r.point };
          h.d += dm; h.head = h.head || r.head; hits.set(r.actor, h);
        } else if (r.worldHit) this.fx.spark(r.point[0], r.point[1], r.point[2], W.beam ? '#8ff4ff' : '#ffd28a', W.pellets ? 2 : 5, 3, 0.25);
      }
      for (const [a, h] of hits) this.sendHit(a, h.d, h.head, key, h.p);
      const mp = [mz.x, mz.y, mz.z];
      for (const e of ends) this.fx.tracer(mp, e, W.beam ? '#8ff4ff' : RARITY[w.rarity].color === '#c3cad6' ? '#fff2c4' : RARITY[w.rarity].color, W.beam);
      this.net.send({ t: 'shot', w: key, o: mp.map((v) => Math.round(v * 100) / 100), e: ends.slice(0, 4), hit: hits.size > 0 });
      this.audio.play('shot_' + key);
      ws.bloom = Math.min(ws.bloom + W.hip * 0.22, W.hip * 0.9);
    }
    // recul
    const rk = W.recoil * (1 - 0.45 * ws.ads);
    this.pitch += rk * (0.7 + Math.random() * 0.5); this.yaw += (Math.random() - 0.5) * rk * 0.7;
    ws.kick = Math.min(1, ws.kick + 0.35 + W.recoil * 8);
    this.muzzleT = 0.05;
    if (w.mag <= 0 && this.inv.ammo[W.ammo] >= (W.ammoPer || 1)) setTimeout(() => { if (this.activeW() === w) this.startReload(); }, 200);
  }
  sendHit(a, dmg, head, key, p, kb) {
    this.net.send({ t: 'hit', v: a.id, d: Math.round(dmg * 10) / 10, h: head, w: key, kb });
    this.ms.dmg += dmg; if (head) this.ms.head++;
    this.ui.hitmarker(a.st === 'echo' ? 'echo' : head ? 'head' : a.sh > 0 ? 'shield' : 'hit');
    this.audio.play(head ? 'head' : a.sh > 0 ? 'shieldhit' : 'hit');
    this.lastHitT = performance.now() / 1000;
  }
  explode(x, y, z, kind, dmg, radius) {
    this.fx.boom(x, y, z, kind);
    this.audio.play(kind === 'brume' ? 'smoke' : 'boom', [x, y, z]);
    this.net.send({ t: 'boom', x, y, z, k: kind });
    if (kind === 'brume') return;
    for (const a of this.actors.values()) {
      if (a.id === this.me || a.st === 'dead' || a.team === this.myTeam || !a.av.group.visible) continue;
      const dx = a.pos.x - x, dy = a.pos.y + 1 - y, dz = a.pos.z - z, d = Math.hypot(dx, dy, dz);
      if (d > radius) continue;
      if (this.world.raycast(x, y + 0.3, z, dx / (d || 1), dy / (d || 1), dz / (d || 1), d, true) < d - 0.5) continue;
      const k = 1 - (d / radius) * 0.6;
      const kb = kind === 'onde' ? [dx / (d || 1) * 13, 7, dz / (d || 1) * 13] : undefined;
      this.sendHit(a, dmg * k, false, kind, [a.pos.x, a.pos.y + 1, a.pos.z], kb);
    }
    if (kind === 'onde') { // auto-projection (saut à l'onde !)
      const dx = this.body.x - x, dy = this.body.y + 1 - y, dz = this.body.z - z, d = Math.hypot(dx, dy, dz);
      if (d < radius) { this.body.vx += dx / (d || 1) * 11; this.body.vy += 8; this.body.vz += dz / (d || 1) * 11; this.body.onGround = false; }
    }
    this.nearShake(x, y, z, 0.8);
  }
  throwGrenade(key) {
    if (this.inv.items[key] <= 0) { this.ui.notify(`Aucune ${ITEMS[key].name.toLowerCase()}`, 'small', 1); return; }
    if (this.ws.throwCd > 0) return;
    this.inv.items[key]--; this.ws.throwCd = 0.8;
    const f = this.forward(new THREE.Vector3()); f.y += 0.25; f.normalize();
    const o = this.camera.position.clone().addScaledVector(f, 0.6);
    const v = f.multiplyScalar(19).add(new THREE.Vector3(this.body.vx * 0.5, 0, this.body.vz * 0.5));
    this.fx.proj([o.x, o.y, o.z], [v.x, v.y, v.z], key, this.me, { done: (p) => this.explode(p.x, p.y, p.z, key, 35, 5) });
    this.net.send({ t: 'proj', o: [o.x, o.y, o.z], v: [v.x, v.y, v.z], k: key });
    this.audio.play('throw');
    this.ui.refreshInv(this);
  }
  startUse(key) {
    const it = ITEMS[key]; if (!it) return;
    if (it.kind === 'throw') { this.throwGrenade(key); return; }
    const me = this.meA;
    if (me.st !== 'alive' || this.body.mode === 'ship') return;
    if (this.inv.items[key] <= 0) { this.ui.notify(`Aucun(e) ${it.name.toLowerCase()}`, 'small', 1.2); return; }
    if (it.kind === 'heal' && me.hp >= 100) { this.ui.notify('PV déjà au maximum', 'small', 1.2); return; }
    if (it.kind === 'shield') {
      if (me.shMax <= 0) { this.ui.notify("Il te faut une plaque d'armure", 'small', 1.5); return; }
      if (me.sh >= me.shMax) { this.ui.notify('Bouclier déjà plein', 'small', 1.2); return; }
    }
    this.use = { key, t: 0, dur: it.time }; this.ws.reload = 0;
    this.audio.play('healing');
  }
  bestUse(kind) {
    const me = this.meA, it = this.inv.items;
    if (kind === 'heal') return me.hp < 45 && it.kit > 0 ? 'kit' : it.pansement > 0 ? 'pansement' : it.kit > 0 ? 'kit' : 'pansement';
    return me.sh < me.shMax * 0.4 && it.batterie > 0 ? 'batterie' : it.cellule > 0 ? 'cellule' : it.batterie > 0 ? 'batterie' : 'cellule';
  }

  // ---------- Événements ----------
  onMyState(prev, st) {
    if (st === 'echo') {
      if (this.veh) this.leaveVehicle(false);
      this.body.mode = 'echo'; this.body.vy = 3;
      this.audio.play('echo');
      this.ui.notify('MODE ÉCHO — récupère 3 éclats pour revenir !', 'echo', 4);
      this.ui.tip(this.input.lastDevice === 'touch' ? 'Mode Écho : Saut pour monter, Accroupi pour descendre.' : `Mode Écho : ${this.keyName('echoUp')} pour monter, ${this.keyName('echoDown')} pour descendre (modifiable dans Paramètres).`, 6);
    } else if (st === 'dead') {
      if (this.veh) this.leaveVehicle(false);
      this.dead = true; this.body.mode = 'walk';
      this.use = null; this.ws.reload = 0;
      if (this.mode === 'sandbox') this.ui.notify('ÉLIMINÉ · réapparition dans 4 s', 'warn', 3.5);
      else if (this.mode === 'arena') this.ui.notify('ÉLIMINÉ · tu reviens à la prochaine manche', 'warn', 3.5);
      else if (!this.ended && !this.killcam) this.ui.showDeath(this);
      if (this.killcam) this.killcam.pending = this.mode !== 'sandbox' && this.mode !== 'arena';
    } else if (st === 'alive' && prev === 'echo') {
      // filet de sécurité : si le message 'revive' a été perdu, on ressuscite quand même localement
      if (this.body.mode === 'echo') this.reviveLocal();
    }
  }
  onKill(m) {
    const k = this.actors.get(m.k), v = this.actors.get(m.v);
    if (!v) return;
    if (!m.e && m.w !== 'fade' && m.w !== 'disperse' && v.st === 'alive') { v.deadAt = performance.now() / 1000; v.burst = false; }
    // impact visuel : éclats colorés (ou lumière d'Écho quand on devient un Écho / quand un Écho est dispersé)
    if (v.id !== this.me && v.av && v.av.group.visible && m.w !== 'fade' && m.w !== 'leave') {
      const x = v.pos.x, y = v.pos.y + 1, z = v.pos.z;
      if (m.e || m.w === 'disperse') this.burstAt(x, y, z, '#9ff6ff', m.w === 'disperse');
      else { this.fx.debris(x, y, z, PLAYER_COLORS[v.color], 6, 4, 0.16, 1); this.fx.spark(x, y, z, '#ffffff', 10, 6, 0.3, 4); }
    }
    if (k) k.kills = (k.kills || 0) + 1;
    const nameOf = (a) => `<b style="color:${a.team === this.myTeam ? this.pal.ally : '#fff'}">${esc(a.name)}</b>`;
    let html;
    if (m.w === 'disperse') html = `${k ? nameOf(k) : '?'} <i>a dispersé l'Écho de</i> ${nameOf(v)}`;
    else if (m.w === 'fade') html = `L'Écho de ${nameOf(v)} s'est dissipé`;
    else if (k) html = `${nameOf(k)} <span class="wpn">${m.w === 'void' ? 'pousse dans le Vide' : (WEAPONS[m.w] ? WEAPONS[m.w].name : m.w === 'onde' ? 'Onde' : '✦')}${m.h ? ' ◎' : ''}</span> ${nameOf(v)}${m.e ? ' <i class="echo">→ Écho</i>' : ''}`;
    else html = `${nameOf(v)} ${KILL_TXT[m.w] || 'est éliminé'}${m.e ? ' <i class="echo">→ Écho</i>' : ''}`;
    this.ui.feed(html);
    if (m.k === this.me && m.v !== this.me) {
      this.kills++; this.ms.kills++; if (WEAPONS[m.w]) this.ms.wk[m.w] = (this.ms.wk[m.w] || 0) + 1;
      this.audio.play('kill');
      this.ui.hitmarker('kill');
      if (!this.settings.reduceMotion) { this.hitstop = 0.045; this.fovKick -= 7; }
      this.input.rumble(0.4, 0.8, 90); this.ui.vibrate(this.settings, [25, 30, 40]);
      this.ui.notify(m.w === 'disperse' ? `ÉCHO DISPERSÉ · ${esc(v.name)}` : m.e ? `${esc(v.name)} devient un Écho` : `ÉLIMINATION · ${esc(v.name)}`, 'kill', 2);
    }
    if (m.v === this.me && !m.e && this.deathT == null) {
      // élimination définitive : on note le temps de survie et la place (équipes encore en vie + 1)
      this.deathT = this.time();
      const mates = [...this.actors.values()].some((a) => a.id !== this.me && a.team === this.myTeam && a.st !== 'dead');
      if (!mates) { const teams = new Set(); for (const a of this.actors.values()) if (a.id !== this.me && a.id !== m.v && a.st !== 'dead' && a.team !== this.myTeam) teams.add(a.team); this.deathPlace = teams.size + 1; }
    }
    if (m.v === this.me && m.w !== 'fade' && m.w !== 'disperse' && m.w !== 'leave') this.ms.deaths++; // K/D
    if (m.v === this.me) {
      this.killer = m.k; this.endEmote();
      this.ui.vibrate(this.settings, [120, 60, 220]); this.input.rumble(1, 0.6, 350);
      if (!m.e) this.startKillcam(m);
      const inv = this.inv, items = [];
      inv.slots.forEach((s) => { if (s) items.push({ k: 'w', key: s.key, rar: s.rarity, n: 1 }); });
      for (const a in inv.ammo) if (inv.ammo[a] > 0) items.push({ k: 'a', key: a, n: inv.ammo[a] });
      for (const i in inv.items) if (inv.items[i] > 0) items.push({ k: 'i', key: i, rar: 1, n: inv.items[i] });
      if (inv.armor >= 0) items.push({ k: 'r', key: 'plaque', rar: inv.armor, n: 1 });
      if (this.body.y > P.voidY + 20 && m.w !== 'disperse' && m.w !== 'fade') this.dropItems(items);
      this.inv = { slots: [null, null], active: 2, ammo: { light: 0, heavy: 0, shells: 0, energy: 0 }, items: { pansement: 0, kit: 0, cellule: 0, batterie: 0, onde: 0, brume: 0 }, armor: -1 };
      this.ui.refreshInv(this);
      this.ui.deathBy = k ? k.name : null;
      this.ui.deathHow = m.w;
    }
  }
  // éclatement : cubes colorés + lumière d'Écho (fin d'une élimination)
  burstAt(x, y, z, color, big) {
    if (Math.hypot(x - this.camera.position.x, z - this.camera.position.z) > 160) return;
    this.fx.debris(x, y, z, color, big ? 26 : 12, big ? 7 : 5, 0.2, 1.5);
    this.fx.debris(x, y, z, '#9ff6ff', big ? 10 : 6, 5, 0.13, 1.2);
    this.fx.spark(x, y, z, '#9ff6ff', big ? 40 : 22, 7, 0.9, -1.5);
    this.fx.ring(x, y - 0.6, z, '#9ff6ff', big ? 3.5 : 2.2, 0.7);
    this.fx.puff(x, y - 0.4, z, '#d8fbff', 6, 1.2, 0.8, 1.4, 1.2, 0.6, 0.35);
  }
  // Killcam : 3 s sur celui qui nous a éliminé (il faut qu'il existe et soit encore là)
  startKillcam(m) {
    const k = this.actors.get(m.k);
    if (!k || m.k === this.me || this.ended || !k.av) return;
    const b = this.body;
    this.killcam = { id: m.k, until: performance.now() / 1000 + 3, t0: performance.now() / 1000, from: new THREE.Vector3(b.x, b.y + 1.7, b.z), skip: false, pending: false };
    setTimeout(() => { if (this.killcam) this.killcam.skip = true; }, 600);
    if (this.ui.ov.classList.contains('death')) { this.ui.hideOverlay(); this.killcam.pending = true; }
    const w = WEAPONS[m.w] ? WEAPONS[m.w].name : m.w === 'veh' ? 'Véhicule' : m.w === 'onde' ? 'Onde' : '';
    this.ui.killcam(k.name, w, k.hp != null ? Math.max(0, Math.round(k.hp)) : null, m.h);
    this.burstAt(b.x, b.y + 1, b.z, PLAYER_COLORS[this.meA.color], true);
  }
  endKillcam(quiet) {
    const kc = this.killcam; if (!kc) return;
    this.killcam = null; this.ui.killcam(null);
    if (!quiet && kc.pending && this.meA.st === 'dead' && !this.ended) this.ui.showDeath(this);
  }
  onRevive(m) {
    const a = this.actors.get(m.id);
    if (m.id === this.me) this.ms.echo++;
    this.fx.ring(m.x, m.y + 0.5, m.z, '#9ff6ff', 6, 1);
    this.fx.spark(m.x, m.y + 1, m.z, '#9ff6ff', 40, 6, 1, 0);
    if (m.id === this.me) this.reviveLocal();
    else if (a) this.ui.feed(`<b>${esc(a.name)}</b> <i class="echo">renaît de son Écho</i>`);
  }
  reviveLocal() {
    // l'état passe à 'alive' tout de suite : sinon la boucle remettait le corps en mode Écho
    // jusqu'au prochain snapshot et le joueur restait bloqué à moitié mort
    if (this.meA) this.meA.st = 'alive';
    this.revivedAt = performance.now() / 1000;
    this.body.mode = 'walk'; this.body.vy = 4;
    if (!this.inv.slots[0] && !this.inv.slots[1]) { this.inv.slots = [{ key: 'aiguille', rarity: 0, mag: 14 }, null]; this.inv.ammo.light = Math.max(this.inv.ammo.light, 28); this.inv.active = 0; }
    this.inv.armor = -1;
    this.audio.play('echo');
    this.ui.notify('RENAISSANCE ! Tu es de retour.', 'echo', 3);
    this.ui.refreshInv(this);
  }
  onPulse(m) {
    const a = this.actors.get(m.a);
    this.fx.ring(m.x, m.y + 1, m.z, '#ff7ae0', RESONANCE.radius, 1.5);
    this.audio.play('pulse', [m.x, m.y, m.z]);
    const until = performance.now() / 1000 + RESONANCE.duration;
    if (m.a === this.me) {
      for (const id of m.ids) this.revealed.set(id, until);
      this.ui.notify(`RÉSONANCE · ${m.ids.length} ennemi${m.ids.length > 1 ? 's' : ''} détecté${m.ids.length > 1 ? 's' : ''}`, 'pulse', 2);
    } else if (m.ids.includes(this.me)) {
      this.revealed.set(m.a, performance.now() / 1000 + 3);
      this.ui.notify(`Détecté par la Résonance de ${a ? esc(a.name) : '?'} !`, 'warn', 2.5);
    } else if (a && a.team === this.myTeam) for (const id of m.ids) this.revealed.set(id, until);
  }
  onPing(m) {
    const a = this.actors.get(m.a);
    this.pings = this.pings.filter((p) => !(p.a === m.a && (m.k === 'wp') === (p.k === 'wp')));
    this.pings.push({ a: m.a, x: m.x, y: m.y, z: m.z, k: m.k, until: performance.now() / 1000 + (m.k === 'wp' ? 120 : 9), color: a ? PLAYER_COLORS[a.color] : '#fff' });
    this.audio.play('ui');
    if (a && m.a !== this.me && m.k !== 'wp') this.ui.feed(`<b>${esc(a.name)}</b> : ${m.k === 'enemy' ? '<span style="color:' + this.pal.enemy + '">Ennemi repéré !</span>' : m.k === 'loot' ? 'Butin ici' : 'Allons ici'}`);
  }
  onDamaged(m) {
    if (m.w === 'storm') { this.ui.flash('rgba(140,60,255,0.25)'); return; }
    if (m.w === 'lava') { this.ui.flash('rgba(255,110,30,0.3)'); return; }
    this.audio.play(m.sb ? 'shieldbreak' : 'hurt');
    this.input.rumble(0.7, 0.4, 180);
    this.ui.vibrate(this.settings, m.sb ? [40, 40, 60] : Math.round(Math.min(70, 18 + m.amt)));
    if (m.a) this.ui.damageDir(this.dirAngle(m.x, m.z), 'hit');
    this.ui.flash(m.sb ? 'rgba(80,180,255,0.25)' : 'rgba(255,40,60,0.22)');
    if (!this.settings.reduceMotion) this.shake = Math.min(0.6, this.shake + m.amt / 60);
    this.use = null;
    this.lastDmgT = performance.now() / 1000;
  }
  onHitConfirm(m) {
    const a = this.actors.get(m.v);
    if (a && this.settings.dmgNumbers) {
      v3.set(a.pos.x, a.pos.y + 2.1, a.pos.z).project(this.camera);
      if (v3.z < 1) this.ui.dmgNumber((v3.x * 0.5 + 0.5) * innerWidth, (-v3.y * 0.5 + 0.5) * innerHeight, m.amt, m.head ? 'head' : m.sb ? 'sb' : (a.sh > 0 ? 'sh' : ''));
    }
    if (m.sb) this.audio.play('shieldbreak');
  }
  // ---------- Règles d'arène ----------
  applyRule(r) {
    this.rule = (r && r.rule) || 'normal';
    this.world.gravK = this.rule === 'lowgrav' ? 0.38 : this.anom === 'lune' ? ANOM.moonG : 1;
    this.world.spdK = this.anom === 'adrenaline' ? ANOM.speedK : 1;
    this.otWarned = false;
  }
  // ---------- Anomalie « Chasseurs de primes » ----------
  onBounty(m) {
    const now = performance.now() / 1000, a = m.id && this.actors.get(m.id);
    const prev = this.bounty && this.bounty.id;
    this.bounty = a ? { id: m.id, x: m.x, z: m.z, k: m.k, t: now } : null;
    if (!a || !m.nw || prev === m.id) return;
    if (m.id === this.me) { this.ui.notify('🎯 TU ES LA PRIME ! Ta position est révélée à tous', 'warn', 3.5); this.audio.play('warn'); }
    else if (a.team === this.myTeam) this.ui.notify(`🎯 ${esc(a.name)} est la prime : protège-le !`, 'warn', 3);
    else { this.ui.notify(`🎯 NOUVELLE PRIME : ${esc(a.name)} (${m.k} élim.)`, 'relic', 3); this.audio.play('relic'); }
    this.ui.feed(`<span style="color:#ff5a6e">🎯 Prime</span> sur <b>${esc(a.name)}</b> · ${m.k} éliminations`);
  }
  onBountyKill(m) {
    const k = this.actors.get(m.k), v = this.actors.get(m.v);
    if (this.bounty && this.bounty.id === m.v) this.bounty = null;
    if (m.k === this.me) { this.ms.bty++; this.ui.banner('🎯 PRIME ENCAISSÉE', 'Butin légendaire au sol · Résonance pleine', 'round'); this.audio.play('fusion'); this.input.rumble(0.6, 0.8, 260); }
    this.ui.feed(`<span style="color:#ff5a6e">🎯</span> ${k ? `<b>${esc(k.name)}</b> encaisse la prime de` : 'Prime perdue :'} <b>${v ? esc(v.name) : '?'}</b>`);
  }
  // ---------- Contrats ----------
  setContract(c, exp) {
    if (exp && this.ctr) { this.ui.notify(`Contrat expiré : ${this.ctrText(this.ctr)}`, 'small', 2); }
    this.ctr = c || null;
    if (this.beacon) { this.beacon.visible = false; }
    if (!c) return;
    if (c.k === 'balise') this.placeBeacon(c);
    const C = CONTRACTS[c.k];
    this.ui.notify(`📜 NOUVEAU CONTRAT · ${C.ico} ${this.ctrText(c)}`, 'relic', 3);
    this.audio.play('ui');
  }
  ctrText(c) { const C = CONTRACTS[c.k]; return ((c.n > 1 && C.plural) || C.text).replace('N', c.n) + (c.k === 'balise' && this.world.hexes[c.hex] ? ` · ${this.world.hexes[c.hex].name}` : ''); }
  onContractDone(m) {
    this.ctr = null; this.ms.ctr++;
    if (this.beacon) this.beacon.visible = false;
    const C = CONTRACTS[m.k], tier = ['', 'rare', 'épique', 'légendaire'][m.tier] || 'rare';
    this.ui.banner(`📜 CONTRAT ${C.name.toUpperCase()} RÉUSSI`, `Récompense ${tier} à tes pieds · +${CONTRACT.xp} XP`, 'round');
    this.audio.play('fusion'); this.input.rumble(0.4, 0.6, 200);
    this.fx.spark(this.body.x, this.body.y + 1, this.body.z, RARITY[m.tier].color, 30, 6, 0.8, 2);
  }
  // balise du contrat « Éclaireur » : colonne de lumière à rejoindre
  placeBeacon(c) {
    if (!this.beacon) {
      const g = new THREE.Group();
      // colonne lumineuse visible de très loin (même dans la brume) : cœur vif + halo large
      const colM = (op) => new THREE.MeshBasicMaterial({ color: '#5ef2ff', transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false });
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 160, 12, 1, true).translate(0, 80, 0), colM(0.5)));
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 160, 16, 1, true).translate(0, 80, 0), colM(0.16)));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(CONTRACT.beaconR * 0.55, 0.12, 6, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5ef2ff', transparent: true, opacity: 0.85, toneMapped: false }));
      ring.position.y = 0.25; g.add(ring);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), new THREE.MeshBasicMaterial({ color: '#bffaff', toneMapped: false }));
      core.position.y = 2.2; g.add(core);
      g.userData = { ring, core };
      this.beacon = g; this.scene.add(g);
    }
    this.beacon.position.set(c.x, c.y, c.z); this.beacon.visible = true;
  }
  // distance du brouillard (réglage du joueur, réduite par la brume)
  setFogDist() {
    const brume = this.anom === 'brume';
    this.fogNear = brume ? 4 : 70; this.fogFar = brume ? Math.min(this.settings.viewDist, ANOM.fogFar) : this.settings.viewDist;
    if (this.scene.fog) { this.scene.fog.near = this.fogNear; this.scene.fog.far = this.fogFar; }
  }
  // ---------- Événements de secteur ----------
  onEvent(e) {
    this.world.addEvent(e);
    const E = SECTOR_EVENTS[e.k], h = this.world.hexes[e.hex]; if (!E || !h) return;
    this.ui.notify(`${E.ico} ${E.name} imminente : ${h.name}`, 'warn', 4);
    this.ui.feed(`<b>${E.ico} ${esc(E.name)}</b> · ${esc(h.name)} — ${esc(E.desc)}`);
    this.audio.play('warn');
  }
  onBomb(m) {
    const W = this.world, h = W.hexes[m.hex];
    const ox = h.cx, oz = h.cz, oy = W.groundAt(ox, oz) + 2;
    const rock = new THREE.Mesh(this.bombGeo || (this.bombGeo = new THREE.IcosahedronGeometry(1.1, 0)), this.bombMat || (this.bombMat = new THREE.MeshBasicMaterial({ color: '#ffa040', fog: false })));
    const ring = new THREE.Mesh(this.ringGeo || (this.ringGeo = new THREE.CircleGeometry(LAVA_BOMB.r, 40).rotateX(-Math.PI / 2)), this.ringMat());
    ring.position.set(m.x, m.y + 0.25, m.z); ring.renderOrder = 3;
    this.scene.add(rock, ring);
    this.bombs.push({ ...m, ox, oy, oz, rock, ring, H: 26 + Math.hypot(m.x - ox, m.z - oz) * 0.35 });
  }
  ringMat() {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4,
      uniforms: { prog: { value: 0 }, time: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float prog; uniform float time; varying vec2 vP;
        void main(){ float d = length(vP) / ${LAVA_BOMB.r.toFixed(1)};
          float edge = smoothstep(0.86, 0.95, d) * (1.0 - smoothstep(0.97, 1.0, d));
          float fill = step(d, prog) * (0.18 + 0.2 * prog);
          float pulse = 0.6 + 0.4 * sin(time * (8.0 + prog * 14.0));
          float a = max(edge * pulse, fill) * (0.35 + 0.65 * prog);
          gl_FragColor = vec4(mix(vec3(1.0, 0.25, 0.1), vec3(1.0, 0.75, 0.2), fill), a); }`,
    });
  }
  updateEvents(dt, t, vdt) {
    const W = this.world, now = performance.now() / 1000, cam = this.camera.position, fx = this.fx;
    // annonce au début effectif de l'événement si on est dedans ou tout près
    for (const e of W.events) {
      if (t < e.t0 || this.evSeen.has(e.id)) continue;
      this.evSeen.add(e.id);
      const h = W.hexes[e.hex], E = SECTOR_EVENTS[e.k];
      if (Math.hypot(h.cx - this.body.x, h.cz - this.body.z) < HEX_R * 2.2) this.ui.banner(`${E.ico} ${E.name.toUpperCase()}`, E.desc, 'warn');
    }
    // marée : le grand lagon monte et déborde
    for (const w of this.water) {
      if (!w.p.big) continue;
      const k = W.tideK(w.p), sc = 1 + TIDE_R * k;
      if (w.tk === k) continue; w.tk = k;
      w.mesh.scale.set(sc, 1, sc); w.mesh.position.y = w.p.y + TIDE_H * k;
      if (w.mat.uniforms.wy) w.mat.uniforms.wy.value = w.p.y + TIDE_H * k;
    }
    // panne de courant : la ville s'éteint autour de soi (lumière, brouillard, carte brouillée)
    let dk = 0;
    const ch = W.hexAt(cam.x, cam.z);
    if (ch) for (const e of W.events) if (e.k === 'blackout' && e.hex === ch.i) dk = Math.max(dk, W.eventK(e, t, 3));
    if (dk > 0 && Math.random() < 0.02) dk *= 0.4; // les néons grésillent
    this.dark += (dk - this.dark) * Math.min(1, dt * (dk > this.dark ? 2.5 : 1.2));
    // blizzard / tempête de sable : brouillard épais de la couleur de la tempête, particules en rafales
    let sk = 0, sCol = null;
    if (ch) for (const e of W.events) { const E = SECTOR_EVENTS[e.k]; if (E && E.storm && e.hex === ch.i) { const k = W.eventK(e, t, 5); if (k > sk) { sk = k; sCol = E.storm; } } }
    this.storm += (sk - this.storm) * Math.min(1, dt * (sk > this.storm ? 1.6 : 1.0));
    if (sCol) (this.stormCol || (this.stormCol = new THREE.Color())).set(sCol);
    const D = this.dark, SK = this.storm;
    if (D > 0.003 || SK > 0.003 || this.darkOn) {
      this.darkOn = D > 0.003 || SK > 0.003;
      this.hemi.intensity = this.hemiI * (1 - 0.78 * D) * (1 - 0.15 * SK); this.sun.intensity = this.sunI * (1 - 0.9 * D) * (1 - 0.55 * SK);
      this.scene.fog.color.copy(this.fogColor).lerp(this.nightFog || (this.nightFog = new THREE.Color('#0d0a24')), D * 0.85);
      if (SK > 0 && this.stormCol) this.scene.fog.color.lerp(this.stormCol, SK * 0.9);
      const s3 = 1 - (1 - SK) ** 3; // la visibilité s'effondre vite au cœur de la tempête
      this.scene.fog.far = Math.min(lerp(this.fogFar, Math.min(150, this.fogFar), D), lerp(this.fogFar, 34, s3));
      this.scene.fog.near = lerp(this.fogNear, 2, s3);
      document.body.classList.toggle('blackout', D > 0.45);
    }
    // sources chaudes : vapeur qui s'élève des bassins proches
    for (const p of this.springs) {
      const h = W.hexes[p.hex]; if (h.state === 'gone' || Math.hypot(p.x - cam.x, p.z - cam.z) > 140) continue;
      if (Math.random() < dt * 5) { const a = Math.random() * 6.28, r = Math.random() * p.r * 0.8; fx.puff(p.x + Math.cos(a) * r, p.y + h.offsetY + 0.2, p.z + Math.sin(a) * r, '#f4f8ff', 1, 1.6, 2.2, 2.8, 2.4, 1.4, 0.35); }
    }
    // volcan en éruption : panache de fumée et braises au-dessus du cratère
    for (const e of W.events) {
      if (e.k !== 'lava' || t < e.t0 - 3 || t > e.t1) continue;
      const h = W.hexes[e.hex]; if (Math.hypot(h.cx - cam.x, h.cz - cam.z) > 520 || h.state === 'fall' || h.state === 'gone') continue;
      const gy = W.groundAt(h.cx, h.cz);
      if (Math.random() < dt * 14) fx.puff(h.cx, gy + 4, h.cz, '#3a2a30', 2, 3, 6, 5, 3.5, 2.2, 0.5);
      if (Math.random() < dt * 10) fx.puff(h.cx, gy + 3, h.cz, '#ff7a2a', 1, 2, 9, 1.4, 1.2, 1, 0.9);
    }
    // bombes de lave : arc depuis le cratère, cercle d'alerte au sol, explosion
    if (this.bombs.length) this.bombs = this.bombs.filter((b) => {
      const k = clamp(1 - (b.at - t) / LAVA_BOMB.fall, 0, 1);
      b.ring.material.uniforms.prog.value = k; b.ring.material.uniforms.time.value = now;
      const px = lerp(b.ox, b.x, k), pz = lerp(b.oz, b.z, k), py = lerp(b.oy, b.y, k) + 4 * b.H * k * (1 - k);
      b.rock.position.set(px, py, pz); b.rock.rotation.x += vdt * 6; b.rock.rotation.z += vdt * 4;
      if (Math.random() < dt * 22) fx.puff(px, py, pz, '#3a2c32', 1, 0.4, 0.5, 2, 1.3, 0.6, 0.4);
      if (Math.random() < dt * 30) fx.puff(px, py, pz, '#ffb04a', 1, 0.3, 0, 1, 0.45, 0, 0.9);
      if (t < b.at) return true;
      this.scene.remove(b.rock, b.ring); b.ring.material.dispose();
      const near = Math.hypot(b.x - cam.x, b.z - cam.z) < 260;
      if (near) {
        fx.debris(b.x, b.y + 0.5, b.z, '#ff6a1a', 18, 10, 0.32, 1.6, 1);
        fx.debris(b.x, b.y + 0.5, b.z, '#2a2026', 12, 8, 0.4, 2, 1);
        fx.puff(b.x, b.y + 1, b.z, '#ff9a3a', 6, 2.5, 3, 3, 0.7, 0.5, 0.8);
        fx.puff(b.x, b.y + 1.5, b.z, '#3a2c32', 6, 3, 2, 3.6, 2.2, 1.2, 0.45);
      }
      this.audio.play('boom', [b.x, b.y, b.z]); this.nearShake(b.x, b.y, b.z, 0.6);
      return false;
    });
    // prolongation de l'arène : la zone se referme
    const R = otRadius(this.round && this.round.ot, t, ARENA_OT);
    if (R < Infinity) {
      if (!this.otWarned) { this.otWarned = true; this.ui.banner('PROLONGATION', 'La zone se referme : reste au centre !', 'warn'); this.audio.play('warn'); }
      if (!this.otWall) {
        const g = new THREE.CylinderGeometry(1, 1, 260, 96, 1, true);
        this.otWall = new THREE.Mesh(g, new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 } },
          vertexShader: 'varying vec2 vU; varying float vY; void main(){ vU = uv; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `uniform float time; varying vec2 vU; varying float vY;
            void main(){ float s = 0.5 + 0.5 * sin(vU.x * 380.0 + vY * 0.25 - time * 3.0);
              float a = (0.16 + 0.22 * s) * (1.0 - smoothstep(20.0, 130.0, vY));
              gl_FragColor = vec4(mix(vec3(0.62, 0.3, 1.0), vec3(1.0, 0.45, 0.9), s), a); }`,
        }));
        this.otWall.renderOrder = 4; this.otWall.position.y = 110; this.scene.add(this.otWall);
      }
      this.otWall.visible = true; this.otWall.scale.set(R, 1, R); this.otWall.material.uniforms.time.value = now;
    } else if (this.otWall) this.otWall.visible = false;
    this.otR = R;
  }
  // ---------- Émotes ----------
  canEmote() { return this.meA.st === 'alive' && !this.veh && this.body.mode === 'walk' && !this.ended && this.myAv.kind === 'model'; }
  doEmote(k) {
    if (!EMOTES[k] || !this.canEmote()) return;
    const now = performance.now() / 1000;
    if (now - (this.emoT || 0) < 1.05) return;
    this.emoT = now;
    // caméra : on se retourne pour voir son personnage de face, la souris tourne autour
    if (!this.emo) { this.emo = { yaw: this.yaw, pitch: this.pitch }; this.yaw += Math.PI * 0.82; this.pitch = -0.16; }
    this.emo.k = k; this.ui.hud.classList.add('emo');
    this.myAv.playEmote(k);
    this.net.send({ t: 'emote', k });
  }
  endEmote() {
    if (!this.emo) return;
    this.yaw = this.emo.yaw; this.pitch = this.emo.pitch; this.emo = null; this.ui.hud.classList.remove('emo');
    this.myAv.stopEmote();
  }
  // Pose de victoire : mon personnage danse face caméra derrière l'écran de fin
  startVictory() {
    if (this.meA.st !== 'alive' || this.myAv.kind !== 'model') return;
    if (this.veh) this.leaveVehicle(true);
    this.endEmote();
    this.victory = { t0: performance.now() / 1000, yaw: this.yaw, k: 0 };
    this.myAv.playEmote('cheer');
  }
  onEnd(m) {
    this.ended = true;
    const me = m.stats.find((s) => s.id === this.me);
    if (me && me.place === 1) this.audio.play('win');
    if (!this.settings.tutorialDone) { this.settings.tutorialDone = true; this.app.saveSettings(); }
    const res = this.finishMatch(m);
    const ar = m.arena, won = ar ? ar[this.myTeam - 1] > ar[2 - this.myTeam] : !!(me && me.place === 1);
    if (won) this.startVictory();
    this.ui.showEnd(this, m, res);
  }
  // Progression : appelé une seule fois, à la fin de la manche ou quand on la quitte
  finishMatch(end) {
    if (this.awarded) return this.awarded;
    if (!end && (this.body.mode === 'ship' || this.time() < 20)) return null; // rien fait : pas d'XP
    const meS = end && end.stats.find((x) => x.id === this.me);
    const teams = new Set([...this.actors.values()].map((a) => a.team));
    // quitter en cours de partie compte comme une élimination à cet instant (place parmi les équipes encore en lice)
    const place = meS ? meS.place : (this.deathPlace || this.teamsAlive || teams.size);
    const seconds = this.deathT != null ? this.deathT : (end ? end.time : this.time());
    // cotes ELO des adversaires (équipes adverses) pour le calcul de la nouvelle cote
    const field = [...this.actors.values()].filter((a) => a.id !== this.me && a.team !== this.myTeam && a.elo).map((a) => a.elo);
    this.awarded = this.app.progress.award({ ...this.ms, dmg: meS ? meS.dmg : this.ms.dmg, kills: meS ? meS.kills : this.ms.kills, place, total: teams.size, seconds: Math.max(0, seconds), ranked: this.ranked, mode: this.mode, field, teamSize: this.teamMode || 1 });
    if (this.ranked && this.awarded && this.awarded.ranked && this.net) this.net.send({ t: 'look', ...this.app.lookMsg() }); // l'hôte connaît la nouvelle cote
    return this.awarded;
  }
  dirAngle(x, z) { const dx = x - this.body.x, dz = z - this.body.z; return Math.atan2(dx, -dz) + this.yaw; }
  onSoundViz(pos, kind) {
    if (!this.settings.soundViz) return;
    const d = Math.hypot(pos[0] - this.body.x, pos[2] - this.body.z);
    if (d < 3 || d > (kind === 'step' ? 26 : 140)) return;
    this.ui.soundViz(this.dirAngle(pos[0], pos[2]), kind, d);
  }
  nearShake(x, y, z, amt) {
    if (this.settings.reduceMotion) return;
    const d = Math.hypot(x - this.body.x, y - this.body.y, z - this.body.z);
    if (d < 30) this.shake = Math.min(0.8, this.shake + amt * (1 - d / 30));
  }

  // ---------- Boucle ----------
  update(dt) {
    this.frameN = (this.frameN || 0) + 1;
    const I = this.input, S = this.settings, now = performance.now() / 1000;
    const t = this.time();
    this.world.updateHexes(t);
    const me = this.meA, b = this.body;
    const uiBlock = this.ui.modalOpen();
    if (I.hit('map') && !this.ui.invOpen && !this.ui.creOpen) this.ui.toggleMap(this);
    if (I.hit('inventory') && !this.ui.mapOpen && !this.ui.creOpen) this.ui.toggleInv(this);
    if (I.hit('creative') && this.opts.creative && !this.ui.mapOpen && !this.ui.invOpen) this.ui.toggleCreative(this);
    if (I.hit('inspect') && this.vm.visible && this.ws.swap <= 0 && this.ws.reload <= 0) this.inspectT = 0;
    if (I.hit('emote') && !this.ui.mapOpen && !this.ui.invOpen && !this.ui.creOpen && (this.ui.emoOpen || this.canEmote())) this.ui.toggleEmotes(this);
    if (I.hit('pause')) { if (this.ui.mapOpen) this.ui.toggleMap(this); else if (this.ui.invOpen) this.ui.toggleInv(this); else if (this.ui.creOpen) this.ui.toggleCreative(this); else if (this.ui.emoOpen) this.ui.toggleEmotes(this); else if (this.builder.tool) this.builder.setTool(null); else this.app.pause(true); }
    if (this.emo) { // une émote s'arrête dès qu'on bouge, saute, tire ou vise
      const mv = I.move();
      if (Math.hypot(mv.x, mv.y) > 0.25 || I.hit('jump') || I.down('fire') || I.hit('ads') || I.hit('crouch') || I.hit('interact') || me.st !== 'alive' || this.veh || b.mode !== 'walk' || !this.myAv.emoting) this.endEmote();
    }
    this.builder.update(dt, t, I, uiBlock);

    // --- regard ---
    const W = WEAPONS[this.activeKey()];
    const zoom = lerp(1, W.zoom, this.ws.ads);
    let sens = 0.0022 * S.sens * (this.ws.ads > 0.5 ? S.adsSens / Math.pow(zoom, 0.6) : 1);
    const inv = S.invertY ? -1 : 1;
    if (!uiBlock) {
      this.yaw -= I.mdx * sens; this.pitch -= I.mdy * sens * inv;
      if (I.touch) { const ts = 0.0052 * S.touchSens * (this.ws.ads > 0.5 ? S.adsSens / Math.pow(zoom, 0.6) : 1) * (this.aimSlow ? 0.6 : 1); this.yaw -= I.touch.ldx * ts; this.pitch -= I.touch.ldy * ts * inv; }
      if (I.pad.connected) { const ps = 3.0 * S.padSens * dt * (this.ws.ads > 0.5 ? S.adsSens / Math.pow(zoom, 0.6) : 1) * (this.aimSlow ? 0.55 : 1); this.yaw -= I.pad.rx * ps; this.pitch -= I.pad.ry * ps * inv; }
    }
    this.pitch = clamp(this.pitch, -1.53, 1.53);

    const alive = me.st === 'alive', echo = me.st === 'echo';
    if (me.st === 'dead') this.updateSpectate(dt);
    else this.updateLocal(dt, t, uiBlock, alive, echo);

    // --- temps visuel : arrêt sur image (élimination) et ralenti (dernier secteur) ---
    if (this.hitstop > 0) this.hitstop -= dt;
    const slowTgt = now < this.slowUntil ? 0.25 : 1;
    this.slowK += (slowTgt - this.slowK) * Math.min(1, dt * (slowTgt < 1 ? 8 : 2));
    const vdt = this.hitstop > 0 ? 0 : dt * this.slowK;
    if (this.killcam && (now > this.killcam.until || (this.killcam.skip && I.hit('fire')))) this.endKillcam();
    // --- acteurs distants ---
    this.updateActors(dt, t, vdt);
    this.updateVehicles(dt, t);
    this.updateWorldVisuals(dt, t, vdt);
    this.updateEvents(dt, t, vdt);
    this.fx.update(vdt);
    this.updateCamera(dt);
    this.audio.setListener(this.camera.position.x, this.camera.position.y, this.camera.position.z, this.yaw);
    this.updateAnnouncements(t);
    this.updateHUD(dt, t);
    I.endFrame();
  }

  updateLocal(dt, t, uiBlock, alive, echo) {
    const I = this.input, S = this.settings, b = this.body, me = this.meA, ws = this.ws;
    b.yaw = this.yaw; b.pitch = this.pitch;
    if (b.mode === 'ship') {
      const p = shipPos(this.path, t);
      b.x = p.x; b.y = p.y - 6; b.z = p.z;
      if ((I.hit('jump') && !uiBlock && t > 1.5) || p.done) {
        b.mode = 'fall'; b.vx = this.path.dx * 8; b.vz = this.path.dz * 8; b.vy = 0; b.airT = 0;
        this.audio.play('eject'); this.ui.tip(null);
        if (this.tips) setTimeout(() => this.ui.tip(`Oriente ta chute avec la vue. Le planeur s'ouvre seul près du sol (ou ${this.keyName('jump')}).`, 6), 400);
      }
      this.sendState(dt, t);
      return;
    }
    if (this.veh) { this.updateDriving(dt, t, uiBlock); this.sendState(dt, t); return; }
    // déplacements
    const mv = I.move();
    let sprint = I.down('sprint');
    if (S.sprintToggle) { if (I.hit('sprint')) I.toggles.sprint = !I.toggles.sprint; if (mv.y < 0.2) I.toggles.sprint = false; sprint = I.toggles.sprint; }
    if (S.autoSprint && mv.y > 0.7) sprint = true;
    let crouch = I.down('crouch');
    if (S.crouchToggle) { if (I.hit('crouch')) I.toggles.crouch = !I.toggles.crouch; crouch = I.toggles.crouch; if (I.hit('jump')) I.toggles.crouch = false; }
    const adsWanted = S.adsHold ? I.down('ads') : (I.hit('ads') ? (I.toggles.ads = !I.toggles.ads) : I.toggles.ads);
    const key = this.activeKey(), W = WEAPONS[key];
    const canAct = alive && !uiBlock && !this.builder.tool && (b.mode === 'walk' || b.mode === 'grapple');
    const adsOn = canAct && adsWanted && ws.reload <= 0 && ws.swap <= 0 && !W.melee && !this.use;
    if (adsOn || ws.reload > 0 || this.use) sprint = sprint && !adsOn && !this.use;
    const inp = { mx: uiBlock ? 0 : mv.x, mz: uiBlock ? 0 : mv.y, sprint: sprint && !adsOn, crouch: !uiBlock && (echo ? I.down('echoDown') : crouch), jump: !uiBlock && I.hit('jump'), jumpHeld: !uiBlock && (echo ? I.down('echoUp') : I.down('jump')), speedMul: W.move * (adsOn ? 0.62 : 1) * (this.use ? 0.5 : 1) };
    if (echo && b.mode !== 'echo') b.mode = 'echo';
    else if (!echo && b.mode === 'echo') { b.mode = 'walk'; b.vy = Math.max(b.vy, 0); }
    const wasGround = b.onGround;
    const ev = stepBody(this.world, b, inp, dt);
    if (ev.jump) this.audio.play('jump', [b.x, b.y, b.z]);
    if (ev.land && ev.land > 0.35) { this.audio.play('land', [b.x, b.y, b.z]); if (!S.reduceMotion) this.shake = Math.min(0.5, this.shake + ev.land * 0.06); }
    if (ev.landGlide && this.tips && !this.tipLanded) { this.tipLanded = true; this.ui.tip(`Ramasse armes et objets avec ${this.keyName('interact')}. Fusionne deux armes identiques pour monter en rareté !`, 7); }
    if (ev.glide) this.audio.play('glide');
    if (ev.slide) this.audio.play('slide', [b.x, b.y, b.z]);
    const hs = Math.hypot(b.vx, b.vz);
    if (b.onGround && hs > 2 && !b.crouch && b.mode === 'walk') {
      this.stepAcc += hs * dt;
      if (this.stepAcc > (sprint ? 2.6 : 2.1)) { this.stepAcc = 0; this.audio.play('step', [b.x, b.y, b.z], 0.8); }
    }
    if (b.y < P.voidY && !this.voidSent && alive) { this.voidSent = true; this.net.send({ t: 'void' }); }
    if (b.y > P.voidY) this.voidSent = false;

    // échos : collecte d'éclats
    if (echo) {
      for (const s of this.shards.values()) {
        if (s.d.owner !== this.me || (s.sent && performance.now() - s.sent < 700)) continue;
        if (Math.hypot(s.d.x - b.x, s.d.y - b.y - 0.8, s.d.z - b.z) < 2.6) { s.sent = performance.now(); this.sendState(1, performance.now() / 1000); this.net.send({ t: 'shard', id: s.d.id }); }
      }
    }

    // ancre (grappin)
    if (this.rule === 'anchor') { this.grap.charges = GRAPPLE.charges; this.grap.rech = 0; }
    if (this.grap.charges < GRAPPLE.charges) { this.grap.rech += dt; if (this.grap.rech >= GRAPPLE.recharge) { this.grap.rech = 0; this.grap.charges++; } }
    if (canAct && I.hit('grapple')) {
      if (b.mode === 'grapple') { b.mode = 'walk'; b.gp = null; }
      else if (this.grap.charges > 0) {
        const f = this.forward(new THREE.Vector3()); const o = this.camera.position;
        const d = this.world.raycast(o.x, o.y, o.z, f.x, f.y, f.z, GRAPPLE.range);
        if (d < GRAPPLE.range) {
          startGrapple(b, { x: o.x + f.x * d, y: o.y + f.y * d, z: o.z + f.z * d });
          this.grap.charges--; this.ms.grapple++; this.audio.play('grapple', [b.x, b.y, b.z]); this.use = null;
        } else this.ui.notify('Ancre : aucune surface à portée (60 m)', 'small', 1);
      }
    }

    // armes
    ws.cd -= dt; ws.swap = Math.max(0, ws.swap - dt); ws.throwCd = Math.max(0, ws.throwCd - dt);
    ws.bloom = Math.max(0, ws.bloom - dt * 0.12);
    ws.kick = Math.max(0, ws.kick - dt * 6); ws.punch = Math.max(0, ws.punch - dt);
    if (!I.down('fire')) { ws.semiReady = true; ws.heat = Math.max(0, ws.heat - dt * 2); }
    ws.ads += ((adsOn ? 1 : 0) - ws.ads) * Math.min(1, dt * 12);
    if (ws.reload > 0) { ws.reload -= dt; if (ws.reload <= 0) { ws.reload = 0; this.finishReload(); this.ui.refreshInv(this); } }
    if (canAct) {
      if (I.hit('slot1')) this.switchTo(0); if (I.hit('slot2')) this.switchTo(1); if (I.hit('slot3')) this.switchTo(2);
      if (I.hit('swap') || I.wheel) this.cycleWeapon(I.wheel < 0 ? -1 : 1);
      if (I.hit('reload')) this.startReload();
      if (I.hit('heal1')) this.startUse('pansement'); if (I.hit('heal2')) this.startUse('kit');
      if (I.hit('shield1')) this.startUse('cellule'); if (I.hit('shield2')) this.startUse('batterie');
      if (I.padHit('healBest') && I.pad.connected) this.startUse(this.bestUse('heal'));
      if (I.padHit('shieldBest') && I.pad.connected) this.startUse(this.bestUse('shield'));
      if (I.hit('grenade')) this.throwGrenade('onde'); if (I.hit('smoke')) this.throwGrenade('brume');
      if (I.hit('pulse')) { if (me.res >= 100) { this.net.send({ t: 'pulse' }); this.ms.pulse++; } else this.ui.notify(`Résonance : ${Math.floor(me.res)}%`, 'small', 1); }
      if (I.hit('ping')) this.doPing();
      let wantFire = I.down('fire');
      const w = this.activeW();
      const semi = !W.auto && !(I.lastDevice !== 'kbm');
      if (S.autoFire && I.lastDevice === 'touch' && this.aimTarget && this.aimTarget.d < W.range * 1.1) wantFire = true;
      if (wantFire && ws.cd <= 0 && ws.reload <= 0 && ws.swap <= 0 && (!semi || ws.semiReady)) {
        if (W.melee || (w && w.mag > 0)) { this.fire(); ws.semiReady = false; }
        else if (w && I.hit('fire')) { if (this.inv.ammo[W.ammo] >= (W.ammoPer || 1)) this.startReload(); else { this.audio.play('dry'); this.ui.notify('Plus de munitions', 'small', 1); } }
        else if (w && this.inv.ammo[W.ammo] >= (W.ammoPer || 1) && ws.reload <= 0) this.startReload();
      }
      // interaction
      this.updateInteract(I);
    } else { this.ui.setPrompt(null); if (I.touch) I.touch.showInteract(false); }
    // utilisation d'objet
    if (this.use) {
      if (!alive || b.mode !== 'walk') this.use = null;
      else {
        this.use.t += dt;
        if (Math.floor(this.use.t * 2) !== Math.floor((this.use.t - dt) * 2)) this.audio.play('healing');
        if (this.use.t >= this.use.dur) {
          const it = ITEMS[this.use.key];
          if (this.inv.items[this.use.key] > 0) {
            this.inv.items[this.use.key]--;
            this.net.send({ t: 'heal', hp: it.hp || 0, sh: it.sh || 0 });
            this.audio.play('heal');
            this.fx.spark(b.x, b.y + 1, b.z, it.kind === 'heal' ? '#ff8fa3' : '#6ad8ff', 14, 2, 0.6, -2);
          }
          this.use = null; this.ui.refreshInv(this);
        }
      }
    }
    this.sendState(dt, t);
  }
  keyName(a) { const I = this.input; return I.lastDevice === 'touch' ? '' : I.lastDevice === 'pad' ? `[${I.padLabel(I.padIdx(a))}]` : `[${I.keyLabel(this.settings.binds[a])}]`; }

  updateInteract(I) {
    const b = this.body;
    const f = this.forward(new THREE.Vector3());
    let best = null, bs = 1e9, bkind = null;
    for (const l of this.loot.values()) {
      if (!l.mesh.visible) continue;
      const p = l.mesh.position;
      const dx = p.x - b.x, dy = p.y - (b.y + 0.8), dz = p.z - b.z;
      const d = Math.hypot(dx, dy, dz); if (d > 2.6) continue;
      const dot = (dx * f.x + dy * f.y + dz * f.z) / (d || 1);
      const sc = d - dot * 1.5;
      if ((dot > 0.3 || d < 1.4) && sc < bs) { bs = sc; best = l; bkind = 'loot'; }
      // ramassage auto
      if (this.settings.autoPickup && d < 1.6 && (l.d.k === 'a' || (l.d.k === 'i' && ITEMS[l.d.key].kind !== 'throw')) && this.canTake(l.d) && !l.req) {
        const amm = l.d.k !== 'a' || this.inv.slots.some((s) => s && WEAPONS[s.key].ammo === l.d.key);
        if (amm) { l.req = performance.now(); this.net.send({ t: 'take', id: l.d.id }); }
      }
    }
    for (const c of this.crates.values()) {
      if (c.opened || this.time() < c.landAt) continue;
      const p = c.mesh.position; const d = Math.hypot(p.x - b.x, p.y + 0.5 - (b.y + 0.8), p.z - b.z);
      if (d < 2.8 && d - 0.5 < bs) { bs = d - 0.5; best = c; bkind = 'crate'; }
    }
    for (const v of this.vehicles.values()) {
      if (v.driver || !v.mesh.visible) continue;
      const d = Math.hypot(v.x - b.x, v.z - b.z), dy = Math.abs(v.y + 0.6 - (b.y + 0.8));
      if (d < VEH[v.k].r + 2.2 && dy < 2.6 && d - 1 < bs) { bs = d - 1; best = v; bkind = 'veh'; }
    }
    if (best) {
      const label = bkind === 'veh' ? `${VEH[best.k].icon} ${VEH[best.k].verb}` : bkind === 'crate' ? (best.relic ? '<b class="r3">Ouvrir le Reliquaire</b>' : 'Ouvrir la capsule') : this.lootLabel(best.d);
      const full = bkind === 'loot' && !this.canTake(best.d);
      this.ui.setPrompt(full ? `${label} <small>— inventaire plein</small>` : label, this.input.lastDevice === 'touch' ? '' : this.input.lastDevice === 'pad' ? this.input.padLabel(this.input.padIdx('interact')) : this.input.keyLabel(this.settings.binds.interact));
      if (I.touch) I.touch.showInteract(!full);
      if (I.hit('interact') && !full) {
        if (bkind === 'veh') { if (!best.req || performance.now() - best.req > 800) { best.req = performance.now(); this.net.send({ t: 'veh', id: best.id, on: true }); } }
        else if (bkind === 'crate') { const cr = this.crates.get(best.d.id); if (cr && cr.relic && !cr.counted) { cr.counted = true; this.ms.relics++; } this.net.send({ t: 'open', id: best.d.id }); }
        else if (!best.req || performance.now() - best.req > 800) { best.req = performance.now(); this.net.send({ t: 'take', id: best.d.id }); }
      }
    } else { this.ui.setPrompt(null); if (I.touch) I.touch.showInteract(false); }
  }
  doPing() {
    const o = this.camera.position, f = this.forward(new THREE.Vector3());
    const r = this.shootRay(o, f, 400);
    let k = 'go', p = r.point;
    if (r.actor) { k = 'enemy'; p = [r.actor.pos.x, r.actor.pos.y + 1, r.actor.pos.z]; }
    else {
      for (const l of this.loot.values()) {
        if (!l.mesh.visible) continue;
        const lp = l.mesh.position; const tc = (lp.x - o.x) * f.x + (lp.y - o.y) * f.y + (lp.z - o.z) * f.z;
        if (tc < 0 || tc > 60) continue;
        const dx = o.x + f.x * tc - lp.x, dy = o.y + f.y * tc - lp.y, dz = o.z + f.z * tc - lp.z;
        if (dx * dx + dy * dy + dz * dz < 0.7 && tc < r.dist + 1) { k = 'loot'; p = [lp.x, lp.y, lp.z]; break; }
      }
    }
    if (r.dist >= 400 && k === 'go') return;
    this.net.send({ t: 'ping', x: p[0], y: p[1], z: p[2], k });
  }
  placeWaypoint(x, z) {
    const g = this.world.groundAt(x, z);
    this.net.send({ t: 'ping', x, y: g > -1e9 ? g : 0, z, k: 'wp' });
  }
  sendState(dt, t) {
    this.sendAcc += dt;
    if (this.sendAcc < 0.05) return;
    this.sendAcc = 0;
    const b = this.body, ws = this.ws;
    let f = 0;
    if (b.mode === 'ship') f |= F.ship; if (b.mode === 'fall') f |= F.fall; if (b.mode === 'glide') f |= F.glide;
    if (b.mode === 'grapple') f |= F.grapple; if (b.crouch) f |= F.crouch; if (b.slide > 0) f |= F.slide;
    if (ws.cd > 0 && this.activeKey() !== 'fists') f |= F.fire; if (ws.ads > 0.5) f |= F.ads; if (this.use) f |= F.heal;
    const w = this.activeW();
    const r = (v) => Math.round(v * 100) / 100;
    const V = this.veh;
    if (V) { f = F.veh | (VEH[V.k].sit ? F.crouch : 0); }
    this.net.send({ t: 'st', x: r(b.x), y: r(b.y), z: r(b.z), yaw: r(V ? V.yaw : this.emo ? this.emo.yaw : this.yaw), pitch: r(this.emo ? this.emo.pitch : this.pitch), f, w: V ? 0 : w ? WEAPON_IDS.indexOf(w.key) : 0, r: w ? w.rarity : 0, g: b.gp ? [r(b.gp.x), r(b.gp.y), r(b.gp.z)] : 0,
      v: V ? [V.id, r(V.x), r(V.y), r(V.z), r(V.yaw), r(V.pitch), r(V.roll)] : 0 });
  }

  updateSpectate(dt) {
    const I = this.input;
    let a = this.actors.get(this.spectate);
    const valid = (x) => x && x.st !== 'dead' && x.id !== this.me;
    if (!valid(a)) {
      a = this.actors.get(this.killer);
      if (!valid(a)) a = [...this.actors.values()].find((x) => valid(x) && x.team === this.myTeam) || [...this.actors.values()].find(valid);
      this.spectate = a ? a.id : 0;
    }
    if (I.hit('fire') || I.hit('jump')) {
      const list = [...this.actors.values()].filter(valid);
      if (list.length) { const i = list.findIndex((x) => x.id === this.spectate); this.spectate = list[(i + 1) % list.length].id; }
    }
    this.ui.setSpectate(a && !this.killcam ? a.name : null);
  }

  updateActors(dt, t, adt = dt) {
    const rt = t - 0.11;
    const now = performance.now() / 1000;
    for (const a of this.actors.values()) {
      if (a.id === this.me) continue;
      const buf = a.buf;
      if (buf.length) {
        let i = buf.length - 1;
        while (i > 0 && buf[i - 1].t > rt) i--;
        const s1 = buf[i], s0 = buf[Math.max(0, i - 1)];
        let k = s1.t === s0.t ? 1 : clamp((rt - s0.t) / (s1.t - s0.t), 0, 1);
        if (rt > buf[buf.length - 1].t) k = 1;
        a.pos.set(lerp(s0.x, s1.x, k), lerp(s0.y, s1.y, k), lerp(s0.z, s1.z, k));
        a.yaw = s0.yaw + angDiff(s0.yaw, s1.yaw) * k; a.pitch = lerp(s0.pitch, s1.pitch, k);
      }
      const av = a.av, g = av.group;
      const dying = a.st === 'dead' && a.deadAt && now - a.deadAt < 0.85;
      // fin de l'animation de chute : le corps éclate en cubes et en lumière d'Écho
      if (a.st === 'dead' && a.deadAt && !dying && !a.burst) { a.burst = true; if (a.av.group.visible) this.burstAt(a.pos.x, a.pos.y + 0.9, a.pos.z, PLAYER_COLORS[a.color], true); }
      const vis = (a.st !== 'dead' || dying) && !(a.f & F.ship) && buf.length > 0;
      g.visible = vis;
      if (!vis) { if (a.line) a.line.visible = false; continue; }
      g.position.copy(a.pos);
      const turn = angDiff(a.yawPrev ?? a.yaw, a.yaw) / Math.max(dt, 1e-3); a.yawPrev = a.yaw;
      a.turn = (a.turn || 0) + (turn - (a.turn || 0)) * Math.min(1, dt * 5);
      g.rotation.set(0, a.yaw, 0);
      const dxz = Math.hypot(a.pos.x - a.lastPos.x, a.pos.z - a.lastPos.z), vy = (a.pos.y - a.lastPos.y) / Math.max(dt, 1e-3);
      const spd = dxz / Math.max(dt, 1e-3); a.lastPos.copy(a.pos);
      a.spd += (Math.min(spd, 12) - a.spd) * Math.min(1, dt * 8);
      a.vy = (a.vy || 0) + (vy - (a.vy || 0)) * Math.min(1, dt * 10);
      // échos translucides
      const isEcho = a.st === 'echo';
      if (isEcho !== a.echoVis) { a.echoVis = isEcho; av.setEcho(isEcho, '#9ff6ff'); }
      // pose
      const fall = a.f & F.fall, glide = a.f & F.glide;
      av.glider.visible = !!glide;
      const crouch = a.f & (F.crouch | F.slide);
      // animation : on économise les personnages lointains (mise à jour 1 image sur 3)
      const d2 = this.camera.position.distanceToSquared(a.pos), far = d2 > 110 * 110;
      a.animAcc = (a.animAcc || 0) + adt;
      if (!far || (this.frameN + a.id) % 3 === 0) {
        const inVeh = !!(a.f & F.veh);
        av.animate(a.animAcc, { spd: inVeh ? 0 : a.spd, pitch: inVeh ? 0 : a.pitch, turn: inVeh ? 0 : a.turn, fall: !!fall, glide: !!glide, crouch: !!crouch, vy: a.vy, armed: a.w > 0 && !isEcho, dead: a.st === 'dead', dist: Math.sqrt(d2) });
        a.animAcc = 0;
      }
      if (isEcho) g.position.y += Math.sin(now * 2 + a.id) * 0.15;
      // arme en main, avec le skin équipé par ce joueur ; à mains nues, son couteau s'il en a un
      const wk = WEAPON_IDS[a.w] + ':' + a.r + ':' + (isEcho ? 1 : 0);
      if (a.wkey !== wk) { a.wkey = wk; av.hold.clear(); const m = isEcho ? null : heldMesh(a); if (m) av.hold.add(m); }
      // câble d'ancre
      if (a.gp) {
        if (!a.line) { a.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#9ff6ff' })); a.line.frustumCulled = false; this.scene.add(a.line); }
        const pa = a.line.geometry.attributes.position; pa.setXYZ(0, a.pos.x, a.pos.y + 1.3, a.pos.z); pa.setXYZ(1, a.gp[0], a.gp[1], a.gp[2]); pa.needsUpdate = true; a.line.visible = true;
      } else if (a.line) a.line.visible = false;
    }
  }

  updateWorldVisuals(dt, t, vdt = dt) {
    const now = performance.now() / 1000, RM = this.settings.reduceMotion;
    const cam = this.camera.position, myHx = this.world.hexAt(this.body.x, this.body.z);
    // chute ralentie du dernier secteur : horloge visuelle qui prend du retard puis rattrape
    const fv = this.fallVis;
    if (fv) { const real = t - fv.t0; fv.vt = this.slowK < 0.98 ? fv.vt + vdt : Math.min(real, fv.vt + dt * 1.8); if (fv.vt >= real && now > this.slowUntil) this.fallVis = null; }
    for (const h of this.world.hexes) {
      if (!h.group) continue;
      h.group.visible = h.state !== 'gone';
      let oy = h.offsetY;
      if (fv && h.state === 'fall' && h !== myHx && Math.abs(h.fallAt - fv.t0) < 0.01) { const d = Math.max(0, fv.vt); oy = -0.5 * 7 * d * d - 0.6 * d; }
      h.group.position.y = oy;
      const near = Math.hypot(h.cx - cam.x, h.cz - cam.z) < 420;
      let jit = 0;
      if (h.state === 'fall') {
        const d = t - h.fallAt; jit = d < 1.2 ? 0.15 : 0;
        if (!h.debrisDone && near && d < 1.5) { h.debrisDone = true; this.hexDebris(h); }
        if (near && d < 2.5 && Math.random() < 0.5) this.hexDust(h, 2);
      } else if (h.state === 'warn') {
        const left = h.fallAt - t, dur = Math.max(1, h.fallAt - h.warnAt), prog = clamp(1 - left / dur, 0, 1);
        if (!h.cracks && near) this.buildCracks(h);
        if (h.cracks) h.cracks.material.uniforms.prog.value = 0.15 + prog * 0.85, h.cracks.material.uniforms.time.value = now;
        if (left < 4) {
          const k = (1 - left / 4) ** 2; jit = k * 0.16;
          if (near && Math.random() < k * 0.9) this.hexDust(h, 1);
          if (h === myHx && !RM) this.shake = Math.max(this.shake, k * 0.22);
        }
      }
      if (RM) jit = 0;
      h.group.position.x = jit ? (Math.random() - 0.5) * jit * 2 : 0; h.group.position.z = jit ? (Math.random() - 0.5) * jit * 2 : 0;
      if (h.cracks && h.state !== 'warn') { h.group.remove(h.cracks); h.cracks.geometry.dispose(); h.cracks.material.dispose(); h.cracks = null; }
      const warn = h.state === 'warn';
      h.curtain.visible = warn;
      if (warn) { const k = 0.55 + 0.45 * Math.sin(now * 4); h.curtain.material.opacity = k; h.curtain.material.color.set(this.pal.warn); h.terrainMat.emissive.set(this.pal.warn).multiplyScalar(0.08 + 0.08 * k); }
      else h.terrainMat.emissive.setRGB(0, 0, 0);
    }
    for (const u of this.world.updrafts) if (u.mat) u.mat.uniforms.time.value = now;
    const B = this.body, pp = this.dead || !B ? null : this._pp.set(B.x, B.y, B.z);
    this.grass.update(now, this.camera.position, pp, this.wash.w > 0.02 ? this.wash : null);
    for (const w of this.water) w.mat.uniforms.time.value = now;
    FIRE_MAT.uniforms.time.value = now;
    if (this.motes) this.motes.update(now, this.camera.position, this.app.renderer.getPixelRatio());
    if (this.weather) this.weather.update(now, this.camera.position, this.app.renderer.getPixelRatio(), this.storm);
    this.sky.material.uniforms.time.value = now;
    this.clouds.material.uniforms.time.value = now;
    this.clouds.material.uniforms.camPos.value.copy(this.camera.position);
    this.sky.position.copy(this.camera.position);
    // vaisseau
    const sp = shipPos(this.path, t);
    this.ship.visible = !sp.done || t < this.path.dur + 6;
    if (sp.done) { const k = t - this.path.dur; this.ship.position.set(sp.x + this.path.dx * k * 30, sp.y + k * k * 2, sp.z + this.path.dz * k * 30); }
    else this.ship.position.set(sp.x, sp.y, sp.z);
    // butin (visibilité par distance)
    this.lootTick = (this.lootTick || 0) - dt;
    const cx = this.camera.position.x, cz = this.camera.position.z;
    const recheck = this.lootTick <= 0; if (recheck) this.lootTick = 0.25;
    for (const l of this.loot.values()) {
      const h = l.d.hx >= 0 ? this.world.hexes[l.d.hx] : null;
      if (recheck) l.near = Math.hypot(l.d.x - cx, l.d.z - cz) < 85 && (!h || h.state !== 'gone');
      l.mesh.visible = l.near;
      if (!l.near) continue;
      l.ph += dt * 2;
      l.mesh.position.y = l.d.by + (h ? h.offsetY : 0) + 0.45 + Math.sin(l.ph) * 0.08;
      l.mesh.rotation.y += dt * 1.2;
      if (l.req && performance.now() - l.req > 1500) l.req = 0;
    }
    for (const c of this.crates.values()) {
      const h = this.world.hexes[c.d.hex];
      c.mesh.visible = h.state !== 'gone';
      let y = c.d.y + h.offsetY;
      if (c.relic && t < c.landAt) { const k = (c.landAt - t) / 14; y += k * k * 160; c.mesh.rotation.y += dt; if (Math.random() < 0.5) this.fx.spark(c.d.x, y + 1, c.d.z, '#ffc24a', 1, 2, 0.6, -1); }
      else if (c.relic && !c.landed) { c.landed = true; this.fx.ring(c.d.x, c.d.y + 0.3, c.d.z, '#ffc24a', 8, 1); this.audio.play('boom', [c.d.x, c.d.y, c.d.z], 0.6); }
      c.mesh.position.y = y;
      if (c.opened && c.mesh.userData.tick) c.mesh.userData.tick(dt);
    }
    for (const s of this.shards.values()) { s.mesh.rotation.y += dt * 2; s.mesh.position.y = s.d.y + Math.sin(now * 3) * 0.2; s.mesh.visible = true; }
    const pn = performance.now() / 1000;
    this.pings = this.pings.filter((p) => p.until > pn);
    for (const [id, u] of this.revealed) if (u < pn) this.revealed.delete(id);
    // ombre suit le joueur
    if (this.sun.castShadow) { this.sun.target.position.set(this.body.x, 0, this.body.z); this.sun.position.set(this.body.x + SUN_DIR.x * 150, SUN_DIR.y * 150, this.body.z + SUN_DIR.z * 150); }
    // câble local
    if (this.body.gp) {
      const pa = this.grapLine.geometry.attributes.position;
      pa.setXYZ(0, this.body.x, this.body.y + 1.1, this.body.z); pa.setXYZ(1, this.body.gp.x, this.body.gp.y, this.body.gp.z); pa.needsUpdate = true;
      this.grapLine.visible = true;
    } else this.grapLine.visible = false;
  }

  // Fissures lumineuses qui s'étendent sur un secteur condamné (rubans posés sur le terrain)
  buildCracks(h) {
    const W = this.world, pos = [], gv = [], idx = [];
    let seed = (h.i + 1) * 7919; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pts = h.crackPts = [];
    const crack = (x, z, a, n, w0, g0) => {
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const g = g0 + (1 - g0) * (i / n), w = w0 * (1 - i / (n + 1)) + 0.04;
        const nx = Math.cos(a + Math.PI / 2) * w, nz = Math.sin(a + Math.PI / 2) * w;
        const base = pos.length / 3;
        for (const sgn of [-1, 1]) { const px = x + nx * sgn, pz = z + nz * sgn; pos.push(px, W.terrainH(px, pz) + 0.14, pz); gv.push(g); }
        if (prev != null) idx.push(prev, prev + 1, base, prev + 1, base + 1, base);
        prev = base;
        if (i % 3 === 0) pts.push([x, z]);
        if (i > 2 && i < n - 2 && rnd() < 0.12 && w0 > 0.2) crack(x, z, a + (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.6), Math.floor((n - i) * 0.6), w0 * 0.55, g);
        const st = 1.3 + rnd() * 0.7; a += (rnd() - 0.5) * 0.7; x += Math.cos(a) * st; z += Math.sin(a) * st;
        if (Math.hypot(x - h.cx, z - h.cz) > HEX_R * 0.9) break;
      }
    };
    // grandes failles depuis le centre + fissures plus courtes un peu partout
    const n = 6 + Math.floor(rnd() * 3);
    for (let c = 0; c < n; c++) {
      const r = rnd() * HEX_R * 0.2, a0 = (c / n) * Math.PI * 2 + rnd() * 0.5;
      crack(h.cx + Math.cos(a0) * r, h.cz + Math.sin(a0) * r, a0, 30 + Math.floor(rnd() * 12), 0.5 + rnd() * 0.3, rnd() * 0.15);
    }
    for (let c = 0; c < 12; c++) {
      const r = HEX_R * (0.3 + rnd() * 0.55), a0 = rnd() * Math.PI * 2;
      crack(h.cx + Math.cos(a0) * r, h.cz + Math.sin(a0) * r, rnd() * Math.PI * 2, 8 + Math.floor(rnd() * 8), 0.28 + rnd() * 0.2, 0.25 + rnd() * 0.45);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('gv', new THREE.Float32BufferAttribute(gv, 1)); g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      uniforms: { prog: { value: 0 }, time: { value: 0 }, color: { value: new THREE.Color(this.pal.warn) } },
      vertexShader: 'attribute float gv; varying float vG; void main(){ vG = gv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float prog; uniform float time; uniform vec3 color; varying float vG; void main(){ if (vG > prog) discard; float edge = smoothstep(prog, prog - 0.06, vG); float p = 0.75 + 0.25 * sin(time * 9.0 + vG * 30.0); gl_FragColor = vec4(color * p * (0.35 + 0.45 * prog) + vec3(1.0, 0.75, 0.45) * 0.45 * edge, 1.0); }',
    });
    h.cracks = new THREE.Mesh(g, mat); h.cracks.frustumCulled = false; h.cracks.renderOrder = 3; h.group.add(h.cracks);
  }
  hexDust(h, n) {
    const W = this.world, col = (BIOMES[h.biome] && BIOMES[h.biome].rock) || '#b59a86';
    for (let i = 0; i < n; i++) {
      const p = h.crackPts && h.crackPts.length && Math.random() < 0.7 ? h.crackPts[(Math.random() * h.crackPts.length) | 0] : [h.cx + (Math.random() - 0.5) * HEX_R * 1.4, h.cz + (Math.random() - 0.5) * HEX_R * 1.4];
      const y = W.terrainH(p[0], p[1]) + h.group.position.y;
      this.fx.puff(p[0], y, p[1], col, 1, 1.5, 1.5, 2.4, 1.6, 0.8, 0.4);
      if (Math.random() < 0.35) this.fx.debris(p[0], y + 0.2, p[1], col, 1, 1.2, 0.18, 0.9, 0.7);
    }
  }
  // Effondrement : blocs de roche arrachés au bord et nuage de poussière tout autour
  hexDebris(h) {
    const W = this.world, B = BIOMES[h.biome] || {}, cols = [B.rock || '#9a8aa6', (B.ground && B.ground[0]) || '#8c7a6a'];
    for (let k = 0; k < 18; k++) {
      const a = Math.random() * Math.PI * 2, r = HEX_R * (0.75 + Math.random() * 0.2), x = h.cx + Math.cos(a) * r, z = h.cz + Math.sin(a) * r;
      const y = W.terrainH(x, z) + h.offsetY;
      this.fx.debris(x, y, z, cols[k & 1], 3, 5, 0.9, 2.4, 1.3);
      this.fx.puff(x, y, z, cols[0], 2, 4, 2, 6, 2.4, 1.2, 0.45);
    }
    for (let k = 0; k < 8; k++) { const x = h.cx + (Math.random() - 0.5) * HEX_R, z = h.cz + (Math.random() - 0.5) * HEX_R; this.fx.debris(x, W.terrainH(x, z) + h.offsetY, z, cols[1], 2, 3, 0.5, 1.8, 1.6); }
  }
  updateCamera(dt) {
    const b = this.body, S = this.settings, cam = this.camera, me = this.meA;
    const W = WEAPONS[this.activeKey()];
    this.shake = Math.max(0, this.shake - dt * 1.8);
    let third = null;
    const kc = this.killcam, ka = kc && this.actors.get(kc.id);
    if (kc && ka) {
      // depuis l'endroit où l'on est tombé, la caméra glisse vers le tireur et zoome sur lui
      const k = clamp((performance.now() / 1000 - kc.t0) / 3, 0, 1), e = 1 - (1 - k) * (1 - k);
      const tx = ka.pos.x, ty = ka.pos.y + 1.2, tz = ka.pos.z;
      cam.position.set(lerp(kc.from.x, tx, e * 0.35), lerp(kc.from.y, ty, e * 0.35) + 0.8 * e, lerp(kc.from.z, tz, e * 0.35));
      cam.lookAt(tx, ty, tz);
      cam.fov = S.fov * (1 - 0.45 * e); cam.updateProjectionMatrix();
      this.myAv.group.visible = false; this.vm.visible = false;
      this.fx.fMat.uniforms.scale.value = innerHeight * this.app.renderer.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360));
      return;
    }
    const vic = this.victory;
    if (vic && me.st === 'alive' && !this.veh) {
      // victoire : caméra face au personnage, qui enchaîne les émotes ; il se tient à gauche, l'écran de fin à droite
      const tt = performance.now() / 1000 - vic.t0, g = this.myAv.group;
      g.visible = true; this.vm.visible = false; this.myAv.glider.visible = false;
      g.position.set(b.x, b.y, b.z); g.rotation.set(0, vic.yaw, 0);
      if (!this.myAv.emoting) { vic.k++; this.myAv.playEmote(['dance', 'flex', 'cheer', 'wave', 'clap'][vic.k % 5]); }
      this.myAv.animate(dt, { spd: 0, pitch: 0, turn: 0, fall: false, glide: false, crouch: false, vy: 0, armed: false, dead: false });
      const e = 1 - Math.pow(1 - Math.min(1, tt / 1.6), 3);
      const a = vic.yaw + Math.sin(tt * 0.35) * 0.4, dist = lerp(8, 5.4, e);
      const sx = -Math.sin(a), sz = -Math.cos(a), rx = -Math.cos(a), rz = Math.sin(a);
      cam.position.set(b.x + sx * dist, b.y + lerp(3.2, 1.7, e), b.z + sz * dist);
      const off = innerWidth > innerHeight ? 1.5 : 0;
      cam.lookAt(b.x + rx * off, b.y + 1.05, b.z + rz * off);
      cam.fov = 50; cam.updateProjectionMatrix();
      this.fx.fMat.uniforms.scale.value = innerHeight * this.app.renderer.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360));
      return;
    }
    if (me.st === 'dead') {
      const a = this.actors.get(this.spectate);
      if (a) third = { x: a.pos.x, y: a.pos.y + 1.6, z: a.pos.z, dist: 4.5 };
    } else if (this.veh) { const V = VEH[this.veh.k]; third = { x: this.veh.x, y: this.veh.y + V.camY, z: this.veh.z, dist: V.cam }; }
    else if (b.mode === 'ship') { const p = shipPos(this.path, this.time()); third = { x: p.x, y: p.y + 4, z: p.z, dist: 60 }; }
    else if (b.mode === 'fall' || b.mode === 'glide') third = { x: b.x, y: b.y + 1.6, z: b.z, dist: 6 };
    else if (this.emo) third = { x: b.x, y: b.y + 1.3, z: b.z, dist: 4.8 };
    this.myAv.group.visible = !!third && me.st !== 'dead' && b.mode !== 'ship';
    if (this.myAv.group.visible) {
      const g = this.myAv.group; g.position.set(b.x, b.y, b.z);
      const turn = angDiff(this.myYawPrev ?? this.yaw, this.yaw) / Math.max(dt, 1e-3); this.myYawPrev = this.yaw;
      this.myTurn = (this.myTurn || 0) + (turn - (this.myTurn || 0)) * Math.min(1, dt * 6);
      g.rotation.set(0, this.veh ? this.veh.yaw : this.emo ? this.emo.yaw : this.yaw, 0); this.myAv.glider.visible = b.mode === 'glide';
      if (this.veh) g.position.y -= VEH[this.veh.k].sit ? 0.05 : 0;
      this.myAv.animate(dt, { spd: this.veh ? 0 : Math.hypot(b.vx, b.vz), pitch: this.veh || this.emo ? 0 : this.pitch, turn: this.veh ? 0 : this.myTurn, fall: b.mode === 'fall', glide: b.mode === 'glide', crouch: !!(this.veh && VEH[this.veh.k].sit), vy: this.veh ? 0 : b.vy, armed: false, dead: false });
    }
    if (third) {
      const f = this.forward(new THREE.Vector3());
      let dist = third.dist;
      if (me.st === 'dead' || b.mode !== 'ship') { const rd = this.world.raycast(third.x, third.y, third.z, -f.x, -f.y, -f.z, dist, true); dist = Math.min(dist, rd - 0.3); }
      cam.position.set(third.x - f.x * dist, third.y - f.y * dist + (b.mode === 'ship' ? 10 : 0.4), third.z - f.z * dist);
      cam.rotation.set(this.pitch, this.yaw, 0);
      const bk = this.veh && this.veh.boost > 0 && !S.reduceMotion ? 14 : 0;
      this.fovKick += (bk - this.fovKick) * Math.min(1, dt * 4);
      cam.fov = S.fov + (this.veh ? this.fovKick : 0);
    } else {
      const eye = b.mode === 'echo' ? P.eye : (b.crouch ? P.crouchEye : P.eye);
      this.eyeY += (eye - this.eyeY) * Math.min(1, dt * 12);
      const hs = Math.hypot(b.vx, b.vz);
      let bobY = 0, bobX = 0;
      if (!S.reduceMotion && b.onGround && hs > 1 && b.slide <= 0) { this.bob += dt * hs * 1.5; bobY = Math.sin(this.bob * 2) * 0.035 * Math.min(1, hs / 6) * (1 - this.ws.ads * 0.8); bobX = Math.cos(this.bob) * 0.02 * Math.min(1, hs / 6); }
      cam.position.set(b.x, b.y + this.eyeY + bobY, b.z);
      const sh = this.shake * this.shake;
      cam.rotation.set(this.pitch + (Math.random() - 0.5) * sh * 0.05, this.yaw + (Math.random() - 0.5) * sh * 0.05, (b.slide > 0 && !S.reduceMotion ? 0.06 : 0) + bobX * 0.3);
      const zoom = lerp(1, W.zoom, this.ws.ads);
      let kick = 0;
      if (!S.reduceMotion) { if (hs > 7 && b.onGround) kick = 6; if (b.slide > 0) kick = 10; if (b.mode === 'grapple') kick = 12; }
      this.fovKick += (kick - this.fovKick) * Math.min(1, dt * 6);
      const vfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(S.fov + this.fovKick) / 2) / zoom);
      cam.fov = THREE.MathUtils.radToDeg(vfov);
    }
    cam.updateProjectionMatrix();
    this.fx.fMat.uniforms.scale.value = innerHeight * this.app.renderer.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360));
    // viewmodel
    const showVM = !third && me.st === 'alive' && (b.mode === 'walk' || b.mode === 'grapple') && !(W.scope && this.ws.ads > 0.85);
    this.vm.visible = showVM;
    const PR = this.app.progress, aKey = this.activeKey();
    const wsk = aKey !== 'fists' ? PR.wsFor(aKey) : null, knife = aKey === 'fists' ? PR.knife : null;
    const key = aKey + ':' + (this.activeW() ? this.activeW().rarity : 0) + ':' + (S.gloves | 0) + ':' + (wsk ? wsk.id : 0) + ':' + (knife ? knife.id : 0);
    if (this.vmKey !== key) {
      const was = this.vmKey ? this.vmKey.split(':')[0] : '';
      // libère les matériaux de finition et les pièces de couteau de l'ancien modèle
      this.vm.traverse((o) => {
        const own = o.isPoints || (o.material && o.material.userData && o.material.userData.U);
        if (own) o.material.dispose();
        if (o.isPoints || (o.isMesh && o.userData.ownGeo)) o.geometry.dispose();
      });
      this.vmKey = key; this.vm.clear();
      const parts = knife ? knifeViewmodel(this.vm, knife.id, S.gloves | 0, PLAYER_COLORS[this.meA.color])
        : buildViewmodel(this.vm, aKey, this.activeW() ? this.activeW().rarity : 0, S.gloves | 0, PLAYER_COLORS[this.meA.color], makeWeaponMesh, wsk ? wsk.f : null);
      this.vmParts = parts; this.vmWeapon = parts.weapon;
      if (parts.fists) { this.fistL = parts.L; this.fistR = parts.R; }
      if (knife && was !== aKey) this.knifeDraw = 0; else if (knife) this.knifeDraw = Infinity;
      this.inspectT = -1;
    }
    const ws = this.ws, hs = Math.hypot(b.vx, b.vz);
    const ads = ws.ads;
    const t = performance.now() / 1000;
    const swayX = S.reduceMotion ? 0 : Math.cos(this.bob) * 0.012 * Math.min(1, hs / 6) * (1 - ads);
    const swayY = S.reduceMotion ? 0 : Math.abs(Math.sin(this.bob)) * 0.012 * Math.min(1, hs / 6) * (1 - ads) + Math.sin(t * 1.5) * 0.003;
    const adsY = this.vmParts && this.vmParts.adsY !== undefined ? this.vmParts.adsY : VM_ADS[1];
    let px = lerp(VM_REST[0], VM_ADS[0], ads) + swayX, py = lerp(VM_REST[1], adsY, ads) - swayY, pz = lerp(VM_REST[2], VM_ADS[2], ads) + ws.kick * 0.035;
    let rx = ws.kick * 0.12 * (1 - 0.6 * ads), ry = 0;
    if (ws.reload > 0) { const k = Math.sin(Math.PI * (1 - ws.reload / ws.reloadMax)); py -= k * 0.15; rx -= k * 0.6; ry += k * 0.3; }
    if (ws.swap > 0) py -= ws.swap * 0.6;
    if (this.use) { py -= 0.25; }
    if (hs > 7.5 && b.onGround && ads < 0.1 && !this.use) { ry += 0.5; rx -= 0.2; px -= 0.04; }
    if (this.inspectT >= 0) this.inspectT += dt;
    if (this.vmParts && this.vmParts.knife) {
      this.vm.position.set(0, -swayY, 0); this.vm.rotation.set(0, 0, 0);
      if (this.knifeDraw < Infinity) { this.knifeDraw += dt; if (this.knifeDraw > 2) this.knifeDraw = Infinity; }
      const sl = ws.punch > 0 ? 1 - ws.punch / 0.25 : 0;
      if (sl > 0 || ws.swap > 0) this.inspectT = -1;
      animKnifeVM(this.vmParts, { draw: this.knifeDraw, slash: sl, inspect: this.inspectT >= 0 && this.inspectT < INSPECT_T ? this.inspectT : -1, t, bob: swayY * 0.5 });
    } else if (this.activeKey() === 'fists') {
      this.vm.position.set(0, -swayY, 0); this.vm.rotation.set(0, 0, 0);
      if (this.fistR && this.vmParts && this.vmParts.rest) {
        const p = Math.sin(Math.min(1, (0.25 - ws.punch) / 0.25) * Math.PI) * (ws.punch > 0 ? 1 : 0), r = this.vmParts.rest;
        const guard = Math.sin(t * 2.2) * 0.004; // garde qui respire
        this.fistR.position.set(r.R.x - p * 0.06, r.R.y + p * 0.03 + guard, r.R.z - p * 0.2);
        this.fistL.position.set(r.L.x, r.L.y - guard, r.L.z + p * 0.02);
      }
    } else {
      // inspection de l'arme : on la tourne pour admirer le skin
      let rz = 0;
      if (this.inspectT >= 0 && this.inspectT < 2.4 && ws.reload <= 0 && ads < 0.1) {
        const u = this.inspectT / 2.4, k = Math.sin(Math.min(1, u * 1.15) * Math.PI), k2 = Math.sin(u * Math.PI * 2) * (u > 0.45 ? 1 : 0);
        ry += k * 0.95 - k2 * 0.25; rx += k * 0.18 + k2 * 0.3; rz = -k * 0.35; px -= k * 0.07; py += k * 0.035; pz += k * 0.04;
      }
      this.vm.position.set(px, py, pz); this.vm.rotation.set(rx, ry, rz);
    }
    this.vmCam.aspect = cam.aspect; this.vmCam.updateProjectionMatrix();
  }

  updateAnnouncements(t) {
    const sc = this.schedule, ui = this.ui;
    const b = this.body;
    const myHex = this.world.hexAt(b.x, b.z);
    sc.phases.forEach((p, i) => {
      if (t >= p.warn && this.phaseIdx.warn < i) {
        this.phaseIdx.warn = i;
        this.audio.play('warn');
        const mine = myHex && p.hexes.includes(myHex.i);
        ui.notify(mine ? 'TON SECTEUR VA S’EFFONDRER ! FUIS !' : `LA CHUTE · ${p.hexes.length} secteur${p.hexes.length > 1 ? 's' : ''} instable${p.hexes.length > 1 ? 's' : ''}`, 'warn', 4);
        ui.feed(`<span class="warnc">⚠ La Chute</span> : ${p.hexes.map((h) => esc(this.world.hexes[h].name)).join(', ')}`);
        if (this.tips && i === 0) ui.tip('Les secteurs rouges vont tomber dans le Vide. Utilise l’Ancre ' + this.keyName('grapple') + ' pour fuir vite !', 7);
      }
      if (t >= p.fall && this.phaseIdx.fall < i) {
        this.phaseIdx.fall = i;
        this.audio.play('rumble', [b.x, b.y - 30, b.z]);
        if (!this.settings.reduceMotion) this.shake = Math.min(0.7, this.shake + 0.4);
        for (const hi of p.hexes) { const h = this.world.hexes[hi]; for (let k = 0; k < 4; k++) this.fx.spark(h.cx + (Math.random() - 0.5) * 80, this.world.terrainH(h.cx, h.cz), h.cz + (Math.random() - 0.5) * 80, '#b59a86', 12, 6, 1.2, 12); }
        if (i === 1) { const fh = this.world.hexes[sc.final]; ui.notify(`Le Cœur est révélé : ${fh.name}`, 'relic', 4); ui.feed(`<span class="gold">◆ Le Cœur</span> (dernier secteur) : ${esc(fh.name)}`); }
        // dernier effondrement : tout tombe autour du Cœur, au ralenti
        if (i === sc.phases.length - 1 && t - p.fall < 2) {
          if (!this.settings.reduceMotion) { this.slowUntil = performance.now() / 1000 + 1.8; this.fallVis = { t0: p.fall, vt: t - p.fall }; this.shake = Math.min(0.9, this.shake + 0.4); }
          ui.cinematic('LE DERNIER SECTEUR TOMBE', 'Seul le Cœur tient encore au-dessus du Vide', 2.6);
          this.audio.play('boom'); this.input.rumble(1, 1, 600); ui.vibrate(this.settings, [80, 60, 160]);
        }
      }
    });
    if (t >= sc.voidStart && !this.phaseIdx.voidT) { this.phaseIdx.voidT = true; ui.notify('LE VIDE S’ÉVEILLE · dégâts continus', 'warn', 4); this.audio.play('warn'); }
    if (myHex && myHex.i !== this.lastHex && this.body.mode !== 'ship') { this.lastHex = myHex.i; ui.toast(myHex.name, myHex.state === 'warn'); }
    if (this.tips && this.isBR && t > 1 && t < 3 && !this.tipShip) { this.tipShip = true; ui.tip(`Bienvenue à bord de l'Arche ! Vise un secteur et saute avec ${this.keyName('jump') || 'le bouton Saut'}.`, 8); }
  }

  timerInfo(t) {
    if (this.mode === 'arena') {
      const r = this.round; if (!r) return { label: 'Arène', time: 0, state: 'text', text: '—' };
      const rl = r.rule && r.rule !== 'normal' ? ' · ' + ARENA_RULES[r.rule].name : '', ot = this.otR < Infinity ? ' · prolongation' : '';
      return { label: `Manche ${r.n}/${r.max}${ot || rl}`, time: 0, state: t < r.live ? 'warn' : 'text', text: `${r.score[this.myTeam - 1]} – ${r.score[2 - this.myTeam]}` };
    }
    if (this.mode === 'sandbox') return { label: this.opts.creative ? 'Bac à sable · créatif' : 'Bac à sable', time: 0, state: 'text', text: '∞' };
    const sc = this.schedule;
    for (const p of sc.phases) {
      if (t < p.warn) return { label: 'Prochaine Chute', time: p.warn - t, state: 'calm' };
      if (t < p.fall) return { label: 'Effondrement', time: p.fall - t, state: 'warn' };
    }
    if (t < sc.voidStart) return { label: 'Éveil du Vide', time: sc.voidStart - t, state: 'calm' };
    return { label: 'Le Vide dévore', time: 0, state: 'void' };
  }

  updateHUD(dt, t) {
    const ui = this.ui, me = this.meA, b = this.body, ws = this.ws, cam = this.camera;
    // cible sous le réticule (nom, assistance, tir auto)
    this.aimTarget = null; this.aimSlow = false;
    if (me.st === 'alive' && b.mode !== 'ship') {
      const f = this.forward(new THREE.Vector3());
      let best = null, ba = 0.07;
      for (const a of this.actors.values()) {
        if (a.id === this.me || a.st === 'dead' || !a.av.group.visible || a.team === this.myTeam) continue;
        const dx = a.pos.x - cam.position.x, dy = a.pos.y + 1.1 - cam.position.y, dz = a.pos.z - cam.position.z;
        const d = Math.hypot(dx, dy, dz); if (d > 120) continue;
        const ang = Math.acos(clamp((dx * f.x + dy * f.y + dz * f.z) / d, -1, 1));
        const tol = Math.max(0.025, 0.9 / d);
        if (ang < tol + ba && ang < ba + 0.5) {
          if (this.world.raycast(cam.position.x, cam.position.y, cam.position.z, dx / d, dy / d, dz / d, d, false) < d - 0.6) continue;
          ba = ang - tol; best = { a, d, ang, dx, dy, dz };
        }
      }
      if (best) {
        this.aimTarget = best;
        const assist = this.settings.aimAssist && this.input.lastDevice !== 'kbm';
        if (assist && best.ang < 0.12) {
          this.aimSlow = true;
          const ty = Math.atan2(-best.dx, -best.dz), tp = Math.atan2(best.dy, Math.hypot(best.dx, best.dz));
          const k = Math.min(1, dt * (this.ws.ads > 0.5 ? 5 : 2.5));
          this.yaw += angDiff(this.yaw, ty) * k * 0.5; this.pitch += (tp - this.pitch) * k * 0.35;
        }
      }
    }
    const W = WEAPONS[this.activeKey()];
    const spread = lerp(W.hip, W.ads, ws.ads) * (Math.hypot(b.vx, b.vz) > 4 ? 1.4 : 1) * (b.onGround ? 1 : 2) + ws.bloom;
    const px = spread / Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * innerHeight / 2;
    ui.setCrosshair(W.melee ? 6 : px, me.st === 'alive' && (b.mode === 'walk' || b.mode === 'grapple') && !(W.scope && ws.ads > 0.85), this.aimTarget ? this.aimTarget.a.name : null);
    ui.setScope(W.scope && ws.ads > 0.85 && me.st === 'alive');
    this.hudAcc = (this.hudAcc || 0) + dt;
    ui.setVitals(me.hp, me.sh, me.shMax, this.inv.armor);
    ui.setRes(me.res);
    ui.setGrapple(this.grap.charges, this.grap.rech / GRAPPLE.recharge);
    ui.setWeapons(this);
    ui.setUse(this.use ? `${ITEMS[this.use.key].name}` : ws.reload > 0 ? 'Rechargement' : null, this.use ? this.use.t / this.use.dur : ws.reload > 0 ? 1 - ws.reload / ws.reloadMax : 0);
    const ti = this.timerInfo(t);
    ui.setInfo(this.alive || 0, this.kills, ti, this.teamMode);
    ui.setAnomaly(this.anom, this.bounty && this.bounty.id === this.me);
    ui.setContract(this.ctr, this.ctr ? Math.max(0, this.ctr.until - this.time()) : 0, this.ctr && this.ctr.k === 'balise' ? Math.hypot(this.ctr.x - this.body.x, this.ctr.z - this.body.z) : 0);
    if (this.beacon && this.beacon.visible) { const u = this.beacon.userData, tt = performance.now() / 1000; u.core.rotation.y = tt * 2; u.core.position.y = 2.2 + Math.sin(tt * 2.5) * 0.3; u.ring.scale.setScalar(1 + 0.12 * Math.sin(tt * 4)); }
    if (me.st === 'echo') ui.setEcho(Math.max(0, (this.echoUntil || 0) - t), ECHO.shards - [...this.shards.values()].filter((s) => s.d.owner === this.me).length);
    else ui.setEcho(null);
    if (this.hudAcc > 0.1) {
      this.hudAcc = 0;
      ui.drawMinimap(this);
      if (ui.mapOpen) ui.drawBigMap(this);
      if (this.teamMode > 1) ui.setTeam([...this.actors.values()].filter((a) => a.team === this.myTeam && a.id !== this.me));
    }
    ui.setCompass(this);
    // marqueurs 3D → écran
    const marks = [];
    const proj = (x, y, z) => { v3.set(x, y, z).project(cam); return v3.z < 1 ? { sx: (v3.x * 0.5 + 0.5) * innerWidth, sy: (-v3.y * 0.5 + 0.5) * innerHeight, on: Math.abs(v3.x) < 1 && Math.abs(v3.y) < 1 } : null; };
    for (const a of this.actors.values()) {
      if (a.id === this.me || a.st === 'dead' || !a.av.group.visible) continue;
      if (a.team === this.myTeam) {
        const p = proj(a.pos.x, a.pos.y + 2.3, a.pos.z);
        if (p) marks.push({ key: 'tm' + a.id, ...p, cls: 'mate', html: `<b>${esc(a.name)}</b><i style="width:${a.hp}%"></i>${a.st === 'echo' ? '<em>ÉCHO</em>' : ''}`, color: PLAYER_COLORS[a.color] });
      } else if (this.opts.names && Math.hypot(a.pos.x - b.x, a.pos.z - b.z) < 90) {
        const p = proj(a.pos.x, a.pos.y + 2.35, a.pos.z);
        if (p) marks.push({ key: 'nm' + a.id, ...p, cls: 'nametag', html: `<b>${esc(a.name)}</b>${a.bot ? '<small>bot</small>' : ''}`, color: this.revealed.has(a.id) ? this.pal.enemy : '#ffffff' });
      } else if (this.revealed.has(a.id)) {
        const p = proj(a.pos.x, a.pos.y + 1.2, a.pos.z);
        if (p) marks.push({ key: 'rv' + a.id, ...p, cls: 'reveal', html: '◆', color: this.pal.enemy });
      }
    }
    for (const pg of this.pings) {
      const p = proj(pg.x, pg.y + 0.8, pg.z);
      const d = Math.hypot(pg.x - b.x, pg.z - b.z);
      if (p) marks.push({ key: 'pg' + pg.a + pg.k, ...p, cls: 'ping ' + pg.k, html: `<span>${pg.k === 'enemy' ? '⚠' : pg.k === 'loot' ? '✦' : pg.k === 'wp' ? '⬇' : '◆'}</span><small>${Math.round(d)} m</small>`, color: pg.k === 'enemy' ? this.pal.enemy : pg.color });
    }
    for (const s of this.shards.values()) {
      if (s.d.owner !== this.me) continue;
      const p = proj(s.d.x, s.d.y + 1, s.d.z);
      if (p) marks.push({ key: 'sh' + s.d.id, ...p, cls: 'shard', html: `<span>✧</span><small>${Math.round(Math.hypot(s.d.x - b.x, s.d.z - b.z))} m</small>`, color: '#9ff6ff' });
    }
    for (const c of this.crates.values()) {
      if (!c.relic || c.opened) continue;
      const p = proj(c.d.x, c.mesh.position.y + 2, c.d.z);
      if (p) marks.push({ key: 'rl' + c.d.id, ...p, cls: 'relic', html: `<span>✦</span><small>${Math.round(Math.hypot(c.d.x - b.x, c.d.z - b.z))} m</small>`, color: '#ffc24a' });
    }
    // prime : dernière position révélée (toutes les 5 s)
    const B = this.bounty, ba = B && this.actors.get(B.id);
    if (ba && ba.team !== this.myTeam) {
      if (B.y == null) { const gy = this.world.groundAt(B.x, B.z); B.y = Number.isFinite(gy) && gy > -1e9 ? gy : ba.pos.y; }
      const p = proj(B.x, B.y + 3.2, B.z);
      if (p) marks.push({ key: 'bty', ...p, cls: 'bounty', html: `<span>🎯</span><b>${esc(ba.name)}</b><small>${Math.round(Math.hypot(B.x - b.x, B.z - b.z))} m</small>`, color: '#ff5a6e' });
    }
    // contrat « Éclaireur » : la balise à rejoindre
    if (this.ctr && this.ctr.k === 'balise') {
      const c = this.ctr, p = proj(c.x, c.y + 4.5, c.z);
      if (p) marks.push({ key: 'bcn', ...p, cls: 'beacon', html: `<span>📡</span><small>${Math.round(Math.hypot(c.x - b.x, c.z - b.z))} m</small>`, color: '#5ef2ff' });
    }
    ui.setMarkers(marks);
  }

  render() {
    const R = this.app.renderer;
    R.autoClear = true;
    if (this.settings.quality === 'ultra' && !this.post && !this.postFailed) {
      try { this.post = new Post(R, this.scene, this.camera, { overlay: this.vmScene, overlayCam: this.vmCam }); } catch (e) { this.postFailed = true; console.warn('post', e); }
    }
    if (this.post) { this.post.render(this.vm.visible); return; }
    R.render(this.scene, this.camera);
    if (this.vm.visible) { R.autoClear = false; R.clearDepth(); R.render(this.vmScene, this.vmCam); R.autoClear = true; }
  }
  resize() {
    if (this.post) this.post.resize();
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
    this.vmCam.aspect = this.camera.aspect; this.vmCam.updateProjectionMatrix();
  }
  dispose() {
    if (!this.awarded) { try { const r = this.finishMatch(null); if (r) this.app.pendingAward = r; } catch (e) { console.error(e); } }
    this.fx.dispose(); document.body.classList.remove('blackout'); this.builder.dispose();
    for (const b of this.bombs || []) b.ring.material.dispose();
    if (this.otWall) this.otWall.material.dispose();
    this.grass.dispose(); if (this.motes) this.motes.dispose(); if (this.weather) this.weather.dispose();
    for (const w of this.water) w.mat.dispose();
    if (this.post) { this.post.dispose(); this.post = null; }
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.audio.onSpatial = null;
  }
}
