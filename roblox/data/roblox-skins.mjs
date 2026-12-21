// Skins propres à la version Roblox (passe de combat, Pass VIP), ajoutés à la suite des skins du web par
// tools/export-data.mjs. IDs à partir de 1000 pour ne jamais croiser ceux du web ; ne jamais les renuméroter.
export const SKINS = [
  // Passe de combat, saison 1 : ligne gratuite
  { id: 1000, name: 'Éclaireur du Premier Écho', base: 9, acc: [], accent: '#5ec8ff', metal: '#d8e2f0', fx: 'silver', rar: 'rare', pass: 1, desc: 'Passe de combat, saison 1 (gratuit).' },
  { id: 1001, name: 'Garde des Cendres', base: 6, acc: [], accent: '#ff7a3d', metal: '#3a3a44', fx: 'bronze', rar: 'epique', pass: 1, desc: 'Passe de combat, saison 1 (gratuit). Armure noircie, braises aux épaules.' },
  // Passe de combat, saison 1 : ligne payante
  { id: 1002, name: 'Chevalier Prisme', base: 10, acc: [], accent: '#a98bff', metal: '#e8e4ff', fx: 'silver', rar: 'epique', pass: 1, desc: 'Passe de combat, saison 1. Plaques de cristal qui décomposent la lumière.' },
  { id: 1003, name: 'Spectre d’Orage', base: 8, acc: [], accent: '#3dd6ff', metal: '#1c2a3a', fx: 'gold', rar: 'legendaire', pass: 1, desc: 'Passe de combat, saison 1. Cape d’éclairs, pas qui crépitent.' },
  { id: 1004, name: 'Sentinelle Solaire', base: 11, acc: [], accent: '#ffcf3d', metal: '#fff1c2', fx: 'gold', rar: 'legendaire', pass: 1, desc: 'Passe de combat, saison 1. Or blanc et couronne de rayons.' },
  { id: 1005, name: 'Archonte du Vide', base: 4, acc: [], accent: '#b04dff', metal: '#120a1f', fx: 'void', rar: 'mythique', pass: 1, desc: 'Passe de combat, saison 1, palier 50. Fragments noirs en orbite, trou noir au-dessus de la tête.' },
  // Pass VIP
  { id: 1006, name: 'Lion d’Or (VIP)', base: 0, acc: [], accent: '#ffd84a', metal: '#7a4a12', fx: 'gold', rar: 'legendaire', vip: true, desc: 'Tenue exclusive du Pass VIP.' },
];
