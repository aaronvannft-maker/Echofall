// Réseau : PeerJS (WebRTC P2P, hébergement statique compatible Vercel), boucle locale, BroadcastChannel (tests)
import Peer from 'peerjs';
import { NET_PREFIX } from './config.js';

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function makeRoomCode() { let s = ''; for (let i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return s; }

// Serveurs ICE : STUN (connexion directe) + relais TURN quand la connexion directe est impossible
// (réseaux différents, 4G, box restrictives). Le relais public de PeerJS est toujours inclus ; un relais
// dédié (Cloudflare, Metered…) peut être fourni par la fonction /api/ice (voir README) ou dans les paramètres.
const PEERJS_TURN = { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' };
let extraIce = null;
export async function loadIce() {
  if (extraIce) return extraIce;
  extraIce = [];
  try {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 2500);
    const r = await fetch('/api/ice', { cache: 'no-store', signal: ctl.signal }); clearTimeout(to);
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) {
      const j = await r.json();
      if (Array.isArray(j.iceServers)) extraIce = j.iceServers.filter((x) => x && x.urls);
    }
  } catch (e) { /* pas de relais dédié : on garde le relais PeerJS */ }
  return extraIce;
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

// L'hôte accepte des connexions PeerJS et les relie au serveur
export class PeerHost {
  constructor(server, code, settings) { this.server = server; this.code = code; this.settings = settings; this.conns = new Set(); this.onError = null; }
  async start() {
    await loadIce();
    return new Promise((resolve, reject) => {
      const peer = new Peer(NET_PREFIX + this.code, peerOpts(this.settings));
      this.peer = peer;
      let opened = false;
      const to = setTimeout(() => { if (!opened) reject(new Error('Délai dépassé : serveur de mise en relation injoignable.')); }, 12000);
      peer.on('open', () => { opened = true; clearTimeout(to); resolve(); });
      peer.on('error', (e) => {
        if (!opened) { clearTimeout(to); reject(e); }
        else if (this.onError) this.onError(e);
      });
      peer.on('disconnected', () => { if (!this.released) try { peer.reconnect(); } catch (e) { /* ignore */ } });
      peer.on('connection', (conn) => {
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
      });
    });
  }
  close() { for (const c of this.conns) try { c.close(); } catch (e) { /* ignore */ } try { this.peer && this.peer.destroy(); } catch (e) { /* ignore */ } }
  // libère l'identifiant public (plus personne ne peut entrer) en gardant les joueurs déjà connectés
  release() { this.released = true; try { this.peer && !this.peer.disconnected && this.peer.disconnect(); } catch (e) { /* ignore */ } }
}

// Matchmaking : interroge en parallèle des emplacements publics (« MM<taille><n> »).
// Pour chacun : 'free' (personne), 'open' (un salon classé y cherche des joueurs) ou 'busy'.
export async function probeRooms(codes, size, settings, timeout = 7000) {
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
    const to = setTimeout(finish, timeout);
    try { peer = new Peer(undefined, peerOpts(settings)); } catch (e) { finish(); return; }
    peer.on('error', (e) => {
      if (e && e.type === 'peer-unavailable') { const c = codes.find((x) => String(e.message || '').includes(NET_PREFIX + x)); if (c) set(c, 'free'); }
      else if (!peer.open) finish();
    });
    peer.on('open', () => {
      for (const code of codes) {
        const conn = peer.connect(NET_PREFIX + code, { reliable: true, serialization: 'json' });
        conns.push(conn);
        const rx = new Reassembler();
        conn.on('open', () => conn.send({ t: 'probe', size }));
        conn.on('data', (d) => { const m = rx.push(d); if (m && m.t === 'probe') set(code, m.ok ? 'open' : 'busy'); });
        conn.on('error', () => set(code, 'busy'));
      }
    });
  });
}

export class PeerClient {
  constructor(settings) { this.settings = settings; this.onMessage = null; this.onClose = null; }
  async connect(code) {
    await loadIce();
    return new Promise((resolve, reject) => {
      const peer = new Peer(undefined, peerOpts(this.settings));
      this.peer = peer;
      let done = false;
      const fail = (e) => { if (!done) { done = true; clearTimeout(to); reject(e); } };
      const to = setTimeout(() => fail(new Error("Impossible de joindre le salon (délai dépassé). Vérifie le code, ou réessaie : la connexion passe alors par un relais.")), 20000);
      peer.on('error', (e) => {
        if (e && e.type === 'peer-unavailable') fail(new Error('Salon introuvable. Vérifie le code.'));
        else if (!done) fail(e);
        else if (this.onClose) this.onClose('Erreur réseau : ' + (e.type || e.message));
      });
      peer.on('open', () => {
        const conn = peer.connect(NET_PREFIX + code.toUpperCase(), { reliable: true, serialization: 'json' });
        this.conn = conn;
        const rx = new Reassembler();
        conn.on('open', () => { done = true; clearTimeout(to); resolve(); });
        conn.on('data', (d) => { const m = rx.push(d); if (m && this.onMessage) this.onMessage(m); });
        conn.on('close', () => this.onClose && this.onClose("La connexion avec l'hôte a été perdue."));
        conn.on('error', (e) => { console.warn('Connexion hôte :', e && (e.type || e.message)); if (!conn.open && this.onClose) this.onClose("La connexion avec l'hôte a été perdue."); });
      });
    });
  }
  send(m) { if (this.conn && this.conn.open) sendChunked(this.conn, m); }
  close() { this.onClose = null; try { this.conn && this.conn.close(); } catch (e) { /* ignore */ } try { this.peer && this.peer.destroy(); } catch (e) { /* ignore */ } }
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
