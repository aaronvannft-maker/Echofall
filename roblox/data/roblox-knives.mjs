// Couteaux « Légende » propres à la version Roblox : un tirage à part à chaque caisse ouverte, avec sa
// cinématique 3D. Ajoutés à la suite des couteaux et finitions du web par tools/export-data.mjs.
// IDs à partir de 1000, jamais renumérotés. odds : 1 chance sur odds caisses.
export const FINISHES = {
  mille_echos: { name: 'Mille échos', pat: 'echo', cols: ['#0c0820', '#8f7aff', '#e6dcff', '#ffffff'], metal: 0.8, glow: 1.4, anim: true, fx: 'star', rar: 'ultra' },
  foudre_roc: { name: 'Foudre dans le rocher', pat: 'foudre', cols: ['#1a1f2a', '#3dd6ff', '#e8fbff', '#ffffff'], metal: 0.9, glow: 1.6, anim: true, fx: 'spark', rar: 'ultra' },
  tempete_glace: { name: 'Tempête de glace', pat: 'glace', cols: ['#d9f4ff', '#7fd8ff', '#2a7fd0', '#ffffff'], metal: 0.95, glow: 1.2, anim: true, fx: 'glint', rar: 'ultra' },
  forge_vide: { name: 'Forge du Vide', pat: 'vide', cols: ['#07020d', '#b04dff', '#ff5ef0', '#ffffff'], metal: 0.7, glow: 1.6, anim: true, fx: 'star', rar: 'ultra' },
  eruption: { name: 'Éruption', pat: 'lave', cols: ['#1a0602', '#ff3d00', '#ffae00', '#fff1b0'], metal: 0.5, glow: 1.7, anim: true, fx: 'ember', rar: 'ultra' },
  abysse_noir: { name: 'Abysse', pat: 'abysse', cols: ['#01040a', '#0a3a6a', '#2affd5', '#9affff'], metal: 0.8, glow: 1.5, anim: true, fx: 'glint', rar: 'ultra' },
  meteore: { name: 'Météore', pat: 'meteore', cols: ['#140a06', '#ff6a1a', '#ffd36a', '#ffffff'], metal: 0.6, glow: 1.8, anim: true, fx: 'ember', rar: 'ultra' },
};
export const KNIVES = [
  { id: 1000, type: 'papillon', f: 'mille_echos', lvl: 0, rar: 'couteau', grade: 'ultra', price: 0, legend: 'mille_echos', odds: 500 },
  { id: 1001, type: 'baionnette', f: 'foudre_roc', lvl: 0, rar: 'couteau', grade: 'ultra', price: 0, legend: 'foudre_roc', odds: 2000 },
  { id: 1002, type: 'chasse', f: 'tempete_glace', lvl: 0, rar: 'couteau', grade: 'ultra', price: 0, legend: 'tempete_glace', odds: 5000 },
  { id: 1003, type: 'griffe', f: 'forge_vide', lvl: 0, rar: 'couteau', grade: 'ultra', price: 0, legend: 'forge_vide', odds: 10000 },
  { id: 1004, type: 'pliant', f: 'eruption', lvl: 0, rar: 'couteau', grade: 'ultra', price: 0, legend: 'eruption', odds: 25000 },
  { id: 1005, type: 'karambit', f: 'abysse_noir', lvl: 0, rar: 'couteau', grade: 'ultra', price: 0, legend: 'abysse_noir', odds: 100000 },
  { id: 1006, type: 'karambit', f: 'meteore', lvl: 0, rar: 'couteau', grade: 'ultra', price: 0, legend: 'meteore', odds: 1000000 },
];
