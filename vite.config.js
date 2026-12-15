import { defineConfig } from 'vite';
import { handleAccount, storeFromEnv, memoryStore } from './lib/accounts.js';

// Numéro de build affiché dans le jeu (pour vérifier qu'on a bien la dernière version)
const sha = (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7);

// En local (vite dev / preview), /api/account répond avec un stockage en mémoire
// (ou la vraie base si ses variables d'environnement sont définies).
function accountsDev() {
  let store = null;
  const mount = (server) => {
    if (!store) store = process.env.EF_ACCOUNTS_OFF ? null : storeFromEnv(process.env) || memoryStore();
    server.middlewares.use('/api/account', (req, res) => {
      let raw = '';
      req.on('data', (c) => { raw += c; if (raw.length > 400000) req.destroy(); });
      req.on('end', async () => {
        let body = null; try { body = JSON.parse(raw); } catch (e) { /* invalide */ }
        const r = req.method === 'POST' ? await handleAccount(body, req.socket.remoteAddress || 'local', store) : { status: 405, body: { error: 'POST uniquement.' } };
        res.statusCode = r.status; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(r.body));
      });
    });
  };
  return { name: 'echofall-accounts-dev', configureServer: mount, configurePreviewServer: mount };
}

export default defineConfig({
  plugins: [accountsDev()],
  build: { target: 'es2020', chunkSizeWarningLimit: 1500 },
  server: { host: true },
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    __BUILD_SHA__: JSON.stringify(sha),
  },
});
