# Snake Néon — Projet 01

Snake jouable au clavier, en HTML / CSS / JavaScript, sans bibliothèque.

- `index.html` : structure de la page (score, record, plateau, boutons)
- `style.css` : apparence (thème néon)
- `script.js` : toute la logique du jeu

**Lancer en local** : ouvrir `index.html` dans un navigateur (ou « Live Server » dans VS Code).
**En ligne** : servi par Vercel sous `/snake/` (voir plus bas).

## Commandes

| Touche | Action |
|---|---|
| Flèches, ZQSD ou WASD | Diriger le serpent |
| Espace ou P | Jouer / pause / reprendre |
| Bouton « Recommencer » | Nouvelle partie |

## Critères de réussite (étape A)

1. Le serpent avance seul et se dirige au clavier, sans pouvoir faire demi-tour.
2. Manger une pomme donne +1 point et fait grandir le serpent.
3. Toucher un mur, son corps ou un rocher termine la partie et affiche un écran de fin.
4. Le bouton Recommencer remet le score à 0 et relance une partie.
5. Trois difficultés, une pause, un record conservé après fermeture du navigateur.
6. Des rochers (obstacles) et une étoile bonus qui disparaît au bout de 5 s.

## Fonctionnalités

**Obligatoires** : serpent, nourriture, collisions murs + corps, score, bouton Recommencer, écran de fin.

**Défis d'évolution (les 3 sont faits)** :
- Trois difficultés (Facile, Normal, Difficile) + pause.
- Meilleur score conservé dans `localStorage`.
- Obstacles (rochers : 0 / 4 / 8 selon la difficulté) et bonus temporaire (étoile +3 pendant 5 s, clignote la dernière seconde).

**Personnalisation** : thème néon, tête plus claire avec des yeux qui suivent la direction, messages de fin différents selon la cause.

## Trois portions du code expliquées

### 1. Le déplacement du serpent (`avancer()`)
Le serpent est un tableau de cases `{x, y}`, la tête est la case 0.
À chaque pas, on calcule la nouvelle tête = ancienne tête + direction, et on l'ajoute au début (`unshift`).
Si le serpent n'a rien mangé, on enlève la dernière case (`pop`) : il garde la même longueur et donne l'impression d'avancer.
S'il a mangé une pomme, on n'enlève pas la queue : il grandit d'une case.

### 2. Les collisions (`avancer()`, avant `unshift`)
- **Mur** : la tête sort du plateau si `x` ou `y` est < 0 ou >= 20.
- **Corps** : on regarde si la nouvelle tête est sur une case du serpent. On ignore la dernière case (`slice(0, -1)`) car la queue va bouger au même moment.
- **Rocher** : même test avec le tableau `rochers`.
Dans chaque cas on appelle `finDePartie()`, qui arrête la boucle, met à jour le record et affiche l'écran de fin.

### 3. La boucle de jeu et l'accélération (`boucle()` et `ajouterPoints()`)
`boucle()` fait avancer le serpent, redessine, puis se relance avec `setTimeout(boucle, vitesse)`.
`vitesse` est un délai en millisecondes : plus il est petit, plus le serpent va vite.
Dans `ajouterPoints()`, à chaque fois que le score franchit un multiple de `SEUIL_ACCELERATION`, on retire `GAIN_VITESSE` ms au délai (sans descendre sous `VITESSE_MAX`).
Pour la pause, on arrête simplement le `setTimeout` (`clearTimeout`).

## Défi surprise sans IA

À faire **soi-même, sans IA** : le seuil d'accélération est la constante en haut de `script.js` :

```js
const SEUIL_ACCELERATION = 5;
```

Changer la valeur, enregistrer, recharger la page, puis vérifier en jouant à quel score le serpent accélère.
