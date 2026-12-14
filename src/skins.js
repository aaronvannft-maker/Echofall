// Skins : un personnage de base + des accessoires + une couleur d'accent (+ un effet de matière).
// Les identifiants sont stables (sauvegardés et envoyés sur le réseau) : ne jamais les renuméroter.
export const RARITIES = {
  commun: { label: 'Commun', color: '#b9c2d0' },
  rare: { label: 'Rare', color: '#5ec8ff' },
  epique: { label: 'Épique', color: '#c77dff' },
  legendaire: { label: 'Légendaire', color: '#ffc94d' },
};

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
];
export const skinById = (id) => SKINS[((id | 0) % SKINS.length + SKINS.length) % SKINS.length];

// Couleurs de planeur débloquables (index → couleur) : la couleur du joueur reste le choix par défaut
export const ACH = {
  win1: 'Gagner une manche',
  win10: 'Gagner 10 manches',
  kills50: '50 éliminations au total',
  relics10: 'Ouvrir 10 reliquaires',
};
