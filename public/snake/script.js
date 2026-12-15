// =====================================================
//  SNAKE NÉON — script.js
// =====================================================

// ---------- 1. Réglages du jeu ----------
const TAILLE_CASE = 20;             // taille d'une case en pixels
const NB_CASES = 20;                // le plateau fait 20 x 20 cases

// Défi surprise : nombre de points à gagner pour que le serpent accélère.
const SEUIL_ACCELERATION = 5;
const GAIN_VITESSE = 10;            // millisecondes retirées à chaque accélération
const VITESSE_MAX = 50;             // délai minimum entre deux déplacements (ms)

// Les trois difficultés : vitesse de départ (ms entre deux pas) et nombre de rochers
const DIFFICULTES = {
  facile:    { vitesse: 180, rochers: 0 },
  normal:    { vitesse: 130, rochers: 4 },
  difficile: { vitesse: 90,  rochers: 8 },
};

const DUREE_ETOILE = 5000;          // l'étoile bonus reste 5 secondes
const CHANCE_ETOILE = 0.3;          // 30 % de chance qu'une étoile apparaisse après une pomme

// ---------- 2. Éléments de la page ----------
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const affichageScore = document.getElementById('score');
const affichageRecord = document.getElementById('record');
const choixDifficulte = document.getElementById('difficulte');
const ecran = document.getElementById('ecran');
const ecranTitre = document.getElementById('ecran-titre');
const ecranTexte = document.getElementById('ecran-texte');
const boutonJouer = document.getElementById('bouton-jouer');
const boutonPause = document.getElementById('bouton-pause');
const boutonRecommencer = document.getElementById('bouton-recommencer');

// ---------- 3. État du jeu ----------
let serpent = [];                   // liste des cases du serpent, la tête est serpent[0]
let direction = { x: 1, y: 0 };     // direction actuelle
let prochaineDirection = { x: 1, y: 0 }; // direction demandée au clavier
let pomme = null;
let etoile = null;                  // bonus temporaire { x, y, finA }
let rochers = [];                   // obstacles
let score = 0;
let vitesse = 130;
let minuteur = null;                // identifiant du setTimeout de la boucle
let etat = 'accueil';               // 'accueil' | 'enJeu' | 'pause' | 'fin'

// Le record est lu dans le stockage local du navigateur (localStorage)
let record = Number(localStorage.getItem('snake-record')) || 0;
affichageRecord.textContent = record;

// ---------- 4. Outils ----------
function memeCase(a, b) {
  return a.x === b.x && a.y === b.y;
}

function caseOccupee(c) {
  return serpent.some(s => memeCase(s, c))
    || rochers.some(r => memeCase(r, c))
    || (pomme && memeCase(pomme, c))
    || (etoile && memeCase(etoile, c));
}

// Renvoie une case libre au hasard
function caseLibre() {
  let c;
  do {
    c = {
      x: Math.floor(Math.random() * NB_CASES),
      y: Math.floor(Math.random() * NB_CASES),
    };
  } while (caseOccupee(c));
  return c;
}

// ---------- 5. Démarrer / recommencer ----------
function nouvellePartie() {
  const reglage = DIFFICULTES[choixDifficulte.value];
  serpent = [{ x: 5, y: 10 }, { x: 4, y: 10 }, { x: 3, y: 10 }];
  direction = { x: 1, y: 0 };
  prochaineDirection = { x: 1, y: 0 };
  score = 0;
  vitesse = reglage.vitesse;
  etoile = null;
  pomme = null;
  rochers = [];

  // On place les rochers, mais jamais sur la ligne de départ du serpent
  while (rochers.length < reglage.rochers) {
    const r = caseLibre();
    if (r.y !== 10) rochers.push(r);
  }
  pomme = caseLibre();

  affichageScore.textContent = score;
  boutonPause.textContent = 'Pause';
  ecran.classList.add('cache');
  etat = 'enJeu';
  clearTimeout(minuteur);
  boucle();
}

// ---------- 6. Boucle principale ----------
function boucle() {
  if (etat !== 'enJeu') return;
  avancer();
  dessiner();
  if (etat === 'enJeu') {
    minuteur = setTimeout(boucle, vitesse);
  }
}

function avancer() {
  direction = prochaineDirection;
  const tete = { x: serpent[0].x + direction.x, y: serpent[0].y + direction.y };

  // Collision avec les murs
  if (tete.x < 0 || tete.x >= NB_CASES || tete.y < 0 || tete.y >= NB_CASES) {
    return finDePartie('Tu as touché un mur !');
  }
  // Collision avec un rocher
  if (rochers.some(r => memeCase(r, tete))) {
    return finDePartie('Tu as percuté un rocher !');
  }
  // Collision avec le corps (on ignore la queue, qui va se déplacer)
  const corps = serpent.slice(0, -1);
  if (corps.some(s => memeCase(s, tete))) {
    return finDePartie('Tu t\'es mordu la queue !');
  }

  serpent.unshift(tete);            // on ajoute la nouvelle tête

  if (memeCase(tete, pomme)) {
    ajouterPoints(1);
    pomme = caseLibre();
    if (!etoile && Math.random() < CHANCE_ETOILE) {
      etoile = { ...caseLibre(), finA: Date.now() + DUREE_ETOILE };
    }
    // on ne retire pas la queue : le serpent grandit
  } else if (etoile && memeCase(tete, etoile)) {
    ajouterPoints(3);
    etoile = null;
  } else {
    serpent.pop();                  // pas mangé : on retire la queue
  }

  // L'étoile disparaît quand son temps est écoulé
  if (etoile && Date.now() > etoile.finA) {
    etoile = null;
  }
}

