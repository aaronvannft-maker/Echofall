// Fonction Vercel : comptes joueurs (pseudo + mot de passe) et sauvegarde de la progression.
// À activer une fois dans Vercel → Storage → Create Database → « Upstash for Redis » ou « Redis » (offres gratuites),
// puis « Connect » sur ce projet : Vercel ajoute KV_REST_API_URL + KV_REST_API_TOKEN (Upstash) ou REDIS_URL (Redis),
// il reste à redéployer. (Un compte Upstash direct marche aussi : UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN.)
// Sans cette base, la fonction répond 503 et le jeu continue avec la sauvegarde locale.
import { handleAccount, storeFromEnv } from '../lib/accounts.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') { res.status(405).send(JSON.stringify({ error: 'POST uniquement.' })); return; }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'inconnue';
  const r = await handleAccount(body, ip, storeFromEnv(process.env));
  res.status(r.status).send(JSON.stringify(r.body));
}
