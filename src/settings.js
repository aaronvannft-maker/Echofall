// Paramètres persistants
const KEY = 'echofall.settings.v1';
export const isTouch = () => ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (isTouch() && Math.min(screen.width, screen.height) < 820);

export const DEFAULT_BINDS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', crouch: 'KeyC', sprint: 'ShiftLeft',
  fire: 'Mouse0', ads: 'Mouse2', reload: 'KeyR', interact: 'KeyE', grapple: 'KeyF', pulse: 'KeyQ',
  slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', swap: 'KeyX',
  heal1: 'Digit4', heal2: 'Digit5', shield1: 'Digit6', shield2: 'Digit7', grenade: 'KeyG', smoke: 'KeyT', inspect: 'KeyY',
  ping: 'Mouse1', map: 'KeyM', inventory: 'Tab', pause: 'KeyP', creative: 'KeyB', emote: 'KeyV',
  echoUp: 'Space', echoDown: 'KeyC',
};
export const BIND_LABELS = {
  forward: 'Avancer', back: 'Reculer', left: 'Gauche', right: 'Droite', jump: 'Sauter / Planer', crouch: 'Accroupi / Glissade', sprint: 'Courir',
  fire: 'Tirer', ads: 'Viser', reload: 'Recharger', interact: 'Interagir / Ramasser', grapple: "Ancre (grappin)", pulse: 'Pulsation de Résonance',
  slot1: 'Arme 1', slot2: 'Arme 2', slot3: 'Poings', swap: "Changer d'arme",
  heal1: 'Pansement', heal2: 'Kit de soin', shield1: 'Cellule de bouclier', shield2: 'Batterie de bouclier', grenade: 'Grenade à onde', smoke: 'Grenade brume', inspect: 'Inspecter (arme / couteau)',
  ping: 'Marquer (ping)', map: 'Carte', inventory: 'Inventaire', pause: 'Pause / Menu (+ Échap)', creative: 'Menu créatif (bac à sable)', emote: 'Roue des émotes',
  echoUp: 'Monter', echoDown: 'Descendre',
  healBest: 'Meilleur soin dispo', shieldBest: 'Meilleur bouclier dispo',
};
// Manette (disposition standard) : numéro du bouton, -1 = aucun
export const DEFAULT_PAD = {
  jump: 0, crouch: 1, reload: 2, interact: 2, swap: 3, grapple: 4, grenade: 5, ads: 6, fire: 7, map: 8, pause: 9,
  sprint: 10, pulse: 11, healBest: 12, shieldBest: 13, ping: 14, inventory: 15, echoUp: 0, echoDown: 1,
  smoke: -1, inspect: -1, creative: -1, emote: -1, slot1: -1, slot2: -1, slot3: -1, heal1: -1, heal2: -1, shield1: -1, shield2: -1,
};
export const PAD_GROUPS = [
  ['Déplacements (stick gauche pour marcher)', ['jump', 'crouch', 'sprint']],
  ['Combat (stick droit pour viser)', ['fire', 'ads', 'reload', 'swap', 'slot1', 'slot2', 'slot3', 'grenade', 'smoke', 'inspect']],
  ['Actions', ['interact', 'grapple', 'pulse', 'ping']],
  ['Soins & bouclier', ['healBest', 'shieldBest', 'heal1', 'heal2', 'shield1', 'shield2']],
  ['Mode Écho (fantôme)', ['echoUp', 'echoDown']],
  ['Interface', ['map', 'inventory', 'pause', 'creative', 'emote']],
];
// Sur manette, Ramasser et Recharger partagent X par défaut (ramasser si un objet est visé)
export function padClash(a, b) {
  if ((a === 'interact' && b === 'reload') || (a === 'reload' && b === 'interact')) return false;
  return bindsClash(a, b);
}
// Groupes affichés dans Paramètres > Contrôles
export const BIND_GROUPS = [
  ['Déplacements', ['forward', 'back', 'left', 'right', 'jump', 'crouch', 'sprint']],
  ['Combat', ['fire', 'ads', 'reload', 'slot1', 'slot2', 'slot3', 'swap', 'grenade', 'smoke', 'inspect']],
  ['Actions', ['interact', 'grapple', 'pulse', 'ping']],
  ['Soins & bouclier', ['heal1', 'heal2', 'shield1', 'shield2']],
  ['Mode Écho (fantôme)', ['echoUp', 'echoDown']],
  ['Interface', ['map', 'inventory', 'pause', 'creative', 'emote']],
];
// Deux actions ne peuvent pas partager une touche si elles servent au même moment.
// Les touches du mode Écho peuvent reprendre celles du saut / accroupi (on ne fait jamais les deux à la fois).
const ECHO_ACTS = ['echoUp', 'echoDown'], UI_ACTS = ['map', 'inventory', 'pause', 'creative', 'emote'];
export function bindsClash(a, b) {
  if (a === b) return false;
  const ea = ECHO_ACTS.includes(a), eb = ECHO_ACTS.includes(b);
  if (ea === eb) return true;
  return UI_ACTS.includes(a) || UI_ACTS.includes(b);
}

