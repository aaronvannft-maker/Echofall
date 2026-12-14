import './styles.css';
import * as THREE from 'three';
import { loadSettings, saveSettings, DEFAULTS, DEFAULT_BINDS, isTouch, IS_MOBILE } from './settings.js';
import { Audio } from './audio.js';
import { Input, TouchControls } from './input.js';
import { UI } from './ui.js';
import { Server } from './server.js';
import { LoopbackNet, PeerHost, PeerClient, BCHost, BCClient, makeRoomCode } from './net.js';
import { Game } from './game.js';
import { World } from './world.js';
import { createSky, createClouds, buildWorldMeshes, createDistantIslands, SUN_DIR, FOG_COLOR, makeShip } from './render.js';
import { loadAssets } from './assets.js';

// Empêche tout zoom de page sur mobile (iOS ignore user-scalable=no) :
// pincement, double-tap, gestes Safari. Les contrôles du jeu passent par les pointer events, non affectés.
(() => {
  const stop = (e) => e.preventDefault();
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, stop, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || (e.scale !== undefined && e.scale !== 1)) e.preventDefault(); }, { passive: false });
  let lastEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = performance.now();
    if (now - lastEnd < 320 && !(e.target.closest && e.target.closest('input,select,textarea'))) e.preventDefault();
    lastEnd = now;
  }, { passive: false });
  document.addEventListener('dblclick', stop, { passive: false });
})();

const params = new URLSearchParams(location.search);
const LOCAL = params.has('local');

