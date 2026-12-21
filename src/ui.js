// Interface : menus, HUD, cartes, inventaire
import { SKINS, RARITIES, skinById } from './skins.js';
import { GLIDERS, GLOVES } from './gear.js';
import { TITLES, MASTERY, masteryOf, xpToNext } from './progress.js';
import { WEAPONS, WEAPON_KEYS, ITEMS, ITEM_KEYS, AMMO, RARITY, ARMOR_MAX, PLAYER_COLORS, BIOMES, VERSION, BUILD, HEX_R, F, ECHO, SECTOR_EVENTS, MAPS, MAP_KEYS, ANOMALIES, ANOMALY_KEYS, CONTRACTS } from './config.js';
import { hexCorners, PIECES, PIECE_KEYS } from './world.js';
import { fmtMs } from './build.js';
import { shipPos } from './world.js';
import { esc, fmtTime, clamp } from './util.js';
import { EMOTES, EMOTE_KEYS } from './assets.js';
import { ARMOR_THEMES } from './armor.js';
import { OUTFITS } from './outfits.js';
import { CURRENCY, COS_RAR, FINISHES, WSKINS, KNIVES, KNIFE_TYPES, KNIFE_KEYS, CASES, caseOdds, rollCase, dropOdds, wskinById, knifeById, knifeName, wskinName } from './cosmetics.js';
import { tension, reveal } from './caseReveal.js';
import { TIERS, tierOf, tierProgress, rankLabel, seasonNow, ELO_GAIN, eloFee } from './ranked.js';
import { BIND_LABELS, DEFAULT_BINDS, DEFAULT_PAD, PAD_GROUPS, padClash, DEFAULTS, BIND_GROUPS, bindsClash, PALETTES, isTouch, IS_MOBILE } from './settings.js';

const $ = (s, r = document) => r.querySelector(s);
// emblèmes des rangs classés : non classé, bronze, argent, diamant, ECHOMASTER
const RANK_ICO = ['◇', '⛉', '⛊', '◆', '✦'];
// « il y a 3 min » pour l'heure de la dernière sauvegarde en ligne
const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? "à l'instant" : s < 3600 ? `il y a ${Math.floor(s / 60)} min` : s < 86400 ? `il y a ${Math.floor(s / 3600)} h` : 'le ' + new Date(t).toLocaleDateString('fr-FR'); };

const SCHEMA = [
  { tab: 'Contrôles', items: [
    { k: 'sens', label: 'Sensibilité souris', type: 'range', min: 0.1, max: 4, step: 0.05 },
    { k: 'adsSens', label: 'Multiplicateur en visée', type: 'range', min: 0.2, max: 1.5, step: 0.05 },
    { k: 'invertY', label: "Inverser l'axe vertical", type: 'toggle' },
    { k: 'adsHold', label: 'Visée : maintenir (désactivé = basculer)', type: 'toggle' },
    { k: 'crouchToggle', label: 'Accroupi : basculer', type: 'toggle' },
    { k: 'sprintToggle', label: 'Course : basculer', type: 'toggle' },
    { k: 'autoSprint', label: 'Course automatique', type: 'toggle' },
    { k: 'autoPickup', label: 'Ramassage auto. (munitions & soins)', type: 'toggle' },
    { k: 'aimAssist', label: 'Assistance à la visée (tactile / manette)', type: 'toggle' },
    { type: 'binds' },
  ] },
  { tab: 'Manette', items: [
    { type: 'padstatus' },
    { k: 'padSens', label: 'Sensibilité de visée', type: 'range', min: 0.2, max: 3, step: 0.05 },
    { k: 'padDeadzone', label: 'Zone morte des sticks', type: 'range', min: 0.05, max: 0.4, step: 0.01, note: 'Augmente si le personnage bouge tout seul' },
    { k: 'padSwapSticks', label: 'Inverser les sticks (gaucher)', type: 'toggle' },
    { k: 'invertY', label: "Inverser l'axe vertical", type: 'toggle' },
    { k: 'aimAssist', label: 'Assistance à la visée', type: 'toggle' },
    { k: 'padVibration', label: 'Vibrations', type: 'toggle' },
    { type: 'padbinds' },
  ] },
  { tab: 'Tactile', items: [
    { k: 'touchMode', label: 'Contrôles tactiles', type: 'select', opts: [['auto', 'Automatique'], ['on', 'Toujours'], ['off', 'Jamais']] },
    { k: 'autoFullscreen', label: 'Plein écran automatique', type: 'toggle', note: "Sur iPhone : installe le jeu sur l'écran d'accueil (Partager → Sur l'écran d'accueil)" },
    { k: 'touchSens', label: 'Sensibilité tactile', type: 'range', min: 0.2, max: 3, step: 0.05 },
    { k: 'autoFire', label: 'Tir automatique sur cible', type: 'toggle' },
    { k: 'leftFire', label: 'Bouton de tir à gauche', type: 'toggle' },
    { k: 'buttonSize', label: 'Taille des boutons', type: 'range', min: 0.7, max: 1.5, step: 0.05 },
    { k: 'touchOpacity', label: 'Opacité des boutons', type: 'range', min: 0.2, max: 1, step: 0.05 },
    { type: 'action', act: 'touchedit', label: 'Disposition des boutons', btn: 'Modifier la disposition', note: 'Déplace, agrandis, rapetisse ou masque chaque bouton' },
  ] },
  { tab: 'Graphismes', items: [
    { k: 'quality', label: 'Qualité graphique', type: 'select', opts: [['ultra', 'Ultra (max)'], ['high', 'Haute'], ['med', 'Moyenne'], ['low', 'Basse (vieux téléphones)']], note: 'Ultra : ombres douces, halos lumineux, herbe dense, eau animée. Baisse si ça rame. Appliqué à la prochaine manche.' },
    { k: 'renderScale', label: 'Résolution de rendu', type: 'range', min: 0.4, max: 1, step: 0.05 },
    { k: 'fov', label: 'Champ de vision (FOV)', type: 'range', min: 60, max: 110, step: 1 },
    { k: 'viewDist', label: "Distance d'affichage", type: 'range', min: 250, max: 1000, step: 10 },
    { k: 'showFps', label: 'Afficher les FPS', type: 'toggle' },
  ] },
  { tab: 'Audio', items: [
    { k: 'master', label: 'Volume général', type: 'range', min: 0, max: 1, step: 0.05 },
    { k: 'sfx', label: 'Effets', type: 'range', min: 0, max: 1, step: 0.05 },
    { k: 'music', label: 'Ambiance musicale', type: 'range', min: 0, max: 1, step: 0.05 },
  ] },
  { tab: 'Accessibilité', items: [
    { k: 'colorblind', label: 'Palette daltonisme', type: 'select', opts: [['none', 'Standard'], ['protan', 'Protanopie'], ['deutan', 'Deutéranopie'], ['tritan', 'Tritanopie']] },
    { k: 'soundViz', label: 'Visualisation des sons (tirs, pas)', type: 'toggle' },
    { k: 'subtitles', label: 'Sous-titres des événements', type: 'toggle' },
    { k: 'dmgNumbers', label: 'Chiffres de dégâts', type: 'toggle' },
    { k: 'reduceMotion', label: 'Réduire les mouvements (pas de secousses ni ralentis)', type: 'toggle' },
    { k: 'vibrate', label: 'Vibrations du téléphone', type: 'toggle' },
    { k: 'highContrast', label: 'HUD contrasté', type: 'toggle' },
    { k: 'uiScale', label: "Taille de l'interface", type: 'range', min: 0.75, max: 1.5, step: 0.05 },
    { k: 'hudOpacity', label: 'Opacité du HUD', type: 'range', min: 0.4, max: 1, step: 0.05 },
    { k: 'crosshair', label: 'Réticule', type: 'select', opts: [['cross', 'Croix dynamique'], ['dot', 'Point'], ['circle', 'Cercle'], ['chevron', 'Chevron']] },
    { k: 'crossColor', label: 'Couleur du réticule', type: 'color' },
    { k: 'crossSize', label: 'Taille du réticule', type: 'range', min: 0.5, max: 2, step: 0.05 },
  ] },
  { tab: 'Réseau', items: [
    { type: 'info', html: 'ECHOFALL utilise WebRTC (pair-à-pair). Si un ami n’arrive pas à rejoindre (réseau mobile strict, entreprise…), ajoute un serveur TURN.' },
    { k: 'turnUrl', label: 'Serveur TURN (ex. turn:mon-serveur:3478)', type: 'text' },
    { k: 'turnUser', label: 'Identifiant TURN', type: 'text' },
    { k: 'turnPass', label: 'Mot de passe TURN', type: 'text' },
  ] },
];

const HOWTO = `
<h3>Le principe</h3>
<p>Tu sautes de <b>l'Arche</b> au-dessus d'un archipel de <b>19 secteurs flottants</b>. Ramasse armes et objets, élimine les autres <b>Voyageurs</b>, et sois le dernier debout. Pas de cercle de tempête ici : <b>ce sont les îles elles-mêmes qui tombent dans le Vide</b>.</p>
<div class="cards">
<div class="card"><b>⚠ La Chute</b><p>Régulièrement, des secteurs deviennent <span class="warnc">instables</span> (rideau rouge). 30 s plus tard, ils s'effondrent. Le dernier secteur restant, <b>le Cœur</b>, est révélé en milieu de partie. À la fin, le Vide inflige des dégâts continus.</p></div>
<div class="card"><b>✧ L'Écho</b><p>Éliminé une première fois avant la fin de partie ? Tu deviens un <b>Écho</b> : un fantôme qui vole. Récupère <b>3 éclats</b> en 40 s pour renaître (50 PV + pistolet). Les ennemis peuvent voir et <b>disperser</b> ton Écho.</p></div>
<div class="card"><b>⚓ L'Ancre</b><p>Grappin à 2 charges (recharge 9 s). Vise une surface à moins de 60 m pour t'y projeter : fuir un secteur qui tombe, prendre un toit, surprendre un ennemi.</p></div>
<div class="card"><b>◉ La Résonance</b><p>Ta jauge se remplit avec le temps, les dégâts et les éliminations. À 100 %, lance une <b>Pulsation</b> qui révèle les ennemis à 75 m pendant 6 s… mais ils sauront qu'ils sont repérés et verront ta position.</p></div>
<div class="card"><b>⬆ Les Courants</b><p>Les colonnes de vent turquoise te soulèvent dans les airs et rouvrent ton planeur : parfait pour traverser la carte.</p></div>
<div class="card"><b>🚙 Véhicules</b><p>Voitures sur les routes et en ville, bateaux aux pontons des lagons, hélicoptères sur les héliports. Approche-toi et interagis pour monter (et pour descendre). À pleine vitesse, une voiture <b>renverse</b> les ennemis.</p></div>
<div class="card"><b>🎮 Modes de jeu</b><p>Dans le salon, l'hôte choisit : <b>Battle royale</b>, <b>Classé</b> (rangs Bronze → ECHOMASTER, skins exclusifs), <b>Arène</b> 1v1 à 4v4 en manches, ou <b>Bac à sable</b> (réapparition, mode créatif).</p></div>
<div class="card"><b>✦ Fusion & Reliquaires</b><p>Ramasse une arme <b>identique et de même rareté</b> que la tienne pour la <b>fusionner</b> au niveau supérieur. Deux <b>Reliquaires</b> dorés tombent pendant la partie : butin légendaire et le <b>Lance-grenades</b>.</p></div>
</div>
<h3>Mouvement</h3>
<p>Course, <b>glissade</b> (s'accroupir en courant), saut, planeur, Ancre. Aucun dégât de chute. L'<b>onde</b> d'une grenade à onde te projette aussi : sers-t'en pour sauter très haut !</p>
<h3>Bouclier & soins</h3>
<p>Les <b>plaques d'armure</b> donnent un bouclier max de 50 à 125 selon la rareté. Recharge-le avec les cellules et batteries. Les pansements et kits rendent des PV.</p>
<h3>Multijoueur</h3>
<p>Crée un salon et partage le <b>code à 5 lettres</b> ou le lien. Jusqu'à 24 joueurs ; les places libres sont complétées par des bots. Modes Solo, Duo, Trio. L'hôte fait tourner la partie : il doit garder le jeu au premier plan.</p>
`;

const ARMOR_EXTRA = (k) => { const T = ARMOR_THEMES[k.armor] || {}; const t = []; if (T.cape) t.push(T.cape === 'cosmic' ? 'Cape cosmique animée' : 'Cape'); if (T.wings) t.push('Ailes'); if (T.halo) t.push('Halo'); if (T.orbit) t.push('Cristaux en orbite'); if (T.aura) t.push('Aura au sol'); if (T.fx && T.fx.length) t.push(T.fx.length > 1 ? 'Double particules' : 'Particules'); return t.map((x) => `<i>${x}</i>`).join(''); };
const OUTFIT_TAGS = { scarf: 'Écharpe au vent', tails: 'Bandeau au vent', cloak: 'Cape animée', mane: 'Crinière animée', wings: 'Ailes', halo: 'Halo runique', holo: 'Halo technologique', drone: 'Drone compagnon', orbit: 'Cristaux en orbite', blades: 'Lames en orbite', flames: 'Couronne de feu' };
const OUTFIT_EXTRA = (k) => { const T = OUTFITS[k.outfit] || { x: [], fx: [] }; const t = T.x.map((x) => OUTFIT_TAGS[x]).filter(Boolean); if (T.head === 'mono') t.push('Œil de mécha animé'); if (T.head === 'screen') t.push('Visage-écran animé'); if (T.back === 'jet') t.push('Réacteur enflammé'); if (T.back === 'tentacles') t.push('Tentacules'); if (T.aura) t.push('Aura au sol'); if (T.fx.length) t.push(T.fx.length > 1 ? 'Double particules' : 'Particules'); return t.map((x) => `<i>${x}</i>`).join(''); };
export class UI {
  constructor(app) {
    this.app = app; this.settings = app.settings;
    this.root = document.getElementById('ui');
    this.mapOpen = false; this.invOpen = false;
    this.cache = {};
    this.buildMenus();
    this.buildHUD();
    this.applyStyle();
  }
  applyStyle() {
    const s = this.settings, r = document.documentElement.style;
    // Sur écran tactile, le HUD est réduit automatiquement selon la taille de l'écran
    // (un téléphone en paysage fait ~360-430 px de haut) ; le réglage « Taille de l'interface » s'applique par-dessus.
    const touch = document.body.classList.contains('touch');
    const fit = touch ? Math.max(0.5, Math.min(1, innerHeight / 640, innerWidth / 1180)) : 1;
    r.setProperty('--fit', fit.toFixed(3));
    r.setProperty('--ui-scale', (s.uiScale * fit).toFixed(3));
    r.setProperty('--hud-op', s.hudOpacity);
    r.setProperty('--cross', s.crossColor);
    r.setProperty('--cross-size', s.crossSize);
    const pal = PALETTES[s.colorblind] || PALETTES.none;
    r.setProperty('--enemy', pal.enemy); r.setProperty('--warn', pal.warn); r.setProperty('--ally', pal.ally); r.setProperty('--headc', pal.head);
    document.body.classList.toggle('hc', !!s.highContrast);
    document.body.classList.toggle('nosubs', !s.subtitles);
    document.body.classList.toggle('rm', !!s.reduceMotion);
    if (this.hud) this.hud.dataset.cross = s.crosshair;
  }
  click() { this.app.audio.play('ui'); }
  showIosFsHelp(on) { const el = document.getElementById('fs-help'); if (el) el.classList.toggle('hidden', !on); }

