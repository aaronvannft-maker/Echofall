// Crée (une seule fois) les produits Robux de l'expérience via Open Cloud, aux prix validés, et écrit
// leurs identifiants dans src/shared/Data/Products.luau. Relançable : un produit qui existe déjà (même nom)
// est repris tel quel. La clé API n'est jamais dans le code : le proxy l'ajoute à la requête.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const U = '10792279020';
const BASE = 'https://apis.roblox.com';
const curl = (args) => JSON.parse(execFileSync('curl', ['-s', '-m', '60', '-H', 'x-api-key: proxy-injected', ...args], { encoding: 'utf8' }));

// clé → [nom, description, prix R$, grant]
const PRODUCTS = {
  coins500: ['500 Éclats', 'Pack de 500 Éclats pour la boutique et le casier.', 80, { coins: 500 }],
  coins1400: ['1 400 Éclats', 'Pack de 1 400 Éclats pour la boutique et le casier.', 200, { coins: 1400 }],
  coins3400: ['3 400 Éclats', 'Pack de 3 400 Éclats pour la boutique et le casier.', 450, { coins: 3400 }],
  coins8000: ['8 000 Éclats', 'Pack de 8 000 Éclats pour la boutique et le casier.', 1000, { coins: 8000 }],
  caseArmes: ['Caisse d’Arsenal', 'Une Caisse d’Arsenal : skins d’armes, infime chance de couteau ★.', 50, { case: 'armes' }],
  caseHeros: ['Caisse de Héros', 'Une Caisse de Héros : skins de personnages.', 100, { case: 'perso' }],
  caseLegend: ['Caisse Légendaire', 'Une Caisse Légendaire : objets rares à mythiques, couteaux ★ possibles.', 150, { case: 'mixte' }],
  caseCouteaux: ['Caisse de Couteaux', 'Une Caisse de Couteaux : un couteau ★ garanti.', 250, { case: 'couteaux' }],
  skinRare: ['Skin rare', 'Achat direct d’un skin rare choisi dans la boutique.', 150, { skin: 'rare' }],
  skinEpique: ['Skin épique', 'Achat direct d’un skin épique choisi dans la boutique.', 300, { skin: 'epique' }],
  skinLegend: ['Skin légendaire', 'Achat direct d’un skin légendaire choisi dans la boutique.', 500, { skin: 'legendaire' }],
  skinMythique: ['Skin mythique', 'Achat direct d’un skin mythique choisi dans la boutique.', 800, { skin: 'mythique' }],
  pass1: ['Passe de combat — Saison 1', 'Débloque la ligne payante du passe de combat de la saison 1 (50 paliers, skins exclusifs).', 399, { pass: 1 }],
};
const PASSES = {
  vip: ['Pass VIP', 'XP +25 %, Éclats +25 % et tenue VIP exclusive, pour toujours.', 299, { vip: true }],
};

const form = (name, desc, price) => ['--form-string', `name=${name}`, '--form-string', `description=${desc}`, '--form-string', `price=${price}`, '--form-string', 'isForSale=true'];
const existingProducts = Object.fromEntries((curl([`${BASE}/developer-products/v2/universes/${U}/developer-products/creator?pageSize=50`]).developerProducts || []).map((p) => [p.name, p.productId]));
const existingPasses = Object.fromEntries((curl([`${BASE}/game-passes/v1/universes/${U}/game-passes/creator?pageSize=50`]).gamePasses || []).map((p) => [p.name, p.gamePassId ?? p.id]));

const ids = { products: {}, passes: {} };
for (const [key, [name, desc, price]] of Object.entries(PRODUCTS)) {
  let id = existingProducts[name];
  for (let attempt = 1; !id && attempt <= 5; attempt++) {
    const r = curl(['-X', 'POST', ...form(name, desc, price), `${BASE}/developer-products/v2/universes/${U}/developer-products`]);
    id = r.productId;
    if (!id) { console.log('nouvel essai', name, JSON.stringify(r)); execFileSync('sleep', [String(attempt * 6)]); }
  }
  if (!id) throw new Error('produit non créé : ' + name);
  ids.products[key] = id;
  console.log('produit', key, id);
}
for (const [key, [name, desc, price]] of Object.entries(PASSES)) {
  let id = existingPasses[name];
  if (!id) {
    const r = curl(['-X', 'POST', ...form(name, desc, price), `${BASE}/game-passes/v1/universes/${U}/game-passes`]);
    id = r.gamePassId ?? r.id;
    if (!id) throw new Error('pass non créé : ' + name + ' ' + JSON.stringify(r));
  }
  ids.passes[key] = id;
  console.log('pass', key, id);
}

const lua = (v) => (typeof v === 'string' ? `"${v}"` : typeof v === 'boolean' ? String(v) : String(v));
const entry = (key, [name, , price, grant], id) => `\t${key} = { id = ${id}, name = "${name}", price = ${price}, ${Object.entries(grant).map(([k, v]) => `${k} = ${lua(v)}`).join(', ')} },`;
writeFileSync(new URL('../src/shared/Data/Products.luau', import.meta.url), `--!strict
-- Généré par roblox/scripts/products.mjs : produits Robux de l'expérience (identifiants Roblox, prix validés).
-- Ne pas modifier à la main : relancer le script.
return {
\tproducts = {
${Object.entries(PRODUCTS).map(([k, v]) => entry(k, v, ids.products[k])).join('\n')}
\t},
\tpasses = {
${Object.entries(PASSES).map(([k, v]) => entry(k, v, ids.passes[k])).join('\n')}
\t},
}
`);
console.log('Products.luau écrit');
