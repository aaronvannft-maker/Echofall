// Exporte les données du jeu web (modules JS de src/) en modules Luau pour Roblox.
// Le web reste la source unique : relancer ce script après chaque changement de données.
// Usage : node roblox/tools/export-data.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'roblox', 'src', 'shared', 'Data');
mkdirSync(out, { recursive: true });

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const RESERVED = new Set(['and', 'break', 'do', 'else', 'elseif', 'end', 'false', 'for', 'function', 'if', 'in', 'local', 'nil', 'not', 'or', 'repeat', 'return', 'then', 'true', 'until', 'while', 'continue', 'type', 'export']);
const str = (s) => '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r') + '"';
const key = (k) => (IDENT.test(k) && !RESERVED.has(k) ? k : '[' + (/^-?\d+$/.test(k) && String(+k) === k ? k : str(k)) + ']');
const skipped = [];

function lua(v, ind, path) {
  const pad = '\t'.repeat(ind + 1), end = '\t'.repeat(ind);
  if (v === null || v === undefined) return 'nil';
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return v > 0 ? 'math.huge' : v < 0 ? '-math.huge' : '0/0';
    return Number.isInteger(v) ? String(v) : String(+v.toPrecision(12));
  }
  if (typeof v === 'string') return str(v);
  if (typeof v === 'function') { skipped.push(path); return null; }
  if (Array.isArray(v)) {
    if (!v.length) return '{}';
    const parts = v.map((x, i) => {
      if (x === null || x === undefined) throw new Error(`trou (null) dans un tableau : ${path}[${i}]`);
      return lua(x, ind + 1, `${path}[${i}]`);
    });
    const flat = parts.join(', ');
    if (flat.length < 100 && !flat.includes('\n')) return '{ ' + flat + ' }';
    return '{\n' + parts.map((p) => pad + p + ',').join('\n') + '\n' + end + '}';
  }
  if (typeof v === 'object') {
    const ent = Object.entries(v).filter(([, x]) => x !== null && x !== undefined);
    const parts = [];
    for (const [k, x] of ent) { const s = lua(x, ind + 1, `${path}.${k}`); if (s !== null) parts.push(key(k) + ' = ' + s); }
    if (!parts.length) return '{}';
    const flat = parts.join(', ');
    if (flat.length < 100 && !flat.includes('\n')) return '{ ' + flat + ' }';
    return '{\n' + parts.map((p) => pad + p + ',').join('\n') + '\n' + end + '}';
  }
  throw new Error('type non géré ' + typeof v + ' à ' + path);
}

function emit(name, mod, pick, src = name.toLowerCase()) {
  const keys = (pick || Object.keys(mod)).filter((k) => typeof mod[k] !== 'function');
  let s = `-- Généré par roblox/tools/export-data.mjs depuis src/${src}.js : ne pas modifier à la main.\n-- (Les tableaux sont indexés à partir de 1 en Luau ; les IDs restent ceux du web.)\nreturn {\n`;
  for (const k of keys.sort()) { const v = lua(mod[k], 1, k); if (v !== null) s += `\t${key(k)} = ${v},\n`; }
  s += '}\n';
  writeFileSync(join(out, name + '.luau'), s);
  return keys.length;
}