  // ================= MENUS =================
  buildMenus() {
    const m = document.createElement('div'); m.id = 'menus';
    m.innerHTML = `
    <section id="scr-main" class="screen">
      <div class="logo"><h1>ECHO<span>FALL</span></h1><p>Battle royale au-dessus du Vide</p></div>
      <div class="menu-grid">
        <div class="panel profile">
          <button class="lvl-card" data-act="profile" id="lvl-card"></button>
          <label>Ton nom de Voyageur</label>
          <input id="in-name" maxlength="16" autocomplete="off" spellcheck="false">
          <label>Couleur</label>
          <div class="swatches" id="swatches"></div>
        </div>
        <div class="panel actions">
          <button class="btn primary big" data-act="host"><b>⊕ Créer un salon</b><small>Battle royale, classé, arène, bac à sable…</small></button>
          <button class="btn big pink" data-act="join"><b>⇥ Rejoindre un salon</b><small>Avec le code à 5 lettres d'un ami</small></button>
          <div class="row3 row4">
            <button class="btn hl" data-act="locker">Casier</button>
            <button class="btn gold shop-btn" data-act="shop" id="btn-shop"><span class="ico">◆ </span>Boutique<i class="badge hidden" id="shop-badge"></i></button>
            <button class="btn blue" data-act="profile">Profil & défis</button>
            <button class="btn" data-act="settings">Paramètres</button>
            <button class="btn" data-act="howto">Comment jouer</button>
            <button class="btn" data-act="arsenal">Arsenal</button>
            <button class="btn acc-btn" data-act="account" id="btn-acc">☁ Compte</button>
            <button class="btn" data-act="cases" id="btn-cases">Caisses</button>
          </div>
        </div>
      </div>
      <div class="foot">v${VERSION} (mise à jour du ${BUILD}) · ${IS_MOBILE ? 'Tourne ton téléphone en paysage pour jouer' : 'Clavier/souris, manette ou tactile'} · <a href="#" data-act="fs">Plein écran</a></div>
    </section>
    <section id="scr-join" class="screen">
      <div class="panel narrow">
        <h2>Rejoindre un salon</h2>
        <p class="muted">Entre le code que l'hôte t'a donné.</p>
        <input id="in-code" class="code-input" maxlength="5" placeholder="ABCDE" autocomplete="off" spellcheck="false">
        <div class="err" id="join-err"></div>
        <div class="row"><button class="btn" data-act="back">Retour</button><button class="btn primary" data-act="dojoin">Rejoindre</button></div>
      </div>
    </section>
    <section id="scr-lobby" class="screen sc">
      <div class="lb-top">
        <div class="lb-code"><small>CODE DU SALON</small><b id="lobby-code">-----</b><button class="btn small" data-act="copy">Inviter</button><span id="lobby-net" class="lb-net hidden"></span></div>
        <div class="lb-info"><b id="lobby-count"></b><span id="lobby-sub"></span></div>
        <button class="btn small" data-act="lbcfg" id="btn-cfg">⚙ Mode</button>
      </div>
      <div id="lobby-cfg" class="panel lb-cfg hidden">
        <h4>Mode de jeu <small id="cfg-ro">(choisi par l'hôte)</small></h4>
        <div class="seg seg-game" data-cfgs="game"><button data-v="br">Battle royale</button><button data-v="ranked">Classé</button><button data-v="arena">Arène</button><button data-v="sandbox">Bac à sable</button></div>
        <div class="cfg-map"><label>Carte</label><div class="seg seg-map" data-cfgs="map"><button data-v="random">🎲 Au hasard</button>${MAP_KEYS.map((k) => `<button data-v="${k}">${MAPS[k].ico} ${MAPS[k].name}</button>`).join('')}</div></div>
        <div class="cfg-anom"><label>Anomalie <small class="muted">(règle spéciale de la partie)</small></label><div class="seg seg-map seg-anom" data-cfgs="anom"><button data-v="random">🎲 Au hasard</button><button data-v="none">Aucune</button>${ANOMALY_KEYS.map((k) => `<button data-v="${k}" title="${esc(ANOMALIES[k].desc)}">${ANOMALIES[k].ico} ${ANOMALIES[k].name}</button>`).join('')}</div></div>
        <div class="cfg-sec" data-sec="br">
          <label>Équipes</label><div class="seg" data-cfg="mode"><button data-v="1">Solo</button><button data-v="2">Duo</button><button data-v="3">Trio</button></div>
          <label>Participants (bots en complément) : <b data-of="fill"></b></label><input type="range" min="1" max="32" step="1" data-cfg="fill">
          <label>Niveau des bots</label><div class="seg" data-cfg="botLevel"><button data-v="0">Recrue</button><button data-v="1">Vétéran</button><button data-v="2">Élite</button></div>
          <label>Rythme de La Chute</label><div class="seg" data-cfg="speed"><button data-v="0.7">Rapide</button><button data-v="1">Normal</button><button data-v="1.3">Long</button></div>
        </div>
        <div class="cfg-sec" data-sec="ranked">
          <div class="rk-card" id="rk-card"></div>
          <label>Taille des équipes</label><div class="seg" data-cfg="mode"><button data-v="1">Solo</button><button data-v="2">Duo</button><button data-v="3">Trio</button></div>
          <p class="muted small">On cherche pendant 30 s d'autres joueurs classés, en priorité ceux de cote ELO proche, puis des bots complètent la partie (30 participants) : plus la cote des joueurs est haute, plus les bots sont forts (vision, réflexes, précision). Carte et anomalie tirées au hasard. L'ELO se gagne en restant en vie, en éliminant et en finissant Top 20, 15, 10 ou 1.</p>
        </div>
        <div class="cfg-sec" data-sec="arena">
          <label>Format</label><div class="seg" data-cfg="aSize"><button data-v="1">1v1</button><button data-v="2">2v2</button><button data-v="3">3v3</button><button data-v="4">4v4</button></div>
          <label>Nombre de manches</label><div class="seg" data-cfg="rounds"><button data-v="1">1</button><button data-v="3">3</button><button data-v="5">5</button><button data-v="7">7</button><button data-v="9">9</button></div>
          <label>Niveau des bots (complètent les équipes)</label><div class="seg" data-cfg="botLevel"><button data-v="0">Recrue</button><button data-v="1">Vétéran</button><button data-v="2">Élite</button></div>
          <p class="muted small">Deux équipes s'affrontent sur un petit massif aux couleurs de la carte. Même équipement pour tous à chaque manche ; il est meilleur au fil des manches.</p>
        </div>
        <div class="cfg-sec" data-sec="sandbox">
          <label>Bots</label><div class="seg" data-cfg="sbBots"><button data-v="0">Sans bots</button><button data-v="1">Avec bots</button></div>
          <label class="sb-bots">Nombre de bots : <b data-of="sbCount"></b></label><input class="sb-bots" type="range" min="1" max="24" step="1" data-cfg="sbCount">
          <label class="sb-bots">Niveau des bots</label><div class="seg sb-bots" data-cfg="botLevel"><button data-v="0">Recrue</button><button data-v="1">Vétéran</button><button data-v="2">Élite</button></div>
          <label>Noms au-dessus des joueurs et des bots</label><div class="seg" data-cfg="names"><button data-v="0">Cachés</button><button data-v="1">Affichés</button></div>
          <label>Mode créatif (armes et véhicules à volonté)</label><div class="seg" data-cfg="creative"><button data-v="0">Non</button><button data-v="1">Oui</button></div>
          <p class="muted small">On réapparaît 4 s après chaque élimination. Pas de Chute, pas de fin : on s'entraîne ou on s'amuse.</p>
        </div>
      </div>
      <div class="lb-bottom">
        <div class="lb-left"><button class="btn danger" data-act="leave">Quitter</button><button class="btn hl" data-act="locker">Casier</button><button class="btn gold" data-act="shop">◆ Boutique</button><button class="btn blue" data-act="profile">Défis</button></div>
        <div class="lb-right">
          <div class="lobby-cd" id="lobby-cd"></div>
          <div class="err" id="lobby-err"></div>
          <div class="lb-btns"><button class="btn small" data-act="start" id="btn-start">Lancer sans attendre</button><button class="btn primary big" data-act="ready" id="btn-ready">PRÊT</button></div>
        </div>
      </div>
      <div class="foot lb-foot">v${VERSION} (mise à jour du ${BUILD})</div>
    </section>
    <section id="scr-locker" class="screen sc">
      <div class="panel lk-panel">
        <div class="lk-head"><h2>Casier</h2><span class="muted" id="lk-count"></span></div>
        <div class="tabs lk-tabs" id="lk-tabs"><button data-lkt="skin">Skins</button><button data-lkt="ws">Armes</button><button data-lkt="gloves">Gants</button><button data-lkt="glider">Planeurs</button></div>
        <div class="lk-wsel hidden" id="lk-wsel"></div>
        <div class="lk-grid" id="lk-grid"></div>
      </div>
      <div class="lk-side">
        <div class="lk-name"><small id="lk-rar"></small><b id="lk-skin"></b><span id="lk-lock"></span></div>
        <div class="lk-tags" id="lk-tags"></div>
        <img class="lk-big hidden" id="lk-big" alt="">
        <div class="swatches lk-colors" id="lk-colors"></div>
        <div class="row"><button class="btn" data-act="back">Retour</button><button class="btn primary" data-act="equip" id="lk-equip">Équiper</button></div>
      </div>
    </section>
    <section id="scr-shop" class="screen sc">
      <div class="panel lk-panel shop-panel">
        <div class="lk-head"><h2>Boutique</h2><span class="coins" id="shop-coins"></span></div>
        <div class="tabs lk-tabs" id="shop-tabs"><button data-sht="skins">Skins</button><button data-sht="ws">Armes</button><button data-sht="knives">Couteaux</button><button data-sht="cases">Caisses</button></div>
        <p class="muted small shop-hint" id="shop-hint"></p>
        <div class="lk-grid" id="shop-grid"></div>
      </div>
      <div class="lk-side">
        <div class="lk-name"><small id="sh-rar"></small><b id="sh-name"></b><span id="sh-desc"></span></div>
        <div class="lk-tags" id="sh-tags"></div>
        <div class="sh-odds hidden" id="sh-odds"></div>
        <div class="err" id="sh-err"></div>
        <div class="row"><button class="btn" data-act="back">Retour</button><button class="btn primary" data-act="buy" id="sh-buy">Acheter</button></div>
      </div>
    </section>
    <section id="scr-account" class="screen"><div class="panel narrow acc" id="acc-body"></div></section>
    <section id="scr-profile" class="screen"><div class="panel wide scroll" id="profile-body"></div></section>
    <section id="scr-settings" class="screen"><div class="panel wide"><h2>Paramètres</h2><div class="tabs" id="set-tabs"></div><div class="set-body" id="set-body"></div>
      <div class="row"><button class="btn" data-act="resetset" id="btn-resetset">Réinitialiser l'onglet</button><button class="btn primary" data-act="back">Terminé</button></div></div></section>
    <section id="scr-howto" class="screen"><div class="panel wide scroll"><h2>Comment jouer</h2>${HOWTO}<div id="ctrl-help"></div><div class="row"><button class="btn primary" data-act="back">Compris !</button></div></div></section>
    <section id="scr-arsenal" class="screen"><div class="panel wide scroll"><h2>Arsenal</h2><div id="arsenal"></div><div class="row"><button class="btn primary" data-act="back">Retour</button></div></div></section>
    <section id="scr-loading" class="screen"><div class="loading"><div class="spinner"></div><p id="load-txt">Chargement…</p><button class="btn small hidden" id="load-cancel" data-act="cancelJoin">Annuler</button></div></section>
    <section id="scr-pause" class="screen"><div class="panel narrow">
      <h2>Pause</h2><p class="muted">La partie continue pendant la pause.</p>
      <button class="btn primary" data-act="resume">Reprendre</button>
      <button class="btn" data-act="inv">Inventaire</button>
      <button class="btn" data-act="settings">Paramètres</button>
      <button class="btn" data-act="howto">Comment jouer</button>
      <button class="btn" data-act="fs">Plein écran</button>
      <button class="btn" data-act="endround" id="btn-endround">Terminer la manche (retour au salon)</button>
      <button class="btn danger" data-act="quit">Quitter la partie</button>
    </div></section>
    <div id="fs-help" class="fs-help hidden"><div class="panel narrow">
      <h2>Plein écran sur iPhone</h2>
      <p>Safari ne laisse pas les sites passer en plein écran sur iPhone. La solution : installer ECHOFALL comme une app, sans barre d'adresse.</p>
      <ol>
        <li>Dans Safari, touche <b>Partager</b> <span class="kbd">⬆︎</span> (en bas de l'écran, ou dans le menu <b>•••</b>).</li>
        <li>Choisis <b>« Sur l'écran d'accueil »</b>, puis <b>Ajouter</b>.</li>
        <li>Lance ECHOFALL depuis sa nouvelle icône : le jeu s'ouvre en plein écran.</li>
      </ol>
      <button class="btn primary" data-act="fshelp-close">Compris</button>
    </div></div>
    <div id="rotate"><div>⟲</div><p>Tourne ton appareil en mode paysage</p></div>`;
    this.root.appendChild(m);
    this.menus = m;
    // profil
    const name = $('#in-name'); name.value = this.settings.name;
    name.addEventListener('input', () => { this.settings.name = name.value.trim() || 'Voyageur'; this.app.saveSettings(); });
    this.renderSwatches();
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      e.preventDefault(); this.click();
      this.app.menuAction(b.dataset.act);
    });
    $('#in-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') this.app.menuAction('dojoin'); });
    $('#in-code').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
    // lobby cfg
    m.querySelectorAll('#lobby-cfg .seg').forEach((seg) => seg.addEventListener('click', (e) => {
      const btn = e.target.closest('button'); if (!btn || !this.app.isHost) return; this.click();
      if (seg.dataset.cfgs) this.app.sendCfg({ [seg.dataset.cfgs]: btn.dataset.v });
      else this.app.sendCfg({ [seg.dataset.cfg]: +btn.dataset.v });
    }));
    m.querySelectorAll('#lobby-cfg input[type=range]').forEach((r) => {
      const k = r.dataset.cfg, out = () => m.querySelector(`#lobby-cfg [data-of=${k}]`);
      r.addEventListener('input', () => { out().textContent = r.value; });
      r.addEventListener('change', () => this.app.sendCfg({ [k]: +r.value }));
    });
    this.buildArsenal();
  }
  renderSwatches() {
    const sw = $('#swatches');
    sw.innerHTML = PLAYER_COLORS.map((c, i) => `<button style="background:${c}" class="${i === this.settings.color ? 'on' : ''}" data-c="${i}" aria-label="Couleur ${i + 1}"></button>`).join('');
    sw.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { this.settings.color = +b.dataset.c; this.app.saveSettings(); this.renderSwatches(); this.click(); }));
  }
  show(name) {
    this.menus.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === 'scr-' + name));
    this.menus.classList.toggle('on', !!name);
    this.current = name;
    if (name === 'settings') this.renderSettings();
    if (name === 'locker') { this.lkTab = this.lkTabNext || 'skin'; if (this.lkTab === 'knife') { this.lkTab = 'ws'; this.lkWeapon = 'melee'; } this.lkTabNext = null; this.lkSel = this.lkEquipped(); this.renderLocker(); }
    if (name === 'shop') { this.shTab = this.shTabNext || 'skins'; this.shTabNext = null; this.shSel = null; this.renderShop(); }
    if (name === 'profile') this.renderProfile();
    if (name === 'main') { this.renderLevelCard(); this.accStatus(); this.renderCoins(); }
    if (name === 'account') { this.renderAccount(); this.app.account.check(); }
    if (this.app.updateShowcase) this.app.updateShowcase();
    if (name === 'howto') this.renderControlsHelp();
    this.syncModal();
  }
  loading(txt) { this.show('loading'); $('#load-txt').textContent = txt; }
  loadCancel(v) { $('#load-cancel').classList.toggle('hidden', !v); }
  // État de la mise en ligne du salon (hôte seulement) : les amis ne peuvent entrer que s'il est « en ligne »
  lobbyNet() {
    const el = $('#lobby-net'), app = this.app, st = app.isHost ? app.hostNet : '';
    el.classList.toggle('hidden', !st);
    if (!st) return;
    el.dataset.st = st;
    el.innerHTML = st === 'online' ? '<i></i><span>En ligne<em> · garde le jeu ouvert pendant que tes amis rejoignent</em></span>'
      : st === 'offline' ? '<i></i><span>Hors ligne<em> : tes amis ne peuvent pas entrer</em></span><button class="btn small" data-act="goonline">Réessayer</button>'
        : '<i></i><span>' + (st === 'connecting' ? 'Mise en ligne…' : 'Reconnexion…') + '</span>';
  }
  setErr(id, txt) { const e = $('#' + id); if (e) e.textContent = txt || ''; }
  // ===== Progression : carte de niveau (menu principal) =====
  renderLevelCard() {
    const P = this.app.progress, i = P.info(), ch = P.challenges(), done = ch.filter((c) => c.done).length;
    const el = $('#lvl-card'); if (!el) return;
    el.innerHTML = `<span class="lv">${i.level}</span><span class="lt"><b>${esc(P.titleName())}</b><i class="xpbar"><i style="width:${(i.into / i.need) * 100}%"></i></i><small>${i.into} / ${i.need} XP · Défis ${done}/${ch.length}</small></span>`;
  }
  // Profil remplacé (connexion / déconnexion d'un compte, copie venue d'un autre appareil)
  profileChanged() {
    const n = $('#in-name'); if (n && document.activeElement !== n) n.value = this.settings.name;
    this.renderSwatches(); this.renderLevelCard(); this.renderCoins();
    if (this.current === 'profile') this.renderProfile();
    if (this.current === 'shop') this.renderShop();
    if (this.current === 'locker') this.renderLocker();
    if (this.current === 'account') this.renderAccount();
  }
  // ===== Compte en ligne =====
  accountChanged() {
    const A = this.app.account;
    if (this.current === 'account' && (this.accShown !== (A.logged ? 'in' : A.off ? 'off' : 'out'))) this.renderAccount();
    else this.accStatus();
  }
  accStatus() {
    const A = this.app.account; if (!A) return;
    const b = $('#btn-acc');
    if (b) {
      b.textContent = A.logged ? '☁ ' + A.name : A.state === 'expired' ? '☁ Reconnexion' : '☁ Compte';
      b.classList.toggle('green', A.logged); b.classList.toggle('pink', !A.logged && A.state === 'expired');
    }
    const st = $('#acc-st'); if (!st) return;
    let t = A.msg, cls = 'muted';
    if (A.logged) {
      if (A.state === 'saving' || A.state === 'sync') { t = '⟳ Synchronisation…'; cls = 'muted'; }
      else if (A.state === 'error' || A.state === 'off') { t = '⚠ ' + (A.msg || 'Sauvegarde en ligne impossible pour le moment.') + ' Ta progression reste sur cet appareil.'; cls = 'bad'; }
      else { t = '✓ ' + (A.msg || (A.savedAt ? 'Sauvegardé en ligne ' + ago(A.savedAt) + '.' : 'Synchronisé.')); cls = 'ok'; }
    } else if (t) { cls = A.state === 'expired' || A.off ? 'bad' : 'ok'; t = (cls === 'ok' ? '✓ ' : '⚠ ') + t; }
    st.textContent = t || ''; st.className = 'acc-st ' + cls;
  }
  renderAccount() {
    const A = this.app.account, el = $('#acc-body'); if (!el || !A) return;
    this.accShown = A.logged ? 'in' : A.off ? 'off' : 'out';
    if (A.logged) {
      const P = this.app.progress, i = P.info();
      el.innerHTML = `<h2>Mon compte</h2>
        <div class="acc-card"><span class="acc-av">☁</span><span class="acc-id"><b>${esc(A.name)}</b><small>Niveau ${i.level} · ${esc(P.titleName())} · ${P.p.ranked.elo} ELO</small></span></div>
        <p class="acc-st" id="acc-st"></p>
        <p class="muted acc-note">Niveau, défis, statistiques, rang classé et apparence sont sauvegardés en ligne automatiquement. Connecte-toi avec ce pseudo sur un autre appareil pour tout retrouver.</p>
        <div class="row"><button class="btn" data-act="back">Retour</button><button class="btn blue" data-act="accsave">Sauvegarder</button><button class="btn danger" id="btn-logout" data-act="acclogout">Se déconnecter</button></div>`;
      this.accStatus(); return;
    }
    if (A.off) {
      el.innerHTML = `<h2>Compte</h2><p class="acc-st bad" id="acc-st"></p><div class="row"><button class="btn primary" data-act="back">Retour</button></div>`;
      this.accStatus(); return;
    }
    const reg = this.accTab === 'register', last = this.accName || '';
    el.innerHTML = `<h2>Compte</h2>
      <div class="tabs acc-tabs"><button type="button" data-acct="login" class="${reg ? '' : 'on'}">Connexion</button><button type="button" data-acct="register" class="${reg ? 'on' : ''}">Créer un compte</button></div>
      <p class="muted acc-note">${reg ? 'Choisis un pseudo et un mot de passe : ta progression actuelle part en ligne et tu la retrouves sur tous tes appareils.' : 'Connecte-toi pour retrouver ta progression (niveau, défis, rang classé…) sur cet appareil.'}</p>
      <form id="acc-form" autocomplete="on" novalidate>
        <div class="acc-fields${reg ? ' reg' : ''}">
          <div class="f"><label for="acc-name">Pseudo</label><input id="acc-name" name="username" autocomplete="username" maxlength="16" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="3 à 16 caractères" value="${esc(last)}"></div>
          <div class="f"><label for="acc-pass">Mot de passe</label><input id="acc-pass" name="password" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" maxlength="100" placeholder="${reg ? '6 caractères minimum' : ''}"></div>
          ${reg ? '<div class="f"><label for="acc-pass2">Confirmation</label><input id="acc-pass2" name="password2" type="password" autocomplete="new-password" maxlength="100" placeholder="Le même mot de passe"></div>' : ''}
        </div>
        <div class="err" id="acc-err"></div>
        <div class="row"><button type="button" class="btn" data-act="back">Retour</button><button type="submit" class="btn primary" id="acc-go">${reg ? 'Créer mon compte' : 'Se connecter'}</button></div>
      </form>
      <p class="acc-st" id="acc-st"></p>`;
    el.querySelectorAll('[data-acct]').forEach((b) => b.addEventListener('click', () => {
      if ((this.accTab || 'login') === b.dataset.acct) return;
      this.accName = $('#acc-name').value; this.accTab = b.dataset.acct; A.msg = ''; this.click(); this.renderAccount();
    }));
    const form = $('#acc-form'), err = (t) => { $('#acc-err').textContent = t; };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('#acc-name').value.trim(), pass = $('#acc-pass').value, p2 = reg ? $('#acc-pass2').value : pass, go = $('#acc-go');
      if (!/^[A-Za-z0-9_-]{3,16}$/.test(name)) return err('Pseudo : 3 à 16 caractères (lettres, chiffres, _ ou -).');
      if (pass.length < 6) return err('Mot de passe : 6 caractères minimum.');
      if (reg && p2 !== pass) return err('Les deux mots de passe ne sont pas identiques.');
      if (go.disabled) return;
      err(''); go.disabled = true; go.textContent = reg ? 'Création…' : 'Connexion…'; this.click();
      this.accName = name;
      const msg = await (reg ? A.register(name, pass) : A.login(name, pass));
      if (!form.isConnected) return;
      if (msg) { go.disabled = false; go.textContent = reg ? 'Créer mon compte' : 'Se connecter'; err(msg); if (A.off) this.renderAccount(); }
      else { this.accName = ''; this.app.audio.play('ui'); this.renderAccount(); }
    });
    this.accStatus();
  }
  // ===== Casier : skins, planeurs, gants =====
  // onglet effectif : dans « Armes », la catégorie Mêlée liste les couteaux (Poings si aucun)
  lkKind() { const t = this.lkTab || 'skin'; return t === 'knife' || (t === 'ws' && this.lkWeapon === 'melee') ? 'knife' : t; }
  lkEquipped(tab = this.lkKind()) {
    const s = this.settings, P = this.app.progress;
    if (tab === 'ws') return P.p.equip.ws[this.lkWeapon || 'aiguille'] | 0;
    if (tab === 'knife') return P.knife ? P.knife.id : 0;
    return tab === 'glider' ? s.glider | 0 : tab === 'gloves' ? s.gloves | 0 : s.skin | 0;
  }
  // étiquettes « animé », « particules »… d'une finition
  finTags(f) {
    const F = FINISHES[f]; if (!F) return '';
    const t = [];
    if (F.metal >= 0.8) t.push('Métal poli');
    if (F.anim) t.push('Motif animé');
    if (F.glow) t.push('Lumineux');
    if (F.fx) t.push('Particules');
    return t.map((x) => `<i>${x}</i>`).join('');
  }
  // vignette d'un objet cosmétique (rendue à la demande, voir main.js renderThumb)
  cosThumb(key) { return this.app.skinThumb(key) || ''; }
  renderLocker() {
    const P = this.app.progress, s = this.settings, tabRaw = this.lkTab || 'skin';
    if (!this.lkWeapon) this.lkWeapon = 'aiguille';
    const tab = this.lkKind();
    if (this.lkSel == null) this.lkSel = this.lkEquipped();
    $('#lk-tabs').querySelectorAll('[data-lkt]').forEach((b) => {
      b.classList.toggle('on', b.dataset.lkt === tabRaw);
      b.onclick = () => { if (this.lkTab === b.dataset.lkt) return; this.lkTab = b.dataset.lkt; this.lkSel = this.lkEquipped(); this.click(); this.renderLocker(); this.app.updateShowcase(); };
    });
    // onglet Armes : choix de l'arme
    const wsel = $('#lk-wsel'); wsel.classList.toggle('hidden', tabRaw !== 'ws');
    if (tabRaw === 'ws') {
      const keys = ['melee', ...WEAPON_KEYS.filter((k) => k !== 'fists')];
      wsel.innerHTML = keys.map((k) => {
        const n = k === 'melee' ? KNIVES.filter((x) => P.knifeUnlocked(x)).length : WSKINS.filter((w) => w.w === k && P.ownsWs(w.id)).length;
        return `<button data-wk="${k}" class="${k === this.lkWeapon ? 'on' : ''}${k === 'melee' ? ' melee' : ''}">${k === 'melee' ? '★ Mêlée' : esc(WEAPONS[k].name)}${n ? `<small>${n}</small>` : ''}</button>`;
      }).join('');
      wsel.querySelectorAll('[data-wk]').forEach((b) => b.addEventListener('click', () => { this.lkWeapon = b.dataset.wk; this.lkSel = this.lkEquipped(); this.click(); this.renderLocker(); this.app.updateShowcase(); }));
    }
    const gearOk = (d) => P.gearUnlocked(d);
    let items, ok, thumb, rarOf, nameOf, lockTxt;
    nameOf = (k) => k.name; lockTxt = (k) => 'Niveau ' + k.lvl;
    if (tab === 'skin') {
      const order = ['commun', 'rare', 'epique', 'legendaire', 'mythique', 'classe'];
      items = SKINS.slice().sort((a, b) => (a.shop ? 1 : a.cas ? 2 : 0) - (b.shop ? 1 : b.cas ? 2 : 0) || order.indexOf(a.rar) - order.indexOf(b.rar) || (a.lvl || 0) - (b.lvl || 0));
      ok = (k) => P.skinUnlocked(k); thumb = (k) => k.id; rarOf = (k) => RARITIES[k.rar];
      lockTxt = (k) => (k.cas ? 'Exclusif caisse' : k.shop ? (P.skinPrice(k) ? `◆ ${P.skinPrice(k)} en boutique` : 'Gratuit en boutique') : P.unlockText(k));
    } else if (tab === 'ws') {
      const W = WEAPONS[this.lkWeapon];
      items = [{ id: 0, w: this.lkWeapon, f: null, rar: 'commun', base: true }, ...WSKINS.filter((w) => w.w === this.lkWeapon).sort((a, b) => COS_RAR[a.rar].n - COS_RAR[b.rar].n)];
      ok = (k) => k.base || P.ownsWs(k.id); thumb = (k) => 'w' + k.w + ':' + (k.f || ''); rarOf = (k) => COS_RAR[k.rar];
      nameOf = (k) => (k.base ? `${W.name} | Origine` : wskinName(k, WEAPONS));
      lockTxt = (k) => (k.price ? `◆ ${k.price} en boutique` : 'Dans les caisses');
    } else if (tab === 'knife') {
      items = [{ id: 0, base: true, rar: 'commun' }, ...KNIVES.slice().sort((a, b) => KNIFE_KEYS.indexOf(a.type) - KNIFE_KEYS.indexOf(b.type) || (b.lvl ? 1 : 0) - (a.lvl ? 1 : 0))];
      ok = (k) => k.base || P.knifeUnlocked(k); thumb = (k) => (k.base ? 'h' + (s.gloves | 0) : 'k' + k.id); rarOf = (k) => COS_RAR[k.rar];
      nameOf = (k) => (k.base ? 'Poings' : knifeName(k));
      lockTxt = (k) => (k.lvl ? `Niveau ${k.lvl}` : k.price ? `◆ ${k.price} en boutique` : 'Exclusif caisse');
    } else {
      items = tab === 'glider' ? GLIDERS : GLOVES;
      ok = gearOk; thumb = (k) => (tab === 'glider' ? 'g' : 'h') + k.id;
      rarOf = (k) => RARITIES[k.lvl >= 30 ? 'legendaire' : k.lvl >= 15 ? 'epique' : k.lvl > 1 ? 'rare' : 'commun'];
    }
    const eqId = this.lkEquipped();
    this.app.thumbQ.length = 0; // les vignettes de l'onglet affiché passent en premier
    $('#lk-count').textContent = `${items.filter(ok).length}/${items.length} débloqués`;
    $('#lk-grid').className = 'lk-grid' + (tab === 'ws' || tab === 'knife' ? ' wide' : '');
    $('#lk-grid').innerHTML = items.map((k) => {
      const u = ok(k);
      return `<button class="lk-card ${k.id === this.lkSel ? 'sel' : ''} ${k.id === eqId ? 'eq' : ''} ${u ? '' : 'lock'}" data-skin="${k.id}" style="--r:${rarOf(k).color}">
        <img alt="" data-thumb="${thumb(k)}" src="${this.cosThumb(thumb(k))}"><span>${esc(nameOf(k))}</span>${u ? '' : `<em>🔒 ${esc(lockTxt(k))}</em>`}</button>`;
    }).join('');
    $('#lk-grid').querySelectorAll('[data-skin]').forEach((b) => b.addEventListener('click', () => { this.lkSel = +b.dataset.skin; this.click(); this.renderLocker(); this.app.updateShowcase(); }));
    const k = items.find((x) => x.id === this.lkSel) || items[0], u = ok(k), R = rarOf(k);
    const kind = { skin: '', glider: 'Planeur · ', gloves: 'Gants · ', ws: 'Skin d’arme · ', knife: 'Arme de mêlée · ' }[tab];
    $('#lk-rar').textContent = kind + R.label; $('#lk-rar').style.color = R.color;
    $('#lk-skin').textContent = nameOf(k);
    const desc = tab === 'knife' ? (k.base ? 'Aucune arme de mêlée équipée : tu te bats aux poings, avec les gants choisis dans l’onglet Gants.' : `${KNIFE_TYPES[k.type].name} — ${KNIFE_TYPES[k.type].desc}`) : tab === 'ws' && !k.base ? 'Visible en vue à la 1re personne et sur l’icône de l’arme. Touche d’inspection : ' + (this.settings.binds.inspect ? this.app.input.keyLabel(this.settings.binds.inspect) : '—') + '.' : (k.desc || '');
    $('#lk-lock').textContent = u ? (k.id === eqId ? 'Équipé' : desc) : `🔒 ${lockTxt(k)}`;
    $('#lk-tags').innerHTML = (tab === 'ws' || tab === 'knife') && !k.base ? this.finTags(k.f) + (tab === 'knife' ? '<i>Animation de sortie</i>' : '') : '';
    const big = $('#lk-big'); big.classList.toggle('hidden', tab !== 'gloves');
    if (tab === 'gloves') { big.dataset.thumb = thumb(k); big.src = this.app.skinThumb(thumb(k)) || ''; }
    const eq = $('#lk-equip'); eq.disabled = !u || k.id === eqId; eq.textContent = k.id === eqId ? 'Équipé ✓' : 'Équiper';
    const sw = $('#lk-colors'); sw.classList.toggle('hidden', tab === 'ws' || tab === 'knife');
    sw.innerHTML = PLAYER_COLORS.map((c, i) => `<button data-c="${i}" class="${i === s.color ? 'on' : ''}" style="background:${c}" aria-label="Couleur ${i + 1}"></button>`).join('');
    sw.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { s.color = +b.dataset.c; this.app.saveSettings(); this.app.clearGearThumbs(); this.renderSwatches(); this.renderLocker(); this.app.sendLook(); this.app.updateShowcase(); this.click(); }));
  }
  // objet présenté dans la vitrine 3D (casier, boutique)
  lockerProp() {
    if (this.current === 'locker') {
      if (this.lkKind() === 'knife') return this.lkSel ? { kind: 'knife', id: this.lkSel | 0 } : null;
      if (this.lkTab === 'ws') { const w = wskinById(this.lkSel | 0); return { kind: 'ws', w: this.lkWeapon || 'aiguille', f: w && w.w === this.lkWeapon ? w.f : null }; }
    }
    if (this.current === 'shop') {
      if (this.shTab === 'ws' && this.shSel) { const w = wskinById(this.shSel); return w ? { kind: 'ws', w: w.w, f: w.f } : null; }
      if (this.shTab === 'knives' && this.shSel) return { kind: 'knife', id: this.shSel | 0 };
      if (this.shTab === 'cases') { const C = CASES[this.shSel]; return { kind: 'case', color: C ? C.color : '#5ec8ff' }; }
    }
    return null;
  }
  // ===== Éclats, boutique, caisses =====
  coinsHtml(n) { return `<b class="coin">${CURRENCY.ico}</b> ${Number(n).toLocaleString('fr-FR')}`; }
  renderCoins() {
    const P = this.app.progress, n = P.p.cases.length;
    const bd = $('#shop-badge'); if (bd) { bd.textContent = n; bd.classList.toggle('hidden', !n); }
    const bc = $('#btn-cases'); if (bc) bc.innerHTML = `Caisses${n ? ` <i class="badge">${n}</i>` : ''}`;
    const sc = $('#shop-coins'); if (sc) sc.innerHTML = this.coinsHtml(P.coins) + ' Éclats';
  }
  renderShop() {
    const P = this.app.progress, tab = this.shTab || 'skins';
    this.renderCoins();
    $('#shop-tabs').querySelectorAll('[data-sht]').forEach((b) => {
      b.classList.toggle('on', b.dataset.sht === tab);
      if (b.dataset.sht === 'cases') b.innerHTML = `Caisses${P.p.cases.length ? ` <i class="badge">${P.p.cases.length}</i>` : ''}`;
      b.onclick = () => { if (this.shTab === b.dataset.sht) return; this.shTab = b.dataset.sht; this.shSel = null; this.click(); this.renderShop(); this.app.updateShowcase(); };
    });
    $('#sh-err').textContent = '';
    const price = (v, own) => (own ? '<b class="own">Possédé ✓</b>' : v ? `<b class="price">${this.coinsHtml(v)}</b>` : '<b class="price free">GRATUIT</b>');
    let html = '', items = [];
    this.app.thumbQ.length = 0;
    if (tab === 'skins') {
      const order = ['rare', 'epique', 'legendaire', 'mythique'];
      items = SKINS.filter((k) => k.shop).sort((a, b) => (P.skinPrice(a) ? 1 : 0) - (P.skinPrice(b) ? 1 : 0) || order.indexOf(a.rar) - order.indexOf(b.rar));
      if (this.shSel == null) this.shSel = items[0].id;
      $('#shop-hint').textContent = 'Les Éclats se gagnent en terminant les défis du jour et de la semaine. Certains héros sont exclusifs aux caisses.';
      html = items.map((k) => `<button class="lk-card shop ${k.id === this.shSel ? 'sel' : ''}" data-id="${k.id}" style="--r:${RARITIES[k.rar].color}"><img alt="" data-thumb="${k.id}" src="${this.cosThumb(k.id)}"><span>${esc(k.name)}</span>${price(P.skinPrice(k), P.ownsSkin(k.id))}</button>`).join('');
    } else if (tab === 'ws') {
      items = WSKINS.filter((w) => w.price).sort((a, b) => COS_RAR[a.rar].n - COS_RAR[b.rar].n || a.w.localeCompare(b.w));
      if (this.shSel == null) this.shSel = items[0].id;
      $('#shop-hint').textContent = 'Skins Commun à Épique. Les Légendaires et Mythiques ne s’obtiennent que dans les caisses.';
      html = items.map((w) => `<button class="lk-card shop ${w.id === this.shSel ? 'sel' : ''}" data-id="${w.id}" style="--r:${COS_RAR[w.rar].color}"><img alt="" data-thumb="w${w.w}:${w.f}" src="${this.cosThumb('w' + w.w + ':' + w.f)}"><span>${esc(wskinName(w, WEAPONS))}</span>${price(w.price, P.ownsWs(w.id))}</button>`).join('');
    } else if (tab === 'knives') {
      // couteaux à finition : ceux en vente d'abord, puis les exclusifs caisse (pour donner envie)
      items = KNIVES.filter((k) => !k.lvl).sort((a, b) => (a.price ? 0 : 1) - (b.price ? 0 : 1) || a.price - b.price || KNIFE_KEYS.indexOf(a.type) - KNIFE_KEYS.indexOf(b.type));
      if (this.shSel == null || !items.some((k) => k.id === this.shSel)) this.shSel = items[0].id;
      $('#shop-hint').textContent = 'Couteaux Commun à Épique en vente. Les finitions Légendaires, Mythiques et Ultra sont exclusives aux caisses.';
      html = items.map((k) => { const own = P.knifeUnlocked(k), G = COS_RAR[k.grade] || COS_RAR.couteau; return `<button class="lk-card shop ${k.id === this.shSel ? 'sel' : ''} ${!own && !k.price ? 'excl' : ''}" data-id="${k.id}" style="--r:${G.color}"><img alt="" data-thumb="k${k.id}" src="${this.cosThumb('k' + k.id)}"><span>${esc(knifeName(k))}</span>${own ? price(0, true) : k.price ? price(k.price, false) : '<b class="price excl">🎁 Caisse</b>'}</button>`; }).join('');
    } else {
      // caisses regroupées par type, avec leur nombre
      const n = P.caseCounts(), kinds = Object.keys(CASES).filter((k) => n[k]);
      items = kinds;
      if (!kinds.includes(this.shSel)) this.shSel = kinds[0] || null;
      $('#shop-hint').textContent = 'Gagne des caisses en montant de niveau, en terminant les défis marqués 🎁 et en montant en classé (une par division). Elles sont rares : garde-les pour les bons moments. Les doublons sont rendus en Éclats.';
      html = kinds.length ? kinds.map((k) => { const C = CASES[k]; return `<button class="lk-card case ${k === this.shSel ? 'sel' : ''}" data-id="${k}" style="--r:${C.color}"><div class="case-ico" style="--c:${C.color}"><i></i></div><span>${esc(C.name)}</span><em class="case-sub">× ${n[k]}</em></button>`; }).join('')
        : '<div class="shop-empty"><b>Aucune caisse pour l’instant</b><p>Une Caisse d’Arsenal tous les 4 niveaux (Héros tous les 10, Couteaux tous les 30, Légendaire tous les 50), parfois une caisse avec les défis marqués 🎁, et une caisse à chaque nouvelle division en classé — Héros et Couteaux aux rangs élevés.</p></div>';
    }
    const grid = $('#shop-grid'); grid.className = 'lk-grid' + (tab === 'ws' || tab === 'knives' ? ' wide' : tab === 'cases' ? ' cases' : ''); grid.innerHTML = html;
    grid.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => { const v = b.dataset.id; this.shSel = tab === 'cases' ? v : +v; this.click(); this.renderShop(); this.app.updateShowcase(); }));
    // panneau de droite
    const buy = $('#sh-buy'), odds = $('#sh-odds');
    odds.classList.toggle('hidden', tab !== 'cases' || !items.length);
    $('#sh-tags').innerHTML = '';
    if (tab === 'skins') {
      const k = skinById(this.shSel), pr = P.skinPrice(k), own = P.ownsSkin(k.id);
      $('#sh-rar').textContent = 'Skin · ' + RARITIES[k.rar].label; $('#sh-rar').style.color = RARITIES[k.rar].color;
      $('#sh-name').textContent = k.name; $('#sh-desc').textContent = k.desc || '';
      $('#sh-tags').innerHTML = k.armor ? `<i>Armure détaillée</i>${ARMOR_EXTRA(k)}` : k.outfit ? `<i>Tenue détaillée</i>${OUTFIT_EXTRA(k)}` : '<i>Accessoires</i>';
      buy.disabled = own && (this.settings.skin | 0) === k.id;
      buy.innerHTML = own ? ((this.settings.skin | 0) === k.id ? 'Équipé ✓' : 'Équiper') : pr ? `Acheter · ${this.coinsHtml(pr)}` : 'Obtenir gratuitement';
    } else if (tab === 'ws') {
      const w = wskinById(this.shSel), own = P.ownsWs(w.id), eq = (P.p.equip.ws[w.w] | 0) === w.id;
      $('#sh-rar').textContent = 'Skin d’arme · ' + COS_RAR[w.rar].label; $('#sh-rar').style.color = COS_RAR[w.rar].color;
      $('#sh-name').textContent = wskinName(w, WEAPONS); $('#sh-desc').textContent = WEAPONS[w.w].cls + ' · finition ' + FINISHES[w.f].name;
      $('#sh-tags').innerHTML = this.finTags(w.f);
      buy.disabled = own && eq;
      buy.innerHTML = own ? (eq ? 'Équipé ✓' : 'Équiper') : `Acheter · ${this.coinsHtml(w.price)}`;
    } else if (tab === 'knives') {
      const k = knifeById(this.shSel), own = P.knifeUnlocked(k), eq = (P.p.equip.knife | 0) === k.id, G = COS_RAR[k.grade] || COS_RAR.couteau;
      $('#sh-rar').textContent = 'Arme de mêlée · finition ' + G.label; $('#sh-rar').style.color = G.color;
      $('#sh-name').textContent = knifeName(k); $('#sh-desc').textContent = `${KNIFE_TYPES[k.type].name} — ${KNIFE_TYPES[k.type].desc}`;
      $('#sh-tags').innerHTML = this.finTags(k.f) + '<i>Animation de sortie</i>' + (k.price ? '' : '<i class="excl">Exclusif caisse</i>');
      buy.disabled = (own && eq) || (!own && !k.price);
      buy.innerHTML = own ? (eq ? 'Équipé ✓' : 'Équiper') : k.price ? `Acheter · ${this.coinsHtml(k.price)}` : '🎁 Caisses uniquement';
    } else {
      const C = CASES[this.shSel];
      if (!C) { $('#sh-rar').textContent = ''; $('#sh-name').textContent = 'Caisses'; $('#sh-desc').textContent = ''; buy.disabled = true; buy.textContent = 'Ouvrir'; return; }
      const n = P.caseCounts()[this.shSel] || 0, last = [...P.p.cases].reverse().find((c) => c.kind === this.shSel);
      $('#sh-rar').textContent = `Caisse · ${n} en stock`; $('#sh-rar').style.color = C.color;
      $('#sh-name').textContent = C.name; $('#sh-desc').textContent = C.desc + (last && last.label ? ` Dernière obtenue : ${last.label}.` : '');
      odds.innerHTML = '<h4>Chances</h4>' + caseOdds(this.shSel).map(([l, c, v]) => `<div class="od"><span style="color:${c}">${esc(l)}</span><b>${String(v).replace('.', ',')} %</b></div>`).join('');
      buy.disabled = false; buy.textContent = n > 1 ? `Ouvrir (${n})` : 'Ouvrir la caisse';
    }
  }
  // Ouverture d'une caisse : bande déroulante qui ralentit et s'arrête sur l'objet gagné
  openCase(kind) {
    const P = this.app.progress, i = P.p.cases.findIndex((c) => c.kind === kind); if (i < 0 || this.caseBusy) return;
    const res = P.openCase(i); if (!res) return;
    this.caseBusy = true;
    const C = CASES[res.caseKind];
    const N = 46, WIN = 40, strip = [];
    for (let k = 0; k < N; k++) strip.push(k === WIN ? res : rollCase(res.caseKind));
    // dans une caisse d'Arsenal, un couteau reste une surprise (★) ; dans les autres, on le voit défiler
    const hideKnife = res.caseKind === 'armes';
    const card = (it, k) => {
      const R = it.kind === 'knife' ? COS_RAR[it.grade] || COS_RAR.couteau : (it.kind === 'skin' ? RARITIES[it.rar] : COS_RAR[it.rar]);
      if (it.kind === 'knife' && (hideKnife || k === WIN)) return `<div class="co-card knife" style="--r:${COS_RAR.couteau.color}"><div class="co-star">★</div><span>Objet exceptionnel</span></div>`;
      if (it.kind === 'knife') { const kn = knifeById(it.id); return `<div class="co-card" style="--r:${R.color}"><img alt="" data-thumb="k${kn.id}" src="${this.cosThumb('k' + kn.id)}"><span>${esc(knifeName(kn))}</span></div>`; }
      if (it.kind === 'skin') { const sk = skinById(it.id); return `<div class="co-card hero" style="--r:${R.color}"><img alt="" data-thumb="${sk.id}" src="${this.cosThumb(sk.id)}"><span>${esc(sk.name)}</span></div>`; }
      const w = wskinById(it.id);
      return `<div class="co-card" style="--r:${R.color}"><img alt="" src="${this.app.gunIcon(w.w, w.f) || ''}"><span>${esc(wskinName(w, WEAPONS))}</span></div>`;
    };
    let ov = $('#case-open');
    if (!ov) { ov = document.createElement('div'); ov.id = 'case-open'; document.getElementById('ui').appendChild(ov); }
    ov.className = 'case-open on';
    ov.innerHTML = `<div class="co-box"><h2 style="color:${C.color}">${esc(C.name)}</h2><div class="co-win"><div class="co-strip">${strip.map(card).join('')}</div><i class="co-mark"></i></div><div class="co-res"></div></div>`;
    // les vignettes de héros se calculent pendant que la bande défile
    const fill = () => { if (!ov.classList.contains('on')) return; this.app.processThumbs(true); let miss = 0; ov.querySelectorAll('img[data-thumb]').forEach((im) => { if (!im.getAttribute('src')) { const t = im.dataset.thumb, u = this.app.skinThumb(/^\d+$/.test(t) ? +t : t); if (u) im.src = u; else miss++; } }); if (miss) setTimeout(fill, 120); };
    fill();
    const el = ov.querySelector('.co-strip'), win = ov.querySelector('.co-win');
    const cw = el.children[0].getBoundingClientRect().width + 8;
    const target = WIN * cw + cw / 2 - win.clientWidth / 2 + (Math.random() - 0.5) * cw * 0.7;
    const dur = this.settings.reduceMotion ? 1.2 : 5.6, reduce = !!this.settings.reduceMotion;
    requestAnimationFrame(() => { el.style.transition = `transform ${dur}s cubic-bezier(.08,.6,.06,1)`; el.style.transform = `translateX(${-target}px)`; });
    // rareté de l'objet gagné : palier de la mise en scène (5 couteau, 6 finition ultra) et sa couleur
    const R = res.kind === 'skin' ? { ...RARITIES[res.rar], n: COS_RAR[res.rar] ? COS_RAR[res.rar].n : 2 } : COS_RAR[res.rar];
    const tier = res.kind === 'knife' ? (res.grade === 'ultra' ? 6 : 5) : R.n;
    const color = res.kind === 'knife' && res.grade === 'ultra' ? COS_RAR.ultra.color : R.color;
    // les dernières secondes de la bande trahissent déjà la rareté (paliers légendaire et plus)
    const lead = Math.min(2300, dur * 450);
    setTimeout(() => ov.classList.contains('on') && tension(ov, tier, color, lead, this.app.audio, reduce), dur * 1000 - lead);
    // cliquetis à chaque carte qui passe sous le repère
    let last = -1; const t0 = performance.now();
    const tick = () => {
      if (!ov.classList.contains('on')) return;
      const m = new DOMMatrix(getComputedStyle(el).transform), x = -m.m41 + win.clientWidth / 2, idx = Math.floor(x / cw);
      if (idx !== last) { last = idx; this.app.audio.play('tick'); }
      if (performance.now() - t0 < dur * 1000 + 100) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    setTimeout(async () => {
      const name = res.kind === 'knife' ? knifeName(knifeById(res.id)) : res.kind === 'skin' ? skinById(res.id).name : wskinName(wskinById(res.id), WEAPONS);
      const icon = res.kind === 'knife' ? this.app.knifeIcon(res.id) : res.kind === 'skin' ? this.cosThumb(res.id) || this.app.skinThumb(res.id) : (() => { const w = wskinById(res.id); return this.app.gunIcon(w.w, w.f); })();
      el.children[WIN].classList.add('won');
      // mise en scène selon la rareté, avec « 1 chance sur X caisses »
      if (tier >= 1) {
        const label = res.kind === 'knife' && res.grade === 'ultra' ? 'Couteau ★ · finition Ultra' : R.label;
        await reveal(ov, { tier, color, label: esc(label), name: esc(name), icon, odds: dropOdds(res.caseKind, res), card: el.children[WIN] }, this.app.audio, reduce);
      } else this.app.audio.play('pickup');
      if (res.kind === 'knife') { const kn = knifeById(res.id); el.children[WIN].innerHTML = `<img alt="" src="${this.app.knifeIcon(kn.id) || ''}"><span>${esc(knifeName(kn))}</span>`; }
      ov.querySelector('.co-res').innerHTML = `<small style="color:${R.color}">${R.label}</small><b>${esc(name)}</b>${res.dupe ? `<p>Déjà possédé : converti en <b class="coin">${CURRENCY.ico}</b> ${res.refund} Éclats</p>` : '<p>Ajouté à ton casier !</p>'}
        <div class="row">${res.dupe ? '' : '<button class="btn primary" data-co="equip">Équiper</button>'}<button class="btn" data-co="ok">Continuer</button></div>`;
      ov.querySelector('.co-res').classList.add('on'); ov.style.setProperty('--rc', color);
      if (tier >= 3) this.vibrate(this.settings, tier >= 5 ? [80, 40, 80, 40, 220] : [60, 40, 120]);
      ov.querySelectorAll('[data-co]').forEach((b) => b.addEventListener('click', () => {
        if (b.dataset.co === 'equip') {
          if (res.kind === 'knife') P.equipKnife(res.id);
          else if (res.kind === 'skin') { this.settings.skin = res.id; this.app.saveSettings(); this.app.sendLook(); }
          else { const w = wskinById(res.id); P.equipWs(w.w, w.id); }
          this.app.gunIcons && this.app.gunIcons.delete('h' + (this.settings.gloves | 0));
        }
        ov.classList.remove('on'); this.caseBusy = false; this.click(); this.renderShop(); this.renderCoins(); this.app.updateShowcase();
      }));
      this.caseBusy = 'done';
    }, dur * 1000 + 150);
  }
  refreshThumbs() { this.menus.querySelectorAll('img[data-thumb]').forEach((im) => { if (!im.getAttribute('src')) { const t = im.dataset.thumb, u = this.app.skinThumb(/^\d+$/.test(t) ? +t : t); if (u) im.src = u; } }); }
  // ===== Profil : niveau, défis, stats, maîtrise, titres =====
  renderProfile() {
    const P = this.app.progress, p = P.p, st = p.stats, i = P.info(), nx = P.nextUnlock();
    const ch = P.challenges();
    const chRow = (c) => `<div class="ch ${c.done ? 'done' : ''}"><div><b>${esc(c.text)}</b><i class="xpbar"><i style="width:${Math.min(100, (c.n / c.goal) * 100)}%"></i></i></div><span>${c.done ? '✓' : `${Math.floor(c.n)}/${c.goal}`}<small>+${c.xp} XP · <b class="coin">${CURRENCY.ico}</b>${c.coins}${c.box ? ` · <b class="ch-box" style="color:${CASES[c.box].color}" title="${esc(CASES[c.box].name)}">🎁 ${esc(CASES[c.box].name.replace('Caisse ', '').replace(/^(d’|de |d')/, ''))}</b>` : ''}</small></span></div>`;
    const h = Math.floor(st.seconds / 3600), mn = Math.floor((st.seconds % 3600) / 60);
    const stat = (v, l) => `<div><b>${v}</b><small>${l}</small></div>`;
    const kd = P.kd.toFixed(2);
    const mast = WEAPON_KEYS.filter((k) => k !== 'fists').map((k) => { const n = p.wk[k] || 0, t = masteryOf(n), nextT = MASTERY.find((m) => n < m[0]); return `<div class="ms"><b>${WEAPONS[k].name}</b><span style="color:${t ? t[2] : '#8a84a3'}">${t ? t[1] : '—'}</span><small>${n} élim.${nextT ? ` · ${nextT[1]} à ${nextT[0]}` : ''}</small></div>`; }).join('');
    $('#profile-body').innerHTML = `<h2>Profil de ${esc(this.settings.name)}</h2>
      <div class="pf-top"><span class="lv big">${i.level}</span><div class="pf-xp"><b>${esc(P.titleName())}</b><i class="xpbar"><i style="width:${(i.into / i.need) * 100}%"></i></i><small>${i.into} / ${i.need} XP pour le niveau ${i.level + 1}${nx ? ` · Prochain skin : <b style="color:${RARITIES[nx.rar].color}">${esc(nx.name)}</b> au niveau ${nx.lvl}` : ''}</small></div></div>
      <h4>Défis du jour <small class="muted">(nouveaux dans ${P.resetIn()})</small></h4>${ch.filter((c) => !c.weekly).map(chRow).join('')}
      <h4>Défis de la semaine</h4>${ch.filter((c) => c.weekly).map(chRow).join('')}
      ${this.eloSection(p.ranked)}
      <h4>Carrière</h4><div class="stats3 pf-stats">${stat(st.matches, 'Manches')}${stat(st.wins, 'Victoires')}${stat(st.top3, 'Top 3')}${stat(st.kills, 'Éliminations')}${stat(st.deaths || 0, 'Morts')}${stat(kd, 'K/D')}${stat(st.bestKills, 'Record d’élim.')}${stat(st.head, 'Tirs à la tête')}${stat(st.relics, 'Reliquaires')}${stat(st.echo, 'Retours d’Écho')}${stat(`${h} h ${mn}`, 'Temps de jeu')}</div>
      <h4>Maîtrise des armes</h4><div class="pf-mast">${mast}</div>
      <h4>Titre affiché</h4><div class="pf-titles">${TITLES.map((t) => { const ok = P.titleUnlocked(t); return `<button class="btn small ${p.title === t.id ? 'primary' : ''}" data-title="${t.id}" ${ok ? '' : 'disabled'}>${ok ? '' : '🔒 '}${esc(t.name)}${ok ? '' : ` <small>(${esc(P.unlockText(t))})</small>`}</button>`; }).join('')}</div>
      <div class="row"><button class="btn primary" data-act="back">Retour</button></div>`;
    $('#profile-body').querySelectorAll('[data-title]').forEach((b) => b.addEventListener('click', () => { p.title = b.dataset.title; P.save(); this.click(); this.renderProfile(); this.renderLevelCard(); this.app.sendLook(); }));
  }
  // XP gagnée (écran de fin, ou bandeau si on a quitté avant la fin)
  awardHtml(r) {
    if (!r) return '';
    const L0 = r.before.level, L1 = r.after.level;
    return `<div class="award"><div class="aw-head"><span class="lv">${L1}</span><div><b>+${r.gained} XP</b>${L1 > L0 ? ` <span class="lvup">NIVEAU ${L1} !</span>` : ''}<i class="xpbar"><i style="width:${(r.after.into / r.after.need) * 100}%"></i></i><small>${r.after.into} / ${r.after.need} XP</small></div></div>
      <ul class="aw-lines">${r.lines.map(([l, x]) => `<li><span>${esc(l)}</span><b>+${x}</b></li>`).join('')}</ul>
      ${r.newSkins.length ? `<p class="aw-new">Nouveau${r.newSkins.length > 1 ? 'x' : ''} skin${r.newSkins.length > 1 ? 's' : ''} : ${r.newSkins.map((k) => `<b style="color:${RARITIES[k.rar].color}">${esc(k.name)}</b>`).join(', ')} — à équiper dans le Casier</p>` : ''}
      ${r.newTitles.length ? `<p class="aw-new">Nouveau titre : ${r.newTitles.map((t) => `<b>${esc(t.name)}</b>`).join(', ')}</p>` : ''}
      ${r.coins ? `<p class="aw-new aw-coins">Défis terminés : <b class="coin">${CURRENCY.ico}</b> <b>+${r.coins} Éclats</b> — à dépenser dans la Boutique</p>` : ''}
      ${r.newCases && r.newCases.length ? `<p class="aw-new aw-case">🎁 ${r.newCases.length} caisse${r.newCases.length > 1 ? 's' : ''} obtenue${r.newCases.length > 1 ? 's' : ''} : ${this.caseSummary(r.newCases)} — à ouvrir dans la Boutique</p>` : ''}
      ${r.masteryUp.length ? `<p class="aw-new">Maîtrise : ${r.masteryUp.map(([k, t]) => `${WEAPONS[k] ? WEAPONS[k].name : k} <b style="color:${t[2]}">${t[1]}</b>`).join(', ')}</p>` : ''}${this.rankedHtml(r.ranked)}</div>`;
  }
  // « 3× Caisse d'Arsenal, 1× Caisse de Couteaux »
  caseSummary(list) {
    const n = {}; for (const c of list) n[c.kind] = (n[c.kind] || 0) + 1;
    return Object.keys(CASES).filter((k) => n[k]).map((k) => `<b style="color:${CASES[k].color}">${n[k]}× ${esc(CASES[k].name)}</b>`).join(', ');
  }
  rankedHtml(k) {
    if (!k) return '';
    const P = this.app.progress.p.ranked, T = TIERS[k.after.tier];
    const msg = k.promoted ? `<p class="aw-new rk-promo">PROMOTION : <b style="color:${T.color}">${esc(T.name)}</b> !${SKINS.some((x) => x.rank === T.id) ? ' Nouveau skin exclusif débloqué dans le Casier.' : ''}</p>` : k.demoted ? `<p class="aw-new">Rétrogradé en ${esc(T.name)}.</p>` : '';
    const why = k.lines ? `<ul class="rk-lines">${k.lines.map(([l, v]) => `<li><span>${esc(l)}</span><b class="${v >= 0 ? 'up' : 'down'}">${v >= 0 ? '+' : ''}${v}</b></li>`).join('')}</ul>`
      : k.avg ? `<p class="rk-why">Cote moyenne des adversaires : <b>${k.avg}</b></p>` : '';
    return `<div class="aw-ranked"><span class="rk-delta ${k.delta >= 0 ? 'up' : 'down'}">${k.delta >= 0 ? '+' : ''}${k.delta} ELO</span>${this.rankCard(P, true)}</div>${why}${msg}`;
  }
  // Petit bandeau d'information (même style que celui de l'XP), disparaît tout seul
  menuBanner(title, txt, good = true) {
    const old = document.getElementById('aw-banner'); if (old) old.remove();
    const el = document.createElement('div'); el.id = 'aw-banner'; el.className = 'aw-toast';
    el.innerHTML = `<span class="lv">${good ? '★' : '!'}</span><div><p><b>${esc(title)}</b><em class="${good ? 'up' : 'down'}">${esc(txt)}</em></p></div>`;
    this.menus.appendChild(el);
    const hide = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 450); };
    el.addEventListener('click', hide);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    setTimeout(hide, 5000);
  }
  // Petit bandeau d'XP après une partie : compact, disparaît tout seul (ou au toucher)
  showAwardBanner(r) {
    if (!r) return;
    const old = document.getElementById('aw-banner'); if (old) old.remove();
    const L0 = r.before.level, L1 = r.after.level, extra = [];
    if (L1 > L0) extra.push(`<em class="up">Niveau ${L1} !</em>`);
    if (r.ranked) extra.push(`<em class="${r.ranked.delta >= 0 ? 'up' : 'down'}">${r.ranked.delta >= 0 ? '+' : ''}${r.ranked.delta} ELO</em>`);
    if (r.newSkins.length) extra.push(`<em>🎁 ${r.newSkins.length} skin${r.newSkins.length > 1 ? 's' : ''}</em>`);
    if (r.coins) extra.push(`<em class="up">+${r.coins} ${CURRENCY.ico}</em>`);
    if (r.newCases && r.newCases.length) extra.push(`<em>🎁 ${r.newCases.length} caisse${r.newCases.length > 1 ? 's' : ''}</em>`);
    const el = document.createElement('div'); el.id = 'aw-banner'; el.className = 'aw-toast';
    el.innerHTML = `<span class="lv">${L1}</span><div><p><b>+${r.gained} XP</b>${extra.join('')}</p><i class="xpbar"><i style="width:${(r.after.into / r.after.need) * 100}%"></i></i></div>`;
    this.menus.appendChild(el);
    const hide = () => { clearTimeout(this.awT); el.classList.remove('on'); setTimeout(() => el.remove(), 450); };
    el.addEventListener('click', hide);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    clearTimeout(this.awT); this.awT = setTimeout(hide, extra.length ? 6000 : 4500);
    if (r.ranked && r.ranked.promoted && r.ranked.after.tier > 0) setTimeout(() => this.showPromotion(r.ranked.after.tier), 700);
  }
  // compte à rebours affiché localement (le serveur donne le temps restant)
  lobbyCd(cd) {
    clearInterval(this.cdTimer); const el = $('#lobby-cd');
    if (cd == null) { el.textContent = ''; el.classList.remove('on'); return; }
    const end = performance.now() + cd * 1000;
    let last = null;
    const draw = () => {
      const r = Math.ceil((end - performance.now()) / 1000);
      if (r === last) return; last = r;
      el.textContent = r > 0 ? `Lancement dans ${r}…` : 'C’est parti !';
      el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick');
    };
    el.classList.add('on'); draw(); this.cdTimer = setInterval(draw, 200);
  }
  renderLobby(d, isHost) {
    const s = d.settings, G = s.game || 'br', app = this.app;
    $('#lobby-code').textContent = d.code || '—';
    this.lobbyNet();
    $('#lobby-count').textContent = `${d.players.length} joueur${d.players.length > 1 ? 's' : ''}`;
    const me = d.players.find((p) => p.cid === app.myCid), nr = d.players.filter((p) => p.ready).length;
    const rb = $('#btn-ready'), sb = $('#btn-start');
    const ranked = G === 'ranked', searching = !!d.mm || !!app.mmLocal;
    this.lobbyCd(d.cd);
    if (ranked) {
      rb.classList.remove('isready');
      if (searching) { rb.textContent = isHost ? 'ANNULER' : 'RECHERCHE…'; rb.dataset.act = isHost ? 'mmstop' : 'noop'; rb.classList.toggle('primary', false); rb.classList.toggle('isready', true); }
      else { rb.textContent = isHost ? 'RECHERCHER' : 'L’HÔTE LANCE'; rb.dataset.act = isHost ? 'mmsearch' : 'noop'; rb.classList.toggle('primary', isHost); }
      sb.style.display = 'none';
      const sub = d.mm ? `Recherche de joueurs classés… ${d.players.length} trouvé${d.players.length > 1 ? 's' : ''} · départ dans ${Math.ceil(d.mm.left)} s (bots forts en complément)`
        : app.mmLocal ? 'Recherche de salons classés…' : `Classé ${['', 'solo', 'duo', 'trio'][s.mode]} · ${isHost ? 'appuie sur RECHERCHER' : "l'hôte lance la recherche"}`;
      $('#lobby-sub').textContent = sub;
    } else {
      rb.dataset.act = 'ready';
      rb.textContent = me && me.ready ? 'ANNULER' : 'PRÊT'; rb.classList.toggle('primary', !(me && me.ready)); rb.classList.toggle('isready', !!(me && me.ready));
      $('#lobby-sub').textContent = d.cd != null ? 'Tout le monde est prêt !' : `${nr}/${d.players.length} prêt${nr > 1 ? 's' : ''} · la manche démarre quand tout le monde est prêt`;
      sb.style.display = isHost && d.cd == null ? '' : 'none';
    }
    $('#cfg-ro').style.display = isHost ? 'none' : '';
    $('#btn-cfg').textContent = '⚙ ' + ({ br: 'Battle royale', ranked: 'Classé', arena: `Arène ${s.aSize}v${s.aSize}`, sandbox: 'Bac à sable' })[G] + (G !== 'ranked' && MAPS[s.map] ? ' · ' + MAPS[s.map].name : '') + (G !== 'ranked' && G !== 'arena' && ANOMALIES[s.anom] ? ' · ' + ANOMALIES[s.anom].ico : '');
    const cfg = $('#lobby-cfg');
    cfg.querySelectorAll('.seg').forEach((seg) => seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', seg.dataset.cfgs ? b.dataset.v === s[seg.dataset.cfgs] : +b.dataset.v === s[seg.dataset.cfg])));
    cfg.querySelectorAll('.cfg-sec').forEach((x) => x.classList.toggle('on', x.dataset.sec === G));
    cfg.querySelector('.cfg-map').classList.toggle('hidden', G === 'ranked'); // en classé : toujours une carte au hasard
    cfg.querySelector('.cfg-anom').classList.toggle('hidden', G === 'ranked' || G === 'arena'); // classé : anomalie toujours tirée au hasard
    cfg.querySelectorAll('.sb-bots').forEach((x) => x.classList.toggle('hidden', !s.sbBots));
    cfg.querySelectorAll('input[type=range]').forEach((r) => { if (document.activeElement !== r) r.value = s[r.dataset.cfg]; });
    cfg.querySelector('[data-of=fill]').textContent = Math.max(s.fill, d.players.length);
    cfg.querySelector('[data-of=sbCount]').textContent = s.sbCount;
    cfg.classList.toggle('ro', !isHost || searching);
    if (ranked) $('#rk-card').innerHTML = this.rankCard(app.progress.p.ranked);
    this.menus.querySelector('[data-act=copy]').style.display = d.code ? '' : 'none';
  }
  // Profil : cote ELO, courbe des dernières parties classées, historique
  eloSection(r) {
    const hist = (r.history || []).filter((h) => h.elo != null).slice(0, 15).reverse();
    let svg = '';
    if (hist.length >= 2) {
      const vals = [hist[0].elo - hist[0].d, ...hist.map((h) => h.elo)], lo = Math.min(...vals) - 10, hi = Math.max(...vals) + 10, W = 300, H = 70;
      const pts = vals.map((v, i) => `${(i / (vals.length - 1) * W).toFixed(1)},${(H - (v - lo) / (hi - lo) * H).toFixed(1)}`).join(' ');
      const lines = TIERS.filter((x) => x.elo > lo && x.elo < hi).map((x) => { const y = (H - (x.elo - lo) / (hi - lo) * H).toFixed(1); return `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="${x.color}" stroke-dasharray="4 4" opacity=".7"/><text x="4" y="${y - 3}" fill="${x.color}" font-size="9">${x.name}</text>`; }).join('');
      svg = `<svg class="elo-graph" viewBox="-4 -4 ${W + 8} ${H + 8}" preserveAspectRatio="none">${lines}<polyline points="${pts}" fill="none" stroke="#7af0ff" stroke-width="2.5" stroke-linejoin="round"/>${vals.map((v, i) => `<circle cx="${(i / (vals.length - 1) * W).toFixed(1)}" cy="${(H - (v - lo) / (hi - lo) * H).toFixed(1)}" r="2.6" fill="#fff"/>`).join('')}</svg>`;
    }
    const rows = (r.history || []).filter((h) => h.elo != null).slice(0, 5).map((h) => `<div class="elo-row"><b>#${h.place}<small>/${h.total}</small></b><span>${h.kills} élim.${h.sec != null ? ` · ${fmtTime(h.sec)}` : ''}</span><span class="muted">${h.top ? esc(h.top) : `adv. ~${h.avg || '?'}`}</span><em class="${h.d >= 0 ? 'up' : 'down'}">${h.d >= 0 ? '+' : ''}${h.d}</em></div>`).join('');
    return `<h4>Classé <small class="muted">cote ELO · record ${r.peak || r.elo} · ${r.wins || 0} victoire${(r.wins || 0) > 1 ? 's' : ''}</small></h4>${this.rankCard(r)}
      ${svg || '<p class="muted small">Joue des parties classées pour voir ta courbe ELO ici.</p>'}${rows ? `<div class="elo-hist">${rows}</div>` : ''}
      ${this.eloRules()}`;
  }
  // barème des gains ELO (profil et salon classé)
  eloRules() {
    const G = ELO_GAIN;
    return `<div class="elo-rules"><b>Comment gagner de l'ELO</b><ul>
      <li><span>⏱️ Rester en vie</span><em>+1 toutes les ${G.survive} s (max +${G.surviveMax})</em></li>
      <li><span>✖ Éliminations</span><em>+${G.kill} chacune (${G.killMax} max)</em></li>
      ${G.top.slice().reverse().map(([, v, l]) => `<li><span>${l === 'Top 1' ? '👑' : '🏅'} ${l}</span><em>+${v}</em></li>`).join('')}
      <li class="fee"><span>🎟️ Mise d'entrée</span><em>−${eloFee(1000, 1000)} à 1000 ELO, plus chère en montant · moins chère face à plus fort que toi</em></li></ul>
      <small class="muted">En équipe, la place compte en joueurs (4e équipe en trio = Top 10). Quitter en cours de partie compte comme une élimination.</small></div>`;
  }
  // carte de rang classé (salon, profil, fin de partie)
  rankCard(r, small) {
    const t = tierOf(r), pr = tierProgress(r);
    return `<div class="rk ${small ? 'sm' : ''}" style="--tc:${t.color};--tg:${t.glow}"><div class="rk-ico">${RANK_ICO[t.id]}</div><div class="rk-txt"><small>Ton rang</small><b>${esc(rankLabel(r))}<span class="rk-elo">${r.elo} ELO</span></b>
      <div class="rk-bar"><i style="width:${Math.round(pr.k * 100)}%"></i></div><small>${t.id === 4 ? `Rang maximum · record ${r.peak || r.elo}` : `encore ${pr.left} ELO avant ${TIERS[t.id + 1].name}`}</small>
      ${small ? '' : `<small class="rk-season">Saison ${seasonNow().n} · fin dans ${seasonNow().daysLeft} j</small>`}</div></div>`;
  }
  // Emblème de rang en SVG : six éclats autour du symbole (forgé pendant la cérémonie de promotion)
  emblemSvg(t) {
    const pts = (k) => { const a0 = (k / 6) * Math.PI * 2 - Math.PI / 2, a1 = ((k + 1) / 6) * Math.PI * 2 - Math.PI / 2; return `50,50 ${50 + Math.cos(a0) * 46},${50 + Math.sin(a0) * 46} ${50 + Math.cos(a1) * 46},${50 + Math.sin(a1) * 46}`; };
    const shards = [0, 1, 2, 3, 4, 5].map((k) => `<polygon class="sh s${k}" points="${pts(k)}" style="--k:${k}"/>`).join('');
    return `<svg viewBox="0 0 100 100" class="emb"><defs><linearGradient id="eg${t.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".35" stop-color="${t.color}"/><stop offset="1" stop-color="${t.glow}"/></linearGradient></defs>
      <g fill="url(#eg${t.id})" stroke="#170a33" stroke-width="2.4" stroke-linejoin="round">${shards}</g><text x="50" y="62" text-anchor="middle" class="emb-ico">${RANK_ICO[t.id]}</text></svg>`;
  }
  // Cérémonie de promotion : l'emblème se forge, puis le skin exclusif apparaît (à équiper tout de suite)
  showPromotion(tierId) {
    const t = TIERS[tierId], rs = SKINS.filter((x) => x.rank === tierId), skin = rs[0];
    const old = document.getElementById('promo'); if (old) old.remove();
    const el = document.createElement('div'); el.id = 'promo'; el.style.setProperty('--tc', t.color); el.style.setProperty('--tg', t.glow);
    const sparks = Array.from({ length: 18 }, (_, i) => `<i style="--a:${i * 20}deg;--d:${60 + (i * 37) % 70}px"></i>`).join('');
    el.innerHTML = `<div class="pr-rays"></div><div class="pr-box"><div class="pr-emb">${this.emblemSvg(t)}<div class="pr-sparks">${sparks}</div></div>
      <p class="pr-kick">PROMOTION</p><h2 class="pr-name">${esc(t.name)}</h2><p class="pr-sub">Saison ${seasonNow().n} · Nouveau rang atteint</p>
      ${skin ? `<div class="pr-skin"><img alt="" data-thumb="${skin.id}" src="${this.app.skinThumb(skin.id) || ''}"><div><small>${rs.length > 1 ? 'Skins exclusifs débloqués' : 'Skin exclusif débloqué'}</small><b>${esc(rs.map((x) => x.name).join(' + '))}</b></div></div>` : ''}
      <div class="row">${skin ? '<button class="btn primary" data-p="equip">Équiper</button>' : ''}<button class="btn" data-p="ok">Continuer</button></div></div>`;
    this.menus.appendChild(el);
    this.app.audio.play('forge'); setTimeout(() => this.app.audio.play('fusion'), 1250);
    const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 400); };
    el.querySelector('[data-p=ok]').addEventListener('click', () => { this.click(); close(); });
    const eq = el.querySelector('[data-p=equip]');
    if (eq) eq.addEventListener('click', () => {
      this.click(); this.settings.skin = skin.id; this.app.saveSettings(); this.app.sendLook(); this.app.updateShowcase();
      const s = this.app.showcase && [...this.app.showcase.slots.values()].find((x) => x.key === 'me' || x.tag.classList.contains('me'));
      if (s && s.av.emote) setTimeout(() => s.av.emote('emote-yes'), 300);
      close();
    });
    const it = setInterval(() => { if (!document.body.contains(el)) return clearInterval(it); const im = el.querySelector('img[data-thumb]'); if (im && !im.getAttribute('src')) { const u = this.app.skinThumb(skin.id); if (u) im.src = u; } else clearInterval(it); }, 300);
  }
  // Fin de saison : petit récapitulatif au retour sur le menu
  showSeasonEnd(d) {
    const t = TIERS[d.tier];
    this.notifyMenu(`<b>Saison ${d.n} terminée</b> · rang final <b style="color:${t.color}">${esc(t.name)}</b> (${d.elo != null ? d.elo + ' ELO' : d.rp + ' PC'}). La saison ${seasonNow().n} commence : ta cote se rapproche de 1000, tes skins sont gardés.`);
  }
  notifyMenu(html) {
    const el = document.createElement('div'); el.className = 'aw-toast season'; el.innerHTML = `<span class="lv">✦</span><div><p>${html}</p></div>`;
    this.menus.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    const hide = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 450); };
    el.addEventListener('click', hide); setTimeout(hide, 9000);
  }
  renderSettings() {
    const tabs = $('#set-tabs'), body = $('#set-body');
    this.setTab = this.setTab || 0;
    tabs.innerHTML = SCHEMA.map((t, i) => `<button class="${i === this.setTab ? 'on' : ''}" data-i="${i}">${t.tab}</button>`).join('');
    tabs.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { this.setTab = +b.dataset.i; this.click(); this.renderSettings(); }));
    const s = this.settings;
    body.innerHTML = SCHEMA[this.setTab].items.map((it) => {
      if (it.type === 'binds') return `<p class="muted">Clique sur une action puis appuie sur la nouvelle touche (ou un bouton de souris). Échap = annuler · Retour arrière = aucune touche. Si la touche est déjà prise, les deux actions échangent leurs touches. AZERTY / QWERTY gérés automatiquement.</p><p class="bind-msg" id="bind-msg"></p>`
        + BIND_GROUPS.map(([g, acts]) => `<h4>${g}</h4><div class="binds">${acts.map((a) => `<div class="bind"><span>${BIND_LABELS[a]}</span><button data-bind="${a}" class="${s.binds[a] ? '' : 'none'}">${this.app.input.keyLabel(s.binds[a])}</button></div>`).join('')}</div>`).join('');
      if (it.type === 'padstatus') {
        const I = this.app.input;
        return `<p class="info pad-status ${I.pad.connected ? 'on' : ''}">${I.pad.connected ? `🎮 Manette détectée : <b>${esc((I.pad.id || '').replace(/\(.*?\)/g, '').trim().slice(0, 48) || 'manette')}</b> · menus : croix pour bouger, ${I.padLabel(0)} valider, ${I.padLabel(1)} retour, ${I.padLabel(4)} / ${I.padLabel(5)} onglets` : '🎮 Branche une manette (USB ou Bluetooth) puis appuie sur un de ses boutons pour la réveiller.'}</p>`;
      }
      if (it.type === 'padbinds') return `<p class="muted">Choisis une action puis appuie sur le bouton de la manette. Échap = annuler · Retour arrière = aucun bouton. Si le bouton est déjà pris, les deux actions échangent.</p><p class="bind-msg" id="pbind-msg"></p>`
        + PAD_GROUPS.map(([g, acts]) => `<h4>${g}</h4><div class="binds">${acts.map((a) => `<div class="bind"><span>${BIND_LABELS[a]}</span><button data-pbind="${a}" class="${s.padBinds[a] >= 0 ? '' : 'none'}">${this.app.input.padLabel(s.padBinds[a])}</button></div>`).join('')}</div>`).join('');
      if (it.type === 'action') {
        const off = it.act === 'touchedit' && !this.app.input.touch;
        return `<div class="set-row"><label>${it.label}${it.note ? `<small>${off ? 'Disponible quand les contrôles tactiles sont actifs (onglet Tactile → Toujours)' : it.note}</small>` : ''}</label><div class="ctl"><button class="btn small blue" data-sact="${it.act}" ${off ? 'disabled' : ''}>${it.btn}</button></div></div>`;
      }
      if (it.type === 'info') return `<p class="info">${it.html}</p>`;
      const v = s[it.k];
      let ctl = '';
      if (it.type === 'range') ctl = `<input type="range" min="${it.min}" max="${it.max}" step="${it.step}" value="${v}" data-k="${it.k}"><output>${(+v).toFixed(it.step < 1 ? 2 : 0)}</output>`;
      else if (it.type === 'toggle') ctl = `<button class="toggle ${v ? 'on' : ''}" data-k="${it.k}" role="switch" aria-checked="${!!v}"><i></i></button>`;
      else if (it.type === 'select') ctl = `<select data-k="${it.k}">${it.opts.map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
      else if (it.type === 'color') ctl = `<input type="color" value="${v}" data-k="${it.k}">`;
      else if (it.type === 'text') ctl = `<input type="text" value="${esc(v || '')}" data-k="${it.k}" autocomplete="off">`;
      return `<div class="set-row"><label>${it.label}${it.note ? `<small>${it.note}</small>` : ''}</label><div class="ctl">${ctl}</div></div>`;
    }).join('');
    body.querySelectorAll('input[type=range]').forEach((el) => el.addEventListener('input', () => { s[el.dataset.k] = +el.value; el.nextElementSibling.textContent = (+el.value).toFixed(+el.step < 1 ? 2 : 0); this.app.settingsChanged(); }));
    body.querySelectorAll('.toggle').forEach((el) => el.addEventListener('click', () => { s[el.dataset.k] = !s[el.dataset.k]; el.classList.toggle('on', s[el.dataset.k]); this.click(); this.app.settingsChanged(); }));
    body.querySelectorAll('select').forEach((el) => el.addEventListener('change', () => { s[el.dataset.k] = el.value; this.app.settingsChanged(); }));
    body.querySelectorAll('input[type=color],input[type=text]').forEach((el) => el.addEventListener('change', () => { s[el.dataset.k] = el.value.trim(); this.app.settingsChanged(); }));
    body.querySelectorAll('[data-pbind]').forEach((el) => el.addEventListener('click', () => {
      const I = this.app.input, a = el.dataset.pbind;
      el.textContent = 'Appuie…'; el.classList.add('wait');
      const done = (i) => {
        I.padRebinding = null; I.rebinding = null;
        let msg = '';
        if (i === 'clear') { s.padBinds[a] = -1; msg = `${BIND_LABELS[a]} : aucun bouton`; }
        else if (i != null) {
          const old = s.padBinds[a];
          for (const k in s.padBinds) if (s.padBinds[k] === i && padClash(a, k)) { s.padBinds[k] = old; msg = `« ${BIND_LABELS[k]} » passe sur ${I.padLabel(old)}`; }
          s.padBinds[a] = i;
        }
        this.app.saveSettings(); this.renderSettings();
        if (msg) { const m = $('#pbind-msg'); if (m) m.textContent = msg; }
      };
      I.padRebinding = (i) => done(i);
      I.rebinding = (code) => done(code === 'Backspace' || code === 'Delete' ? 'clear' : null); // clavier : annuler / effacer
    }));
    body.querySelectorAll('[data-sact]').forEach((el) => el.addEventListener('click', () => { this.click(); this.app.settingAction(el.dataset.sact); }));
    body.querySelectorAll('[data-bind]').forEach((el) => el.addEventListener('click', () => {
      el.textContent = 'Appuie…'; el.classList.add('wait');
      this.app.input.rebinding = (code) => {
        this.app.input.rebinding = null;
        const a = el.dataset.bind, K = (c) => this.app.input.keyLabel(c);
        let msg = '';
        if (code === 'Backspace' || code === 'Delete') { s.binds[a] = ''; msg = `${BIND_LABELS[a]} : aucune touche`; }
        else if (code !== 'Escape') {
          const old = s.binds[a];
          for (const k in s.binds) if (s.binds[k] === code && bindsClash(a, k)) { s.binds[k] = old; msg = `« ${BIND_LABELS[k]} » passe sur ${K(old)}`; }
          s.binds[a] = code;
        }
        this.app.saveSettings(); this.renderSettings();
        if (msg) { const m = $('#bind-msg'); if (m) m.textContent = msg; }
      };
    }));
  }
  // Réinitialise seulement l'onglet affiché (le pseudo, la couleur et le skin ne bougent jamais)
  resetTab() {
    const s = this.settings, t = SCHEMA[this.setTab || 0];
    for (const it of t.items) {
      if (it.k) s[it.k] = JSON.parse(JSON.stringify(DEFAULTS[it.k]));
      if (it.type === 'binds') s.binds = { ...DEFAULT_BINDS };
      if (it.type === 'padbinds') s.padBinds = { ...DEFAULT_PAD };
      if (it.act === 'touchedit') s.touchLayout = {};
    }
    this.app.settingsChanged(); this.renderSettings();
  }
  renderControlsHelp() {
    const s = this.settings, L = (a) => `<kbd>${this.app.input.keyLabel(s.binds[a])}</kbd>`;
    $('#ctrl-help').innerHTML = `<h3>Contrôles</h3><div class="cards">
      <div class="card"><b>Clavier / souris</b><p>${L('forward')}${L('left')}${L('back')}${L('right')} bouger · ${L('jump')} sauter/planer · ${L('sprint')} courir · ${L('crouch')} accroupi/glissade · ${L('fire')} tirer · ${L('ads')} viser · ${L('reload')} recharger · ${L('interact')} ramasser/ouvrir · ${L('grapple')} Ancre · ${L('pulse')} Résonance · ${L('slot1')}${L('slot2')}${L('slot3')} armes · ${L('heal1')}–${L('shield2')} soins · ${L('grenade')}/${L('smoke')} grenades · ${L('ping')} marquer · ${L('map')} carte · ${L('inventory')} inventaire · ${L('pause')} pause · Mode Écho : ${L('echoUp')} monter, ${L('echoDown')} descendre</p></div>
      <div class="card"><b>Tactile</b><p>Joystick à gauche (pousse à fond pour courir), glisse à droite pour viser. Le bouton de tir sert aussi à viser en glissant. Assistance à la visée et tir automatique réglables.</p></div>
      <div class="card"><b>Manette</b><p>${(() => { const I = this.app.input, P = (a) => `<kbd>${I.padLabel(s.padBinds[a])}</kbd>`; return `Stick gauche bouger · stick droit viser · ${P('fire')} tirer · ${P('ads')} viser · ${P('jump')} sauter · ${P('crouch')} accroupi · ${P('reload')} recharger / ramasser · ${P('swap')} changer d'arme · ${P('grapple')} Ancre · ${P('grenade')} grenade · ${P('pulse')} Résonance · ${P('healBest')} soin · ${P('shieldBest')} bouclier · ${P('ping')} ping · ${P('inventory')} inventaire · ${P('map')} carte · ${P('pause')} pause. Tout se change dans Paramètres → Manette.`; })()}</p></div></div>`;
  }
  buildArsenal() {
    const bar = (v, max) => `<span class="bar"><i style="width:${clamp(v / max * 100, 3, 100)}%"></i></span>`;
    const ws = WEAPON_KEYS.map((k) => {
      const W = WEAPONS[k]; const dps = W.dmg * (W.pellets || 1) * W.rpm / 60;
      return `<div class="wcard"><div class="wh"><b>${W.name}</b><small>${W.cls}</small></div><p>${W.desc}</p>
      <div class="stats"><span>Dégâts</span>${bar(W.dmg * (W.pellets || 1), 100)}<span>Cadence</span>${bar(W.rpm, 900)}<span>Portée</span>${bar(W.range, 420)}<span>DPS</span>${bar(dps, 200)}</div>
      <small class="muted">Munitions : ${AMMO[W.ammo].name} · Chargeur ${W.mag}${W.special ? ' · <b class="r3">Reliquaire uniquement</b>' : ''}</small></div>`;
    }).join('');
    const items = ITEM_KEYS.map((k) => `<div class="icard"><b style="color:${ITEMS[k].color}">${ITEMS[k].icon} ${ITEMS[k].name}</b><small>${ITEMS[k].desc}</small></div>`).join('');
    const rar = RARITY.map((r, i) => `<span class="rar" style="--c:${r.color}"><b>${r.key}</b> ${r.name} · ×${r.mult.toFixed(2)} dégâts · plaque ${ARMOR_MAX[i]}</span>`).join('');
    $('#arsenal').innerHTML = `<h3>Raretés</h3><div class="rars">${rar}</div><p class="muted">Fusion : ramasse une arme identique de même rareté pour monter d'un cran.</p><h3>Armes</h3><div class="wgrid">${ws}</div><h3>Objets</h3><div class="igrid">${items}</div>`;
  }

  // ================= HUD =================
  buildHUD() {
    const h = document.createElement('div'); h.id = 'hud'; h.dataset.cross = this.settings.crosshair;
    h.innerHTML = `
    <div class="tl"><div class="info"><span class="alive" title="Voyageurs en vie">◉ <b>0</b></span><span class="kills" title="Éliminations">✖ <b>0</b></span></div>
      <div class="timer"><small></small><b></b></div><div class="anom"></div><div class="ctr"><div class="ct-h"><span class="ct-i"></span><small>CONTRAT</small><em></em></div><b></b><div class="ct-bar"><i></i></div></div><div class="team"></div></div>
    <div class="compass"><div class="strip"></div><div class="cmarks"></div><div class="needle"></div><div class="hdg"></div></div>
    <div class="hexname"></div>
    <div class="tr"><canvas class="minimap" width="220" height="220"></canvas><div class="feed"></div></div>
    <div class="cross"><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i><i class="dot"></i><i class="ring"></i></div>
    <div class="hitm"></div>
    <div class="aimname"></div>
    <div class="prompt"></div>
    <div class="usebar"><span></span><div><i></i></div></div>
    <div class="notify"></div>
    <div class="tip"></div>
    <div class="selffeed"></div>
    <div class="bl">
      <div class="abil"><div class="res" title="Résonance"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" class="bg"/><circle cx="20" cy="20" r="17" class="fg"/></svg><span>◉</span><kbd class="k-pulse"></kbd></div>
        <div class="grap" title="Ancre"><span>⚓</span><div class="ch"><i></i><i></i></div><kbd class="k-grapple"></kbd></div></div>
      <div class="vitals"><div class="shield"><div class="segs"></div><b></b></div><div class="hp"><i></i><b></b></div><div class="armor"></div></div>
    </div>
    <div class="items"></div>
    <div class="br"><div class="weps"></div><div class="ammo"></div></div>
    <div class="dirs"></div><div class="svz"></div><div class="marks"></div><div class="nums"></div>
    <div class="flash"></div><div class="scope"><div></div></div><div class="echo-ov"><div class="echo-box"><b>ÉCHO</b><span class="et"></span><span class="es"></span></div></div>
    <div class="spect"></div><div class="banner"></div><div class="killcam"></div><div class="speedl"></div><div class="cine"><b></b><small></small></div><div class="build-hint"></div><div class="race"></div><button class="cre-btn" title="Mode créatif">✦ Créatif</button>
    <div class="fps"></div>`;
    this.root.appendChild(h);
    this.hud = h;
    const big = document.createElement('div'); big.id = 'bigmap';
    big.innerHTML = `<button class="x-close" data-close aria-label="Fermer la carte">✕</button><div class="bm-wrap"><canvas width="900" height="900"></canvas><div class="bm-side"><h3>Carte de l'archipel</h3><div class="legend">
      <span><i style="background:var(--warn)"></i>Secteur instable</span><span><i style="border:2px solid #ffc24a"></i>Le Cœur</span><span><i class="cy"></i>Courant ascendant</span><span><i class="gd"></i>Reliquaire</span><span>▰ ⛵ ✈ Véhicules</span><span>🎯 Prime · 📡 Balise de contrat</span></div>
      <div class="sched"></div><p class="muted">Touche/clique la carte pour poser un repère.</p><button class="btn" data-close>Fermer</button></div></div>`;
    this.root.appendChild(big); this.big = big;
    big.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => { if (this.mapOpen) this.toggleMap(this.app.game); }));
    // toucher le fond (hors carte et hors panneau) ferme aussi
    big.addEventListener('click', (e) => { if (e.target === big && this.mapOpen) this.toggleMap(this.app.game); });
    big.querySelector('canvas').addEventListener('click', (e) => {
      const g = this.app.game; if (!g || !this.bmT) return;
      const r = e.target.getBoundingClientRect();
      const mx = (e.clientX - r.left) / r.width * 900, my = (e.clientY - r.top) / r.height * 900;
      g.placeWaypoint((mx - this.bmT.ox) / this.bmT.s, (my - this.bmT.oy) / this.bmT.s);
    });
    const inv = document.createElement('div'); inv.id = 'inventory'; this.root.appendChild(inv); this.inv = inv;
    const cre = document.createElement('div'); cre.id = 'creative'; this.root.appendChild(cre); this.cre = cre;
    h.querySelector('.cre-btn').addEventListener('click', () => this.toggleCreative(this.app.game));
    const emo = document.createElement('div'); emo.id = 'emotes'; this.root.appendChild(emo); this.emo = emo;
    emo.addEventListener('click', (e) => { if (e.target === emo && this.emoOpen) this.toggleEmotes(this.app.game); });
    addEventListener('keydown', (e) => { // 1 à 8 : choisir une émote quand la roue est ouverte
      if (!this.emoOpen || !/^Digit[1-8]$/.test(e.code)) return;
      const k = EMOTE_KEYS[+e.code.slice(5) - 1]; if (k) { e.preventDefault(); this.pickEmote(k); }
    });
    const ov = document.createElement('div'); ov.id = 'overlay'; this.root.appendChild(ov); this.ov = ov;
    h.querySelector('.items').addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-use]'); if (b && this.app.game) { e.preventDefault(); this.app.game.startUse(b.dataset.use); } });
    h.querySelector('.weps').addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-w]'); if (b && this.app.game) { e.preventDefault(); this.app.game.switchTo(+b.dataset.w); } });
    h.querySelector('.res').addEventListener('pointerdown', (e) => { const g = this.app.game; if (g && g.meA.res >= 100) { e.preventDefault(); g.net.send({ t: 'pulse' }); } });
    // boussole
    let strip = '';
    const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SO', 270: 'O', 315: 'NO' };
    for (let d = -180; d <= 540; d += 15) { const n = ((d % 360) + 360) % 360; strip += `<span style="left:${(d + 180) * 3}px" class="${names[n] ? 'cd' : ''}">${names[n] || n}</span>`; }
    h.querySelector('.strip').innerHTML = strip;
    this.mm = h.querySelector('.minimap').getContext('2d');
    this.bm = big.querySelector('canvas').getContext('2d');
    this.markEls = new Map();
  }
  showHUD(v) { this.hud.classList.toggle('on', v); if (!v) { this.big.classList.remove('on'); this.inv.classList.remove('on'); this.cre.classList.remove('on'); this.emo.classList.remove('on'); this.mapOpen = this.invOpen = this.creOpen = this.emoOpen = false; this.syncModal(); } }
  modalOpen() { return this.mapOpen || this.invOpen || this.creOpen || this.emoOpen || this.app.paused; }
  // Grande bannière centrale (début / fin de manche)
  banner(title, sub, cls = '') {
    const el = this.hud.querySelector('.banner');
    el.className = 'banner ' + cls; el.innerHTML = `<b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}`;
    void el.offsetWidth; el.classList.add('on');
    clearTimeout(this._bannerT); this._bannerT = setTimeout(() => el.classList.remove('on'), 2600);
  }
  keyName(a) { return this.app.input.lastDevice === 'pad' ? this.app.input.padLabel(this.app.input.padIdx(a)) : this.app.input.keyLabel(this.settings.binds[a]); }
  // Mode construction : rappel des commandes (et bouton pour quitter, utile au tactile)
  buildHint(P, g) {
    const el = this.hud.querySelector('.build-hint');
    if (!P) { el.classList.remove('on'); el.innerHTML = ''; this.hud.classList.remove('building'); return; }
    const touch = this.app.input.lastDevice === 'touch';
    el.innerHTML = `<b>${P.ico} ${esc(P.name)}</b><span>${touch ? 'Tir : poser · Rech. : tourner · Viser : supprimer' : `<kbd>${esc(this.keyName('fire'))}</kbd> poser <kbd>${esc(this.keyName('reload'))}</kbd> tourner <kbd>${esc(this.keyName('ads'))}</kbd> supprimer`}</span><button class="btn small" data-bq>Quitter</button>`;
    el.querySelector('[data-bq]').addEventListener('click', (e) => { e.stopPropagation(); if (g) g.builder.setTool(null); });
    el.classList.add('on'); this.hud.classList.add('building');
  }
  // Chrono du circuit
  raceHud(d) {
    const el = this.hud && this.hud.querySelector('.race'); if (!el) return;
    if (!d) { if (el.classList.contains('on')) { el.classList.remove('on'); this._raceK = ''; } return; }
    el.classList.add('on');
    const k = `${Math.floor(d.t / 100)}|${d.cp}|${d.best}`;
    if (k === this._raceK) return; this._raceK = k;
    el.innerHTML = `<small>🏁 ${d.n ? `PORTE ${d.cp}/${d.n}` : 'TOUR'}</small><b>${fmtMs(d.t)}</b>${d.best ? `<small>record ${fmtMs(d.best)}</small>` : d.last ? `<small>dernier ${fmtMs(d.last)}</small>` : ''}`;
  }
  // ---------- Roue des émotes ----------
  toggleEmotes(g) {
    if (!g) return;
    this.emoOpen = !this.emoOpen; this.emo.classList.toggle('on', this.emoOpen); this.syncModal();
    if (this.emoOpen) { this.renderEmotes(g); if (this.app.input.locked) { this.app.input.unlockSoft = true; this.app.input.unlock(); } }
    else if (!this.app.paused) this.app.relock();
  }
  renderEmotes(g) {
    const n = EMOTE_KEYS.length, dev = this.app.input.lastDevice;
    const items = EMOTE_KEYS.map((k, i) => {
      const a = i / n * Math.PI * 2 - Math.PI / 2;
      return `<button class="emo-it" data-k="${k}" style="--x:${Math.cos(a).toFixed(3)};--y:${Math.sin(a).toFixed(3)};--d:${i * 25}ms"><span>${EMOTES[k].ico}</span><b>${esc(EMOTES[k].name)}</b>${dev === 'touch' || dev === 'pad' ? '' : `<kbd>${i + 1}</kbd>`}</button>`;
    }).join('');
    this.emo.innerHTML = `<div class="emo-wheel"><div class="emo-ring"></div>${items}<div class="emo-c"><b>ÉMOTES</b><small>${dev === 'touch' ? 'Touche une émote' : dev === 'pad' ? 'Choisis une émote' : 'Clique ou 1 à 8'}</small></div></div>`;
    this.emo.querySelectorAll('.emo-it').forEach((b) => b.addEventListener('click', () => this.pickEmote(b.dataset.k)));
  }
  pickEmote(k) {
    const g = this.app.game; if (!g) return;
    this.click();
    if (this.emoOpen) this.toggleEmotes(g);
    g.doEmote(k);
  }
  // ---------- Mode créatif (bac à sable) ----------
  toggleCreative(g) {
    if (!g || !g.opts.creative) return;
    this.creOpen = !this.creOpen; this.cre.classList.toggle('on', this.creOpen); this.syncModal();
    if (this.creOpen) { this.renderCreative(g); if (this.app.input.locked) { this.app.input.unlockSoft = true; this.app.input.unlock(); } }
    else if (!this.app.paused) this.app.relock();
  }
  renderCreative(g) {
    const rar = this.creRar ?? 3;
    const VEH = [['car', 'Voiture', '🚙'], ['boat', 'Bateau', '🚤'], ['heli', 'Hélicoptère', '🚁']];
    this.cre.innerHTML = `<button class="x-close" data-close aria-label="Fermer">✕</button><div class="panel wide cre-panel"><h2>Mode créatif</h2>
      <p class="muted">Touche un objet pour le faire apparaître devant toi.</p>
      <div class="seg cre-rar">${RARITY.map((r, i) => `<button class="${i === rar ? 'on' : ''}" data-rar="${i}" style="--rc:${r.color}">${r.name}</button>`).join('')}</div>
      <h4>Armes</h4><div class="cre-grid">${WEAPON_KEYS.map((k) => `<button class="cre-it" data-k="w" data-key="${k}" style="--rc:${RARITY[rar].color}"><b>${WEAPONS[k].name}</b><small>${WEAPONS[k].cls}</small></button>`).join('')}</div>
      <h4>Véhicules</h4><div class="cre-grid">${VEH.map(([k, n, ic]) => `<button class="cre-it" data-k="v" data-key="${k}"><span>${ic}</span><b>${n}</b></button>`).join('')}</div>
      <h4>Construction et circuits</h4><p class="muted small">Choisis une pièce puis vise : ${this.app.input.lastDevice === 'touch' ? 'Tir pour poser, Rech. pour tourner, Viser pour supprimer' : `${this.keyName('fire')} pour poser, ${this.keyName('reload')} pour tourner, ${this.keyName('ads')} pour supprimer`}. Les portes forment un circuit : la première est le départ, passe-les dans l'ordre pour faire un tour chronométré.</p>
      <div class="cre-grid">${PIECE_KEYS.map((k) => `<button class="cre-it bld" data-k="b" data-key="${k}"><span>${PIECES[k].ico}</span><b>${PIECES[k].name}</b></button>`).join('')}</div>
      <div class="cre-share"><button class="btn small" data-share="copy">Copier le code du circuit</button><input id="cre-code" placeholder="Colle un code EFC1-… ici" maxlength="4000" autocomplete="off" spellcheck="false"><button class="btn small primary" data-share="paste">Construire ici</button><button class="btn small danger" data-share="clear">Effacer mes pièces</button></div>
      <p class="muted small cre-count">${g.world.pieces.size} pièce(s) posée(s) · le code reprend le circuit autour de toi, orienté comme toi.</p>
      <h4>Munitions, soins et armure</h4><div class="cre-grid">${Object.keys(AMMO).map((k) => `<button class="cre-it" data-k="a" data-key="${k}"><span style="color:${AMMO[k].color}">■</span><b>${AMMO[k].short}</b></button>`).join('')}
        ${ITEM_KEYS.map((k) => `<button class="cre-it" data-k="i" data-key="${k}"><span style="color:${ITEMS[k].color}">${ITEMS[k].icon}</span><b>${ITEMS[k].name}</b></button>`).join('')}
        <button class="cre-it" data-k="r" data-key="plaque" style="--rc:${RARITY[rar].color}"><span style="color:${RARITY[rar].color}">⬢</span><b>Plaque ${RARITY[rar].name}</b></button></div>
      <div class="row"><button class="btn primary" data-close>Fermer</button></div></div>`;
    this.cre.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => { if (this.creOpen) this.toggleCreative(g); }));
    this.cre.querySelectorAll('[data-rar]').forEach((b) => b.addEventListener('click', () => { this.creRar = +b.dataset.rar; this.click(); this.renderCreative(g); }));
    this.cre.querySelectorAll('[data-share]').forEach((b) => b.addEventListener('click', async () => {
      this.click();
      const inp = this.cre.querySelector('#cre-code'), act = b.dataset.share;
      if (act === 'copy') {
        const code = g.builder.exportCode();
        if (!code) { this.notify('Aucune pièce à partager', 'small', 2); return; }
        inp.value = code; inp.select();
        try { await navigator.clipboard.writeText(code); this.notify('Code du circuit copié !', 'small', 2); } catch (e) { this.notify('Code affiché : copie-le à la main', 'small', 2.5); }
      } else if (act === 'paste') {
        const n = g.builder.importCode(inp.value);
        this.notify(n ? `${n} pièce(s) construite(s) autour de toi` : 'Code invalide', 'small', 2.5);
        if (n) this.toggleCreative(g);
      } else if (act === 'clear') g.net.send({ t: 'clearb' });
    }));
    this.cre.querySelectorAll('.cre-it').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.k === 'b') { this.click(); this.toggleCreative(g); g.builder.setTool(b.dataset.key); return; }
      g.net.send({ t: 'cspawn', k: b.dataset.k, key: b.dataset.key, rar: this.creRar ?? 3 });
      this.click(); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    }));
  }
  startMatch(g) {
    this.showHUD(true); this.hud.classList.remove('vic', 'emo'); this.ov.className = ''; this.ov.innerHTML = '';
    this.hud.querySelector('.feed').innerHTML = ''; this.hud.querySelector('.selffeed').innerHTML = ''; this.hud.querySelector('.team').innerHTML = '';
    this.cache = {};
    this.hud.querySelector('.k-pulse').textContent = this.app.input.keyLabel(this.settings.binds.pulse);
    this.hud.querySelector('.k-grapple').textContent = this.app.input.keyLabel(this.settings.binds.grapple);
    this.hud.classList.toggle('teams', g.teamMode > 1);
    this.hud.classList.toggle('creative', !!g.opts.creative);
    this.hud.classList.toggle('nonbr', !g.isBR);
    this.refreshInv(g);
    for (const el of this.markEls.values()) el.remove(); this.markEls.clear();
    this.setSpectate(null);
  }
  set(key, val, fn) { if (this.cache[key] === val) return; this.cache[key] = val; fn(val); }
  setVitals(hp, sh, shMax, armor) {
    this.set('hp', Math.ceil(hp), (v) => { const el = this.hud.querySelector('.hp'); el.querySelector('i').style.width = v + '%'; el.querySelector('b').textContent = v; el.classList.toggle('low', v <= 30); });
    this.set('sh', Math.ceil(sh) + '/' + shMax, () => {
      const el = this.hud.querySelector('.shield');
      const n = shMax / 25;
      el.querySelector('.segs').innerHTML = Array.from({ length: Math.max(n, 2) }, (_, i) => `<i class="${i >= n ? 'none' : ''}"><u style="width:${clamp((sh - i * 25) / 25 * 100, 0, 100)}%"></u></i>`).join('');
      el.querySelector('b').textContent = shMax ? Math.ceil(sh) : '';
      el.classList.toggle('empty', !shMax);
    });
    this.set('armor', armor, (v) => { const el = this.hud.querySelector('.armor'); el.innerHTML = v >= 0 ? `<span style="color:${RARITY[v].color}">⬢</span>${RARITY[v].key}` : '<span class="muted">⬡</span>'; el.title = v >= 0 ? `Plaque ${RARITY[v].name}` : 'Aucune plaque'; });
  }
  setRes(v) {
    this.set('res', Math.floor(v), (x) => {
      const el = this.hud.querySelector('.res'); el.querySelector('.fg').style.strokeDashoffset = 106.8 * (1 - x / 100); el.classList.toggle('ready', x >= 100);
      const tp = document.querySelector('#touch .pulse'); if (tp) { tp.classList.toggle('ready', x >= 100); tp.querySelector('small').textContent = x >= 100 ? 'PRÊT' : x + '%'; }
    });
  }
  setGrapple(ch, frac) {
    this.set('grap', ch + ':' + Math.floor(frac * 20), () => {
      const is = this.hud.querySelectorAll('.grap .ch i');
      is.forEach((el, i) => { el.style.setProperty('--f', i < ch ? 1 : i === ch ? frac : 0); el.classList.toggle('full', i < ch); });
      const tg = document.querySelector('#touch .grapple small'); if (tg) tg.textContent = 'Ancre ' + ch;
    });
  }
  wsFin(key) { const w = this.app.progress.wsFor(key); return w ? w.f : null; }
  setWeapons(g) {
    const inv = g.inv;
    const sig = JSON.stringify([inv.slots, inv.active, inv.ammo, inv.items, g.ws.reload > 0]);
    this.set('weps', sig, () => {
      const lab = (a) => g.input.lastDevice === 'touch' ? '' : `<kbd>${g.input.keyLabel(this.settings.binds[a])}</kbd>`;
      const slot = (s, i) => {
        const ico = (u) => (u ? `<img class="wico" src="${u}" alt="" draggable="false">` : '');
        if (i === 2) { const kn = this.app.progress.knife; return `<div class="wep fists ${inv.active === 2 ? 'on' : ''}${kn ? ' knife' : ''}" data-w="2">${lab('slot3')}${ico(this.app.fistIcon && this.app.fistIcon())}<b>${kn ? KNIFE_TYPES[kn.type].name : 'Poings'}</b></div>`; }
        if (!s) return `<div class="wep empty" data-w="${i}">${lab('slot' + (i + 1))}<b>—</b><small>Vide</small></div>`;
        const W = WEAPONS[s.key];
        return `<div class="wep ${inv.active === i ? 'on' : ''}" data-w="${i}" style="--rc:${RARITY[s.rarity].color}">${lab('slot' + (i + 1))}${ico(this.app.gunIcon && this.app.gunIcon(s.key, this.wsFin(s.key)))}<b>${W.name}</b><small>${RARITY[s.rarity].key} · ${W.cls}</small><em>${s.mag}<span>/${inv.ammo[W.ammo]}</span></em></div>`;
      };
      this.hud.querySelector('.weps').innerHTML = slot(inv.slots[0], 0) + slot(inv.slots[1], 1) + slot(null, 2);
      const its = ['pansement', 'kit', 'cellule', 'batterie', 'onde', 'brume'];
      const binds = { pansement: 'heal1', kit: 'heal2', cellule: 'shield1', batterie: 'shield2', onde: 'grenade', brume: 'smoke' };
      this.hud.querySelector('.items').innerHTML = its.map((k) => `<div class="it ${inv.items[k] ? '' : 'zero'}" data-use="${k}" title="${ITEMS[k].name}"><span style="color:${ITEMS[k].color}">${ITEMS[k].icon}</span><b>${inv.items[k]}</b>${lab(binds[k])}</div>`).join('');
      if (g.input.touch) g.input.touch.setTray(its.map((k) => `<button data-use="${k}" class="${inv.items[k] ? '' : 'zero'}"><span style="color:${ITEMS[k].color}">${ITEMS[k].icon}</span><small>${ITEMS[k].name}</small><b>${inv.items[k]}</b></button>`).join(''), (k) => g.startUse(k));
      const w = g.activeW();
      this.hud.querySelector('.ammo').innerHTML = w ? `<b>${w.mag}</b><span>/ ${inv.ammo[WEAPONS[w.key].ammo]}</span><small>${AMMO[WEAPONS[w.key].ammo].short}</small>` : '<small>Mêlée</small>';
    });
  }
  refreshInv(g) { this.cache.weps = null; if (this.invOpen) this.renderInv(g); }
  setUse(label, frac) {
    const el = this.hud.querySelector('.usebar');
    el.classList.toggle('on', !!label);
    if (label) { el.querySelector('span').textContent = label; el.querySelector('i').style.width = (frac * 100).toFixed(1) + '%'; }
  }
  setInfo(alive, kills, ti, teamMode) {
    this.set('alive', alive, (v) => { this.hud.querySelector('.alive b').textContent = v; });
    this.set('kills', kills, (v) => { this.hud.querySelector('.kills b').textContent = v; });
    const txt = ti.text != null ? ti.text : ti.state === 'void' ? '∞' : fmtTime(ti.time);
    this.set('timer', ti.label + txt + ti.state, () => {
      const el = this.hud.querySelector('.timer'); el.querySelector('small').textContent = ti.label; el.querySelector('b').textContent = txt; el.className = 'timer ' + ti.state;
    });
  }
  // puce de l'anomalie de la partie (et alerte quand on est soi-même la prime)
  setAnomaly(k, hunted) {
    this.set('anom', (k || '') + (hunted ? '!' : ''), () => {
      const el = this.hud.querySelector('.anom'), A = k && ANOMALIES[k];
      el.classList.toggle('on', !!A); el.classList.toggle('hunted', !!hunted);
      if (A) { el.style.setProperty('--ac', A.color); el.innerHTML = `<span>${A.ico}</span><b>${esc(A.name)}</b>${hunted ? '<em>TU ES LA PRIME</em>' : ''}`; el.title = A.desc; }
    });
  }
  // contrat en cours : intitulé, progression, temps restant
  setContract(c, left, dist) {
    const el = this.hud.querySelector('.ctr');
    if (!c) { this.set('ctr', '', () => el.classList.remove('on')); return; }
    const C = CONTRACTS[c.k], txt = ((c.n > 1 && C.plural) || C.text).replace('N', c.n);
    const prog = c.k === 'balise' ? `${Math.round(dist)} m` : c.k === 'degats' || c.k === 'route' ? `${Math.floor(c.p)} / ${c.n}` : `${c.p} / ${c.n}`;
    this.set('ctr', c.k + txt + prog + Math.ceil(left), () => {
      el.classList.add('on'); el.classList.toggle('late', left < 30);
      el.querySelector('.ct-i').textContent = C.ico;
      el.querySelector('em').textContent = fmtTime(Math.ceil(left));
      el.querySelector('b').innerHTML = `${esc(txt)} <u>${prog}</u>`;
      el.querySelector('.ct-bar i').style.width = (c.k === 'balise' ? 0 : Math.min(100, c.p / c.n * 100)).toFixed(1) + '%';
    });
  }
  contractPulse() { const el = this.hud.querySelector('.ctr'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  setTeam(list) {
    const html = list.map((a) => `<div class="mate ${a.st}"><i style="background:${PLAYER_COLORS[a.color]}"></i><span>${esc(a.name)}</span><div><u style="width:${a.st === 'dead' ? 0 : a.hp}%"></u><s style="width:${a.shMax ? a.sh / 125 * 100 : 0}%"></s></div>${a.st === 'echo' ? '<em>ÉCHO</em>' : a.st === 'dead' ? '<em>✖</em>' : ''}</div>`).join('');
    this.set('team', html, (v) => { this.hud.querySelector('.team').innerHTML = v; });
  }
  setEcho(time, got) {
    const el = this.hud.querySelector('.echo-ov');
    el.classList.toggle('on', time != null);
    if (time != null) { el.querySelector('.et').textContent = fmtTime(time); el.querySelector('.es').textContent = `Éclats ${got}/${ECHO.shards}`; }
  }
  setCrosshair(px, vis, name) {
    const c = this.hud.querySelector('.cross');
    c.style.display = vis ? '' : 'none';
    c.style.setProperty('--sp', Math.min(120, px + 4) + 'px');
    this.set('aimname', name || '', (v) => { const el = this.hud.querySelector('.aimname'); el.textContent = v; el.classList.toggle('on', !!v); });
    c.classList.toggle('enemy', !!name);
  }
  setScope(v) { this.hud.querySelector('.scope').classList.toggle('on', !!v); }
  setPrompt(html, key) {
    this.set('prompt', html ? html + key : '', () => {
      const el = this.hud.querySelector('.prompt');
      el.classList.toggle('on', !!html);
      if (html) el.innerHTML = `${key ? `<kbd>${key}</kbd>` : ''}<span>${html}</span>`;
    });
  }
  hitmarker(kind) {
    const el = this.hud.querySelector('.hitm');
    el.className = 'hitm ' + kind; void el.offsetWidth; el.classList.add('show');
  }
  // chiffre de dégâts qui s'envole en arc (vers la gauche ou la droite) puis retombe
  dmgNumber(x, y, amt, cls) {
    const box = this.hud.querySelector('.nums');
    while (box.childElementCount > 14) box.firstChild.remove();
    const el = document.createElement('div'); el.className = 'num ' + cls;
    const side = Math.random() < 0.5 ? -1 : 1;
    el.style.setProperty('--dx', side * (26 + Math.random() * 44) + 'px');
    el.style.setProperty('--h', -(38 + Math.random() * 26 + (cls === 'head' ? 18 : 0)) + 'px');
    el.innerHTML = `<span>${amt}</span>`;
    el.style.left = (x + (Math.random() - 0.5) * 16) + 'px'; el.style.top = y + 'px';
    box.appendChild(el); setTimeout(() => el.remove(), 1000);
  }
  // vibration du téléphone (si permis par le réglage et le navigateur)
  vibrate(S, pattern) {
    if (!S || S.vibrate === false || !navigator.vibrate || !document.body.classList.contains('touch')) return;
    try { navigator.vibrate(pattern); } catch (e) { /* ignoré */ }
  }
  killcam(name, weapon, hp, head) {
    const el = this.hud.querySelector('.killcam');
    el.classList.toggle('on', !!name);
    el.innerHTML = name ? `<span class="kc-tag">KILLCAM</span><p>Éliminé par <b>${esc(name)}</b></p><small>${weapon ? esc(weapon) : ''}${head ? ' · tir à la tête' : ''}${hp != null ? ` · <i>❤ ${hp}</i>` : ''}</small><em>${this.app.input.lastDevice === 'touch' ? 'Touche' : 'Tir'} pour passer</em>` : '';
    document.body.classList.toggle('kc', !!name);
    el.onclick = name ? () => { const g = this.app.game; if (g && g.killcam) g.endKillcam(); } : null;
  }
  // lignes de vitesse pendant un turbo
  boost(dur) {
    const el = this.hud.querySelector('.speedl'); if (!el) return;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(this.boostT); this.boostT = setTimeout(() => el.classList.remove('on'), dur * 1000);
  }
  // titre « cinéma » (bandes noires + grand texte), utilisé pour le dernier effondrement
  cinematic(title, sub, dur = 2.5) {
    const el = this.hud.querySelector('.cine');
    el.querySelector('b').textContent = title; el.querySelector('small').textContent = sub || '';
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(this.cineT); this.cineT = setTimeout(() => el.classList.remove('on'), dur * 1000);
  }
  damageDir(ang, kind) {
    const box = this.hud.querySelector('.dirs');
    const el = document.createElement('div'); el.className = 'dd ' + kind; el.style.transform = `rotate(${ang}rad)`;
    box.appendChild(el); setTimeout(() => el.remove(), 1200);
  }
  soundViz(ang, kind, d) {
    const box = this.hud.querySelector('.svz');
    if (box.childElementCount > 14) return;
    const el = document.createElement('div'); el.className = 'sv ' + kind; el.style.transform = `rotate(${ang}rad)`;
    el.style.opacity = clamp(1.2 - d / (kind === 'step' ? 26 : 140), 0.25, 1);
    box.appendChild(el); setTimeout(() => el.remove(), 700);
  }
  flash(color) { const el = this.hud.querySelector('.flash'); el.style.background = `radial-gradient(ellipse at center, transparent 40%, ${color} 100%)`; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
  notify(txt, cls = '', dur = 2.5) {
    const el = this.hud.querySelector('.notify');
    el.innerHTML = `<div class="n ${cls}">${txt}</div>`;
    clearTimeout(this.nTo); this.nTo = setTimeout(() => { el.innerHTML = ''; }, dur * 1000);
  }
  toast(txt, warn) {
    const el = this.hud.querySelector('.hexname');
    el.textContent = txt; el.className = 'hexname show' + (warn ? ' warn' : '');
    clearTimeout(this.tTo); this.tTo = setTimeout(() => el.classList.remove('show'), 2500);
  }
  tip(txt, dur = 6) {
    const el = this.hud.querySelector('.tip');
    if (!txt) { el.classList.remove('on'); return; }
    el.innerHTML = `<b>ASTUCE</b> ${txt}`; el.classList.add('on');
    clearTimeout(this.tipTo); this.tipTo = setTimeout(() => el.classList.remove('on'), dur * 1000);
  }
  feed(html) {
    const box = this.hud.querySelector('.feed');
    const el = document.createElement('div'); el.innerHTML = html; box.prepend(el);
    while (box.childElementCount > 6) box.lastChild.remove();
    setTimeout(() => el.classList.add('fade'), 7000); setTimeout(() => el.remove(), 8000);
  }
  feedSelf(html) {
    const box = this.hud.querySelector('.selffeed');
    const el = document.createElement('div'); el.innerHTML = html; box.appendChild(el);
    while (box.childElementCount > 4) box.firstChild.remove();
    setTimeout(() => el.remove(), 3000);
  }
  setSpectate(name) {
    this.set('spect', name || '', (v) => { const el = this.hud.querySelector('.spect'); el.classList.toggle('on', !!v); el.innerHTML = v ? `Spectateur : <b>${esc(v)}</b> <small>(tir/saut : joueur suivant)</small>` : ''; });
  }
  setCompass(g) {
    const hd = ((-g.yaw * 180 / Math.PI) % 360 + 360) % 360;
    const c = this.hud.querySelector('.compass');
    const w = c.clientWidth || 360;
    c.querySelector('.strip').style.transform = `translateX(${-(hd + 180) * 3 + w / 2}px)`;
    this.set('hdg', Math.round(hd), (v) => { c.querySelector('.hdg').textContent = v + '°'; });
    // repères
    const out = [];
    const b = g.body;
    const add = (x, z, color, sym) => {
      const ang = (Math.atan2(x - b.x, -(z - b.z)) * 180 / Math.PI + 360) % 360;
      let rel = ang - hd; while (rel > 180) rel -= 360; while (rel < -180) rel += 360;
      if (Math.abs(rel) > w / 6) return;
      out.push(`<i style="left:${w / 2 + rel * 3}px;color:${color}">${sym}</i>`);
    };
    for (const p of g.pings) add(p.x, p.z, p.k === 'enemy' ? 'var(--enemy)' : p.color, p.k === 'wp' ? '⬇' : '◆');
    for (const cr of g.crates.values()) if (cr.relic && !cr.opened) add(cr.d.x, cr.d.z, '#ffc24a', '✦');
    if (g.ctr && g.ctr.k === 'balise') add(g.ctr.x, g.ctr.z, '#5ef2ff', '📡');
    if (g.bounty && g.bounty.id !== g.me) { const ba = g.actors.get(g.bounty.id); if (ba && ba.team !== g.myTeam) add(g.bounty.x, g.bounty.z, '#ff5a6e', '🎯'); }
    if (g.schedule && g.phaseIdx.fall >= 1) { const f = g.world.hexes[g.schedule.final]; add(f.cx, f.cz, '#ffc24a', '◇'); }
    this.set('cmarks', out.join(''), (v) => { c.querySelector('.cmarks').innerHTML = v; });
  }
  setMarkers(list) {
    const box = this.hud.querySelector('.marks');
    const seen = new Set();
    for (const m of list) {
      seen.add(m.key);
      let el = this.markEls.get(m.key);
      if (!el) { el = document.createElement('div'); box.appendChild(el); this.markEls.set(m.key, el); }
      const sx = clamp(m.sx, 20, innerWidth - 20), sy = clamp(m.sy, 20, innerHeight - 20);
      el.className = 'mk ' + m.cls + (m.on ? '' : ' off');
      el.style.transform = `translate(${sx}px, ${sy}px)`;
      el.style.color = m.color;
      if (el._h !== m.html) { el.innerHTML = m.html; el._h = m.html; }
    }
    for (const [k, el] of this.markEls) if (!seen.has(k)) { el.remove(); this.markEls.delete(k); }
  }

  // ---------- cartes ----------
  drawHexMap(ctx, g, ox, oy, s, size, big) {
    const W = g.world, t = g.time(), now = performance.now() / 1000;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(25,14,48,0.82)'; ctx.fillRect(0, 0, size, size);
    const finalKnown = g.phaseIdx.fall >= 1;
    for (const h of W.hexes) {
      if (h.state === 'gone' || h.state === 'fall') continue;
      const cs = hexCorners(h.cx, h.cz, HEX_R - 0.8);
      ctx.beginPath(); cs.forEach(([x, z], i) => { const px = ox + x * s, py = oy + z * s; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }); ctx.closePath();
      ctx.fillStyle = BIOMES[h.biome].ground[0]; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
      if (h.state === 'warn') { ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--warn') || '#ff5a5a'; ctx.globalAlpha = 0.35 + 0.25 * Math.sin(now * 5); ctx.fill(); ctx.globalAlpha = 1; }
      ctx.strokeStyle = finalKnown && h.i === g.schedule.final ? '#ffc24a' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = finalKnown && h.i === g.schedule.final ? 3 : 1; ctx.stroke();
      if (big) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '600 15px Fredoka, system-ui'; ctx.textAlign = 'center'; ctx.fillText(h.name, ox + h.cx * s, oy + h.cz * s); if (h.state === 'warn') { ctx.fillStyle = '#fff'; ctx.font = '700 13px Fredoka, system-ui'; ctx.fillText('⚠ ' + fmtTime(h.fallAt - t), ox + h.cx * s, oy + h.cz * s + 18); } }
    }
    // événements de secteur : contour orange et icône
    for (const e of W.events) {
      if (t > e.t1) continue;
      const h = W.hexes[e.hex]; if (!h || h.state === 'gone' || h.state === 'fall') continue;
      const on = t >= e.t0, cs = hexCorners(h.cx, h.cz, HEX_R - 3);
      ctx.beginPath(); cs.forEach(([x, z], i) => { const px = ox + x * s, py = oy + z * s; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }); ctx.closePath();
      ctx.strokeStyle = on ? '#ff8a3a' : 'rgba(255,170,90,0.7)'; ctx.lineWidth = big ? 4 : 2; ctx.setLineDash(on ? [] : [8, 6]); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = `${big ? 34 : 18}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = on ? 0.75 + 0.25 * Math.sin(now * 6) : 0.8; ctx.fillText(SECTOR_EVENTS[e.k].ico, ox + h.cx * s, oy + h.cz * s + (big ? 30 : 0)); ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
    }
    // prolongation de l'arène : cercle de la zone
    if (g.otR < Infinity) {
      ctx.beginPath(); ctx.arc(ox, oy, Math.max(2, g.otR * s), 0, 7); ctx.strokeStyle = '#c07aff'; ctx.lineWidth = big ? 4 : 2.5; ctx.stroke();
    }
    // courants
    ctx.fillStyle = '#8ff4ff';
    for (const u of W.updrafts) { if (W.hexes[u.hex].state === 'gone') continue; ctx.beginPath(); ctx.arc(ox + u.x * s, oy + u.z * s, big ? 6 : 3, 0, 7); ctx.fill(); }
    // trajectoire de l'Arche
    if (t < g.path.dur) {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(ox + g.path.x0 * s, oy + g.path.z0 * s); ctx.lineTo(ox + (g.path.x0 + g.path.dx * g.path.len) * s, oy + (g.path.z0 + g.path.dz * g.path.len) * s); ctx.stroke(); ctx.setLineDash([]);
      const p = shipPos(g.path, t); ctx.fillStyle = '#ff7ae0'; ctx.beginPath(); ctx.arc(ox + p.x * s, oy + p.z * s, 5, 0, 7); ctx.fill();
    }
    const dot = (x, z, col, r, sym) => { const px = ox + x * s, py = oy + z * s; if (sym) { ctx.fillStyle = col; ctx.font = `700 ${r * 2.4}px Fredoka, system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(sym, px, py); ctx.textBaseline = 'alphabetic'; } else { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); } };
    if (g.vehicles) for (const v of g.vehicles.values()) if (!v.driver && v.mesh.visible && (big || Math.hypot(v.x - g.body.x, v.z - g.body.z) < 260)) dot(v.x, v.z, '#e9f4ff', big ? 7 : 5, v.k === 'heli' ? '✈' : v.k === 'boat' ? '⛵' : '▰');
    for (const c of g.crates.values()) if (c.relic && !c.opened) dot(c.d.x, c.d.z, '#ffc24a', big ? 9 : 6, '✦');
    for (const sh of g.shards.values()) if (sh.d.owner === g.me) dot(sh.d.x, sh.d.z, '#9ff6ff', big ? 7 : 5, '✧');
    for (const p of g.pings) dot(p.x, p.z, p.k === 'enemy' ? (PALETTES[this.settings.colorblind] || PALETTES.none).enemy : p.color, big ? 8 : 5, p.k === 'wp' ? '⬇' : '◆');
    for (const id of g.revealed.keys()) { const a = g.actors.get(id); if (a && a.st !== 'dead') dot(a.pos.x, a.pos.z, (PALETTES[this.settings.colorblind] || PALETTES.none).enemy, big ? 7 : 5, '◆'); }
    for (const a of g.actors.values()) if (a.id !== g.me && a.team === g.myTeam && a.st !== 'dead') dot(a.pos.x, a.pos.z, PLAYER_COLORS[a.color], big ? 6 : 4);
    // repères accrochés au bord de la minicarte quand ils sont hors champ
    const edge = (x, z, col, r, sym) => {
      if (big) { dot(x, z, col, r, sym); return; }
      const c = size / 2, R = c - 14; let dx = ox + x * s - c, dy = oy + z * s - c; const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      dot((c + dx - ox) / s, (c + dy - oy) / s, col, r, sym);
    };
    const B = g.bounty, ba = B && g.actors.get(B.id);
    if (ba && ba.team !== g.myTeam) edge(B.x, B.z, '#ff5a6e', big ? 9 : 6, '🎯');
    if (g.ctr && g.ctr.k === 'balise') edge(g.ctr.x, g.ctr.z, '#5ef2ff', big ? 9 : 6, '📡');
    // joueur
    const b = g.body, px = ox + b.x * s, py = oy + b.z * s;
    ctx.save(); ctx.translate(px, py); ctx.rotate(-g.yaw);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1a1030'; ctx.lineWidth = 2;
    const k = big ? 1.6 : 1;
    ctx.beginPath(); ctx.moveTo(0, -9 * k); ctx.lineTo(6 * k, 7 * k); ctx.lineTo(0, 3 * k); ctx.lineTo(-6 * k, 7 * k); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.restore();
    // panne de courant : la carte est brouillée (parasites)
    if (g.dark > 0.45) {
      const n = Math.round(size * size / (big ? 900 : 160) * g.dark);
      for (let i = 0; i < n; i++) { const v = Math.random() * 255 | 0; ctx.fillStyle = `rgba(${v},${v},${v + 20},${0.35 + Math.random() * 0.4})`; ctx.fillRect(Math.random() * size, Math.random() * size, big ? 6 : 3, big ? 3 : 2); }
      ctx.fillStyle = `rgba(8,5,22,${0.55 * g.dark})`; ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#ffd36a'; ctx.font = `700 ${big ? 26 : 14}px Fredoka, system-ui`; ctx.textAlign = 'center'; ctx.fillText('SIGNAL PERDU', size / 2, size / 2 + (big ? 60 : 30));
    }
  }
  drawMinimap(g) {
    const S = 220, R = 130; // rayon visible en mètres
    const s = S / (2 * R);
    const ox = S / 2 - g.body.x * s, oy = S / 2 - g.body.z * s;
    this.drawHexMap(this.mm, g, ox, oy, s, S, false);
  }
  drawBigMap(g) {
    const S = 900, b = g.world.bounds, span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 20;
    const s = S / span; const ox = S / 2, oy = S / 2;
    this.bmT = { ox, oy, s };
    this.drawHexMap(this.bm, g, ox, oy, s, S, true);
    const t = g.time();
    const rows = g.schedule.phases.map((p, i) => `<li class="${t > p.fall ? 'past' : t > p.warn ? 'now' : ''}"><b>Chute ${i + 1}</b> <span>${t > p.fall ? 'effondrée' : t > p.warn ? 'dans ' + fmtTime(p.fall - t) : 'alerte dans ' + fmtTime(p.warn - t)}</span><small>${t > p.warn ? p.hexes.map((h) => esc(g.world.hexes[h].name)).join(', ') : p.hexes.length + ' secteur(s) inconnu(s)'}</small></li>`).join('');
    this.set('sched', rows, (v) => { this.big.querySelector('.sched').innerHTML = `<ol>${v}</ol>`; });
  }
  syncModal() {
    const m = !!(this.mapOpen || this.invOpen || this.creOpen || this.emoOpen || (this.app.game && this.current));
    document.body.classList.toggle('modal', m);
    if (m && this.app.input.touch) this.app.input.touch.reset();
  }
  toggleMap(g) {
    this.mapOpen = !this.mapOpen; this.big.classList.toggle('on', this.mapOpen); this.syncModal();
    if (this.mapOpen && g) { this.drawBigMap(g); if (this.app.input.locked) { this.app.input.unlockSoft = true; this.app.input.unlock(); } }
    else if (g && !this.app.paused) this.app.relock();
  }
  toggleInv(g) {
    this.invOpen = !this.invOpen; this.inv.classList.toggle('on', this.invOpen); this.syncModal();
    if (this.invOpen && g) { this.renderInv(g); if (this.app.input.locked) { this.app.input.unlockSoft = true; this.app.input.unlock(); } }
    else if (g && !this.app.paused) this.app.relock();
  }
  renderInv(g) {
    const inv = g.inv;
    const wcard = (s, i) => {
      if (!s) return `<div class="iw empty">Emplacement ${i + 1} vide</div>`;
      const W = WEAPONS[s.key];
      const ic = this.app.gunIcon && this.app.gunIcon(s.key, this.wsFin(s.key));
      return `<div class="iw" style="--rc:${RARITY[s.rarity].color}">${ic ? `<img class="wico" src="${ic}" alt="" draggable="false">` : ''}<b>${W.name}</b><small>${W.cls} · <span style="color:${RARITY[s.rarity].color}">${RARITY[s.rarity].name}</span></small><p>${W.desc}</p><small>Dégâts ${Math.round(W.dmg * RARITY[s.rarity].mult)}${W.pellets ? '×' + W.pellets : ''} · ${W.rpm} cps/min · chargeur ${s.mag}/${W.mag}</small><button class="btn small" data-drop="w${i}">Lâcher</button></div>`;
    };
    this.inv.innerHTML = `<button class="x-close" data-close aria-label="Fermer l'inventaire">✕</button><div class="panel wide"><h2>Inventaire</h2>
      <div class="inv-grid"><div><h4>Armes</h4>${wcard(inv.slots[0], 0)}${wcard(inv.slots[1], 1)}
      <h4>Armure</h4><div class="iw" style="--rc:${inv.armor >= 0 ? RARITY[inv.armor].color : '#555'}">${inv.armor >= 0 ? `<b>Plaque ${RARITY[inv.armor].name}</b><small>Bouclier max ${ARMOR_MAX[inv.armor]}</small>` : '<b>Aucune plaque</b><small>Trouve une plaque pour avoir un bouclier.</small>'}</div></div>
      <div><h4>Munitions</h4>${Object.keys(AMMO).map((k) => `<div class="irow"><span style="color:${AMMO[k].color}">■</span> ${AMMO[k].name}<b>${inv.ammo[k]} / ${AMMO[k].max}</b>${inv.ammo[k] ? `<button class="btn small" data-drop="a${k}">Lâcher</button>` : ''}</div>`).join('')}
      <h4>Objets</h4>${ITEM_KEYS.map((k) => `<div class="irow"><span style="color:${ITEMS[k].color}">${ITEMS[k].icon}</span> ${ITEMS[k].name}<small>${ITEMS[k].desc}</small><b>${inv.items[k]} / ${ITEMS[k].max}</b>${inv.items[k] ? `<button class="btn small" data-usei="${k}">Utiliser</button><button class="btn small" data-drop="i${k}">Lâcher</button>` : ''}</div>`).join('')}</div></div>
      <div class="row"><button class="btn primary" data-close>Fermer</button></div></div>`;
    this.inv.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => { if (this.invOpen) this.toggleInv(g); }));
    this.inv.querySelectorAll('[data-usei]').forEach((b) => b.addEventListener('click', () => { this.toggleInv(g); g.startUse(b.dataset.usei); }));
    this.inv.querySelectorAll('[data-drop]').forEach((b) => b.addEventListener('click', () => {
      const d = b.dataset.drop, kind = d[0], key = d.slice(1);
      if (kind === 'w') { const i = +key, s = inv.slots[i]; if (!s) return; const W = WEAPONS[s.key]; inv.ammo[W.ammo] = Math.min(AMMO[W.ammo].max, inv.ammo[W.ammo] + s.mag * (W.ammoPer || 1)); g.dropItems([{ k: 'w', key: s.key, rar: s.rarity, n: 1 }]); inv.slots[i] = null; if (inv.active === i) g.switchTo(inv.slots[1 - i] ? 1 - i : 2); }
      else if (kind === 'a') { const n = Math.min(inv.ammo[key], AMMO[key].pack); inv.ammo[key] -= n; g.dropItems([{ k: 'a', key, n }]); }
      else if (kind === 'i') { inv.items[key]--; g.dropItems([{ k: 'i', key, rar: 1, n: 1 }]); }
      this.click(); this.refreshInv(g); this.renderInv(g);
    }));
  }

  // ---------- fin / mort ----------
  showDeath(g) {
    const place = (g.alive || 0) + 1;
    const how = this.deathHow;
    const why = how === 'void' ? 'Tu es tombé dans le Vide' : how === 'lava' ? 'Brûlé par la lave' : how === 'storm' ? 'Le Vide t’a dévoré' : how === 'disperse' ? 'Ton Écho a été dispersé' + (this.deathBy ? ` par <b>${esc(this.deathBy)}</b>` : '') : how === 'fade' ? 'Ton Écho s’est dissipé' : this.deathBy ? `Éliminé par <b>${esc(this.deathBy)}</b>` : 'Éliminé';
    this.ov.className = 'death on';
    this.ov.innerHTML = `<div class="panel narrow"><h2>ÉLIMINÉ</h2><p>${why}</p><div class="bigplace">#${place}</div><p class="muted">${g.kills} élimination${g.kills > 1 ? 's' : ''}</p>
      <button class="btn primary" data-o="spect">Regarder la fin (spectateur)</button>
      ${this.app.isHost ? '<button class="btn" data-o="lobby">Retour au salon</button>' : ''}
      <button class="btn danger" data-o="quit">Quitter</button></div>`;
    this.bindOverlay();
    this.app.input.unlock();
  }
  showEnd(g, m, award) {
    const me = m.stats.find((s) => s.id === g.me) || { place: '?', kills: 0, dmg: 0 };
    const ar = m.arena, mine = ar ? ar[g.myTeam - 1] : 0, theirs = ar ? ar[2 - g.myTeam] : 0;
    const win = ar ? mine > theirs : me.place === 1;
    this.ov.className = 'end on' + (win ? ' win' : '') + (g.victory ? ' vic' : '');
    this.hud.classList.toggle('vic', !!g.victory);
    const rows = m.stats.slice(0, 12).map((s) => `<tr class="${s.id === g.me ? 'me' : ''} ${g.actors.get(s.id) && g.actors.get(s.id).team === g.myTeam ? 'mate' : ''}"><td>${ar ? (s.team === g.myTeam ? 'Alliés' : 'Adverses') : '#' + s.place}</td><td>${esc(s.name)}${s.bot ? ' <small>bot</small>' : ''}</td><td>${s.kills}</td><td>${s.dmg}</td></tr>`).join('');
    const head = ar ? `<h2 class="${win ? 'gold' : ''}">${win ? 'VICTOIRE !' : mine === theirs ? 'ÉGALITÉ' : 'DÉFAITE'}</h2><div class="arena-score">${mine} – ${theirs}</div><p>Arène ${g.teamMode}v${g.teamMode} · manches gagnées</p>`
      : `<h2 class="${win ? 'gold' : ''}">${win ? 'DERNIER ÉCHO !' : 'Manche terminée'}</h2>${g.ranked ? '<p class="muted">Partie classée</p>' : ''}`;
    this.ov.innerHTML = `<div class="panel wide">${head}
      ${ar ? '' : `<p>${win ? 'Ton équipe est la dernière debout au-dessus du Vide.' : `Classement final : <b>#${me.place}</b>`}</p>`}
      <div class="stats3"><div><b>${ar ? `${mine}–${theirs}` : '#' + me.place}</b><small>${ar ? 'Manches' : 'Place'}</small></div><div><b>${me.kills}</b><small>Éliminations</small></div><div><b>${(me.kills / Math.max(1, g.ms.deaths || 0)).toFixed(1)}</b><small>K/D · carrière ${this.app.progress.kd.toFixed(2)}</small></div><div><b>${me.dmg}</b><small>Dégâts</small></div><div><b>${fmtTime(m.time)}</b><small>Durée</small></div></div>
      ${this.awardHtml(award)}
      <table class="tbl"><tr><th>Place</th><th>Voyageur</th><th>Élim.</th><th>Dégâts</th></tr>${rows}</table>
      <div class="row">${this.app.isHost ? '<button class="btn primary" data-o="lobby">Nouvelle manche</button>' : '<p class="muted">En attente de l’hôte pour la prochaine manche…</p>'}<button class="btn danger" data-o="quit">Quitter</button></div></div>`;
    this.bindOverlay();
    this.app.input.unlock();
  }
  bindOverlay() {
    this.ov.querySelectorAll('[data-o]').forEach((b) => b.addEventListener('click', () => {
      this.click();
      const o = b.dataset.o;
      if (o === 'spect') { this.ov.className = ''; this.app.relock(); }
      else if (o === 'lobby') this.app.net.send({ t: 'tolobby' });
      else if (o === 'quit') this.app.quit();
    }));
  }
  hideOverlay() { this.ov.className = ''; this.ov.innerHTML = ''; }
  setFps(v) { const el = this.hud.querySelector('.fps'); el.style.display = this.settings.showFps ? '' : 'none'; if (this.settings.showFps) el.textContent = v + ' FPS'; }
}
