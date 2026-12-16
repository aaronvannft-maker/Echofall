// Skins : un personnage de base + des accessoires + une couleur d'accent (+ un effet de matière).
// Les identifiants sont stables (sauvegardés et envoyés sur le réseau) : ne jamais les renuméroter.
export const RARITIES = {
  commun: { label: 'Commun', color: '#b9c2d0' },
  rare: { label: 'Rare', color: '#5ec8ff' },
  epique: { label: 'Épique', color: '#c77dff' },
  legendaire: { label: 'Légendaire', color: '#ffc94d' },
  mythique: { label: 'Mythique', color: '#ff4d6d' },
  classe: { label: 'Exclusif classé', color: '#ff5ea8' },
};

// look : variante de modèle (même style que les autres) — head : tête prise à un autre personnage,
// body / face : cases de la palette repeintes (« col,ligne » → « col,ligne »), hide : cases masquées (cheveux)
// Palette (colonne paire = uni, impaire = dégradé) — ligne 2 : 0 crème, 2 vert, 4 jaune, 6 orange, 8 rouge, 10 bleu, 12 bleu clair, 14 violet
// ligne 3 : 0 anthracite, 2 gris, 4 ardoise, 6 gris bleuté, 8 blanc, 10 sable, 12 brun, 14 peau claire
const MA = (shirt, pants, extra = {}, noGlasses = false) => ({ body: { '3,2': shirt, '11,2': pants, ...extra }, hide: noGlasses ? ['7,3', '9,3'] : null }); // base 0 (mini_male_a) : t-shirt + short
const FB = (shirt, pants, extra = {}) => ({ body: { '5,2': shirt, '15,2': pants, ...extra } }); // base 1 (mini_female_b)

