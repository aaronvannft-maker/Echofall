import { defineConfig } from 'vite';

// Numéro de build affiché dans le jeu (pour vérifier qu'on a bien la dernière version)
const sha = (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7);

export default defineConfig({
  build: { target: 'es2020', chunkSizeWarningLimit: 1500 },
  server: { host: true },
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    __BUILD_SHA__: JSON.stringify(sha),
  },
});