const config = await import(join(root, 'src/config.js'));
const webSkins = await import(join(root, 'src/skins.js'));
const robloxSkins = await import(join(root, 'roblox/data/roblox-skins.mjs'));
// skins du web puis skins propres à Roblox (passe de combat, VIP), IDs à partir de 1000
const skins = { ...webSkins, SKINS: [...webSkins.SKINS, ...robloxSkins.SKINS] };
const webCosmetics = await import(join(root, 'src/cosmetics.js'));
const robloxKnives = await import(join(root, 'roblox/data/roblox-knives.mjs'));
// couteaux et finitions du web puis couteaux « Légende » propres à Roblox (IDs à partir de 1000)
const cosmetics = {
  ...webCosmetics,
  FINISHES: { ...webCosmetics.FINISHES, ...robloxKnives.FINISHES },
  KNIVES: [...webCosmetics.KNIVES, ...robloxKnives.KNIVES],
};
const ranked = await import(join(root, 'src/ranked.js'));
const world = await import(join(root, 'src/world.js'));
const vehicles = await import(join(root, 'src/vehicles.js'));
const progress = await import(join(root, 'src/progress.js'));
const gear = await import(join(root, 'src/gear.js'));
// étiquettes des héros de la boutique (ARMOR_EXTRA / OUTFIT_EXTRA de src/ui.js), calculées ici :
// armor.js et outfits.js décrivent les modèles 3D, seul le résumé passe dans le jeu Roblox
const { ARMOR_THEMES } = await import(join(root, 'src/armor.js'));
const { OUTFITS } = await import(join(root, 'src/outfits.js'));
const OUTFIT_TAGS = { scarf: 'Écharpe au vent', tails: 'Bandeau au vent', cloak: 'Cape animée', mane: 'Crinière animée', wings: 'Ailes', halo: 'Halo runique', holo: 'Halo technologique', drone: 'Drone compagnon', orbit: 'Cristaux en orbite', blades: 'Lames en orbite', flames: 'Couronne de feu' };
function skinTags(k) {
  if (k.armor) {
    const T = ARMOR_THEMES[k.armor] || {}, t = ['Armure détaillée'];
    if (T.cape) t.push(T.cape === 'cosmic' ? 'Cape cosmique animée' : 'Cape');
    if (T.wings) t.push('Ailes'); if (T.halo) t.push('Halo'); if (T.orbit) t.push('Cristaux en orbite'); if (T.aura) t.push('Aura au sol');
    if (T.fx && T.fx.length) t.push(T.fx.length > 1 ? 'Double particules' : 'Particules');
    return t;
  }
  if (k.outfit) {
    const T = OUTFITS[k.outfit] || { x: [], fx: [] }, t = ['Tenue détaillée', ...T.x.map((x) => OUTFIT_TAGS[x]).filter(Boolean)];
    if (T.head === 'mono') t.push('Œil de mécha animé'); if (T.head === 'screen') t.push('Visage-écran animé');
    if (T.back === 'jet') t.push('Réacteur enflammé'); if (T.back === 'tentacles') t.push('Tentacules');
    if (T.aura) t.push('Aura au sol'); if (T.fx.length) t.push(T.fx.length > 1 ? 'Double particules' : 'Particules');
    return t;
  }
  return ['Accessoires'];
}
const skinTagsMod = { SKIN_TAGS: Object.fromEntries(skins.SKINS.filter((k) => k.shop).map((k) => [k.id, skinTags(k)])) };

const n = [
  emit('Config', config, Object.keys(config).filter((k) => k !== 'BUILD')),
  emit('Skins', skins),
  emit('Cosmetics', cosmetics),
  emit('Ranked', ranked),
  emit('WorldData', world, ['INR', 'PIECES', 'PIECE_KEYS', 'PIECE_MAX', 'TIDE_H', 'TIDE_R'], 'world'),
  emit('Vehicles', vehicles, ['VEH', 'VEH_KEYS']),
  emit('ProgressData', progress, ['MASTERY', 'TITLES', 'CH', 'WEEK_EXTRA', 'XP_DAILY', 'XP_WEEKLY', 'MAX_LVL', 'MAX_CASES'], 'progress'),
  emit('Gear', gear, ['GLIDERS', 'GLOVES']),
  emit('SkinTags', skinTagsMod, null, 'armor.js + src/outfits'),
];
console.log('modules exportés :', n.join(' + '), 'tables');
if (skipped.length) console.log('fonctions ignorées (à porter à la main) :', [...new Set(skipped)].join(', '));
