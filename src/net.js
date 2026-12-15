// Réseau : PeerJS (WebRTC P2P, hébergement statique compatible Vercel), boucle locale, BroadcastChannel (tests)
import Peer from 'peerjs';
import { NET_PREFIX } from './config.js';

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function makeRoomCode() { let s = ''; for (let i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return s; }

// Serveurs ICE : STUN (connexion directe) + relais TURN quand la connexion directe est impossible
// (réseaux différents, 4G, box restrictives). Le relais public de PeerJS est toujours inclus ; un relais
// dédié (Cloudflare, Metered…) peut être fourni par la fonction /api/ice (voir README) ou dans les paramètres.
const PEERJS_TURN = { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478', 'turn:eu-0.turn.peerjs.com:3478?transport=tcp'], username: 'peerjs', credential: 'peerjsp' };
let extraIce = null, icePending = null;
// Relais dédiés fournis par /api/ice. Chargés une fois au démarrage ; en cas d'échec (serveur lent à se réveiller,
// réseau coupé) on réessaiera à la prochaine connexion au lieu de rester sans relais toute la session.
export function loadIce() {
  if (extraIce) return Promise.resolve(extraIce);
  if (icePending) return icePending;
  icePending = (async () => {
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 4000);
      const r = await fetch('/api/ice', { cache: 'no-store', signal: ctl.signal }); clearTimeout(to);
      if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) { extraIce = []; return extraIce; } // pas de relais configuré
      const j = await r.json();
      extraIce = Array.isArray(j.iceServers) ? j.iceServers.filter((x) => x && x.urls) : [];
      return extraIce;
    } catch (e) { return []; } // échec passager : relais PeerJS seulement, nouvel essai la prochaine fois
    finally { icePending = null; }
  })();
  return icePending;
}
export function iceConfig(settings) {
  const ice = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, ...(extraIce || []), PEERJS_TURN];
  if (settings && settings.turnUrl) ice.push({ urls: settings.turnUrl, username: settings.turnUser || undefined, credential: settings.turnPass || undefined });
  return { iceServers: ice };
}

// Options PeerJS. ?peer=hote:port permet d'utiliser son propre serveur de mise en relation (PeerServer).
function peerOpts(settings) {
  const o = { config: iceConfig(settings), debug: 0 };
  const q = new URLSearchParams(location.search).get('peer');
  if (q) {
    const [hp, ...path] = q.split('/'); const [host, port] = hp.split(':');
    const local = host === 'localhost' || host === '127.0.0.1';
    Object.assign(o, { host, port: +port || (local ? 9000 : 443), path: '/' + path.join('/'), secure: !local });
  }
  return o;
}

// PeerJS (canal JSON) refuse tout message de plus de ~16 Ko : le message de début de partie
// (liste de tout le butin) en fait ~30. Les gros messages sont donc découpés en morceaux puis recollés.
const CHUNK = 6000; // caractères : même échappés, chaque morceau reste sous la limite
let chunkSeq = 0;
function sendChunked(conn, m) {
  const s = JSON.stringify(m);
  if (s.length <= CHUNK) { conn.send(m); return; }
  const id = ++chunkSeq, n = Math.ceil(s.length / CHUNK);
  for (let i = 0; i < n; i++) conn.send({ t: '#', id, i, n, d: s.slice(i * CHUNK, (i + 1) * CHUNK) });
}
class Reassembler {
  constructor() { this.parts = new Map(); }
  // Renvoie le message complet, ou null tant qu'il manque des morceaux
  push(d) {
    if (!d || d.t !== '#') return d;
    let p = this.parts.get(d.id);
    if (!p) { p = { n: d.n, got: 0, a: new Array(d.n) }; this.parts.set(d.id, p); }
    if (p.a[d.i] == null) { p.a[d.i] = d.d; p.got++; }
    if (p.got < p.n) return null;
    this.parts.delete(d.id);
    try { return JSON.parse(p.a.join('')); } catch (e) { console.warn('Message réseau illisible', e); return null; }
  }
}

// Client local de l'hôte : parle directement au serveur dans la même page
export class LoopbackNet {
  constructor(server) {
    this.server = server; this.onMessage = null; this.onClose = null;
    this.cid = server.addClient((m) => { const c = JSON.parse(JSON.stringify(m)); queueMicrotask(() => this.onMessage && this.onMessage(c)); });
  }
  send(m) { const c = JSON.parse(JSON.stringify(m)); queueMicrotask(() => this.server.onMessage(this.cid, c)); }
  close() { this.server.removeClient(this.cid); }
}