class App {
  constructor() {
    this.settings = loadSettings();
    this.renderer = new THREE.WebGLRenderer({ antialias: this.settings.quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.setSize(innerWidth, innerHeight);
    this.applyPixelRatio();
    document.getElementById('app').appendChild(this.renderer.domElement);
    this.audio = new Audio(this.settings);
    this.input = new Input(this);
    this.ui = new UI(this);
    this.useTouch = this.settings.touchMode === 'on' || (this.settings.touchMode === 'auto' && isTouch());
    if (this.useTouch) { this.input.touch = new TouchControls(document.getElementById('ui'), this.settings); this.input.touch.setVisible(false); this.input.lastDevice = 'touch'; }
    this.input.onUnlock = () => this.onUnlock();
    document.body.classList.toggle('touch', this.useTouch);
    this.ui.applyStyle(); // recalcule la taille du HUD maintenant que le mode tactile est connu
    this.game = null; this.server = null; this.net = null; this.host = null; this.paused = false; this.stack = [];
    this.assetPct = 0;
    this.assetsP = loadAssets((k) => { this.assetPct = k; if (this.waitingAssets) this.ui.loading(`Chargement des modèles… ${Math.round(k * 100)} %`); });
    this.assetsP.then(() => this.buildMenuScene());
    this.ui.show('main');
    if (params.get('room')) { this.ui.show('join'); document.getElementById('in-code').value = params.get('room').toUpperCase().slice(0, 5); }
    window.addEventListener('resize', () => this.onResize());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.game) { if (this.ui.mapOpen) this.ui.toggleMap(this.game); else if (this.ui.invOpen) this.ui.toggleInv(this.game); }
    });
    window.addEventListener('pointerdown', () => { this.audio.init(); this.audio.startMusic(); }, { once: false });
    this.renderer.domElement.addEventListener('click', () => { if (this.game && !this.paused && !this.input.locked && !this.useTouch && !this.ui.modalOpen() && !this.ui.ov.classList.contains('on')) this.input.lock(); });
    this.input.enabled = true;
    this.last = performance.now(); this.fpsAcc = 0; this.fpsN = 0;
    requestAnimationFrame((t) => this.loop(t));
  }
  applyPixelRatio() { this.renderer.setPixelRatio(Math.min(devicePixelRatio, IS_MOBILE ? 2 : 1.75) * this.settings.renderScale); }
  saveSettings() { saveSettings(this.settings); }
  settingsChanged() {
    this.saveSettings(); this.audio.applyVolumes(); this.ui.applyStyle(); this.applyPixelRatio();
    if (this.game) this.game.scene.fog.far = this.settings.viewDist;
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
    const ship = makeShip(); s.add(ship);
    const cam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 1, 3000);
    this.menu = { scene: s, cam, clouds, sky: s.children[0], ship, world: w };
  }
  renderMenu(dt) {
    const m = this.menu, t = performance.now() / 1000;
    if (!m) { this.renderer.setClearColor('#2a1d52'); this.renderer.clear(); return; }
    const a = t * 0.04;
    m.cam.position.set(Math.cos(a) * 380, 140 + Math.sin(t * 0.1) * 20, Math.sin(a) * 380);
    m.cam.lookAt(0, -10, 0);
    m.sky.position.copy(m.cam.position);
    m.sky.material.uniforms.time.value = t;
    m.clouds.material.uniforms.time.value = t; m.clouds.material.uniforms.camPos.value.copy(m.cam.position);
    for (const u of m.world.updrafts) if (u.mat) u.mat.uniforms.time.value = t;
    const sa = t * 0.06;
    m.ship.position.set(Math.cos(sa) * 260, 150, Math.sin(sa) * 260); m.ship.rotation.y = -sa;
    this.renderer.render(m.scene, m.cam);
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
      case 'leave': this.quit(); break;
      case 'resume': this.resume(); break;
      case 'inv': this.paused = false; this.ui.show(null); if (this.game) this.ui.toggleInv(this.game); break;
      case 'endround': this.net.send({ t: 'tolobby' }); break;
      case 'quit': this.quit(); break;
      case 'fs': this.requestFS(); break;
      case 'resetset': { const keep = { name: this.settings.name, color: this.settings.color, tutorialDone: this.settings.tutorialDone }; Object.assign(this.settings, JSON.parse(JSON.stringify(DEFAULTS)), keep, { binds: { ...DEFAULT_BINDS } }); this.settingsChanged(); this.ui.renderSettings(); break; }
    }
  }
  requestFS() {
    if (!IS_MOBILE) return;
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* ignore */ } }).catch(() => {});
  }
  sendCfg(s) { if (this.net) this.net.send({ t: 'cfg', s }); }
  hello() { this.net.send({ t: 'hello', name: this.settings.name, color: this.settings.color }); }
  bindNet() {
    this.net.onMessage = (m) => this.onNet(m);
    this.net.onClose = (why) => { this.quit(); this.ui.setErr('join-err', why || 'Déconnecté.'); this.ui.show('join'); };
  }
  startSolo() {
    this.cleanup();
    this.soloQuick = true;
    this.server = new Server(); this.server.settings.fill = 20;
    this.net = new LoopbackNet(this.server); this.bindNet();
    this.ui.loading("Préparation de l'Arche…");
    this.hello();
  }
  async createRoom() {
    this.cleanup();
    this.soloQuick = false;
    this.server = new Server(); this.server.code = makeRoomCode();
    this.ui.loading('Ouverture du salon…');
    try {
      this.host = LOCAL ? new BCHost(this.server, this.server.code) : new PeerHost(this.server, this.server.code, this.settings);
      await this.host.start();
    } catch (e) {
      this.cleanup(); this.ui.show('main');
      alert('Impossible d’ouvrir le salon en ligne : ' + (e.message || e.type || e) + '\nTu peux toujours lancer une partie rapide hors ligne.');
      return;
    }
    this.net = new LoopbackNet(this.server); this.bindNet();
    this.hello();
  }
  async joinRoom(code) {
    this.cleanup();
    this.soloQuick = false;
    this.ui.loading('Connexion au salon ' + code + '…');
    const c = LOCAL ? new BCClient() : new PeerClient(this.settings);
    try { await c.connect(code); } catch (e) { this.ui.show('join'); this.ui.setErr('join-err', e.message || 'Connexion impossible.'); return; }
    this.net = c; this.bindNet();
    this.hello();
  }
  onNet(m) {
    switch (m.t) {
      case 'welcome':
        this.isHost = m.host;
        if (this.soloQuick) this.net.send({ t: 'go' });
        break;
      case 'reject': this.quit(); this.ui.show('join'); this.ui.setErr('join-err', m.reason); break;
      case 'lobby':
        this.lobby = m;
        if (!this.game && !this.soloQuick) { this.ui.renderLobby(m, this.isHost); if (this.ui.current !== 'settings' && this.ui.current !== 'howto' && this.ui.current !== 'arsenal') this.ui.show('lobby'); }
        break;
      case 'start': this.startGame(m); break;
      case 'tolobby':
        this.endGame();
        if (this.soloQuick) { this.ui.loading('Nouvelle manche…'); this.net.send({ t: 'go' }); }
        else { if (this.lobby) this.ui.renderLobby(this.lobby, this.isHost); this.ui.show('lobby'); }
        break;
      case 'chat': break;
      default: if (this.game) this.game.onMsg(m);
    }
  }
  startGame(m) {
    this.endGame();
    this.waitingAssets = this.assetPct < 1;
    this.ui.loading(this.waitingAssets ? `Chargement des modèles… ${Math.round(this.assetPct * 100)} %` : "Génération de l'archipel…");
    this.assetsP.then(() => { this.waitingAssets = false; this.ui.loading("Génération de l'archipel…"); setTimeout(() => this.launchGame(m), 30); });
  }
  launchGame(m) {
    if (!this.net) return;
    {
      try {
        this.game = new Game(this, m, this.isHost && this.server ? this.server.world : null);
      } catch (e) { console.error(e); alert('Erreur au lancement : ' + e.message); this.quit(); return; }
      this.ui.show(null);
      this.paused = false;
      if (this.input.touch) this.input.touch.setVisible(true);
      document.getElementById('btn-endround').style.display = this.isHost && !this.soloQuick ? '' : 'none';
      if (!this.useTouch) { this.input.lock(); setTimeout(() => { if (!this.input.locked && this.game) this.pause(true, true); }, 300); }
    }
  }
  endGame() {
    if (!this.game) return;
    this.game.dispose(); this.game = null;
    this.ui.showHUD(false); this.ui.hideOverlay(); this.ui.setMarkers([]);
    if (this.input.touch) this.input.touch.setVisible(false);
    this.input.unlock(); this.paused = false;
  }
  cleanup() {
    this.endGame();
    if (this.net) { this.net.onClose = null; try { this.net.close(); } catch (e) { /* ignore */ } }
    if (this.host) this.host.close();
    if (this.server) this.server.destroy();
    this.net = null; this.host = null; this.server = null; this.lobby = null; this.isHost = false;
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
    if (this.game) {
      try { this.game.update(dt); } catch (e) { console.error(e); }
      this.game.render();
    } else this.renderMenu(dt);
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc > 0.5) { this.ui.setFps(Math.round(this.fpsN / this.fpsAcc)); this.fpsAcc = 0; this.fpsN = 0; }
  }
}

window.addEventListener('DOMContentLoaded', () => { window.app = new App(); });
