// Réseau : PeerJS (WebRTC P2P, hébergement statique compatible Vercel), boucle locale, BroadcastChannel (tests)
import Peer from 'peerjs';
import { NET_PREFIX } from './config.js';

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function makeRoomCode() { let s = ''; for (let i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return s; }

export function iceConfig(settings) {
  const ice = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
  if (settings && settings.turnUrl) ice.push({ urls: settings.turnUrl, username: settings.turnUser || undefined, credential: settings.turnPass || undefined });
  return { iceServers: ice };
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
  start() {
    return new Promise((resolve, reject) => {
      const peer = new Peer(NET_PREFIX + this.code, { config: iceConfig(this.settings), debug: 0 });
      this.peer = peer;
      let opened = false;
      const to = setTimeout(() => { if (!opened) reject(new Error('Délai dépassé : serveur de mise en relation injoignable.')); }, 12000);
      peer.on('open', () => { opened = true; clearTimeout(to); resolve(); });
      peer.on('error', (e) => {
        if (!opened) { clearTimeout(to); reject(e); }
        else if (this.onError) this.onError(e);
      });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* ignore */ } });
      peer.on('connection', (conn) => {
        let cid = null;
        conn.on('open', () => {
          this.conns.add(conn);
          cid = this.server.addClient((m) => { if (conn.open) conn.send(m); });
        });
        conn.on('data', (d) => { if (cid != null) this.server.onMessage(cid, d); });
        const bye = () => { if (cid != null) { this.server.removeClient(cid); cid = null; } this.conns.delete(conn); };
        conn.on('close', bye); conn.on('error', bye);
      });
    });
  }
  close() { for (const c of this.conns) try { c.close(); } catch (e) { /* ignore */ } try { this.peer && this.peer.destroy(); } catch (e) { /* ignore */ } }
}

export class PeerClient {
  constructor(settings) { this.settings = settings; this.onMessage = null; this.onClose = null; }
  connect(code) {
    return new Promise((resolve, reject) => {
      const peer = new Peer(undefined, { config: iceConfig(this.settings), debug: 0 });
      this.peer = peer;
      let done = false;
      const fail = (e) => { if (!done) { done = true; clearTimeout(to); reject(e); } };
      const to = setTimeout(() => fail(new Error('Impossible de joindre le salon (délai dépassé). Vérifie le code ou ta connexion.')), 15000);
      peer.on('error', (e) => {
        if (e && e.type === 'peer-unavailable') fail(new Error('Salon introuvable. Vérifie le code.'));
        else if (!done) fail(e);
        else if (this.onClose) this.onClose('Erreur réseau : ' + (e.type || e.message));
      });
      peer.on('open', () => {
        const conn = peer.connect(NET_PREFIX + code.toUpperCase(), { reliable: true, serialization: 'json' });
        this.conn = conn;
        conn.on('open', () => { done = true; clearTimeout(to); resolve(); });
        conn.on('data', (d) => this.onMessage && this.onMessage(d));
        conn.on('close', () => this.onClose && this.onClose("La connexion avec l'hôte a été perdue."));
        conn.on('error', () => this.onClose && this.onClose("La connexion avec l'hôte a été perdue."));
      });
    });
  }
  send(m) { if (this.conn && this.conn.open) this.conn.send(m); }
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
