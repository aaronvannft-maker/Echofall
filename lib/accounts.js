// Comptes ECHOFALL : pseudo + mot de passe, progression sauvegardée en ligne.
// Logique partagée (hors du dossier api/, pour que Vercel n'en fasse pas une fonction) : importée par api/account.js
// (et par le serveur de développement Vite, avec un stockage en mémoire).
//
// Stockage : Redis (Upstash) via son API REST, sans dépendance.
// Clés :
//   ef:u:<pseudo en minuscules>  → { name, salt, hash, created, rev, savedAt }
//   ef:d:<pseudo en minuscules>  → progression (JSON)
//   ef:s:<sha256(jeton)>         → pseudo en minuscules (expire après 90 jours)
//   ef:rl:…                      → compteurs anti-abus
import { scrypt as scryptCb, randomBytes, timingSafeEqual, createHash } from 'node:crypto';

const NAME_RE = /^[A-Za-z0-9_-]{3,16}$/;
const PASS_MIN = 6, PASS_MAX = 100;
const MAX_DATA = 256 * 1024;
const SESSION_TTL = 90 * 86400;
const LIMITS = {
  register: { n: 20, win: 3600 }, // créations par IP et par heure (plusieurs joueurs peuvent partager une connexion)
  login: { n: 30, win: 600 }, // tentatives par IP / 10 min
  fail: { n: 8, win: 900 }, // échecs par pseudo / 15 min
  save: { n: 120, win: 600 }, // sauvegardes par compte / 10 min
};

const scrypt = (pass, salt) => new Promise((ok, ko) => scryptCb(pass, salt, 32, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? ko(e) : ok(k))));
const sha = (s) => createHash('sha256').update(s).digest('hex');
const now = () => Date.now();

// ---------- Stockage ----------
// Redis distant : une seule méthode, pipe([[CMD, ...args], ...]) → résultats. Deux façons d'y accéder :
//  - API REST (Upstash, « Upstash for Redis » sur Vercel) : KV_REST_API_URL + KV_REST_API_TOKEN
//    (ou UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN, ou un préfixe personnalisé) ;
//  - connexion Redis classique (« Redis » sur Vercel, Redis Cloud…) : REDIS_URL (redis:// ou rediss://).
export function storeFromEnv(env) {
  if (env.EF_ACCOUNTS_OFF) return null;
  let url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL, token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (!url) { // intégration Vercel avec un préfixe personnalisé (ex. STORAGE_KV_REST_API_URL)
    const k = Object.keys(env).find((x) => x.endsWith('_KV_REST_API_URL') && env[x]);
    if (k) { url = env[k]; token = env[k.replace(/URL$/, 'TOKEN')]; }
  }
  if (!url || !token) {
    const rk = ['REDIS_URL', 'KV_URL', ...Object.keys(env).filter((x) => /_(REDIS|KV)_URL$/.test(x))].find((x) => /^rediss?:\/\//.test(env[x] || ''));
    return rk ? redisStore(env[rk]) : null;
  }
  const base = url.replace(/\/+$/, '');
  return {
    async pipe(cmds) {
      const r = await fetch(base + '/pipeline', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds.map((c) => c.map(String))) });
      if (!r.ok) throw new Error('stockage indisponible (' + r.status + ')');
      const j = await r.json();
      return j.map((x) => { if (x && x.error) throw new Error(x.error); return x ? x.result : null; });
    },
  };
}
// Connexion Redis classique (TCP) : le client est gardé entre deux appels tant que la fonction reste chaude
let redisCli = null;
export function redisStore(url) {
  const get = async () => {
    if (redisCli && redisCli.url === url && redisCli.c.isReady) return redisCli.c;
    if (redisCli) { try { redisCli.c.destroy(); } catch (e) { /* déjà fermé */ } redisCli = null; }
    const { createClient } = await import('redis');
    const c = createClient({ url, socket: { connectTimeout: 5000, reconnectStrategy: false } });
    c.on('error', () => {}); // les erreurs remontent par les commandes
    await c.connect();
    redisCli = { url, c };
    return c;
  };
  return {
    async pipe(cmds) {
      let c;
      try { c = await get(); } catch (e) { redisCli = null; throw new Error('stockage indisponible (connexion Redis impossible)'); }
      return Promise.all(cmds.map((cmd) => c.sendCommand(cmd.map(String)))); // envoyées d'un bloc, réponses dans l'ordre
    },
  };
}
// Stockage en mémoire (développement et tests) : mêmes commandes que Redis, sous-ensemble utilisé ici
export function memoryStore() {
  const m = new Map(); // clé → { v, exp }
  const live = (k) => { const e = m.get(k); if (e && e.exp && e.exp <= now()) { m.delete(k); return null; } return e || null; };
  const run = (c) => {
    const [cmd, k, ...a] = c.map(String), op = cmd.toUpperCase();
    if (op === 'GET') { const e = live(k); return e ? e.v : null; }
    if (op === 'SET') {
      const up = a.slice(1).map((x) => x.toUpperCase());
      if (up.includes('NX') && live(k)) return null;
      const ex = up.indexOf('EX'), exp = ex >= 0 ? now() + (+a[ex + 2]) * 1000 : 0;
      m.set(k, { v: a[0], exp }); return 'OK';
    }
    if (op === 'DEL') return m.delete(k) ? 1 : 0;
    if (op === 'INCR') { const e = live(k); const v = (e ? +e.v : 0) + 1; m.set(k, { v: String(v), exp: e ? e.exp : 0 }); return v; }
    if (op === 'TTL') { const e = live(k); return !e ? -2 : e.exp ? Math.ceil((e.exp - now()) / 1000) : -1; }
    if (op === 'EXPIRE') { const e = live(k); if (!e) return 0; e.exp = now() + (+a[0]) * 1000; return 1; }
    throw new Error('commande inconnue ' + op);
  };
  return { mem: m, async pipe(cmds) { return cmds.map(run); } };
}