function ajouterPoints(points) {
  const ancienPalier = Math.floor(score / SEUIL_ACCELERATION);
  score += points;
  affichageScore.textContent = score;

  // Accélération : chaque fois qu'on franchit un multiple de SEUIL_ACCELERATION
  const nouveauPalier = Math.floor(score / SEUIL_ACCELERATION);
  if (nouveauPalier > ancienPalier) {
    vitesse = Math.max(VITESSE_MAX, vitesse - GAIN_VITESSE);
  }
}

// ---------- 7. Fin de partie ----------
function finDePartie(raison) {
  etat = 'fin';
  clearTimeout(minuteur);

  let message = raison + ' Score : ' + score + '.';
  if (score > record) {
    record = score;
    localStorage.setItem('snake-record', record);
    affichageRecord.textContent = record;
    message += ' Nouveau record !';
  }
  afficherEcran('Partie terminée', message, 'Rejouer');
}

function afficherEcran(titre, texte, texteBouton) {
  ecranTitre.textContent = titre;
  ecranTexte.textContent = texte;
  boutonJouer.textContent = texteBouton;
  ecran.classList.remove('cache');
}

// ---------- 8. Pause ----------
function basculerPause() {
  if (etat === 'enJeu') {
    etat = 'pause';
    clearTimeout(minuteur);
    if (etoile) etoile.reste = etoile.finA - Date.now(); // on fige le chrono de l'étoile
    boutonPause.textContent = 'Reprendre';
    afficherEcran('Pause', 'Appuie sur Espace ou P pour reprendre.', 'Reprendre');
  } else if (etat === 'pause') {
    etat = 'enJeu';
    boutonPause.textContent = 'Pause';
    ecran.classList.add('cache');
    if (etoile) etoile.finA = Date.now() + etoile.reste; // le chrono repart où il était
    boucle();
  }
}

// ---------- 9. Dessin ----------
function dessinerCase(c, couleur, arrondi) {
  ctx.fillStyle = couleur;
  ctx.beginPath();
  ctx.roundRect(c.x * TAILLE_CASE + 1, c.y * TAILLE_CASE + 1, TAILLE_CASE - 2, TAILLE_CASE - 2, arrondi);
  ctx.fill();
}

function dessiner() {
  // Fond quadrillé
  ctx.fillStyle = '#0d0b1d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#17132e';
  for (let i = 0; i <= NB_CASES; i++) {
    ctx.beginPath();
    ctx.moveTo(i * TAILLE_CASE, 0); ctx.lineTo(i * TAILLE_CASE, canvas.height);
    ctx.moveTo(0, i * TAILLE_CASE); ctx.lineTo(canvas.width, i * TAILLE_CASE);
    ctx.stroke();
  }

  rochers.forEach(r => dessinerCase(r, '#7a7590', 3));
  if (pomme) dessinerCase(pomme, '#ff4f6d', 10);

  if (etoile) {
    // L'étoile clignote pendant sa dernière seconde
    const reste = etoile.finA - Date.now();
    if (reste > 1000 || Math.floor(reste / 150) % 2 === 0) {
      dessinerCase(etoile, '#ffd23f', 4);
    }
  }

  // Serpent : la tête est plus claire, avec un effet néon
  ctx.shadowColor = '#39ff9f';
  ctx.shadowBlur = 10;
  serpent.forEach((s, i) => dessinerCase(s, i === 0 ? '#b4ffd9' : '#39ff9f', 5));
  ctx.shadowBlur = 0;

  // Deux yeux sur la tête, placés de chaque côté de la direction
  const t = serpent[0];
  const cx = t.x * TAILLE_CASE + TAILLE_CASE / 2 + direction.x * 3;
  const cy = t.y * TAILLE_CASE + TAILLE_CASE / 2 + direction.y * 3;
  const cote = { x: -direction.y * 4, y: direction.x * 4 };
  ctx.fillStyle = '#0d0b1d';
  ctx.fillRect(cx + cote.x - 1.5, cy + cote.y - 1.5, 3, 3);
  ctx.fillRect(cx - cote.x - 1.5, cy - cote.y - 1.5, 3, 3);
}

// ---------- 10. Clavier et boutons ----------
const TOUCHES = {
  ArrowUp: { x: 0, y: -1 }, z: { x: 0, y: -1 }, w: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, q: { x: -1, y: 0 }, a: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 },
};

document.addEventListener('keydown', e => {
  const touche = e.key.length === 1 ? e.key.toLowerCase() : e.key;

  if (touche === ' ' || touche === 'p') {
    e.preventDefault();
    if (etat === 'accueil' || etat === 'fin') nouvellePartie();
    else basculerPause();
    return;
  }

  const nouvelle = TOUCHES[touche];
  if (!nouvelle || etat !== 'enJeu') return;
  e.preventDefault();             // empêche la page de défiler avec les flèches

  // Interdit le demi-tour : on compare avec la direction réellement suivie
  if (nouvelle.x === -direction.x && nouvelle.y === -direction.y) return;
  prochaineDirection = nouvelle;
});

boutonJouer.addEventListener('click', () => {
  if (etat === 'pause') basculerPause();
  else nouvellePartie();
});
boutonPause.addEventListener('click', () => { basculerPause(); boutonPause.blur(); });
boutonRecommencer.addEventListener('click', () => { nouvellePartie(); boutonRecommencer.blur(); });
choixDifficulte.addEventListener('change', () => choixDifficulte.blur());

// Premier dessin du plateau, avant de jouer
serpent = [{ x: 5, y: 10 }, { x: 4, y: 10 }, { x: 3, y: 10 }];
dessiner();
