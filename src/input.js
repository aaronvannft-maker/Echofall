// Entrées : clavier/souris, manette, tactile
import { isTouch } from './settings.js';

export class Input {
  constructor(app) {
    this.app = app; this.settings = app.settings;
    this.keys = new Set(); this.edges = new Set(); this.mdx = 0; this.mdy = 0; this.wheel = 0;
    this.locked = false; this.enabled = false;
    this.layout = null;
    this.touch = null; this.pad = { connected: false, prev: [], lx: 0, ly: 0, rx: 0, ry: 0, btn: [] };
    this.toggles = { ads: false, crouch: false, sprint: false };
    this.lastDevice = isTouch() ? 'touch' : 'kbm';
    if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => { this.layout = m; }).catch(() => {});
    const canvas = app.renderer.domElement;
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
      if (this.rebinding) { e.preventDefault(); this.rebinding(e.code); return; }
      if (!this.enabled) return;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.edges.add(e.code);
      this.keys.add(e.code); this.lastDevice = 'kbm';
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    window.addEventListener('blur', () => { this.keys.clear(); });
    window.addEventListener('mousedown', (e) => {
      if (this.rebinding) { e.preventDefault(); this.rebinding('Mouse' + e.button); return; }
      if (!this.enabled || !this.locked) return;
      const c = 'Mouse' + e.button; if (!this.keys.has(c)) this.edges.add(c); this.keys.add(c); this.lastDevice = 'kbm';
    });
    window.addEventListener('mouseup', (e) => { this.keys.delete('Mouse' + e.button); });
    window.addEventListener('mousemove', (e) => { if (this.locked) { this.mdx += e.movementX; this.mdy += e.movementY; } });
    window.addEventListener('wheel', (e) => { if (this.locked) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    window.addEventListener('contextmenu', (e) => { if (this.enabled) e.preventDefault(); });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) { this.keys.clear(); if (this.onUnlock) this.onUnlock(); }
    });
    window.addEventListener('gamepadconnected', () => { this.pad.connected = true; this.lastDevice = 'pad'; if (this.onPad) this.onPad(true); });
    window.addEventListener('gamepaddisconnected', () => { this.pad.connected = false; if (this.onPad) this.onPad(false); });
  }
  keyLabel(code) {
    if (!code) return '—';
    if (code.startsWith('Mouse')) return ['Clic G', 'Clic molette', 'Clic D', 'Souris 4', 'Souris 5'][+code.slice(5)] || code;
    if (this.layout && this.layout.get(code)) return this.layout.get(code).toUpperCase();
    const map = { Space: 'Espace', ShiftLeft: 'Maj', ShiftRight: 'Maj D', ControlLeft: 'Ctrl', AltLeft: 'Alt', Tab: 'Tab', Escape: 'Échap', Enter: 'Entrée', CapsLock: 'Verr.Maj' };
    if (map[code]) return map[code];
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    return code;
  }
  lock() {
    if (isTouch() && this.lastDevice === 'touch') return;
    const c = this.app.renderer.domElement;
    // sans geste de l'utilisateur (lancement automatique), le navigateur refuse : le jeu affiche alors « Cliquer pour jouer »
    const plain = () => { try { const q = c.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) { /* ignore */ } };
    try { const p = c.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { if (navigator.userActivation ? navigator.userActivation.isActive : true) plain(); }); } catch (e) { plain(); }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  b(action) { return this.settings.binds[action]; }
  down(action) {
    if (this.keys.has(this.b(action))) return true;
    if (this.touch && this.touch.state[action]) return true;
    if (this.pad.connected && this.padDown(action)) return true;
    return false;
  }
  hit(action) {
    if (this.edges.has(this.b(action))) return true;
    if (this.touch && this.touch.edge.has(action)) return true;
    if (this.pad.connected && this.padHit(action)) return true;
    return false;
  }
  // mapping manette standard
  static PAD = { jump: 0, crouch: 1, reload: 2, interact: 2, swap: 3, grapple: 4, grenade: 5, ads: 6, fire: 7, map: 8, pause: 9, sprint: 10, pulse: 11, healBest: 12, shieldBest: 13, ping: 14, inventory: 15 };
  padDown(a) { const i = Input.PAD[a]; return i != null && this.pad.btn[i]; }
  padHit(a) { const i = Input.PAD[a]; return i != null && this.pad.btn[i] && !this.pad.prev[i]; }
  poll() {
    if (!this.pad.connected) return;
    const gp = (navigator.getGamepads ? navigator.getGamepads() : [])[0] || [...(navigator.getGamepads() || [])].find((g) => g);
    if (!gp) return;
    this.pad.prev = this.pad.btn;
    this.pad.btn = gp.buttons.map((b) => b.pressed || b.value > 0.5);
    const dz = (v) => (Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85);
    this.pad.lx = dz(gp.axes[0] || 0); this.pad.ly = dz(gp.axes[1] || 0); this.pad.rx = dz(gp.axes[2] || 0); this.pad.ry = dz(gp.axes[3] || 0);
    if (this.pad.btn.some((b) => b) || Math.abs(this.pad.lx) + Math.abs(this.pad.rx) > 0.2) this.lastDevice = 'pad';
  }
  move() {
    let x = 0, y = 0;
    if (this.down('forward')) y += 1; if (this.down('back')) y -= 1;
    if (this.down('right')) x += 1; if (this.down('left')) x -= 1;
    if (this.touch) { x += this.touch.move.x; y += this.touch.move.y; }
    if (this.pad.connected) { x += this.pad.lx; y -= this.pad.ly; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }
  endFrame() {
    this.edges.clear(); this.mdx = 0; this.mdy = 0; this.wheel = 0;
    if (this.touch) { this.touch.edge.clear(); this.touch.ldx = 0; this.touch.ldy = 0; }
  }
}

