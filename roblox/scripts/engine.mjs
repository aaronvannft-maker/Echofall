// Exécute un script Luau dans le vrai moteur Roblox (serveur sans joueur) via Open Cloud Luau Execution,
// sur une version publiée du lieu, puis affiche les journaux et le résultat.
// Usage : node scripts/engine.mjs <fichier.luau> [version]
// Passe par curl pour profiter du proxy de l'environnement (qui ajoute la clé API).
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const { universeId, placeId } = JSON.parse(readFileSync(join(here, '..', 'place.json'), 'utf8'));
const [file, version] = process.argv.slice(2);
if (!file) { console.error('usage : node scripts/engine.mjs <fichier.luau> [version]'); process.exit(2); }
const BASE = 'https://apis.roblox.com/cloud/v2';
const curl = (method, url, body) => {
  const args = ['-sS', '-X', method, url, '-H', 'x-api-key: proxy-injected', '-w', '\n%{http_code}'];
  if (body) args.push('-H', 'Content-Type: application/json', '--data-binary', '@-');
  const out = execFileSync('curl', args, { input: body || undefined, maxBuffer: 64 << 20 }).toString();
  const i = out.lastIndexOf('\n'), code = +out.slice(i + 1), text = out.slice(0, i);
  let json = null; try { json = JSON.parse(text); } catch (e) { /* texte brut */ }
  return { code, text, json };
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const path = `${BASE}/universes/${universeId}/places/${placeId}${version ? '/versions/' + version : ''}/luau-execution-session-tasks`;
const res = curl('POST', path, JSON.stringify({ script: readFileSync(file, 'utf8'), timeout: '300s' }));
if (res.code !== 200) { console.error('création refusée', res.code, res.text); process.exit(1); }
const task = res.json.path;
console.log('tâche', task);
let t;
for (let i = 0; i < 120; i++) {
  await sleep(i < 5 ? 2000 : 5000);
  t = curl('GET', `${BASE}/${task}`).json;
  if (t && (t.state === 'COMPLETE' || t.state === 'FAILED' || t.state === 'CANCELLED')) break;
}
const logs = curl('GET', `${BASE}/${task}/logs?view=FLAT`).json;
for (const chunk of (logs && logs.luauExecutionSessionTaskLogs) || []) for (const m of chunk.structuredMessages || chunk.messages || []) console.log(typeof m === 'string' ? m : `[${m.messageType}] ${m.message}`);
console.log('état :', t && t.state, t && t.error ? JSON.stringify(t.error) : '');
if (t && t.output) console.log('résultat :', JSON.stringify(t.output.results));
process.exit(t && t.state === 'COMPLETE' ? 0 : 1);
