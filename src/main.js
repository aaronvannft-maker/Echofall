import '@fontsource/lilita-one/400.css';
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import './styles.css';
import './blocky.css';
import * as THREE from 'three';
import { makeGliderModel, makeHands, gliderById, gloveById, GLIDERS, GLOVES } from './gear.js';
import { PadNav } from './padnav.js';
import { loadSettings, saveSettings, DEFAULTS, DEFAULT_BINDS, isTouch, IS_MOBILE } from './settings.js';
import { Audio } from './audio.js';
import { Input, TouchControls } from './input.js';
import { UI } from './ui.js';
import { Server } from './server.js';
import { LoopbackNet, PeerHost, PeerClient, BCHost, BCClient, makeRoomCode, probeRooms, loadIce } from './net.js';
import { Game } from './game.js';
import { World } from './world.js';
import { MAPS, ANOMALIES } from './config.js';
import { createSky, createClouds, buildWorldMeshes, createDistantIslands, SUN_DIR, FOG_COLOR, makeShip } from './render.js';
import { buildWater } from './nature.js';
import { Post } from './post.js';
import { loadAssets, makeGunModel } from './assets.js';
import { makeKnife } from './knives.js';
import { Progress, checkAdminLink } from './progress.js';
import { Account } from './account.js';
import { Showcase } from './showcase.js';
import { skinById } from './skins.js';
import { wskinById, knifeById } from './cosmetics.js';
import { makeAvatar } from './render.js';
import { PLAYER_COLORS, VERSION, WEAPON_KEYS } from './config.js';
import { applyFavicon } from './favicon.js';

// Empêche tout zoom de page sur mobile (iOS ignore user-scalable=no) : pincement, double-tap, gestes Safari.
// - Contrôles du jeu (zones tactiles, boutons, canvas 3D) : 100 % pointer events, donc on annule toute action tactile par défaut.
// - Ailleurs : un 2e appui rapide est annulé (c'est lui qui déclenche le zoom) et on renvoie nous-mêmes le clic,
//   pour que les boutons réagissent quand même aux appuis rapides.
(() => {
  const field = (t) => t && t.closest && t.closest('input,select,textarea,[contenteditable]');
  const pad = (t) => t && t.closest && t.closest('#touch .tzone, #touch .tbtn, #app canvas');
  const stop = (e) => { if (e.cancelable) e.preventDefault(); };
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, stop, { passive: false });
  document.addEventListener('dblclick', stop, { passive: false });
  const QUICK = 400;
  let lastEnd = 0, synth = false, sx = 0, sy = 0;
  document.addEventListener('touchstart', (e) => {
    const t = e.target;
    if (pad(t)) { stop(e); return; }
    if (field(t)) return;
    const p = e.touches[0]; sx = p.clientX; sy = p.clientY;
    if (e.touches.length > 1) { stop(e); synth = false; }
    else if (performance.now() - lastEnd < QUICK && e.cancelable) { e.preventDefault(); synth = true; }
  }, { passive: false });
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1 || (e.scale !== undefined && e.scale !== 1)) stop(e);
    const p = e.touches[0]; if (synth && p && Math.hypot(p.clientX - sx, p.clientY - sy) > 12) synth = false;
  }, { passive: false });
  document.addEventListener('touchend', (e) => {
    const now = performance.now(), t = e.target, quick = now - lastEnd < QUICK, doSynth = synth;
    lastEnd = now; synth = false;
    if (pad(t)) { stop(e); return; }
    if (field(t) || !e.cancelable) return;
    if (doSynth || quick) {
      e.preventDefault(); // annule le double-tap → zoom
      const p = e.changedTouches[0];
      if (e.touches.length === 0 && p && Math.hypot(p.clientX - sx, p.clientY - sy) < 12) {
        t.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: p.clientX, clientY: p.clientY, screenX: p.screenX, screenY: p.screenY }));
      }
    }
  }, { passive: false });
  // Filet de sécurité : si la page est quand même zoomée, on la remet à l'échelle 1.
  const vv = window.visualViewport, meta = document.querySelector('meta[name=viewport]');
  if (vv && meta) {
    const base = meta.getAttribute('content'); let flip = false;
    vv.addEventListener('resize', () => {
      if (vv.scale > 1.02) { flip = !flip; meta.setAttribute('content', flip ? base.replace('initial-scale=1,', 'initial-scale=1.0,') : base); }
    });
  }
})();

