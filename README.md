# ECHOFALL — Battle royale au-dessus du vide

FPS battle royale multijoueur (PC + mobile), 100 % navigateur, hébergeable gratuitement sur **Vercel**.

> Un archipel d'îles flottantes au crépuscule. Les secteurs s'effondrent un à un dans le vide.
> Le dernier voyageur (ou la dernière équipe) debout sur **Le Cœur** gagne.

## Mécaniques originales

| Mécanique | Description |
|---|---|
| **La Chute** | Pas de cercle qui rétrécit : la carte est faite de 19 secteurs hexagonaux qui tombent dans le vide selon un planning visible (carte `M`). Le secteur final, **Le Cœur**, est révélé en cours de partie. |
| **L'Écho** | Ta première mort (avant la fin de partie) te transforme en fantôme : récupère 3 éclats en 40 s pour revenir avec 50 PV et une Aiguille. Les ennemis peuvent disperser ton Écho. |
| **L'Ancre** | Grappin à 2 charges (60 m) pour traverser les gouffres et grimper. |
| **Résonance** | Infliger des dégâts charge une jauge : l'impulsion révèle les ennemis à 75 m… mais te révèle aussi brièvement. |
| **Courants** | Colonnes d'air ascendantes qui rouvrent le planeur. |
| **Fusion** | Ramasser une arme identique (même rareté) l'améliore à la rareté supérieure. |
| **Reliquaires** | Largages à 2 min 30 et 4 min 15 : butin légendaire et l'Orage, lanceur d'orbes exclusif. |
| **L'Arche** | Vaisseau de largage, chute libre puis planeur. |

Plus : glissade, grenades Onde (repoussent, y compris toi pour un saut propulsé) et Brume (fumigène), 4 niveaux de rareté, 4 types de munitions, armure à niveaux, bots à 3 niveaux de difficulté.

## Accessibilité et ergonomie

- Modes daltoniens, contraste élevé, visualisation des sons, réduction des mouvements, échelle et opacité du HUD
- Réticule personnalisable, chiffres de dégâts, sous-titres
- Visée/accroupi/sprint en maintien ou bascule, sprint auto, ramassage auto, aide à la visée, tir auto (tactile)
- Touches entièrement réassignables (AZERTY détecté automatiquement), manette supportée
- Mobile : joystick flottant, zone de visée, boutons redimensionnables, plein écran paysage, installable (PWA)

## Jouer en local

```bash
npm install
npm run dev        # http://localhost:5173
```

Astuce test multi : ouvre `http://localhost:5173/?local=1` dans deux onglets (transport local, sans Internet).

## Déployer sur Vercel (`xxx.vercel.app`)

**Option A — via GitHub (recommandé)**
1. Pousse ce dossier sur un dépôt GitHub.
2. Sur vercel.com → *Add New… → Project* → importe le dépôt.
3. Vercel détecte Vite automatiquement (`vercel.json` est déjà fourni) → *Deploy*.

**Option B — en ligne de commande**
```bash
npm i -g vercel
vercel          # puis `vercel --prod`
```

C'est un site 100 % statique : aucun serveur à maintenir.

## Comment fonctionne le multijoueur

- Pair-à-pair WebRTC (PeerJS). Le joueur qui **crée le salon** fait office de serveur (autorité sur dégâts, butin, bots).
- La mise en relation passe par le serveur public gratuit de PeerJS ; ensuite les données circulent directement entre joueurs.
- Partage le **code à 5 lettres** ou le lien « Copier le lien » (`?room=CODE`).
- Jusqu'à 24 joueurs humains + bots pour compléter (1 à 32 participants). Modes Solo / Duo / Trio.
- L'hôte doit garder l'onglet **au premier plan** (les navigateurs ralentissent les onglets en arrière-plan).
- Sur certains réseaux (4G, entreprise), la connexion directe peut échouer : renseigne un serveur TURN dans *Paramètres → Réseau*.

## Contrôles par défaut (PC)

`ZQSD/WASD` bouger · `Espace` sauter · `C` s'accroupir/glisser · `Maj` sprint · clic gauche tirer · clic droit viser · `R` recharger · `E` interagir · `F` Ancre · `Q` Résonance · `1-3` armes · `4-7` soins/boucliers · `G`/`T` grenades · clic molette : ping · `M` carte · `Tab` inventaire · `Échap` pause

## Technique

Vite + three.js, audio 100 % synthétisé (WebAudio), monde procédural généré à partir d'une graine partagée.

## Crédits des modèles 3D

Personnages, armes, végétation, caisses et vaisseau : packs **CC0 (domaine public)** de
[Kenney](https://www.kenney.nl) (Mini Characters, Blaster Kit, Nature Kit, Space Kit) et
[Quaternius](https://quaternius.com). Détails dans `public/models/CREDITS.txt`.
Les bâtiments restent générés par le code pour pouvoir y entrer.
