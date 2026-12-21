// Envoie les modèles exportés (roblox/build/models/*.glb) sur Roblox comme assets « Model » (Open Cloud Assets),
// au nom du propriétaire de l'expérience. Ne renvoie que les modèles dont le fichier a changé (empreinte).
// Les identifiants obtenus sont gardés dans roblox/assets.json (versionné) et dans src/shared/Gen/assetIds.luau.
// Usage : node roblox/scripts/upload-models.mjs [noms…]
// Passe par curl pour profiter du proxy de l'environnement (qui ajoute la clé API).
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const R = join(here, '..');
const { ownerUserId } = JSON.parse(readFileSync(join(R, 'place.json'), 'utf8'));
const DB = join(R, 'assets.json');
const db = existsSync(DB) ? JSON.parse(readFileSync(DB, 'utf8')) : { models: {}, images: {} };
db.models ||= {}; db.images ||= {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const curl = (args) => {
  const out = execFileSync('curl', ['-sS', '-H', 'x-api-key: proxy-injected', '-w', '\n%{http_code}', ...args], { maxBuffer: 64 << 20 }).toString();
  const i = out.lastIndexOf('\n'), code = +out.slice(i + 1), text = out.slice(0, i);
  let json = null; try { json = JSON.parse(text); } catch (e) { /* texte */ }
  return { code, text, json };
};

export async function upload(file, type, mime, displayName) {
  const request = JSON.stringify({ assetType: type, displayName, description: 'ECHOFALL', creationContext: { creator: { userId: String(ownerUserId) } } });
  let res;
  for (let tries = 0; tries < 6; tries++) {
    res = curl(['-X', 'POST', 'https://apis.roblox.com/assets/v1/assets', '--form-string', `request=${request}`, '-F', `fileContent=@${file};type=${mime}`]);
    if (res.code === 429 || res.code >= 500) { await sleep(5000 * (tries + 1)); continue; }
    break;
  }
  if (res.code !== 200 || !res.json) throw new Error(`envoi refusé (${res.code}) : ${res.text.slice(0, 300)}`);
  let op = res.json;
  const id = (op.path || '').split('/').pop();
  for (let i = 0; !op.done && i < 60; i++) {
    await sleep(i < 5 ? 1500 : 4000);
    const r = curl(['https://apis.roblox.com/assets/v1/operations/' + id]);
    if (r.json) op = r.json;
  }
  if (!op.done) throw new Error('envoi toujours en cours après plusieurs minutes : ' + id);
  if (op.error) throw new Error('envoi en échec : ' + JSON.stringify(op.error));
  return { assetId: op.response.assetId, moderation: op.response.moderationResult && op.response.moderationResult.moderationState };
}

// table Luau des identifiants (chargée par le serveur pour InsertService:LoadAsset)
export function writeLua() {
  const lines = ['--!strict', '-- Généré par roblox/scripts/upload-models.mjs (identifiants des assets envoyés sur Roblox) : ne pas modifier à la main.', 'return {', '\tmodels = {'];
  for (const k of Object.keys(db.models).sort()) lines.push(`\t\t[${JSON.stringify(k)}] = ${db.models[k].id},`);
  lines.push('\t} :: { [string]: number },', '\timages = {');
  for (const k of Object.keys(db.images).sort()) lines.push(`\t\t[${JSON.stringify(k)}] = ${db.images[k].id},`);
  lines.push('\t} :: { [string]: number },', '}', '');
  writeFileSync(join(R, 'src', 'shared', 'Gen', 'assetIds.luau'), lines.join('\n'));
  writeFileSync(DB, JSON.stringify(db, null, 1) + '\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = join(R, 'build', 'models');
  const only = process.argv.slice(2);
  const files = readdirSync(dir).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)).filter((n) => !only.length || only.includes(n));
  let sent = 0;
  const failed = [];
  for (const name of files) {
    const path = join(dir, name + '.glb');
    const hash = createHash('sha1').update(readFileSync(path)).digest('hex').slice(0, 12);
    if (db.models[name] && db.models[name].hash === hash) continue;
    let r = null, err = null;
    for (let k = 0; k < 3 && !r; k++) {
      try { r = await upload(path, 'Model', 'model/gltf-binary', 'ECHOFALL ' + name); } catch (e) { err = e; await sleep(3000); }
    }
    if (!r) { console.log(name, 'ÉCHEC :', err && err.message); failed.push(name); continue; }
    db.models[name] = { id: Number(r.assetId), hash };
    console.log(name, '→', r.assetId, r.moderation || '');
    sent++;
    writeLua();
  }
  writeLua();
  console.log(sent, 'modèle(s) envoyé(s),', files.length - sent - failed.length, 'inchangé(s)', failed.length ? ', en échec : ' + failed.join(' ') : '');
  if (failed.length) process.exitCode = 1;
}