// ---------- Outils ----------
const out = (status, body) => ({ status, body });
const fail = (status, error, extra) => out(status, { error, ...extra });
const parse = (s) => { try { return s == null ? null : JSON.parse(s); } catch (e) { return null; } };
const K = { u: (n) => 'ef:u:' + n, d: (n) => 'ef:d:' + n, s: (t) => 'ef:s:' + sha(t), rl: (kind, id) => `ef:rl:${kind}:${sha(id).slice(0, 24)}` };

// Fenêtre fixe : renvoie true si la limite est dépassée
async function limited(store, kind, id, peek = false) {
  const L = LIMITS[kind], key = K.rl(kind, id);
  if (peek) { const [v] = await store.pipe([['GET', key]]); return (+v || 0) >= L.n; }
  const [n, ttl] = await store.pipe([['INCR', key], ['TTL', key]]);
  if (ttl < 0) await store.pipe([['EXPIRE', key, L.win]]);
  return n > L.n;
}
async function newSession(store, lname) {
  const token = randomBytes(24).toString('base64url');
  await store.pipe([['SET', K.s(token), lname, 'EX', SESSION_TTL]]);
  return token;
}
async function sessionUser(store, token) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
  const [lname] = await store.pipe([['GET', K.s(token)]]);
  if (!lname) return null;
  const [u] = await store.pipe([['GET', K.u(lname)]]);
  const user = parse(u);
  return user ? { lname, user } : null;
}
function checkData(data) {
  if (data == null) return { ok: true, json: null };
  if (typeof data !== 'object' || Array.isArray(data)) return { ok: false };
  const json = JSON.stringify(data);
  return json.length > MAX_DATA ? { ok: false, big: true } : { ok: true, json };
}
const pub = (user, data) => ({ name: user.name, rev: user.rev | 0, savedAt: user.savedAt || 0, data: data ?? null });