// ---------- Contrôles tactiles ----------
const BTNS = [
  { a: 'fire', label: '', cls: 'big fire', icon: '◎' },
  { a: 'fire', label: '', cls: 'fireL', icon: '◎', left: true },
  { a: 'ads', label: 'Viser', cls: 'ads', icon: '⌖' },
  { a: 'jump', label: 'Saut', cls: 'jump', icon: '⤒' },
  { a: 'crouch', label: 'Accr.', cls: 'crouch', icon: '⤓' },
  { a: 'reload', label: 'Rech.', cls: 'reload', icon: '↻' },
  { a: 'grapple', label: 'Ancre', cls: 'grapple', icon: '⚓' },
  { a: 'interact', label: 'Prendre', cls: 'interact', icon: '✋' },
  { a: 'pulse', label: 'Pulse', cls: 'pulse', icon: '◉' },
  { a: 'tray', label: 'Soins', cls: 'heal', icon: '✚' },
  { a: 'swap', label: 'Arme', cls: 'swap', icon: '⇄' },
  { a: 'ping', label: 'Ping', cls: 'ping', icon: '◆' },
  { a: 'map', label: 'Carte', cls: 'map', icon: '▦' },
  { a: 'pause', label: 'Menu', cls: 'pause', icon: '☰' },
];
export class TouchControls {
  constructor(root, settings) {
    this.settings = settings;
    this.state = {}; this.edge = new Set(); this.move = { x: 0, y: 0 }; this.ldx = 0; this.ldy = 0;
    this.el = document.createElement('div'); this.el.id = 'touch';
    this.el.innerHTML = `<div class="tzone tleft"></div><div class="tzone tright"></div><div class="stick"><div class="knob"></div></div>
      <div class="tray hidden"></div>` + BTNS.map((b, i) => `<div class="tbtn ${b.cls}" data-i="${i}"><span>${b.icon}</span>${b.label ? `<small>${b.label}</small>` : ''}</div>`).join('');
    root.appendChild(this.el);
    this.stick = this.el.querySelector('.stick'); this.knob = this.el.querySelector('.knob'); this.tray = this.el.querySelector('.tray');
    this.ptr = new Map();
    const left = this.el.querySelector('.tleft'), right = this.el.querySelector('.tright');
    left.addEventListener('pointerdown', (e) => this.stickStart(e));
    right.addEventListener('pointerdown', (e) => this.lookStart(e));
    this.el.querySelectorAll('.tbtn').forEach((b) => b.addEventListener('pointerdown', (e) => this.btnStart(e, BTNS[+b.dataset.i], b)));
    window.addEventListener('pointermove', (e) => this.pmove(e), { passive: false });
    window.addEventListener('pointerup', (e) => this.pend(e));
    window.addEventListener('pointercancel', (e) => this.pend(e));
    this.applyStyle();
  }
  applyStyle() {
    // Boutons proportionnels à la hauteur de l'écran (pleine taille à partir de ~520 px de haut)
    const fit = Math.max(0.62, Math.min(1, innerHeight / 520));
    this.el.style.setProperty('--tsize', (this.settings.buttonSize * fit).toFixed(3));
    this.el.style.setProperty('--topa', this.settings.touchOpacity);
    this.el.querySelector('.fireL').style.display = this.settings.leftFire ? '' : 'none';
  }
  setVisible(v) { this.el.style.display = v ? '' : 'none'; if (!v) this.reset(); }
  reset() { this.state = {}; this.move.x = 0; this.move.y = 0; this.ptr.clear(); this.stick.style.opacity = 0; }
  stickStart(e) {
    e.preventDefault();
    this.ptr.set(e.pointerId, { kind: 'stick', ox: e.clientX, oy: e.clientY });
    this.stick.style.left = e.clientX + 'px'; this.stick.style.top = e.clientY + 'px'; this.stick.style.opacity = 1;
    this.knob.style.transform = 'translate(-50%,-50%)';
  }
  lookStart(e) { e.preventDefault(); this.ptr.set(e.pointerId, { kind: 'look', x: e.clientX, y: e.clientY }); }
  btnStart(e, b, el) {
    e.preventDefault(); e.stopPropagation();
    if (b.a === 'tray') { this.tray.classList.toggle('hidden'); this.edge.add('tray'); return; }
    this.state[b.a] = true; this.edge.add(b.a); el.classList.add('on');
    this.ptr.set(e.pointerId, { kind: 'btn', a: b.a, el, x: e.clientX, y: e.clientY, look: b.a === 'fire' || b.a === 'ads' });
    if (navigator.vibrate && b.a !== 'fire') navigator.vibrate(8);
  }
  pmove(e) {
    const p = this.ptr.get(e.pointerId); if (!p) return;
    e.preventDefault();
    if (p.kind === 'stick') {
      const R = 60 * this.settings.buttonSize;
      let dx = e.clientX - p.ox, dy = e.clientY - p.oy; const l = Math.hypot(dx, dy);
      if (l > R) { // stick flottant : la base suit le doigt
        p.ox += dx * (1 - R / l); p.oy += dy * (1 - R / l); dx = e.clientX - p.ox; dy = e.clientY - p.oy;
        this.stick.style.left = p.ox + 'px'; this.stick.style.top = p.oy + 'px';
      }
      this.move.x = dx / R; this.move.y = -dy / R;
      this.state.sprint = Math.hypot(dx, dy) > R * 0.92 && -dy > R * 0.5;
      this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    } else if (p.kind === 'look' || (p.kind === 'btn' && p.look)) {
      this.ldx += e.clientX - p.x; this.ldy += e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    }
  }
  pend(e) {
    const p = this.ptr.get(e.pointerId); if (!p) return;
    this.ptr.delete(e.pointerId);
    if (p.kind === 'stick') { this.move.x = 0; this.move.y = 0; this.state.sprint = false; this.stick.style.opacity = 0; }
    if (p.kind === 'btn') {
      if (![...this.ptr.values()].some((q) => q.kind === 'btn' && q.a === p.a)) this.state[p.a] = false;
      p.el.classList.remove('on');
    }
  }
  setTray(html, onUse) {
    this.tray.innerHTML = html;
    this.tray.querySelectorAll('[data-use]').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onUse(b.dataset.use); this.tray.classList.add('hidden'); }));
  }
  showInteract(v) { this.el.querySelector('.interact').classList.toggle('show', !!v); }
}