// lvl : niveau requis ; ach : succès requis (voir progress.js)
export const SKINS = [
  { id: 0, name: 'Archiviste', base: 0, rar: 'commun' },
  { id: 1, name: 'Cueilleuse', base: 1, rar: 'commun' },
  { id: 2, name: 'Diplomate', base: 2, rar: 'commun' },
  { id: 3, name: 'Navigatrice', base: 3, rar: 'commun' },
  { id: 4, name: 'Mécano', base: 4, rar: 'commun' },
  { id: 5, name: 'Messagère', base: 5, rar: 'commun' },
  { id: 6, name: 'Forgeron', base: 6, rar: 'commun' },
  { id: 7, name: 'Chercheuse', base: 7, rar: 'commun' },
  { id: 8, name: 'Jardinier', base: 8, rar: 'commun' },
  { id: 9, name: 'Éclaireuse', base: 9, rar: 'commun' },
  { id: 10, name: "Garde de l'Arche", base: 10, rar: 'commun' },
  { id: 11, name: 'Danseuse', base: 11, rar: 'commun' },
  // Rares
  { id: 12, name: "Pilote de l'Arche", base: 6, acc: ['aviator', 'scarf'], accent: '#ffb347', rar: 'rare', lvl: 2 },
  { id: 13, name: 'Chatte des Îles', base: 1, acc: ['ears'], accent: '#ff8fd8', rar: 'rare', lvl: 3 },
  { id: 14, name: 'Visière Néon', base: 2, acc: ['visor'], accent: '#5ef2ff', rar: 'rare', lvl: 4 },
  { id: 15, name: 'Ingénieure des Courants', base: 7, acc: ['pack', 'visor'], accent: '#7dffb0', rar: 'rare', lvl: 5 },
  { id: 16, name: 'Corsaire du Vide', base: 8, acc: ['tricorn', 'scarf'], accent: '#ff5a5a', rar: 'rare', lvl: 6 },
  { id: 17, name: 'Mélomane', base: 3, acc: ['phones'], accent: '#c77dff', rar: 'rare', lvl: 7 },
  { id: 18, name: 'Gentleman', base: 4, acc: ['tophat'], accent: '#ffd166', rar: 'rare', lvl: 9 },
  { id: 19, name: 'Antenne', base: 9, acc: ['antenna', 'visor'], accent: '#ff7ae0', rar: 'rare', lvl: 11 },
  { id: 20, name: 'Cornu', base: 0, acc: ['horns'], accent: '#ff9e5e', rar: 'rare', lvl: 13 },
  { id: 21, name: 'Brume', base: 5, acc: ['hood', 'mask'], accent: '#9ff6ff', rar: 'rare', lvl: 15 },
  // Épiques
  { id: 22, name: 'Astronaute du Vide', base: 10, acc: ['helmet', 'pack'], accent: '#5ef2ff', rar: 'epique', lvl: 18 },
  { id: 23, name: 'Sentinelle du Prisme', base: 6, acc: ['shoulders', 'visor'], accent: '#c77dff', rar: 'epique', lvl: 21 },
  { id: 24, name: 'Vagabond', base: 2, acc: ['hood', 'cape'], accent: '#ff7ae0', rar: 'epique', lvl: 24 },
  { id: 25, name: 'Ombre', base: 11, acc: ['visor', 'cape'], accent: '#b14dff', fx: 'shadow', rar: 'epique', lvl: 27 },
  { id: 26, name: 'Aile de Cristal', base: 9, acc: ['wings'], accent: '#9ff6ff', rar: 'epique', lvl: 30 },
  { id: 27, name: 'Chevalier des Îles', base: 4, acc: ['helm', 'cape'], accent: '#ffd166', rar: 'epique', lvl: 33 },
  { id: 28, name: 'Chasseuse de Reliques', base: 1, acc: ['tricorn', 'pack'], accent: '#ffc94d', rar: 'epique', ach: 'relics10' },
  { id: 29, name: 'Duelliste', base: 8, acc: ['mask', 'shoulders'], accent: '#ff4d6d', rar: 'epique', ach: 'kills50' },
  // Légendaires
  { id: 30, name: "Couronne d'Échos", base: 3, acc: ['halo', 'cape'], accent: '#9ff6ff', rar: 'legendaire', lvl: 36 },
  { id: 31, name: 'Spectre', base: 7, acc: ['halo', 'wings'], accent: '#5ef2ff', fx: 'ghost', rar: 'legendaire', lvl: 40 },
  { id: 32, name: 'Souverain', base: 2, acc: ['crown', 'cape'], accent: '#ffc94d', fx: 'gold', rar: 'legendaire', ach: 'win1' },
  { id: 33, name: 'Dernier Écho', base: 11, acc: ['crown', 'wings'], accent: '#ffc94d', fx: 'gold', rar: 'legendaire', ach: 'win10' },
  { id: 34, name: 'Dévoreur de Vide', base: 6, acc: ['horns', 'wings', 'visor'], accent: '#b14dff', fx: 'shadow', rar: 'legendaire', lvl: 45 },
  { id: 35, name: 'Archonte', base: 5, acc: ['halo', 'shoulders', 'cape'], accent: '#ff7ae0', rar: 'legendaire', lvl: 50 },
  // Mana Master : homme chauve, t-shirt blanc, jean, baskets
  { id: 36, name: 'Mana Master', base: 0, rar: 'legendaire', desc: 'Chauve, t-shirt, jean. Le maître du mana.',
    look: { head: 'mini_male_d', hide: ['11,3'], legs: { from: ['13,3', '12,3'], below: -0.03, to: '11,2' }, body: { '3,2': '9,3', '11,2': '11,2', '13,3': '15,3', '12,3': '14,3', '11,3': '13,3', '5,2': '9,3', '9,3': '3,3' } } },
  // Tenues du quotidien (même modèle, couleurs et accessoires différents)
  { id: 37, name: 'Touriste', base: 0, acc: ['cap', 'shades'], accent: '#ff7d8f', rar: 'rare', lvl: 3, look: MA('5,2', '13,3', {}, true) },
  { id: 38, name: 'Rockeuse', base: 1, acc: ['shades'], accent: '#ff4d6d', rar: 'rare', lvl: 5, look: FB('1,3', '1,3') },
  { id: 39, name: 'Bûcheron', base: 0, acc: ['beanie'], accent: '#e0483a', rar: 'rare', lvl: 6, look: MA('9,2', '11,2', { '5,2': '13,3' }) },
  { id: 40, name: 'Skateuse', base: 1, acc: ['capback'], accent: '#7dffb0', rar: 'rare', lvl: 8, look: FB('3,2', '11,2') },
  { id: 41, name: 'Alpiniste', base: 0, acc: ['beanie', 'pack'], accent: '#ffb347', rar: 'rare', lvl: 10, look: MA('7,2', '5,3') },
  { id: 42, name: 'Exploratrice', base: 1, acc: ['safari', 'pack'], accent: '#c9a45a', rar: 'rare', lvl: 12, look: FB('11,3', '13,3') },
  { id: 43, name: 'Plongeur', base: 0, acc: ['goggles'], accent: '#5ef2ff', rar: 'rare', lvl: 14, look: MA('13,2', '1,3', {}, true) },
  { id: 44, name: 'Ninja des Îles', base: 0, acc: ['mask', 'katana'], accent: '#ff4d6d', rar: 'epique', lvl: 17, look: MA('1,3', '1,3', { '5,2': '1,3', '11,3': '9,2' }, true) },
  { id: 45, name: 'Pompière du Volcan', base: 1, acc: ['helm'], accent: '#ff6a2a', rar: 'epique', lvl: 20, metal: '#ff5a3a', look: FB('5,2', '7,2') },
  { id: 46, name: 'Rappeur Néon', base: 0, acc: ['capback', 'phones'], accent: '#b14dff', rar: 'epique', lvl: 23, look: MA('15,2', '1,3', { '5,2': '9,3' }) },
  { id: 47, name: 'Samouraï du Prisme', base: 6, acc: ['shoulders', 'katana'], accent: '#ff4d6d', rar: 'epique', lvl: 26 },
  { id: 48, name: 'Agente Secrète', base: 1, acc: ['shades'], accent: '#5ef2ff', rar: 'epique', lvl: 29, look: FB('5,3', '1,3') },
  { id: 49, name: 'Mage Arcanique', base: 7, acc: ['hood', 'halo'], accent: '#9ff6ff', fx: 'ghost', rar: 'legendaire', lvl: 42 },
  // Exclusifs classés (débloqués en atteignant le rang)
  { id: 50, name: 'Chevalier de Bronze', base: 4, acc: [], armor: 'bronze', accent: '#e08a4a', metal: '#c8803e', fx: 'bronze', rar: 'classe', rank: 1 },
  { id: 51, name: "Chevalière d'Argent", base: 3, acc: [], armor: 'silver', accent: '#dfe8ff', metal: '#d6deec', fx: 'silver', rar: 'classe', rank: 2 },
  { id: 52, name: 'Paladin de Diamant', base: 6, acc: [], armor: 'diamond', accent: '#8ff6ff', metal: '#b8f6ff', fx: 'diamond', rar: 'classe', rank: 3 },
  { id: 53, name: 'ECHOMASTER', base: 11, acc: [], armor: 'echomaster', accent: '#ff5ea8', metal: '#ffcf4d', fx: 'echomaster', rar: 'classe', rank: 4 },
  // Boutique (achetés avec des Éclats gagnés dans les défis) : shop = vendu en boutique, price = prix forcé
  { id: 54, name: 'Écuyer de Jade', base: 4, acc: [], armor: 'jade', accent: '#5fffb0', metal: '#7fe8b8', fx: 'silver', rar: 'epique', shop: true, price: 0, desc: 'Cadeau de la boutique : armure de jade ciselée et tabard brodé.' },
  { id: 55, name: 'Motarde Néon', base: 1, acc: ['visor', 'shoulders'], accent: '#ff4fd8', rar: 'rare', shop: true, look: FB('1,3', '1,3'), desc: 'Cuir noir, visière et épaulières néon.' },
  { id: 56, name: 'Pirate des Nuages', base: 8, acc: ['tricorn', 'katana', 'scarf'], accent: '#ffd166', rar: 'rare', shop: true, desc: 'Sabre au dos, tricorne et foulard au vent.' },
  { id: 57, name: 'Ranger des Îles', base: 0, acc: ['safari', 'pack', 'shades'], accent: '#7dffb0', rar: 'rare', shop: true, look: MA('3,2', '11,3'), desc: 'Paré pour explorer chaque secteur.' },
  { id: 58, name: "Samouraï d'Obsidienne", base: 6, acc: [], armor: 'obsidian', accent: '#ff3a3a', metal: '#3a3448', fx: 'echomaster', rar: 'epique', shop: true, desc: 'Verre volcanique poli, cornes et braises qui s’échappent.' },
  { id: 59, name: 'Gardienne Saphir', base: 3, acc: [], armor: 'sapphire', accent: '#4fa8ff', metal: '#8ab8ff', fx: 'silver', rar: 'epique', shop: true, desc: 'Heaume ailé, cape royale et éclats de lumière.' },
  { id: 60, name: 'Dragon Rubis', base: 4, acc: [], armor: 'ruby', accent: '#ff3a2a', metal: '#c8303a', fx: 'bronze', rar: 'legendaire', shop: true, desc: 'Ailes de feu, cercle de forge au sol, pluie de braises.' },
  { id: 61, name: 'Paladin Solaire', base: 11, acc: [], armor: 'sun', accent: '#ffd84a', metal: '#ffe7a0', fx: 'gold', rar: 'legendaire', shop: true, desc: 'Or blanc, ailes de cristal, halo de lumière au sol.' },
  { id: 62, name: 'Néant Stellaire', base: 6, acc: [], armor: 'nebula', accent: '#5ef2ff', metal: '#9ff6ff', fx: 'diamond', rar: 'mythique', shop: true, desc: 'Cape cosmique animée, halo runique, cristaux en orbite, nuée d’étoiles.' },
  { id: 63, name: 'Archange Prismatique', base: 1, acc: [], armor: 'rose', accent: '#ff7ae0', metal: '#f4a8c4', fx: 'echomaster', rar: 'mythique', shop: true, desc: 'Or rose, couronne, ailes de cristal, runes et lumière en spirale.' },
  // Exclusifs caisse (cas) : uniquement dans les Caisses de Héros et les Caisses Légendaires
  { id: 64, name: 'Saboteur Néon', base: 0, acc: ['goggles', 'mask', 'antenna'], accent: '#5ef2ff', rar: 'rare', cas: true, desc: 'Lunettes de vision, masque et antenne lumineux.' },
  { id: 65, name: 'Dandy Écarlate', base: 8, acc: ['tophat', 'shades', 'scarf'], accent: '#ff4d6d', rar: 'rare', cas: true, desc: 'Haut-de-forme, lunettes noires et foulard rouge.' },
  { id: 66, name: 'Faucon Doré', base: 9, acc: ['crown', 'visor', 'wings'], accent: '#ffc94d', fx: 'gold', rar: 'epique', cas: true, desc: 'Corps doré, couronne, visière et ailes.' },
  { id: 67, name: 'Moine du Vide', base: 5, acc: ['hood', 'halo'], accent: '#b14dff', fx: 'ghost', rar: 'epique', cas: true, desc: 'Capuche, halo violet et corps spectral.' },
  { id: 68, name: 'Duchesse de Perle', base: 3, acc: [], armor: 'perle', accent: '#ffe6f4', metal: '#f2e8f0', fx: 'silver', rar: 'epique', cas: true, desc: 'Armure nacrée, plumet et tabard brodé d’or.' },
  { id: 69, name: 'Lame Écarlate', base: 11, acc: [], armor: 'sang', accent: '#ff2a3a', metal: '#a0101c', fx: 'bronze', rar: 'epique', cas: true, desc: 'Armure rouge sang, couronne et cape noire.' },
  { id: 70, name: 'Valkyrie de Givre', base: 1, acc: [], armor: 'givre', accent: '#9ff6ff', metal: '#cdeefe', fx: 'diamond', rar: 'legendaire', cas: true, desc: 'Heaume ailé, ailes de glace et sceau de givre au sol.' },
  { id: 71, name: 'Roi des Cendres', base: 4, acc: [], armor: 'cendre', accent: '#ff6a1a', metal: '#3a3634', fx: 'bronze', rar: 'legendaire', cas: true, desc: 'Acier calciné, ailes de braise et pluie d’étincelles.' },
  { id: 72, name: 'Seigneur Émeraude', base: 6, acc: [], armor: 'emeraude', accent: '#3affa0', metal: '#20c070', fx: 'gold', rar: 'legendaire', cas: true, desc: 'Couronne, halo, ailes de cristal et cape émeraude.' },
  { id: 73, name: 'Fléau Toxique', base: 0, acc: [], armor: 'toxique', accent: '#9aff2a', metal: '#3a6a10', fx: 'echomaster', rar: 'legendaire', cas: true, desc: 'Cornes, ailes d’énergie acide et runes vénéneuses.' },
  { id: 74, name: 'Oracle d’Améthyste', base: 7, acc: [], armor: 'amethyste', accent: '#c77dff', metal: '#9a4adf', fx: 'echomaster', rar: 'mythique', cas: true, desc: 'Cape cosmique, cristaux en orbite, halo et runes violettes.' },
  { id: 75, name: 'Seigneur des Abysses', base: 11, acc: [], armor: 'abysse', accent: '#2affe0', metal: '#0a5a6a', fx: 'diamond', rar: 'mythique', cas: true, desc: 'Armure des grands fonds, ailes d’énergie et cristaux en orbite.' },
];
export const skinById = (id) => SKINS[((id | 0) % SKINS.length + SKINS.length) % SKINS.length];

// Couleurs de planeur débloquables (index → couleur) : la couleur du joueur reste le choix par défaut
export const ACH = {
  win1: 'Gagner une manche',
  win10: 'Gagner 10 manches',
  kills50: '50 éliminations au total',
  relics10: 'Ouvrir 10 reliquaires',
};
