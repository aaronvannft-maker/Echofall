// Envoie la planche de sons (build/sounds/sprite.ogg, faite par tools/export-sounds.mjs) sur Roblox comme
// asset Audio, puis écrit src/shared/Data/Sounds.luau (identifiant + position de chaque son dans la planche).
// Ne renvoie le fichier que s'il a changé (empreinte gardée dans roblox/assets.json).
// Usage : node roblox/scripts/upload-sounds.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { upload } from './upload-models.mjs';

const R = join(dirname(fileURLToPath(import.meta.url)), '..');
const DB = join(R, 'assets.json');
const db = existsSync(DB) ? JSON.parse(readFileSync(DB, 'utf8')) : {};
db.sounds ||= {};
const file = join(R, 'build', 'sounds', 'sprite.ogg');
const index = JSON.parse(readFileSync(join(R, 'build', 'sounds', 'sprite.json'), 'utf8'));
const hash = createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 12);
if (!db.sounds.sprite || db.sounds.sprite.hash !== hash) {
  const r = await upload(file, 'Audio', 'audio/ogg', 'ECHOFALL sons');
  db.sounds.sprite = { id: Number(r.assetId), hash };
  console.log('planche de sons →', r.assetId, r.moderation || '');
  writeFileSync(DB, JSON.stringify(db, null, 1) + '\n');
} else console.log('planche de sons inchangée :', db.sounds.sprite.id);

const lines = ['--!strict', '-- Généré par roblox/scripts/upload-sounds.mjs : ne pas modifier à la main.',
  '-- Planche de sons du web (un seul asset audio) : début et durée de chaque son (s), portée (m).', 'return {',
  `\tid = ${db.sounds.sprite.id},`, '\tsounds = {'];
for (const k of Object.keys(index).sort()) lines.push(`\t\t${k} = { start = ${index[k].start}, len = ${index[k].len}, maxD = ${index[k].maxD} },`);
lines.push('\t} :: { [string]: { start: number, len: number, maxD: number } },', '}', '');
writeFileSync(join(R, 'src', 'shared', 'Data', 'Sounds.luau'), lines.join('\n'));
