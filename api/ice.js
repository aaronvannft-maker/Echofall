// Fonction Vercel : fournit des serveurs relais TURN pour que le multijoueur marche entre réseaux différents.
// Configurer UNE des options dans Vercel → Settings → Environment Variables :
//  - Cloudflare (1000 Go/mois gratuits) : CF_TURN_KEY_ID + CF_TURN_API_TOKEN
//  - Metered.ca : METERED_DOMAIN (ex. monapp.metered.live) + METERED_API_KEY
//  - Serveur TURN perso : TURN_URLS (séparées par des virgules) + TURN_USERNAME + TURN_CREDENTIAL
// Sans configuration, renvoie une liste vide : le jeu utilise alors le relais public de PeerJS.
export default async function handler(req, res) {
  const env = process.env;
  let iceServers = [];
  try {
    if (env.CF_TURN_KEY_ID && env.CF_TURN_API_TOKEN) {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.CF_TURN_KEY_ID}/credentials/generate-ice-servers`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.CF_TURN_API_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: 86400 }),
      });
      if (r.ok) { const j = await r.json(); iceServers = [].concat(j.iceServers || []); }
    } else if (env.METERED_DOMAIN && env.METERED_API_KEY) {
      const r = await fetch(`https://${env.METERED_DOMAIN}/api/v1/turn/credentials?apiKey=${encodeURIComponent(env.METERED_API_KEY)}`);
      if (r.ok) iceServers = [].concat(await r.json());
    } else if (env.TURN_URLS) {
      iceServers = [{ urls: env.TURN_URLS.split(',').map((u) => u.trim()).filter(Boolean), username: env.TURN_USERNAME, credential: env.TURN_CREDENTIAL }];
    }
  } catch (e) { iceServers = []; }
  // les relais STUN sont déjà fournis par le client : on ne garde que les TURN
  iceServers = iceServers.filter((s) => s && s.urls).map((s) => ({ ...s, urls: [].concat(s.urls).filter((u) => /^turns?:/.test(u)) })).filter((s) => s.urls.length);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  res.status(200).send(JSON.stringify({ iceServers }));
}