// ===== Plein écran =====
const IS_IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
const fsAvailable = () => { const el = document.documentElement; return !!(el.requestFullscreen || el.webkitRequestFullscreen) && (document.fullscreenEnabled || document.webkitFullscreenEnabled) !== false; };
const isStandalone = () => navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches);
function enterFullscreen() {
  if (fsElement() || isStandalone() || !fsAvailable()) return;
  const el = document.documentElement;
  const lock = () => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) { /* ignore */ } };
  try {
    const r = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen();
    if (r && r.then) r.then(lock, () => {}); else setTimeout(lock, 300);
  } catch (e) { /* ignore */ }
}
function exitFullscreen() {
  try { const r = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen && document.webkitExitFullscreen(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* ignore */ }
}

const params = new URLSearchParams(location.search);
const LOCAL = params.has('local');

class App {
  constructor() {
    applyFavicon();
    this.settings = loadSettings();
    this.renderer = new THREE.WebGLRenderer({ antialias: this.settings.quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setSize(innerWidth, innerHeight);
    this.applyPixelRatio();
    document.getElementById('app').appendChild(this.renderer.domElement);
    this.audio = new Audio(this.settings);
    this.input = new Input(this);
    this.progress = new Progress();
    { const k = skinById(this.settings.skin); if (!this.progress.skinUnlocked(k)) this.settings.skin = k.base; }
    if (!this.progress.gearUnlocked(gliderById(this.settings.glider))) this.settings.glider = 0;
    if (!this.progress.gearUnlocked(gloveById(this.settings.gloves))) this.settings.gloves = 0;
    this.thumbs = new Map(); this.thumbQ = []; this.mmHosts = []; this.mmLocal = false; this.party = "";
    this.ui = new UI(this);
    this.account = new Account(this); // compte en ligne (facultatif) : sauvegarde la progression sur le serveur
    // lien admin (?admin=CODE) : tout le casier débloqué sur ce profil, synchronisé avec le compte
    checkAdminLink(this.progress).then((r) => {
      if (!r) return;
      const msg = r === 'on' ? ['Mode créateur', 'Tout est débloqué !'] : r === 'off' ? ['Mode créateur', 'désactivé'] : ['Lien admin', 'code invalide'];
      this.ui.profileChanged(); this.sendLook(); this.updateShowcase();
      if (r === 'on') setTimeout(() => this.progress.save(), 5000); // envoie le drapeau au compte même s'il a été chargé entre-temps
      const show = () => { if (!this.menu) { setTimeout(show, 300); return; } this.ui.menuBanner(msg[0], msg[1], r !== 'bad'); }; // une fois le menu affiché
      setTimeout(show, 500);
    });
    this.useTouch = this.settings.touchMode === 'on' || (this.settings.touchMode === 'auto' && isTouch());
    if (this.useTouch) { this.input.touch = new TouchControls(document.getElementById('ui'), this.settings); this.input.touch.setVisible(false); this.input.lastDevice = 'touch'; }
    this.input.onUnlock = () => this.onUnlock();
    document.body.classList.toggle('touch', this.useTouch);
    this.ui.applyStyle(); // recalcule la taille du HUD maintenant que le mode tactile est connu
    this.game = null; this.server = null; this.net = null; this.host = null; this.paused = false; this.stack = [];
    this.assetPct = 0;
    this.assetsP = loadAssets((k) => { this.assetPct = k; if (this.waitingAssets) this.ui.loading(`Chargement des modèles… ${Math.round(k * 100)} %`); });
    this.assetsP.then(() => this.buildMenuScene());
    if (!LOCAL) setTimeout(() => loadIce(), 1500); // relais réseau prêts avant de créer/rejoindre un salon
    this.ui.show('main');
    if (this.progress.seasonDone) setTimeout(() => this.ui.showSeasonEnd(this.progress.seasonDone), 1800);
    if (params.get('room')) { this.ui.show('join'); document.getElementById('in-code').value = params.get('room').toUpperCase().slice(0, 5); }
    window.addEventListener('resize', () => this.onResize());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.game) { if (this.ui.mapOpen) this.ui.toggleMap(this.game); else if (this.ui.invOpen) this.ui.toggleInv(this.game); else if (this.ui.creOpen) this.ui.toggleCreative(this.game); }
    });
    window.addEventListener('pointerdown', () => { this.audio.init(); this.audio.startMusic(); }, { once: false });
    // Mobile : chaque appui (geste « utilisateur » autorisé par le navigateur) remet le plein écran s'il a été quitté.
    window.addEventListener('touchend', () => { this.audio.init(); this.audio.startMusic(); this.requestFS(); }, { passive: true });
    document.addEventListener('fullscreenchange', () => this.onResize());
    document.addEventListener('webkitfullscreenchange', () => this.onResize());
    if (isStandalone()) document.querySelectorAll('[data-act=fs]').forEach((e) => e.remove());
    else if (IS_IOS && this.useTouch && !fsAvailable() && !this.settings.iosFsHelpSeen) this.ui.showIosFsHelp(true);
    this.renderer.domElement.addEventListener('click', () => { if (this.game && !this.paused && !this.input.locked && !this.useTouch && !this.ui.modalOpen() && !this.ui.ov.classList.contains('on')) this.input.lock(); });
    this.input.enabled = true;
    this.padNav = new PadNav(this);
    this.input.onPad = (on) => { this.ui.notify(on ? '🎮 Manette connectée' : 'Manette déconnectée', 'small', 2); if (this.ui.current === 'settings') this.ui.renderSettings(); };
    this.last = performance.now(); this.fpsAcc = 0; this.fpsN = 0;
    requestAnimationFrame((t) => this.loop(t));
  }
  applyPixelRatio() {
    const cap = this.settings.quality === 'ultra' ? 2 : IS_MOBILE ? 2 : 1.75;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, cap) * this.settings.renderScale);
    if (this.game && this.game.post) this.game.post.resize();
    if (this.menuPost) this.menuPost.resize();
  }
  saveSettings() { saveSettings(this.settings); if (this.account) this.account.schedule(); }
  settingAction(act) {
    const T = this.input.touch;
    if (act === 'touchedit' && T) {
      const wasHidden = T.el.style.display === 'none';
      this.ui.menus.classList.add('te-hide');
      T.onChange = () => this.saveSettings();
      T.edit(() => { this.saveSettings(); this.ui.menus.classList.remove('te-hide'); T.onChange = null; if (wasHidden) T.setVisible(false); this.ui.renderSettings(); });
    }
  }
  settingsChanged() {
    this.saveSettings(); this.audio.applyVolumes(); this.ui.applyStyle(); this.applyPixelRatio();
    if (this.game) this.game.setFogDist();
    if (this.input.touch) this.input.touch.applyStyle();
  }

  // ---------- Décor du menu ----------
  buildMenuScene() {
    const seed = 1337 + Math.floor(Math.random() * 1000);
    const s = new THREE.Scene();
    s.fog = new THREE.Fog(FOG_COLOR, 200, 1200);
    s.add(createSky());
    const clouds = createClouds('low'); clouds.material.uniforms.fogCol.value = FOG_COLOR.clone().convertLinearToSRGB(); s.add(clouds);
    s.add(createDistantIslands(seed));
    s.add(new THREE.HemisphereLight('#d7c8ff', '#ffa58a', 2.1));
    const sun = new THREE.DirectionalLight('#ffd9b5', 2.4); sun.position.copy(SUN_DIR).multiplyScalar(100); s.add(sun);
    const w = new World(seed);
    s.add(buildWorldMeshes(w, 'low'));
    const water = buildWater(w); for (const o of water) o.hex.group.add(o.mesh);
    const ship = makeShip(); s.add(ship);
    const cam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 1, 3000);
    this.menu = { scene: s, cam, clouds, sky: s.children[0], ship, world: w, water };
    this.showcase = new Showcase(s, this.settings.quality);
    this.updateShowcase();
  }
  renderMenu(dt) {
    const m = this.menu, t = performance.now() / 1000;
    if (!m) { this.renderer.setClearColor('#2a1d52'); this.renderer.clear(); return; }
    const mode = this.ui.current === 'lobby' ? 'lobby' : this.ui.current === 'locker' || this.ui.current === 'shop' ? 'locker' : null;
    this.showcase.setMode(mode);
    const cam = mode ? this.showcase.cam : m.cam;
    if (!mode) {
      const a = t * 0.04;
      m.cam.position.set(Math.cos(a) * 380, 140 + Math.sin(t * 0.1) * 20, Math.sin(a) * 380);
      m.cam.lookAt(0, -10, 0);
    }
    m.sky.position.copy(cam.position);
    m.sky.material.uniforms.time.value = t;
    m.clouds.material.uniforms.time.value = t; m.clouds.material.uniforms.camPos.value.copy(cam.position);
    for (const u of m.world.updrafts) if (u.mat) u.mat.uniforms.time.value = t;
    for (const o of m.water) o.mat.uniforms.time.value = t;
    const sa = t * 0.06;
    m.ship.position.set(Math.cos(sa) * 260, 150, Math.sin(sa) * 260); m.ship.rotation.y = -sa;
    // Ultra : halos lumineux (bloom) aussi dans les menus
    const render = (c) => {
      if (this.settings.quality === 'ultra') {
        if (!this.menuPost) this.menuPost = new Post(this.renderer, m.scene, c, { strength: 0.5, radius: 0.6, threshold: 0.78 });
        this.menuPost.setCamera(c); this.menuPost.render(false);
      } else this.renderer.render(m.scene, c);
    };
    this.showcase.pr = this.renderer.getPixelRatio();
    if (mode) this.showcase.update(dt, render);
    else render(m.cam);
    this.processThumbs();
  }

  // ---------- Actions ----------
  menuAction(act) {
    this.audio.init(); this.audio.startMusic();
    switch (act) {
      case 'solo': this.requestFS(); this.startSolo(); break;
      case 'host': this.requestFS(); this.createRoom(); break;
      case 'join': this.ui.setErr('join-err', ''); this.ui.show('join'); setTimeout(() => document.getElementById('in-code').focus(), 50); break;
      case 'dojoin': { const c = document.getElementById('in-code').value.trim().toUpperCase(); if (c.length < 4) { this.ui.setErr('join-err', 'Le code fait 5 caractères.'); return; } this.requestFS(); this.joinRoom(c); break; }
      case 'howto': case 'arsenal': case 'settings': this.stack.push(this.ui.current); this.ui.show(act); break;
      case 'back': this.ui.show(this.stack.pop() || 'main'); break;
      case 'copy': {
        const url = `${location.origin}${location.pathname}?room=${this.server.code}${LOCAL ? '&local=1' : ''}`;
        (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => this.ui.setErr('lobby-err', 'Lien copié ! Envoie-le à tes amis.'), () => this.ui.setErr('lobby-err', url));
        if (navigator.share && IS_MOBILE) navigator.share({ title: 'ECHOFALL', text: `Rejoins mon salon ECHOFALL : ${this.server.code}`, url }).catch(() => {});
        break;
      }
      case 'start': this.net.send({ t: 'go' }); break;
      case 'cancelJoin': this.cancelJoin(); break;
      case 'goonline': this.goOnline(); break;
      case 'locker': case 'profile': case 'account': case 'shop': this.stack.push(this.ui.current); this.ui.show(act); break;
      case 'cases': this.stack.push(this.ui.current); this.ui.shTabNext = 'cases'; this.ui.show('shop'); break;
      case 'buy': this.shopBuy(); break;
      case 'accsave': this.account.lastJ = ''; this.account.flush(); break;
      case 'acclogout': { // double appui pour confirmer
        const b = document.getElementById('btn-logout');
        if (b && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Sûr ? Appuie encore'; clearTimeout(this.loT); this.loT = setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Se déconnecter'; } }, 3000); break; }
        clearTimeout(this.loT); this.account.logout(); break;
      }
      case 'equip': {
        const tab = this.ui.lkKind(), id = this.ui.lkSel | 0;
        if (tab === 'ws' || tab === 'knife') {
          if (tab === 'ws') this.progress.equipWs(this.ui.lkWeapon, id); else this.progress.equipKnife(id);
          this.ui.renderLocker(); this.updateShowcase(); this.audio.play('ui'); break;
        }
        if (tab === 'skin') { const k = skinById(id); if (!this.progress.skinUnlocked(k)) break; this.settings.skin = k.id; }
        else { const d = (tab === 'glider' ? gliderById : gloveById)(id); if (!this.progress.gearUnlocked(d)) break; this.settings[tab === 'glider' ? 'glider' : 'gloves'] = d.id; }
        this.saveSettings(); this.sendLook(); this.ui.renderLocker(); this.updateShowcase(); this.audio.play('ui'); break;
      }
      case 'lbcfg': document.getElementById('lobby-cfg').classList.toggle('hidden'); break;
      case 'ready': { const me = this.myLobbyEntry(); this.net.send({ t: 'ready', v: !(me && me.ready) }); break; }
      case 'mmsearch': this.startMatchmaking(); break;
      case 'mmstop': this.stopMatchmaking(); break;
      case 'noop': break;
      case 'leave': this.quit(); break;
      case 'resume': this.resume(); break;
      case 'inv': this.paused = false; this.ui.show(null); if (this.game) this.ui.toggleInv(this.game); break;
      case 'endround': this.net.send({ t: 'tolobby' }); break;
      case 'quit': this.quit(); break;
      case 'fs': this.toggleFS(); break;
      case 'fshelp-close': this.ui.showIosFsHelp(false); this.settings.iosFsHelpSeen = true; this.saveSettings(); break;
      case 'resetset': { // double appui pour confirmer
        const b = document.getElementById('btn-resetset');
        if (b && !b.classList.contains('danger')) { b.classList.add('danger'); b.textContent = 'Sûr ? Appuie encore'; clearTimeout(this.rsT); this.rsT = setTimeout(() => { b.classList.remove('danger'); b.textContent = "Réinitialiser l'onglet"; }, 3000); break; }
        if (b) { b.classList.remove('danger'); b.textContent = "Réinitialiser l'onglet"; }
        this.ui.resetTab(); break;
      }
    }
  }
  // Plein écran automatique sur mobile (réglage « Plein écran automatique »)
  requestFS() { if (this.useTouch && this.settings.autoFullscreen) enterFullscreen(); }
  toggleFS() {
    if (fsElement()) { exitFullscreen(); return; }
    if (fsAvailable() && !isStandalone()) { enterFullscreen(); return; }
    if (IS_IOS && !isStandalone()) this.ui.showIosFsHelp(true);
  }
  sendCfg(s) { if (this.net) this.net.send({ t: 'cfg', s }); }
  hello() { this.net.send({ t: 'hello', name: this.settings.name, color: this.settings.color, party: this.party || '', ...this.lookMsg() }); }
  // ---------- Matchmaking classé ----------
  // Emplacements publics par version et taille d'équipe : un salon qui cherche en occupe un,
  // les autres joueurs qui cherchent les interrogent et rejoignent le premier ouvert.
  mmCodes(size) { const v = VERSION.replace(/\D/g, ''); return Array.from({ length: 6 }, (_, i) => `MM${v}S${size}N${i}`); }
  async startMatchmaking() {
    if (!this.isHost || !this.server || this.mmLocal || this.server.mm) return;
    const size = this.server.settings.mode, srv = this.server;
    const refresh = () => { if (this.lobby && !this.game) this.ui.renderLobby(this.lobby, this.isHost); };
    if (!this.host || LOCAL) { this.net.send({ t: 'mm', on: true, size, wait: 'short' }); return; } // hors ligne : bots forts directement
    this.mmLocal = true; refresh();
    const codes = this.mmCodes(size);
    let res = {};
    try { res = await probeRooms(codes, size, this.settings); } catch (e) { console.warn('matchmaking', e); }
    if (this.server !== srv || !this.mmLocal) return; // annulé ou salon quitté
    // salon ouvert le plus proche de sa cote ELO (tous restent acceptés : la cote tient compte de l'écart)
    const myElo = this.progress.p.ranked.elo, elo = res._elo || {};
    const open = codes.filter((c) => res[c] === 'open').sort((a, b) => Math.abs((elo[a] || 1000) - myElo) - Math.abs((elo[b] || 1000) - myElo))[0];
    if (open) {
      this.mmLocal = false;
      if (this.lobby.players.length <= 1) { this.joinRoom(open, { party: '', found: true }); return; }
      this.net.send({ t: 'mmove', code: open }); return; // tout le groupe part
    }
    for (const c of codes.filter((x) => res[x] === 'free')) {
      const h = new PeerHost(srv, c, this.settings);
      try { await h.start(); this.mmHosts.push(h); break; } catch (e) { try { h.close(); } catch (er) { /* ignore */ } }
    }
    if (this.server !== srv || !this.mmLocal) { this.releaseMM(); return; }
    this.mmLocal = false;
    this.net.send({ t: 'mm', on: true, size });
  }
  // Boutique : acheter / obtenir / équiper l'objet sélectionné, ou ouvrir la caisse choisie
  shopBuy() {
    const ui = this.ui, P = this.progress, tab = ui.shTab || 'skins', id = ui.shSel | 0;
    let err = null;
    if (tab === 'cases') { if (ui.shSel) ui.openCase(ui.shSel); return; }
    if (tab === 'knives') {
      const k = knifeById(id); if (!k) return;
      if (P.knifeUnlocked(k)) P.equipKnife(k.id); else { err = P.buyKnife(k); if (!err) P.equipKnife(k.id); }
      if (err) { document.getElementById('sh-err').textContent = err; this.audio.play('dry'); return; }
      this.audio.play('pickup'); ui.renderShop(); this.updateShowcase(); return;
    }
    if (tab === 'skins') {
      const k = skinById(id);
      if (P.ownsSkin(k.id)) { this.settings.skin = k.id; this.saveSettings(); this.sendLook(); }
      else err = P.buySkin(k);
    } else {
      const w = wskinById(id); if (!w) return;
      if (P.ownsWs(w.id)) P.equipWs(w.w, w.id); else { err = P.buyWs(w); if (!err) P.equipWs(w.w, w.id); }
    }
    if (err) { document.getElementById('sh-err').textContent = err; this.audio.play('dry'); return; }
    this.audio.play('pickup'); ui.renderShop(); this.updateShowcase();
  }
  stopMatchmaking() { this.mmLocal = false; this.releaseMM(); if (this.net) this.net.send({ t: 'mm', on: false }); if (this.lobby) this.ui.renderLobby(this.lobby, this.isHost); }
  releaseMM() { for (const h of this.mmHosts) h.release(); }
  moveTo(code, party) {
    this.ui.loading('Partie classée trouvée ! Connexion…');
    setTimeout(() => this.joinRoom(code, { party, found: true }), this.isHost ? 500 : 0);
  }
  // apparence envoyée aux autres joueurs : perso, planeur, titre, skins d'armes équipés (ws) et couteau (kn)
  lookMsg() {
    const PR = this.progress, ws = WEAPON_KEYS.map((k) => PR.wsFor(k)).filter(Boolean).map((s) => s.id);
    return { skin: this.settings.skin | 0, glider: this.settings.glider | 0, title: PR.titleName(), level: PR.level, elo: PR.p.ranked.elo, ws, kn: PR.knife ? PR.knife.id : 0 };
  }
  // ---------- Vitrine 3D (salon, casier) ----------
  updateShowcase() {
    if (!this.showcase) return;
    const cur = this.ui.current;
    this.showcase.setProp(cur === 'locker' || cur === 'shop' ? this.ui.lockerProp() : null);
    if (cur === 'shop') {
      const sk = this.ui.shTab === 'skins' && this.ui.shSel != null ? this.ui.shSel : this.settings.skin | 0;
      this.showcase.gliderPreview = false;
      this.showcase.setPlayers([{ key: 'me', skin: sk, glider: this.settings.glider | 0, kn: this.progress.knife ? this.progress.knife.id : 0, color: this.settings.color, name: this.settings.name, ready: false }]);
    } else if (cur === 'locker') {
      const tab = this.ui.lkTab || 'skin';
      this.showcase.gliderPreview = tab === 'glider';
      this.showcase.setPlayers([{ key: 'me', skin: tab === 'skin' ? this.ui.lkSel ?? (this.settings.skin | 0) : this.settings.skin | 0, glider: tab === 'glider' ? this.ui.lkSel | 0 : this.settings.glider | 0, color: this.settings.color, name: this.settings.name, ready: false }]);
    } else if (cur === 'lobby' && this.lobby) {
      const ps = this.lobby.players.slice().sort((a, b) => (b.cid === this.myCid) - (a.cid === this.myCid));
      this.showcase.setPlayers(ps.map((p) => ({ key: 'p' + p.cid, skin: p.skin | 0, color: p.color, ready: p.ready, name: p.name, sub: `Niv. ${p.level || 1} · ${p.title || 'Voyageur'}`, host: p.host, me: p.cid === this.myCid, showReady: true, glider: p.glider | 0, kn: p.kn | 0 })));
    }
  }
  // vignette d'un skin (rendue hors écran, une ou deux par image pour ne pas bloquer)
  skinThumb(id) {
    if (this.thumbs.has(id)) return this.thumbs.get(id);
    if (!this.thumbQ.includes(id)) this.thumbQ.push(id);
    return null;
  }
  processThumbs() {
    if (!this.thumbQ.length || !this.menu) return;
    for (let n = 0; n < 2 && this.thumbQ.length; n++) { const id = this.thumbQ.shift(); try { this.thumbs.set(id, this.renderThumb(id)); } catch (e) { console.warn(e); this.thumbs.set(id, ''); } }
    this.ui.refreshThumbs();
  }
  renderThumb(id) {
    const S = 160;
    if (typeof id === 'string' && id[0] === 'w') { const [k, f] = id.slice(1).split(':'); return this.renderGunIcon(k, f || null, 200, 120); }
    if (typeof id === 'string' && id[0] === 'k') return this.knifeIcon(+id.slice(1), 200, 120);
    if (!this.thumbRig) {
      const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#ffffff', '#8a6aa8', 2.4));
      const d = new THREE.DirectionalLight('#ffffff', 1.4); d.position.set(2, 3, 4); sc.add(d);
      const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 50); cam.position.set(0, 1.45, 5.4); cam.lookAt(0, 1.08, 0);
      const rt = new THREE.WebGLRenderTarget(S, S); rt.texture.colorSpace = THREE.SRGBColorSpace;
      const cv = document.createElement('canvas'); cv.width = cv.height = S;
      this.thumbRig = { sc, cam, rt, buf: new Uint8Array(S * S * 4), cv };
    }
    const R = this.thumbRig, r = this.renderer, col = PLAYER_COLORS[this.settings.color] || '#fff';
    let av, cam = R.cam;
    if (typeof id === 'string' && id[0] === 'g') { // planeur seul, vu de trois quarts
      const g = makeGliderModel(+id.slice(1), col); g.userData.tick(0.016, 1.3);
      av = { group: new THREE.Group() }; av.group.add(g); g.position.y = 0.4;
      if (!R.gcam) { R.gcam = new THREE.PerspectiveCamera(40, 1, 0.1, 50); R.gcam.position.set(2.8, 1.9, 4.4); R.gcam.lookAt(0, -0.45, 0); }
      cam = R.gcam;
    } else if (typeof id === 'string' && id[0] === 'h') { // gants : deux poings face à face
      av = { group: new THREE.Group() };
      const hs = makeHands(+id.slice(1), col, true);
      hs.R.position.set(0.035, 0, 0); hs.R.rotation.set(0.3, -0.6, 0); hs.L.position.set(-0.035, 0, 0); hs.L.rotation.set(0.3, 0.6, 0);
      for (const h of [hs.R, hs.L]) h.userData.fore.rotation.set(0.9, 0, 0);
      av.group.add(hs.R, hs.L);
      if (!R.hcam) { R.hcam = new THREE.PerspectiveCamera(35, 1, 0.01, 10); R.hcam.position.set(0, 0.07, -0.26); R.hcam.lookAt(0, 0.0, 0); }
      cam = R.hcam;
    } else {
      av = makeAvatar(col, id); av.group.rotation.y = Math.PI + 0.4;
      av.animate(0.4, { spd: 0, vy: 0, pitch: 0 });
    }
    R.sc.add(av.group);
    const prev = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
    r.setRenderTarget(R.rt); r.setClearColor(0x000000, 0); r.clear(); r.render(R.sc, cam);
    r.readRenderTargetPixels(R.rt, 0, 0, S, S, R.buf);
    r.setRenderTarget(prev); r.setClearColor(cc, ca);
    R.sc.remove(av.group); if (av.dispose) av.dispose();
    const ctx = R.cv.getContext('2d'), img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++) img.data.set(R.buf.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);
    ctx.putImageData(img, 0, 0);
    return R.cv.toDataURL('image/png');
  }
  // icône d'arme pour le HUD : le vrai modèle vu de profil (avec son skin), rendu une seule fois (URL blob courte)
  gunIcon(key, fin = null) {
    this.gunIcons = this.gunIcons || new Map();
    const id = key + ':' + (fin || '');
    if (this.gunIcons.has(id)) return this.gunIcons.get(id);
    let url = '';
    try { url = this.renderGunIcon(key, fin); } catch (e) { console.warn(e); }
    this.gunIcons.set(id, url);
    return url;
  }
  renderGunIcon(key, fin = null, W = 192, H = 96) {
    const g = makeGunModel(key, 0, '#ffffff', fin, { fx: false }); if (!g) return '';
    for (const c of g.children.slice(1)) g.remove(c); // sans le liseré de rareté
    return this.renderObjIcon(g, W, H);
  }
  // couteau vu de profil, lame vers la droite
  knifeIcon(id, W = 192, H = 96) {
    this.gunIcons = this.gunIcons || new Map();
    const k = 'k' + id + ':' + W;
    if (this.gunIcons.has(k)) return this.gunIcons.get(k);
    let url = '';
    try { const K = makeKnife(id, { fx: false }); K.rotation.set(-Math.PI / 2 + 0.25, 0, 0); const g = new THREE.Group(); g.add(K); url = this.renderObjIcon(g, W, H); } catch (e) { console.warn(e); }
    this.gunIcons.set(k, url);
    return url;
  }
  renderObjIcon(g, W, H) {
    const K = 2;
    if (!this.gunRig || this.gunRig.W !== W || this.gunRig.H !== H) {
      const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#ffffff', '#7a6a9a', 2.3));
      const d = new THREE.DirectionalLight('#ffffff', 1.7); d.position.set(3, 5, 1.5); sc.add(d);
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 30);
      const rt = new THREE.WebGLRenderTarget(W * K, H * K); rt.texture.colorSpace = THREE.SRGBColorSpace;
      const big = document.createElement('canvas'); big.width = W * K; big.height = H * K;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      if (this.gunRig) this.gunRig.rt.dispose();
      this.gunRig = { sc, cam, rt, buf: new Uint8Array(W * H * K * K * 4), big, cv, W, H };
    }
    const R = this.gunRig, r = this.renderer, cam = R.cam;
    R.sc.add(g); g.updateMatrixWorld(true);
    // cadrage : vue de profil (canon vers la droite), un peu plongeante
    const box = new THREE.Box3(); g.traverse((o) => { if (o.isMesh) box.expandByObject(o); });
    const c = box.getCenter(new THREE.Vector3());
    cam.position.copy(c).addScaledVector(new THREE.Vector3(1, 0.3, 0.08).normalize(), 6); cam.lookAt(c); cam.updateMatrixWorld();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const v = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(cam.matrixWorldInverse);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    let hw = (x1 - x0) / 2 * 1.06, hh = (y1 - y0) / 2 * 1.06;
    if (hw / hh < W / H) hw = hh * W / H; else hh = hw * H / W;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    cam.left = cx - hw; cam.right = cx + hw; cam.top = cy + hh; cam.bottom = cy - hh; cam.updateProjectionMatrix();
    const prev = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
    r.setRenderTarget(R.rt); r.setClearColor(0x000000, 0); r.clear(); r.render(R.sc, cam);
    r.readRenderTargetPixels(R.rt, 0, 0, W * K, H * K, R.buf);
    r.setRenderTarget(prev); r.setClearColor(cc, ca);
    R.sc.remove(g);
    g.traverse((o) => { if (o.material && o.material.userData && o.material.userData.U) o.material.dispose(); if (o.userData.ownGeo) o.geometry.dispose(); });
    const bctx = R.big.getContext('2d'), img = bctx.createImageData(W * K, H * K), row = W * K * 4;
    for (let y = 0; y < H * K; y++) img.data.set(R.buf.subarray((H * K - 1 - y) * row, (H * K - y) * row), y * row);
    bctx.putImageData(img, 0, 0);
    const ctx = R.cv.getContext('2d'); ctx.clearRect(0, 0, W, H); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(R.big, 0, 0, W, H);
    const bin = atob(R.cv.toDataURL('image/png').split(',')[1]), arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([arr], { type: 'image/png' }));
  }
  // icône des poings : les gants équipés
  fistIcon() {
    this.gunIcons = this.gunIcons || new Map();
    const kn = this.progress.knife;
    if (kn) return this.knifeIcon(kn.id);
    const id = 'h' + (this.settings.gloves | 0);
    if (this.gunIcons.has(id)) return this.gunIcons.get(id);
    let url = '';
    try {
      this.renderThumb(id);
      // la vignette du casier a de grandes marges : on la recadre au plus près des gants
      const src = this.thumbRig.cv, S = src.width, d = src.getContext('2d').getImageData(0, 0, S, S).data;
      let x0 = S, y0 = S, x1 = -1, y1 = -1;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d[(y * S + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 >= x0) {
        const w = x1 - x0 + 3, h = y1 - y0 + 3, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(src, x0 - 1, y0 - 1, w, h, 0, 0, w, h);
        const bin = atob(cv.toDataURL('image/png').split(',')[1]), arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        url = URL.createObjectURL(new Blob([arr], { type: 'image/png' }));
      }
    } catch (e) { console.warn(e); }
    this.gunIcons.set(id, url);
    return url;
  }
  clearGearThumbs() { for (const k of [...this.thumbs.keys()]) if (typeof k === 'string') this.thumbs.delete(k); }
  // Profil remplacé (compte en ligne) : revalide l'apparence et rafraîchit les menus
  profileChanged() {
    const s = this.settings, P = this.progress;
    { const k = skinById(s.skin); if (!P.skinUnlocked(k)) s.skin = k.base; }
    if (!P.gearUnlocked(gliderById(s.glider))) s.glider = 0;
    if (!P.gearUnlocked(gloveById(s.gloves))) s.gloves = 0;
    if (!(s.color >= 0 && s.color < PLAYER_COLORS.length)) s.color = 0;
    this.saveSettings(); this.ui.profileChanged(); this.sendLook(); this.updateShowcase();
  }
  sendLook() { if (this.net && this.lobby && !this.game) this.net.send({ t: 'look', color: this.settings.color, ...this.lookMsg() }); }
  myLobbyEntry() { return this.lobby && this.lobby.players.find((p) => p.cid === this.myCid); }
  bindNet() {
    this.net.onMessage = (m) => this.onNet(m);
    this.net.onClose = (why) => { this.quit(); this.ui.setErr('join-err', why || 'Déconnecté.'); this.ui.show('join'); };
  }
  startSolo() {
    this.cleanup();
    this.soloQuick = true;
    this.server = new Server(); this.server.settings.fill = 30;
    this.net = new LoopbackNet(this.server); this.bindNet();
    this.ui.loading("Préparation de l'Arche…");
    this.hello();
  }
  async createRoom() {
    this.cleanup();
    this.soloQuick = false; this.party = '';
    this.server = new Server(); this.server.code = '';
    this.ui.loading('Ouverture du salon…');
    if (!await this.openHost(this.server)) setTimeout(() => this.ui.notify('Hors ligne : salon local contre des bots', 'small', 4), 600);
    this.net = new LoopbackNet(this.server); this.bindNet();
    this.hello();
  }
  // Ouvre le salon en ligne (code public). Deux essais, avec un nouveau code si le premier est déjà pris.
  async openHost(srv) {
    this.hostNet = 'connecting';
    for (let i = 0; i < 2; i++) {
      const code = makeRoomCode();
      const h = LOCAL ? new BCHost(srv, code) : new PeerHost(srv, code, this.settings), t0 = Date.now();
      try { await h.start(); } catch (e) {
        console.warn('salon en ligne impossible', e && (e.type || e.message));
        try { h.close && h.close(); } catch (er) { /* ignore */ }
        if (this.server !== srv) return false;
        if (Date.now() - t0 > 8000) break; // serveur muet : inutile d'attendre encore
        continue;
      }
      if (this.server !== srv) { h.close(); return false; }
      this.host = h; srv.code = code; this.hostNet = 'online';
      h.onStatus = (st) => { if (this.host === h) { this.hostNet = st; this.ui.lobbyNet(); } };
      return true;
    }
    this.hostNet = 'offline';
    return false;
  }
  // Salon hors ligne : nouvel essai de mise en ligne depuis le salon
  async goOnline() {
    if (!this.isHost || this.host || !this.server || this.game || this.hostNet === 'connecting') return;
    const srv = this.server;
    this.hostNet = 'connecting'; this.ui.lobbyNet();
    const ok = await this.openHost(srv);
    if (this.server !== srv) return;
    this.ui.lobbyNet();
    if (ok) srv.sendLobby(); else this.ui.notify('Toujours hors ligne : vérifie ta connexion internet', 'small', 3);
  }
  async joinRoom(code, o = {}) {
    this.cleanup();
    this.soloQuick = false; this.party = o.party || '';
    this.ui.loading(o.found ? 'Partie classée trouvée ! Connexion…' : 'Connexion au salon ' + code + '…');
    const c = LOCAL ? new BCClient() : new PeerClient(this.settings);
    c.onStatus = (t) => { if (this.joining === c) this.ui.loading(t); };
    this.joining = c; this.ui.loadCancel(true);
    try { await c.connect(code); } catch (e) {
      if (this.joining !== c) return; // annulé
      this.joining = null; this.ui.loadCancel(false);
      try { c.close(); } catch (er) { /* ignore */ }
      if (o.found) { this.createRoom().then(() => setTimeout(() => this.ui.notify('Le salon trouvé a disparu : relance la recherche classée.', 'small', 5), 400)); return; }
      this.ui.show('join'); this.ui.setErr('join-err', e.message || 'Connexion impossible.'); return;
    }
    if (this.joining !== c) { c.close(); return; } // annulé entre-temps
    this.joining = null; this.ui.loadCancel(false);
    this.net = c; this.bindNet();
    this.hello();
  }
  cancelJoin() {
    const c = this.joining; if (!c) return;
    this.joining = null; this.ui.loadCancel(false);
    try { c.close(); } catch (e) { /* ignore */ }
    this.ui.show('join'); this.ui.setErr('join-err', '');
  }
  onNet(m) {
    switch (m.t) {
      case 'welcome':
        this.isHost = m.host; this.myCid = m.cid;
        if (this.soloQuick) this.net.send({ t: 'go' });
        break;
      case 'reject': this.quit(); this.ui.show('join'); this.ui.setErr('join-err', m.reason); break;
      case 'move': this.moveTo(m.code, m.party); break;
      case 'lobby':
        this.lobby = m;
        if (!this.game && !this.soloQuick) {
          this.ui.renderLobby(m, this.isHost);
          if (!['settings', 'howto', 'arsenal', 'locker', 'shop', 'profile'].includes(this.ui.current)) this.ui.show('lobby');
          else this.updateShowcase();
        }
        break;
      case 'start':
        // le serveur renvoie le départ tant qu'on ne l'a pas confirmé : on ignore les doublons
        if (this.startSeed === m.seed && (this.game || this.pendingMsgs)) { if (this.game) this.net.send({ t: 'loaded', seed: m.seed }); break; }
        this.startSeed = m.seed; this.mmLocal = false; this.releaseMM(); this.startGame(m); break;
      case 'tolobby':
        this.endGame(); this.startSeed = null;
        if (this.soloQuick) { this.ui.loading('Nouvelle manche…'); this.net.send({ t: 'go' }); }
        else { if (this.lobby) this.ui.renderLobby(this.lobby, this.isHost); this.ui.show('lobby'); }
        break;
      case 'chat': break;
      default:
        if (this.game) this.game.onMsg(m);
        else if (this.pendingMsgs && m.t !== 's' && this.pendingMsgs.length < 4000) this.pendingMsgs.push(m);
    }
  }
  startGame(m) {
    this.endGame();
    this.pendingMsgs = [];
    this.waitingAssets = this.assetPct < 1;
    const MP = MAPS[m.map] || MAPS.archipel, gen = `${MP.ico} Génération de la carte : ${MP.name}…`;
    this.ui.loading(this.waitingAssets ? `Chargement des modèles… ${Math.round(this.assetPct * 100)} %` : gen);
    this.assetsP.then(() => { this.waitingAssets = false; this.ui.loading(gen); setTimeout(() => this.launchGame(m), 30); });
  }
  launchGame(m) {
    if (!this.net) return;
    {
      try {
        this.game = new Game(this, m, this.isHost && this.server ? this.server.world : null);
      } catch (e) { console.error(e); alert('Erreur au lancement : ' + e.message); this.quit(); return; }
      this.net.send({ t: 'loaded', seed: m.seed });
      for (const k of WEAPON_KEYS) this.gunIcon(k); this.fistIcon(); // icônes du HUD prêtes avant le premier ramassage
      const pend = this.pendingMsgs || []; this.pendingMsgs = null;
      for (const pm of pend) { try { this.game.onMsg(pm); } catch (e) { console.error(e); } }
      this.ui.show(null);
      this.paused = false;
      // annonce de la carte tirée
      const MP = MAPS[m.map] || MAPS.archipel;
      setTimeout(() => { if (this.game) this.ui.banner(`${MP.ico} ${MP.name.toUpperCase()}`, MP.sub, 'round'); }, 900);
      // puis l'anomalie de la partie
      const AN = m.anom && ANOMALIES[m.anom];
      if (AN) setTimeout(() => { if (this.game) { this.ui.banner(`ANOMALIE · ${AN.ico} ${AN.name.toUpperCase()}`, AN.desc, 'warn'); this.ui.feed(`<b style="color:${AN.color}">${AN.ico} Anomalie : ${AN.name}</b> — ${AN.desc}`); } }, 3700);
      if (this.input.touch) this.input.touch.setVisible(true);
      document.getElementById('btn-endround').style.display = this.isHost && !this.soloQuick ? '' : 'none';
      if (!this.useTouch) { this.input.lock(); setTimeout(() => { if (!this.input.locked && this.game) this.pause(true, true); }, 300); }
    }
  }
  endGame() {
    if (!this.game) return;
    this.game.dispose(); this.game = null;
    if (this.pendingAward) { const r = this.pendingAward; this.pendingAward = null; setTimeout(() => this.ui.showAwardBanner(r), 50); }
    this.ui.showHUD(false); this.ui.hideOverlay(); this.ui.setMarkers([]);
    if (this.input.touch) this.input.touch.setVisible(false);
    this.input.unlock(); this.paused = false;
  }
  cleanup() {
    if (this.joining) { try { this.joining.close(); } catch (e) { /* ignore */ } this.joining = null; this.ui.loadCancel(false); }
    this.hostNet = '';
    this.endGame();
    if (this.net) { this.net.onClose = null; try { this.net.close(); } catch (e) { /* ignore */ } }
    if (this.host) this.host.close();
    for (const h of this.mmHosts) h.close(); this.mmHosts = []; this.mmLocal = false;
    if (this.server) this.server.destroy();
    this.net = null; this.host = null; this.server = null; this.lobby = null; this.isHost = false; this.startSeed = null; this.pendingMsgs = null;
  }
  quit() { this.cleanup(); this.ui.show('main'); }
  pause(v, first) {
    if (!this.game) return;
    if (v) {
      if (this.ui.ov.classList.contains('on')) return;
      this.paused = true; this.ui.show('pause');
      const h = document.querySelector('#scr-pause h2'); h.textContent = first ? 'Prêt ?' : 'Pause';
      document.querySelector('#scr-pause [data-act=resume]').textContent = first ? 'Cliquer pour jouer' : 'Reprendre';
      this.input.unlock(); if (this.input.touch) this.input.touch.setVisible(false);
    } else this.resume();
  }
  resume() {
    this.paused = false; this.ui.show(null);
    if (this.input.touch) this.input.touch.setVisible(true);
    this.relock();
  }
  relock() { if (!this.useTouch) this.input.lock(); }
  onUnlock() {
    if (!this.game) return;
    if (this.input.unlockSoft) { this.input.unlockSoft = false; return; }
    if (this.ui.mapOpen || this.ui.invOpen || this.ui.ov.classList.contains('on') || this.paused) return;
    this.pause(true);
  }
  onResize() {
    this.renderer.setSize(innerWidth, innerHeight);
    this.ui.applyStyle();
    if (this.input.touch) this.input.touch.applyStyle();
    if (this.menu) { this.menu.cam.aspect = innerWidth / innerHeight; this.menu.cam.updateProjectionMatrix(); }
    if (this.game) this.game.resize();
  }
  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    this.input.poll(); // manette : une lecture par image
    // commandes tactiles : visibles seulement en partie, hors pause et hors écran de menu
    // (déduit à chaque image : aucun chemin de menu ne peut plus les laisser cachées)
    const T = this.input.touch;
    if (T && !T.editing) { const want = !!this.game && !this.paused && !this.ui.current, vis = T.el.style.display !== 'none'; if (want !== vis) T.setVisible(want); }
    this.pausedBefore = this.paused;
    if (this.game) {
      if (this.menuPost) { this.menuPost.dispose(); this.menuPost = null; }
      try { this.game.update(dt); } catch (e) { console.error(e); }
      this.game.render();
    } else this.renderMenu(dt);
    try { this.padNav.update(dt); } catch (e) { console.error(e); }
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc > 0.5) { this.ui.setFps(Math.round(this.fpsN / this.fpsAcc)); this.fpsAcc = 0; this.fpsN = 0; }
  }
}

window.addEventListener('DOMContentLoaded', () => { window.app = new App(); });
