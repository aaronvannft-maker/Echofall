// Paramètres persistants
const KEY = 'echofall.settings.v1';
export const isTouch = () => ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (isTouch() && Math.min(screen.width, screen.height) < 820);

export const DEFAULT_BINDS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', crouch: 'KeyC', sprint: 'ShiftLeft',
  fire: 'Mouse0', ads: 'Mouse2', reload: 'KeyR', interact: 'KeyE', grapple: 'KeyF', pulse: 'KeyQ',
  slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', swap: 'KeyX',
  heal1: 'Digit4', heal2: 'Digit5', shield1: 'Digit6', shield2: 'Digit7', grenade: 'KeyG', smoke: 'KeyT',
  ping: 'Mouse1', map: 'KeyM', inventory: 'Tab',
};
export const BIND_LABELS = {
  forward: 'Avancer', back: 'Reculer', left: 'Gauche', right: 'Droite', jump: 'Sauter / Planer', crouch: 'Accroupi / Glissade', sprint: 'Courir',
  fire: 'Tirer', ads: 'Viser', reload: 'Recharger', interact: 'Interagir / Ramasser', grapple: "Ancre (grappin)", pulse: 'Pulsation de Résonance',
  slot1: 'Arme 1', slot2: 'Arme 2', slot3: 'Poings', swap: "Changer d'arme",
  heal1: 'Pansement', heal2: 'Kit de soin', shield1: 'Cellule de bouclier', shield2: 'Batterie de bouclier', grenade: 'Grenade à onde', smoke: 'Grenade brume',
  ping: 'Marquer (ping)', map: 'Carte', inventory: 'Inventaire',
};

export const DEFAULTS = {
  name: 'Voyageur' + Math.floor(Math.random() * 900 + 100), color: Math.floor(Math.random() * 12), skin: Math.floor(Math.random() * 12),
  sens: 1, adsSens: 0.75, touchSens: 1, padSens: 1, invertY: false, fov: 85,
  adsHold: true, crouchToggle: false, sprintToggle: false, autoSprint: false, autoPickup: true,
  aimAssist: true, autoFire: false,
  quality: mobile ? 'low' : 'high', renderScale: mobile ? 0.8 : 1, viewDist: mobile ? 450 : 700, showFps: false,
  master: 0.8, sfx: 1, music: 0.35,
  colorblind: 'none', soundViz: true, reduceMotion: false, uiScale: 1, hudOpacity: 1,
  crosshair: 'cross', crossColor: '#ffffff', crossSize: 1, highContrast: false, dmgNumbers: true, subtitles: true,
  touchMode: 'auto', touchOpacity: 0.55, buttonSize: 1, leftFire: true, autoFullscreen: true, iosFsHelpSeen: false,
  turnUrl: '', turnUser: '', turnPass: '',
  binds: { ...DEFAULT_BINDS },
  tutorialDone: false,
};

export function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { ...DEFAULTS, ...s, binds: { ...DEFAULT_BINDS, ...(s.binds || {}) } };
  } catch (e) { return { ...DEFAULTS, binds: { ...DEFAULT_BINDS } }; }
}
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ } }
export const IS_MOBILE = mobile;

// Palettes pour daltonisme : [danger/ennemi, alerte secteur, allié, réticule touché]
export const PALETTES = {
  none: { enemy: '#ff4d6d', warn: '#ff5a5a', ally: '#5ef2ff', hit: '#ffffff', head: '#ffd166' },
  protan: { enemy: '#ffb000', warn: '#ffb000', ally: '#648fff', hit: '#ffffff', head: '#ffe14d' },
  deutan: { enemy: '#fe6100', warn: '#fe6100', ally: '#648fff', hit: '#ffffff', head: '#ffe14d' },
  tritan: { enemy: '#ff3b8b', warn: '#ff3b8b', ally: '#2ec4b6', hit: '#ffffff', head: '#ff9f1c' },
};
