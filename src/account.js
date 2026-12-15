// Compte en ligne (pseudo + mot de passe) : la progression est copiée sur le serveur et suit le joueur d'un appareil à l'autre.
// Sans compte, tout reste sauvegardé localement comme avant.
import { Progress } from './progress.js';

const KEY = 'echofall.account.v1';
const API = '/api/account';
const OFF_MSG = "Les comptes ne sont pas encore activés sur ce serveur. Ta progression reste sauvegardée sur cet appareil.";
const xpOf = (p) => (p && Number.isFinite(+p.xp) ? +p.xp : -1);

export class Account {
  constructor(app) {
    this.app = app;
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { s = {}; }
    this.token = typeof s.token === 'string' ? s.token : '';
    this.name = typeof s.name === 'string' ? s.name : '';
    this.owner = typeof s.owner === 'string' ? s.owner : ''; // compte auquel appartient la progression locale ('' = invité)
    this.rev = s.rev | 0; this.savedAt = +s.savedAt || 0;
    this.state = this.token ? 'sync' : 'out'; // out | sync | saving | saved | error | expired | off
    this.msg = ''; this.off = false; this.busy = null; this.again = false; this.timer = 0; this.lastJ = ''; this.applying = false;
    this.gen = 0; // change à chaque connexion / déconnexion : les réponses d'une ancienne session sont ignorées
    app.progress.onSave = () => this.schedule();
    addEventListener('pagehide', () => this.flush(true));
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.flush(true); });
    if (this.token) this.sync();
  }
  get logged() { return !!this.token; }
  persist() {
    try { localStorage.setItem(KEY, JSON.stringify({ token: this.token, name: this.name, owner: this.owner, rev: this.rev, savedAt: this.savedAt })); } catch (e) { /* ignore */ }
  }
  setState(state, msg = '') { this.state = state; this.msg = msg; if (this.app.ui && this.app.ui.accountChanged) this.app.ui.accountChanged(); }

  async call(op, extra = {}, keepalive = false) {
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, ...extra }), keepalive, cache: 'no-store' });
      let j = null;
      try { j = await r.json(); } catch (e) { j = null; }
      if (!j || typeof j !== 'object') return r.status === 404 ? { status: 503, off: true, error: OFF_MSG } : { status: r.status || 502, error: 'Réponse invalide du serveur de comptes.' };
      if (j.off) j.error = OFF_MSG;
      return { status: r.status, ...j };
    } catch (e) { return { status: 0, error: 'Pas de connexion au serveur. Vérifie ton internet.' }; }
  }
  // Les comptes sont-ils disponibles ? (null = on ne sait pas encore)
  async check() {
    if (this.off || this.checked) return !this.off;
    const r = await this.call('status');
    if (r.status === 200) this.checked = true;
    else if (r.off) { this.off = true; this.setState(this.logged ? 'off' : 'out', OFF_MSG); }
    return !this.off;
  }

  snapshot() {
    const s = this.app.settings;
    return { v: 1, progress: this.app.progress.p, look: { name: s.name, color: s.color | 0, skin: s.skin | 0, glider: s.glider | 0, gloves: s.gloves | 0 } };
  }
  // Remplace la progression locale par celle du compte
  apply(data) {
    const s = this.app.settings, L = (data && data.look) || {};
    this.applying = true;
    try {
      this.app.progress.load((data && data.progress) || {});
      for (const k of ['color', 'skin', 'glider', 'gloves']) if (Number.isInteger(L[k]) && L[k] >= 0) s[k] = L[k];
      s.name = (typeof L.name === 'string' && L.name.trim() ? L.name.trim() : this.name || s.name).slice(0, 16);
      this.app.profileChanged();
    } finally { this.applying = false; }
    this.lastJ = JSON.stringify(this.snapshot());
  }

  // Sauvegarde différée (regroupe les changements rapprochés)
  schedule(ms = 2500) {
    if (!this.token || this.applying || this.off) return;
    clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), ms);
  }
  async flush(leaving = false, force = false) {
    clearTimeout(this.timer); this.timer = 0;
    if (!this.token || this.off || this.applying) return;
    const snap = this.snapshot(), j = JSON.stringify(snap);
    if (j === this.lastJ && !force) return;
    if (this.busy) { this.again = true; return this.busy; }
    const gen = this.gen;
    this.setState('saving');
    this.busy = this.call('save', { token: this.token, rev: this.rev, data: snap, force }, leaving && j.length < 60000);
    const r = await this.busy;
    this.busy = null;
    if (gen !== this.gen) return; // déconnecté entre-temps
    if (r.status === 200) { this.rev = r.rev | 0; this.savedAt = +r.savedAt || Date.now(); this.lastJ = j; this.persist(); this.setState('saved'); }
    else if (r.conflict) await this.resolve(r, snap);
    else if (r.expired) this.expire();
    else if (r.off) { this.off = true; this.setState('off', OFF_MSG); }
    else { this.setState('error', r.error || 'Sauvegarde impossible pour le moment.'); if (!leaving) this.schedule(30000); }
    if (this.again) { this.again = false; this.schedule(500); }
  }
  // Deux copies différentes (autre appareil) : on garde la plus avancée
  async resolve(r, mine) {
    this.rev = r.rev | 0; this.savedAt = +r.savedAt || 0;
    if (xpOf(mine.progress) > xpOf(r.data && r.data.progress)) { await this.flush(false, true); return; }
    this.apply(r.data); this.persist();
    this.setState('saved', 'Progression récupérée depuis ton autre appareil.');
  }
  // Au lancement : récupère la copie du serveur si elle est plus récente
  async sync() {
    this.setState('sync');
    const gen = this.gen, r = await this.call('load', { token: this.token });
    if (gen !== this.gen) return;
    if (r.status === 200) {
      this.name = r.name || this.name;
      if ((r.rev | 0) !== this.rev && r.data) await this.resolve(r, this.snapshot());
      else { this.rev = r.rev | 0; this.savedAt = +r.savedAt || this.savedAt; this.lastJ = r.data ? JSON.stringify(r.data) : ''; this.persist(); this.setState('saved'); this.flush(); }
    } else if (r.expired) this.expire();
    else if (r.off) { this.off = true; this.setState('off', OFF_MSG); }
    else this.setState('error', r.error);
  }
  expire() {
    // la progression locale reste celle du compte : elle sera reprise à la reconnexion
    this.gen++; this.token = ''; this.persist();
    this.setState('expired', 'Session expirée : reconnecte-toi pour continuer à sauvegarder en ligne.');
  }

  // ---------- Actions de l'écran Compte ----------
  async register(name, pass) {
    const guest = !this.owner || this.owner === name.toLowerCase();
    this.app.settings.name = name.slice(0, 16);
    const r = await this.call('register', { name, pass, data: guest ? this.snapshot() : null });
    if (r.status !== 200) return r.error || 'Création impossible.';
    this.gen++; this.token = r.token; this.name = r.name; this.owner = r.name.toLowerCase(); this.rev = r.rev | 0; this.savedAt = +r.savedAt || 0;
    if (guest) { this.lastJ = JSON.stringify(r.data); this.app.profileChanged(); } // la progression d'invité devient celle du compte
    else { this.apply(null); this.lastJ = ''; } // progression d'un autre compte sur cet appareil : on repart de zéro
    this.persist();
    if (!guest) await this.flush();
    this.setState('saved', 'Compte créé ! Ta progression est sauvegardée en ligne.');
    return '';
  }
  async login(name, pass) {
    const r = await this.call('login', { name, pass });
    if (r.status !== 200) return r.error || 'Connexion impossible.';
    const lname = r.name.toLowerCase(), mine = this.snapshot();
    this.gen++; this.token = r.token; this.name = r.name; this.rev = r.rev | 0; this.savedAt = +r.savedAt || 0;
    let msg = 'Connecté ! Progression récupérée.';
    if (!r.data && !this.owner) { this.owner = lname; this.lastJ = ''; this.persist(); await this.flush(false, true); msg = 'Connecté ! Ta progression est maintenant sauvegardée en ligne.'; }
    else if (r.data && this.owner === lname && xpOf(mine.progress) > xpOf(r.data.progress)) { this.persist(); await this.flush(false, true); msg = 'Connecté ! Ta progression la plus récente a été envoyée.'; }
    else {
      if (!this.owner) Progress.stash(this.app.progress.p); // on garde la progression d'invité pour la déconnexion
      this.owner = lname; this.apply(r.data);
    }
    this.persist(); this.setState('saved', msg);
    return '';
  }
  async logout() {
    await this.flush();
    if (this.token) this.call('logout', { token: this.token });
    if (this.busy) await this.busy;
    const was = this.name;
    this.gen++; clearTimeout(this.timer); this.token = ''; this.owner = ''; this.rev = 0; this.savedAt = 0; this.lastJ = '';
    this.apply({ progress: Progress.unstash() || {} }); // retour à la progression d'invité de cet appareil
    this.name = ''; this.persist();
    this.setState('out', `Déconnecté. Ta progression reste en sécurité sur le compte « ${was} ».`);
  }
}