// ---------- Point d'entrée ----------
// body : { op, ... }, ip : adresse du client, store : stockage (null = comptes non configurés)
export async function handleAccount(body, ip, store) {
  if (!store) return fail(503, 'Les comptes ne sont pas encore activés sur ce serveur.', { off: true });
  if (!body || typeof body !== 'object') return fail(400, 'Requête invalide.');
  const op = body.op;
  try {
    if (op === 'status') { await store.pipe([['GET', 'ef:ping']]); return out(200, { ok: true }); }

    if (op === 'register' || op === 'login') {
      const name = typeof body.name === 'string' ? body.name.trim() : '', pass = typeof body.pass === 'string' ? body.pass : '';
      if (!NAME_RE.test(name)) return fail(400, 'Pseudo : 3 à 16 caractères (lettres, chiffres, _ ou -).');
      if (pass.length < PASS_MIN || pass.length > PASS_MAX) return fail(400, `Mot de passe : ${PASS_MIN} à ${PASS_MAX} caractères.`);
      const lname = name.toLowerCase();

      if (op === 'register') {
        if (await limited(store, 'register', ip)) return fail(429, 'Trop de comptes créés depuis cette connexion. Réessaie plus tard.');
        const chk = checkData(body.data);
        if (!chk.ok) return fail(413, 'Progression trop volumineuse.');
        const salt = randomBytes(16).toString('hex'), hash = (await scrypt(pass, salt)).toString('hex'), t = now();
        const user = { name, salt, hash, created: t, rev: chk.json ? 1 : 0, savedAt: chk.json ? t : 0 };
        const [ok] = await store.pipe([['SET', K.u(lname), JSON.stringify(user), 'NX']]);
        if (!ok) return fail(409, 'Ce pseudo est déjà pris.', { taken: true });
        if (chk.json) await store.pipe([['SET', K.d(lname), chk.json]]);
        const token = await newSession(store, lname);
        return out(200, { token, ...pub(user, body.data ?? null) });
      }

      // connexion
      if (await limited(store, 'login', ip)) return fail(429, 'Trop de tentatives. Réessaie dans quelques minutes.');
      if (await limited(store, 'fail', lname, true)) return fail(429, 'Trop d\'essais ratés pour ce pseudo. Réessaie dans 15 minutes.');
      const [u] = await store.pipe([['GET', K.u(lname)]]);
      const user = parse(u);
      // même calcul que le compte existe ou non : pas d'indice sur les pseudos utilisés
      const hash = await scrypt(pass, user ? user.salt : 'echofall-absent');
      const good = !!user && user.hash.length === hash.length * 2 && timingSafeEqual(Buffer.from(user.hash, 'hex'), hash);
      if (!good) { await limited(store, 'fail', lname); return fail(401, 'Pseudo ou mot de passe incorrect.'); }
      const token = await newSession(store, lname);
      const [d] = await store.pipe([['GET', K.d(lname)]]);
      return out(200, { token, ...pub(user, parse(d)) });
    }

    if (op === 'load' || op === 'save' || op === 'logout') {
      const s = await sessionUser(store, body.token);
      if (!s) return fail(401, 'Session expirée : reconnecte-toi.', { expired: true });
      const { lname, user } = s;
      if (op === 'logout') { await store.pipe([['DEL', K.s(body.token)]]); return out(200, { ok: true }); }
      if (op === 'load') { const [d] = await store.pipe([['GET', K.d(lname)]]); return out(200, pub(user, parse(d))); }
      // sauvegarde
      if (await limited(store, 'save', lname)) return fail(429, 'Sauvegardes trop fréquentes, réessaie dans un instant.');
      const chk = checkData(body.data);
      if (!chk.ok || !chk.json) return fail(chk.big ? 413 : 400, chk.big ? 'Progression trop volumineuse.' : 'Progression invalide.');
      if (!body.force && (body.rev | 0) !== (user.rev | 0)) { // un autre appareil a sauvegardé entre-temps
        const [d] = await store.pipe([['GET', K.d(lname)]]);
        return fail(409, 'Progression modifiée sur un autre appareil.', { conflict: true, ...pub(user, parse(d)) });
      }
      user.rev = (user.rev | 0) + 1; user.savedAt = now();
      await store.pipe([['SET', K.d(lname), chk.json], ['SET', K.u(lname), JSON.stringify(user)]]);
      return out(200, { ok: true, rev: user.rev, savedAt: user.savedAt });
    }
    return fail(400, 'Opération inconnue.');
  } catch (e) {
    console.error('account', op, e && e.message);
    return fail(502, 'Serveur de comptes injoignable, réessaie plus tard.');
  }
}