// Erreurs PeerJS qui signifient « liaison avec le serveur de mise en relation perdue »
const SIGNAL_ERR = new Set(['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// L'hôte accepte des connexions PeerJS et les relie au serveur.
// Il garde son code enregistré auprès du serveur de mise en relation : sur téléphone, envoyer le code
// par message met le jeu en arrière-plan et coupe souvent cette liaison ; on la rétablit dès que possible.
export class PeerHost {
  constructor(server, code, settings) {
    this.server = server; this.code = code; this.settings = settings; this.conns = new Set();
    this.onStatus = null; this.status = 'connecting'; this.fails = 0; this.nextTry = 0; this.hiddenAt = 0;
  }
  setStatus(s) { if (this.status !== s) { this.status = s; if (this.onStatus) this.onStatus(s); } }
  async start() {
    await loadIce();
    await new Promise((resolve, reject) => {
      const to = setTimeout(() => { done(new Error('Délai dépassé : serveur de mise en relation injoignable.')); }, 12000);
      const done = (e) => { clearTimeout(to); if (e) { try { this.peer && this.peer.destroy(); } catch (er) { /* ignore */ } reject(e); } else resolve(); };
      this.makePeer(done);
    });
    this.watch = setInterval(() => this.keepAlive(), 3000);
    this.wake = () => {
      if (document.hidden) { this.hiddenAt = Date.now(); return; }
      // au retour d'un long passage en arrière-plan, la liaison peut être morte sans que le navigateur le sache
      const long = this.hiddenAt && Date.now() - this.hiddenAt > 6000; this.hiddenAt = 0;
      this.keepAlive(true, long);
    };
    document.addEventListener('visibilitychange', this.wake);
    for (const ev of ['online', 'pageshow', 'focus']) window.addEventListener(ev, this.wake);
  }
  // first : rappel du premier enregistrement (erreur ou rien)
  makePeer(first) {
    const peer = new Peer(NET_PREFIX + this.code, peerOpts(this.settings));
    this.peer = peer;
    peer.on('open', () => { this.fails = 0; this.setStatus('online'); if (first) { const f = first; first = null; f(); } });
    peer.on('error', (e) => {
      const t = e && e.type;
      if (first) { const f = first; first = null; f(e); return; }
      if (t === 'peer-unavailable') return;
      console.warn('Salon en ligne :', t, e && e.message);
      if (!this.released && !peer.open) { this.setStatus('reconnecting'); this.nextTry = Math.min(this.nextTry, Date.now() + 1500); }
    });
    peer.on('disconnected', () => { if (!this.released && !first) { this.setStatus('reconnecting'); setTimeout(() => this.keepAlive(), 800); } });
    peer.on('connection', (conn) => this.accept(conn));
  }
  // Rétablit l'enregistrement du code si besoin (avec un délai croissant entre les essais)
  keepAlive(now, force) {
    const p = this.peer;
    if (this.released || this.closed || !p) return;
    if (p.open && !force) { this.setStatus('online'); return; }
    if (!now && Date.now() < this.nextTry) return;
    this.fails++; this.nextTry = Date.now() + Math.min(15000, 1000 * 2 ** Math.min(this.fails, 4));
    this.setStatus('reconnecting');
    try {
      if (p.destroyed) this.makePeer();
      else if (p.open && force) { p.disconnect(); p.reconnect(); } // les joueurs déjà connectés restent connectés
      else if (p.disconnected) p.reconnect();
      // sinon : première connexion encore en cours
    } catch (e) { try { p.destroy(); } catch (er) { /* ignore */ } this.makePeer(); }
  }
  accept(conn) {
    let cid = null;
    const rx = new Reassembler();
    conn.on('open', () => {
      this.conns.add(conn);
      cid = this.server.addClient((m) => { if (conn.open) sendChunked(conn, m); });
    });
    conn.on('data', (d) => { const m = rx.push(d); if (m && cid != null) this.server.onMessage(cid, m); });
    const bye = () => { if (cid != null) { this.server.removeClient(cid); cid = null; } this.conns.delete(conn); };
    conn.on('close', bye);
    // Une erreur d'envoi ne doit pas éjecter le joueur ; seule une connexion réellement fermée le fait.
    conn.on('error', (e) => { console.warn('Connexion joueur :', e && (e.type || e.message)); if (!conn.open) bye(); });
  }
  stopWatch() {
    clearInterval(this.watch); this.watch = null;
    if (this.wake) { document.removeEventListener('visibilitychange', this.wake); for (const ev of ['online', 'pageshow', 'focus']) window.removeEventListener(ev, this.wake); this.wake = null; }
  }
  close() {
    this.closed = true; this.stopWatch();
    for (const c of this.conns) try { c.close(); } catch (e) { /* ignore */ }
    try { this.peer && this.peer.destroy(); } catch (e) { /* ignore */ }
  }
  // libère l'identifiant public (plus personne ne peut entrer) en gardant les joueurs déjà connectés
  release() { this.released = true; this.stopWatch(); try { this.peer && !this.peer.disconnected && this.peer.disconnect(); } catch (e) { /* ignore */ } }
}

// Matchmaking : interroge en parallèle des emplacements publics (« MM<taille><n> »).
// Pour chacun : 'free' (personne), 'open' (un salon classé y cherche des joueurs) ou 'busy'.
export async function probeRooms(codes, size, settings, timeout = 9000) {
  await loadIce();
  return new Promise((resolve) => {
    const res = {}, conns = [];
    let peer = null, finished = false;
    const finish = () => {
      if (finished) return; finished = true; clearTimeout(to);
      for (const c of conns) try { c.close(); } catch (e) { /* ignore */ }
      try { peer && peer.destroy(); } catch (e) { /* ignore */ }
      for (const c of codes) if (!res[c]) res[c] = 'busy';
      resolve(res);
    };
    const set = (c, v) => { if (!res[c]) res[c] = v; if (codes.every((x) => res[x])) finish(); };
    // le serveur met ~5 s à signaler un emplacement libre : le délai ne court qu'une fois connecté
    let to = setTimeout(finish, 12000);
    try { peer = new Peer(undefined, peerOpts(settings)); } catch (e) { finish(); return; }
    peer.on('error', (e) => {
      if (e && e.type === 'peer-unavailable') { const c = codes.find((x) => String(e.message || '').includes(NET_PREFIX + x)); if (c) set(c, 'free'); }
      else if (!peer.open) finish();
    });
    peer.on('open', () => {
      clearTimeout(to); to = setTimeout(finish, timeout);
      for (const code of codes) {
        const conn = peer.connect(NET_PREFIX + code, { reliable: true, serialization: 'json' });
        conns.push(conn);
        const rx = new Reassembler();
        conn.on('open', () => conn.send({ t: 'probe', size }));
        conn.on('data', (d) => { const m = rx.push(d); if (m && m.t === 'probe') { if (Number.isFinite(m.elo)) (res._elo || (res._elo = {}))[code] = m.elo; set(code, m.ok ? 'open' : 'busy'); } });
        conn.on('error', () => set(code, 'busy'));
      }
    });
  });
}

// Le joueur qui rejoint : enregistrement auprès du serveur de mise en relation, puis plusieurs essais
// de connexion à l'hôte (il peut être en arrière-plan ou en train de se reconnecter), avec un relais si besoin.
export class PeerClient {
  constructor(settings) { this.settings = settings; this.onMessage = null; this.onClose = null; this.onStatus = null; }
  say(t) { if (this.onStatus) this.onStatus(t); }
  async connect(code) {
    code = code.toUpperCase();
    await loadIce();
    this.say(`Recherche du salon ${code}…`);
    await this.openPeer();
    const deadline = Date.now() + 50000;
    let answered = false, unavailable = 0, attempt = 0;
    while (!this.closed) {
      attempt++;
      if (attempt > 1) this.say(answered ? `Salon trouvé, connexion par relais… (essai ${attempt})` : unavailable ? `Salon pas encore visible, nouvel essai… (essai ${attempt})` : `L'hôte ne répond pas encore… (essai ${attempt})`);
      const r = await this.tryConn(code);
      if (r.ok) return this.use(r.conn);
      if (r.answered) answered = true;
      if (r.unavailable && ++unavailable >= 3) throw new Error("Salon introuvable. Vérifie le code, et que l'hôte a toujours ECHOFALL ouvert.");
      if (Date.now() > deadline) break;
      if (r.peerDown) await this.openPeer();
      else if (r.unavailable) await sleep(1500 + 1500 * unavailable); // l'hôte revient peut-être (téléphone en arrière-plan)
    }
    if (this.closed) throw new Error('Connexion annulée.');
    throw new Error(answered
      ? "Salon trouvé, mais vos réseaux bloquent la connexion (4G, box ou Wi-Fi restrictif). Essayez sur le même Wi-Fi, ou réessayez dans un instant."
      : "L'hôte ne répond pas. Il doit garder ECHOFALL ouvert à l'écran (pas en arrière-plan) pendant que tu rejoins, puis réessaie.");
  }
  // Enregistre (ou ré-enregistre) ce joueur auprès du serveur de mise en relation : 2 essais
  async openPeer() {
    for (let i = 0; i < 2; i++) {
      try { this.peer && this.peer.destroy(); } catch (e) { /* ignore */ }
      const peer = new Peer(undefined, peerOpts(this.settings));
      this.peer = peer;
      const ok = await new Promise((resolve) => {
        const to = setTimeout(() => resolve(false), 12000);
        peer.on('open', () => { clearTimeout(to); resolve(true); });
        peer.on('error', (e) => { if (!peer.open && e && e.type !== 'peer-unavailable') { clearTimeout(to); resolve(false); } });
      });
      if (ok) return;
      if (this.closed) break;
      this.say('Serveur de mise en relation lent, nouvel essai…');
    }
    throw new Error('Serveur de mise en relation injoignable. Vérifie ta connexion internet, puis réessaie.');
  }
  // Un essai de connexion : 9 s pour que l'hôte réponde, puis 20 s pour établir le lien (direct ou relais)
  tryConn(code) {
    return new Promise((resolve) => {
      const peer = this.peer;
      if (!peer || !peer.open) { resolve({ peerDown: true }); return; }
      let done = false, answered = false, to = 0, iv = 0, conn = null;
      const end = (r) => {
        if (done) return; done = true;
        clearTimeout(to); clearInterval(iv); peer.off('error', onErr);
        if (!r.ok) { try { conn && conn.close(); } catch (e) { /* ignore */ } }
        resolve({ ...r, answered: answered || !!r.answered });
      };
      const onErr = (e) => {
        const t = e && e.type;
        if (t === 'peer-unavailable') end({ unavailable: true });
        else if (SIGNAL_ERR.has(t) && !answered) end({ peerDown: true });
      };
      peer.on('error', onErr);
      conn = peer.connect(NET_PREFIX + code, { reliable: true, serialization: 'json' });
      if (!conn) { end({ peerDown: true }); return; }
      to = setTimeout(() => end({}), 9000);
      // l'hôte a répondu : la négociation est en cours, on lui laisse le temps (passage par un relais)
      iv = setInterval(() => {
        const pc = conn.peerConnection;
        if (!answered && pc && pc.remoteDescription) { answered = true; clearTimeout(to); to = setTimeout(() => end({}), 20000); this.say('Salon trouvé, connexion à l’hôte…'); }
      }, 200);
      conn.on('open', () => end({ ok: true, conn }));
      conn.on('error', (e) => { if (e && e.type === 'negotiation-failed') end({ answered: true }); });
    });
  }
  use(conn) {
    this.conn = conn;
    const rx = new Reassembler();
    conn.on('data', (d) => { const m = rx.push(d); if (m && this.onMessage) this.onMessage(m); });
    conn.on('close', () => this.onClose && this.onClose("La connexion avec l'hôte a été perdue."));
    conn.on('error', (e) => { console.warn('Connexion hôte :', e && (e.type || e.message)); if (!conn.open && this.onClose) this.onClose("La connexion avec l'hôte a été perdue."); });
    // la partie passe par le canal direct : une coupure du serveur de mise en relation ne doit plus rien interrompre
    this.peer.on('error', (e) => console.warn('Mise en relation :', e && e.type));
  }
  send(m) { if (this.conn && this.conn.open) sendChunked(this.conn, m); }
  close() { this.closed = true; this.onClose = null; try { this.conn && this.conn.close(); } catch (e) { /* ignore */ } try { this.peer && this.peer.destroy(); } catch (e) { /* ignore */ } }
}

// Transport BroadcastChannel (plusieurs onglets du même navigateur) — pratique pour tester (?local=1)
export class BCHost {
  constructor(server, code) { this.server = server; this.code = code; this.map = new Map(); }
  start() {
    this.ch = new BroadcastChannel('echofall-' + this.code);
    this.ch.onmessage = (e) => {
      const { from, to, m, hello, bye } = e.data;
      if (to !== 'host') return;
      if (hello) { const cid = this.server.addClient((msg) => this.ch.postMessage({ to: from, m: msg })); this.map.set(from, cid); this.ch.postMessage({ to: from, ok: true }); return; }
      const cid = this.map.get(from); if (cid == null) return;
      if (bye) { this.server.removeClient(cid); this.map.delete(from); return; }
      this.server.onMessage(cid, m);
    };
    return Promise.resolve();
  }
  close() { this.ch && this.ch.close(); }
}
export class BCClient {
  constructor() { this.id = Math.random().toString(36).slice(2); this.onMessage = null; this.onClose = null; }
  connect(code) {
    return new Promise((resolve, reject) => {
      this.ch = new BroadcastChannel('echofall-' + code.toUpperCase());
      const to = setTimeout(() => reject(new Error('Salon local introuvable.')), 3000);
      this.ch.onmessage = (e) => {
        const d = e.data; if (d.to !== this.id) return;
        if (d.ok) { clearTimeout(to); resolve(); return; }
        if (d.m && this.onMessage) this.onMessage(JSON.parse(JSON.stringify(d.m)));
      };
      this.ch.postMessage({ from: this.id, to: 'host', hello: true });
      window.addEventListener('beforeunload', () => this.ch.postMessage({ from: this.id, to: 'host', bye: true }));
    });
  }
  send(m) { this.ch.postMessage({ from: this.id, to: 'host', m }); }
  close() { try { this.ch.postMessage({ from: this.id, to: 'host', bye: true }); this.ch.close(); } catch (e) { /* ignore */ } }
}
