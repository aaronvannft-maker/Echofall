// Navigation des menus à la manette : croix / stick gauche pour se déplacer, A valider, B retour,
// LB / RB changer d'onglet, Start reprendre la partie. Le bouton choisi est entouré en doré.
const SEL = 'button:not([disabled]), input, select, .lk-card, [data-act]';

export class PadNav {
  constructor(app) { this.app = app; this.cur = null; this.hold = { dir: null, t: 0 }; }
  root() {
    const ui = this.app.ui;
    if (this.app.input.touch && this.app.input.touch.editing) return null;
    if (ui.ov && ui.ov.classList.contains('on')) return ui.ov;
    if (ui.invOpen) return ui.inv;
    if (ui.mapOpen) return ui.big;
    if (ui.menus.classList.contains('on') && ui.current) return document.getElementById('scr-' + ui.current);
    return null;
  }
  visible(el) {
    if (!el.isConnected || el.closest('.hidden')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden';
  }
  items(root) { return [...root.querySelectorAll(SEL)].filter((e) => this.visible(e)); }
  setFocus(el) {
    if (this.cur && this.cur !== el) this.cur.classList.remove('pad-focus');
    this.cur = el;
    if (el) { el.classList.add('pad-focus'); try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ } el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  move(root, dx, dy) {
    const list = this.items(root); if (!list.length) return;
    if (!this.cur || !list.includes(this.cur)) { this.setFocus(this.pickDefault(list)); return; }
    const a = this.cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bs = Infinity;
    for (const e of list) {
      if (e === this.cur) continue;
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - ax, y = r.top + r.height / 2 - ay;
      const along = x * dx + y * dy, across = Math.abs(x * dy - y * dx);
      if (along <= 4) continue;
      const sc = along + across * 2.2;
      if (sc < bs) { bs = sc; best = e; }
    }
    if (best) { this.setFocus(best); this.app.ui.click && this.app.ui.click(); }
  }
  pickDefault(list) { return list.find((e) => e.matches('.btn.primary, .btn.big, #btn-ready')) || list[0]; }
  back(root) {
    const ui = this.app.ui, app = this.app;
    if (ui.mapOpen) { ui.toggleMap(app.game); return; }
    if (ui.invOpen) { ui.toggleInv(app.game); return; }
    if (ui.current === 'pause') { if (app.pausedBefore) app.resume(); return; }
    const b = root.querySelector('.x-close, [data-act=back], [data-act=leave]');
    if (b && this.visible(b)) b.click();
  }
  tab(root, d) {
    const tabs = root.querySelector('.tabs'); if (!tabs) return;
    const bs = [...tabs.querySelectorAll('button')], i = bs.findIndex((b) => b.classList.contains('on'));
    const n = bs[(i + d + bs.length) % bs.length]; if (n) { n.click(); this.cur = null; }
  }
  update(dt) {
    const I = this.app.input, p = I.pad;
    const root = p.connected && !I.padRebinding ? this.root() : null;
    if (!root) { if (this.cur) { this.cur.classList.remove('pad-focus'); this.cur = null; } return; }
    // en partie (hors pause) seule la carte / l'inventaire se pilotent ici
    if (this.cur && !root.contains(this.cur)) this.setFocus(null);
    let dir = null;
    if (p.btn[12] || p.ly < -0.6) dir = 'u'; else if (p.btn[13] || p.ly > 0.6) dir = 'd'; else if (p.btn[14] || p.lx < -0.6) dir = 'l'; else if (p.btn[15] || p.lx > 0.6) dir = 'r';
    if (dir) {
      const first = this.hold.dir !== dir; this.hold.t = first ? 0.38 : this.hold.t - dt; this.hold.dir = dir;
      if (first || this.hold.t <= 0) {
        if (!first) this.hold.t = 0.11;
        const el = this.cur;
        if (el && el.matches('input[type=range]') && (dir === 'l' || dir === 'r')) {
          const st = +el.step || 0.05; el.value = (+el.value + (dir === 'r' ? st : -st)).toFixed(3); el.dispatchEvent(new Event('input', { bubbles: true }));
        } else this.move(root, dir === 'l' ? -1 : dir === 'r' ? 1 : 0, dir === 'u' ? -1 : dir === 'd' ? 1 : 0);
      }
    } else this.hold.dir = null;
    if (!this.cur && (I.padPressed(0) || dir)) { const l = this.items(root); if (l.length) this.setFocus(this.pickDefault(l)); return; }
    if (I.padPressed(0) && this.cur) { const el = this.cur; if (el.matches('.toggle, button, .lk-card, [data-act]')) el.click(); else if (el.matches('input[type=text]')) el.focus(); }
    if (I.padPressed(1)) this.back(root);
    if (I.padPressed(4)) this.tab(root, -1);
    if (I.padPressed(5)) this.tab(root, 1);
    if (I.padPressed(9) && this.app.ui.current === 'pause' && this.app.pausedBefore) this.app.resume();
  }
}