export const DEFAULTS = {
  name: 'Voyageur' + Math.floor(Math.random() * 900 + 100), color: Math.floor(Math.random() * 12), skin: Math.floor(Math.random() * 12),
  sens: 1, adsSens: 0.75, touchSens: 1, padSens: 1, invertY: false, fov: 85,
  adsHold: true, crouchToggle: false, sprintToggle: false, autoSprint: false, autoPickup: true,
  aimAssist: true, autoFire: false,
  quality: 'ultra', renderScale: 1, viewDist: 1000, showFps: false,
  master: 0.8, sfx: 1, music: 0.35,
  colorblind: 'none', soundViz: true, reduceMotion: false, uiScale: 1, hudOpacity: 1,
  crosshair: 'cross', crossColor: '#ffffff', crossSize: 1, highContrast: false, dmgNumbers: true, subtitles: true, vibrate: true,
  touchMode: 'auto', touchOpacity: 0.55, buttonSize: 1, leftFire: true, autoFullscreen: true, iosFsHelpSeen: false,
  turnUrl: '', turnUser: '', turnPass: '',
  binds: { ...DEFAULT_BINDS },
  padBinds: { ...DEFAULT_PAD }, padDeadzone: 0.15, padSwapSticks: false, padVibration: true,
  touchLayout: {}, // disposition tactile perso : { bouton: { x, y (fractions de l'écran), s (taille), hide } }
  glider: 0, gloves: 0,
  tutorialDone: false,
  sv: 0,
};

// ---- Sauvegarde « sûre » ----
// Les réglages restent dans le navigateur (localStorage) d'une mise à jour à l'autre.
// Une copie de secours est écrite à chaque sauvegarde : si la copie principale est illisible, on repart de la copie.
// Chaque valeur est vérifiée (type, plage) : une valeur abîmée revient à sa valeur par défaut au lieu de tout effacer.
const BAK = KEY + '.bak';
const SV = 2; // version du format : 2 = graphismes au max par défaut, touches du mode Écho, disposition tactile
const QUALITIES = ['low', 'med', 'high', 'ultra'];
function readRaw(k) { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } }
function sanitize(raw) {
  const out = JSON.parse(JSON.stringify(DEFAULTS));
  out.name = DEFAULTS.name; out.color = DEFAULTS.color; out.skin = DEFAULTS.skin;
  for (const k in DEFAULTS) {
    if (k === 'binds' || k === 'padBinds' || k === 'touchLayout' || !(k in raw)) continue;
    const d = DEFAULTS[k], v = raw[k];
    if (typeof v === typeof d && (typeof v !== 'number' || Number.isFinite(v))) out[k] = v;
  }
  if (out.quality === 'medium') out.quality = 'med';
  if (!QUALITIES.includes(out.quality)) out.quality = DEFAULTS.quality;
  out.binds = { ...DEFAULT_BINDS };
  if (raw.binds && typeof raw.binds === 'object') for (const a in DEFAULT_BINDS) if (typeof raw.binds[a] === 'string') out.binds[a] = raw.binds[a];
  out.padBinds = { ...DEFAULT_PAD };
  if (raw.padBinds && typeof raw.padBinds === 'object') for (const a in DEFAULT_PAD) { const v = raw.padBinds[a]; if (Number.isInteger(v) && v >= -1 && v < 32) out.padBinds[a] = v; }
  out.touchLayout = {};
  if (raw.touchLayout && typeof raw.touchLayout === 'object') for (const b in raw.touchLayout) {
    const L = raw.touchLayout[b]; if (!L || typeof L !== 'object') continue;
    const e = {};
    if (Number.isFinite(L.x) && Number.isFinite(L.y)) { e.x = Math.min(1, Math.max(0, L.x)); e.y = Math.min(1, Math.max(0, L.y)); }
    if (Number.isFinite(L.s)) e.s = Math.min(2, Math.max(0.5, L.s));
    if (L.hide) e.hide = true;
    out.touchLayout[b] = e;
  }
  // migrations
  if ((raw.sv | 0) < 2) { out.quality = 'ultra'; out.renderScale = 1; out.viewDist = 1000; }
  out.sv = SV;
  return out;
}
export function loadSettings() {
  const raw = readRaw(KEY) || readRaw(BAK) || {};
  const s = sanitize(raw);
  saveSettings(s);
  return s;
}
export function saveSettings(s) {
  try { const j = JSON.stringify(s); localStorage.setItem(KEY, j); localStorage.setItem(BAK, j); } catch (e) { /* stockage plein ou bloqué : on garde les réglages en mémoire */ }
}
// Petite demande au navigateur de ne pas effacer nos données (stockage « persistant »), quand c'est possible.
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then((p) => { if (!p) navigator.storage.persist().catch(() => {}); }).catch(() => {}); } catch (e) { /* ignore */ }
export const IS_MOBILE = mobile;

// Palettes pour daltonisme : [danger/ennemi, alerte secteur, allié, réticule touché]
export const PALETTES = {
  none: { enemy: '#ff4d6d', warn: '#ff5a5a', ally: '#5ef2ff', hit: '#ffffff', head: '#ffd166' },
  protan: { enemy: '#ffb000', warn: '#ffb000', ally: '#648fff', hit: '#ffffff', head: '#ffe14d' },
  deutan: { enemy: '#fe6100', warn: '#fe6100', ally: '#648fff', hit: '#ffffff', head: '#ffe14d' },
  tritan: { enemy: '#ff3b8b', warn: '#ff3b8b', ally: '#2ec4b6', hit: '#ffffff', head: '#ff9f1c' },
};
