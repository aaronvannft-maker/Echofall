// Entrées : clavier/souris, manette, tactile
import { isTouch } from './settings.js';

// En mode Écho, les boutons tactiles / manette Saut et Accroupi servent à monter / descendre
const ALIAS = { echoUp: 'jump', echoDown: 'crouch' };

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
    const t = ALIAS[action] || action;
    if (this.touch && this.touch.state[t]) return true;
    if (this.pad.connected && this.padDown(t)) return true;
    return false;
  }
  hit(action) {
    if (this.edges.has(this.b(action))) return true;
    const t = ALIAS[action] || action;
    if (this.touch && this.touch.edge.has(t)) return true;
    if (this.pad.connected && this.padHit(t)) return true;
    return false;
  }
  // ---- manette (boutons configurables : settings.padBinds) ----
  padIdx(a) { const i = (this.settings.padBinds || {})[a]; return i == null ? -1 : i; }
  padDown(a) { const i = this.padIdx(a); return i >= 0 && !!this.pad.btn[i]; }
  padHit(a) { const i = this.padIdx(a); return i >= 0 && !!this.pad.btn[i] && !this.pad.prev[i]; }
  padPressed(i) { return !!this.pad.btn[i] && !this.pad.prev[i]; }
  getPad() {
    const list = navigator.getGamepads ? [...navigator.getGamepads()] : [];
    return list.find((g) => g && g.connected && g.mapping === 'standard') || list.find((g) => g && g.connected) || null;
  }
  // appelée une fois par image par la boucle principale (menus et partie)
  poll() {
    const gp = this.getPad();
    this.pad.connected = !!gp;
    if (!gp) { this.pad.btn = []; this.pad.prev = []; this.pad.lx = this.pad.ly = this.pad.rx = this.pad.ry = 0; return; }
    this.pad.id = gp.id; this.pad.gp = gp;
    this.pad.prev = this.pad.btn;
    this.pad.btn = gp.buttons.map((b) => b.pressed || b.value > 0.5);
    const D = Math.min(0.5, Math.max(0.02, this.settings.padDeadzone ?? 0.15));
    const dz = (v) => (Math.abs(v) < D ? 0 : (v - Math.sign(v) * D) / (1 - D));
    let lx = dz(gp.axes[0] || 0), ly = dz(gp.axes[1] || 0), rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0);
    if (this.settings.padSwapSticks) [lx, ly, rx, ry] = [rx, ry, lx, ly];
    Object.assign(this.pad, { lx, ly, rx, ry });
    if (this.pad.btn.some((b) => b) || Math.abs(lx) + Math.abs(rx) > 0.2) this.lastDevice = 'pad';
    if (this.padRebinding) { const i = this.pad.btn.findIndex((b, k) => b && !this.pad.prev[k]); if (i >= 0) { const f = this.padRebinding; this.padRebinding = null; f(i); } }
  }
  padKind() { const id = (this.pad.id || '').toLowerCase(); return /054c|sony|dualsense|dualshock|playstation/.test(id) ? 'ps' : /057e|nintendo|switch|pro controller/.test(id) ? 'nin' : 'xbox'; }
  padLabel(i) {
    if (i == null || i < 0) return '—';
    const X = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→', 'Guide'];
    const P = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', '↑', '↓', '←', '→', 'PS'];
    const N = ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'L3', 'R3', '↑', '↓', '←', '→', 'Home'];
    const t = { ps: P, nin: N }[this.padKind()] || X;
    return t[i] || 'B' + i;
  }
  rumble(strong = 0.5, weak = 0.5, ms = 120) {
    if (!this.settings.padVibration || !this.pad.gp) return;
    const v = this.pad.gp.vibrationActuator;
    try { if (v && v.playEffect) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {}); } catch (e) { /* ignore */ }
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
  { k: 'fire', a: 'fire', label: '', cls: 'big fire', icon: '◎', name: 'Tir' },
  { k: 'fireL', a: 'fire', label: '', cls: 'fireL', icon: '◎', left: true, name: 'Tir (gauche)' },
  { k: 'ads', a: 'ads', label: 'Viser', cls: 'ads', icon: '⌖' },
  { k: 'jump', a: 'jump', label: 'Saut', cls: 'jump', icon: '⤒' },
  { k: 'crouch', a: 'crouch', label: 'Accr.', cls: 'crouch', icon: '⤓', name: 'Accroupi' },
  { k: 'reload', a: 'reload', label: 'Rech.', cls: 'reload', icon: '↻', name: 'Recharger' },
  { k: 'grapple', a: 'grapple', label: 'Ancre', cls: 'grapple', icon: '⚓' },
  { k: 'interact', a: 'interact', label: 'Prendre', cls: 'interact', icon: '✋', must: true },
  { k: 'pulse', a: 'pulse', label: 'Pulse', cls: 'pulse', icon: '◉', name: 'Pulsation' },
  { k: 'heal', a: 'tray', label: 'Soins', cls: 'heal', icon: '✚' },
  { k: 'swap', a: 'swap', label: 'Arme', cls: 'swap', icon: '⇄', name: "Changer d'arme" },
  { k: 'ping', a: 'ping', label: 'Ping', cls: 'ping', icon: '◆' },
  { k: 'map', a: 'map', label: 'Carte', cls: 'map', icon: '▦' },
  { k: 'emote', a: 'emote', label: 'Émote', cls: 'emote', icon: '☺', name: 'Émotes' },
  { k: 'pause', a: 'pause', label: 'Menu', cls: 'pause', icon: '☰', must: true },
];
export const TOUCH_BUTTONS = BTNS;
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
    this.el.querySelectorAll('.tbtn').forEach((b) => b.addEventListener('pointerdown', (e) => (this.editing ? this.editStart(e, BTNS[+b.dataset.i], b) : this.btnStart(e, BTNS[+b.dataset.i], b))));
    window.addEventListener('pointermove', (e) => this.pmove(e), { passive: false });
    window.addEventListener('pointerup', (e) => this.pend(e));
    window.addEventListener('pointercancel', (e) => this.pend(e));
    this.applyStyle();
  }
  applyStyle() {
    // Boutons proportionnels à la hauteur de l'écran (pleine taille à partir de ~520 px de haut)
    const fit = Math.max(0.62, Math.min(1, innerHeight / 520));
    this.tsize = this.settings.buttonSize * fit;
    this.el.style.setProperty('--tsize', this.tsize.toFixed(3));
    this.el.style.setProperty('--topa', this.settings.touchOpacity);
    this.applyLayout();
  }
  // Disposition perso (Paramètres > Tactile > Modifier la disposition)
  applyLayout() {
    const L = this.settings.touchLayout || {};
    this.el.querySelectorAll('.tbtn').forEach((el) => {
      const b = BTNS[+el.dataset.i], c = L[b.k] || {};
      const custom = c.x != null;
      el.classList.toggle('custom', custom);
      el.style.left = custom ? (c.x * 100).toFixed(2) + '%' : '';
      el.style.top = custom ? (c.y * 100).toFixed(2) + '%' : '';
      el.style.right = custom ? 'auto' : ''; el.style.bottom = custom ? 'auto' : '';
      el.style.setProperty('--tsize', c.s ? (this.tsize * c.s).toFixed(3) : '');
      if (!c.s) el.style.removeProperty('--tsize');
      const hidden = b.k === 'fireL' ? !this.settings.leftFire : !!c.hide;
      el.classList.toggle('hid', hidden);
    });
  }
  // ---- Éditeur ----
  edit(onDone) {
    this.editing = true; this.reset(); this.sel = null; this.onEditDone = onDone;
    this.el.classList.add('editing'); this.el.style.display = '';
    const bar = document.createElement('div'); bar.className = 'te-bar';
    bar.innerHTML = `<b>Disposition des boutons</b><small class="te-name">Glisse un bouton pour le déplacer · touche-le pour le choisir</small>
      <div class="te-tools"><button class="btn small" data-te="minus" disabled>Taille −</button><button class="btn small" data-te="plus" disabled>Taille +</button><button class="btn small pink" data-te="hide" disabled>Masquer</button><button class="btn small danger" data-te="reset">Tout réinitialiser</button><button class="btn small" data-te="move" title="Déplacer cette barre">⇅</button><button class="btn small green" data-te="done">Terminé</button></div>`;
    this.el.appendChild(bar); this.teBar = bar;
    bar.addEventListener('pointerdown', (e) => e.stopPropagation());
    bar.querySelectorAll('[data-te]').forEach((x) => x.addEventListener('click', () => this.editAct(x.dataset.te)));
  }
  editLayout(k) { const L = this.settings.touchLayout || (this.settings.touchLayout = {}); return L[k] || (L[k] = {}); }
  editSelect(i) {
    this.sel = i;
    this.el.querySelectorAll('.tbtn').forEach((el) => el.classList.toggle('sel', +el.dataset.i === i));
    const b = BTNS[i], bar = this.teBar, c = (this.settings.touchLayout || {})[b.k] || {};
    const hidden = this.el.querySelector(`.tbtn[data-i="${i}"]`).classList.contains('hid');
    bar.querySelector('.te-name').textContent = `${b.name || b.label} · taille ×${(c.s || 1).toFixed(2)}${b.must && !hidden ? ' · indispensable' : ''}`;
    bar.querySelectorAll('[data-te=minus],[data-te=plus]').forEach((x) => { x.disabled = false; });
    const h = bar.querySelector('[data-te=hide]'); h.disabled = !!b.must && !hidden; h.textContent = hidden ? 'Afficher' : 'Masquer';
  }
  editAct(act) {
    const i = this.sel, b = i != null ? BTNS[i] : null;
    if (act === 'done') { this.editing = false; this.el.classList.remove('editing'); this.teBar.remove(); this.el.querySelectorAll('.tbtn.sel').forEach((e) => e.classList.remove('sel')); if (this.onEditDone) this.onEditDone(); return; }
    if (act === 'move') { this.teBar.classList.toggle('low'); return; }
    if (act === 'reset') { this.settings.touchLayout = {}; this.sel = null; this.applyLayout(); this.onChange && this.onChange(); this.el.querySelectorAll('.tbtn.sel').forEach((e) => e.classList.remove('sel')); return; }
    if (!b) return;
    const c = this.editLayout(b.k);
    if (act === 'plus') c.s = Math.min(2, +((c.s || 1) + 0.1).toFixed(2));
    if (act === 'minus') c.s = Math.max(0.5, +((c.s || 1) - 0.1).toFixed(2));
    if (act === 'hide') {
      const show = this.el.querySelector(`.tbtn[data-i="${i}"]`).classList.contains('hid');
      if (b.k === 'fireL') this.settings.leftFire = show; else c.hide = !show;
    }
    this.applyLayout(); this.editSelect(i); this.onChange && this.onChange();
  }
  editStart(e, b, el) {
    e.preventDefault(); e.stopPropagation();
    const i = +el.dataset.i; this.editSelect(i);
    const r = el.getBoundingClientRect();
    this.ptr.set(e.pointerId, { kind: 'drag', el, b, dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2), sx: e.clientX, sy: e.clientY, moved: false });
  }
  setVisible(v) { this.el.style.display = v ? '' : 'none'; if (!v) this.reset(); }
  reset() { this.state = {}; this.move.x = 0; this.move.y = 0; this.ptr.clear(); this.stick.style.opacity = 0; }
  stickStart(e) {
    e.preventDefault();
    if (this.editing) { this.deselect(); return; }
    this.ptr.set(e.pointerId, { kind: 'stick', ox: e.clientX, oy: e.clientY });
    this.stick.style.left = e.clientX + 'px'; this.stick.style.top = e.clientY + 'px'; this.stick.style.opacity = 1;
    this.knob.style.transform = 'translate(-50%,-50%)';
  }
  deselect() {
    this.sel = null; this.el.querySelectorAll('.tbtn.sel').forEach((x) => x.classList.remove('sel'));
    if (this.teBar) { this.teBar.querySelector('.te-name').textContent = 'Glisse un bouton pour le déplacer · touche-le pour le choisir'; this.teBar.querySelectorAll('[data-te=minus],[data-te=plus],[data-te=hide]').forEach((x) => { x.disabled = true; }); }
  }
  lookStart(e) { e.preventDefault(); if (this.editing) { this.deselect(); return; } this.ptr.set(e.pointerId, { kind: 'look', x: e.clientX, y: e.clientY }); }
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
    if (p.kind === 'drag') {
      if (!p.moved && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 6) return;
      p.moved = true;
      const W = innerWidth, H = innerHeight, half = p.el.offsetWidth / 2;
      const x = Math.min(W - half, Math.max(half, e.clientX - p.dx)), y = Math.min(H - half, Math.max(half, e.clientY - p.dy));
      const c = this.editLayout(p.b.k); c.x = +(x / W).toFixed(4); c.y = +(y / H).toFixed(4);
      this.applyLayout();
      return;
    }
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
    if (p.kind === 'drag') { if (p.moved && this.onChange) this.onChange(); return; }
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
