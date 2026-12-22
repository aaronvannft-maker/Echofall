# Portage d'ECHOFALL sur Roblox

Demande : « on va adapter le jeu pour le sortir sur Roblox » / « je veux que tu me le mettes sur Roblox ».
Objectif : une expérience Roblox qui contient **tout le contenu actuel du jeu web (v2.6)**, publiée
par Claude via Open Cloud, puis testée et améliorée par l'utilisateur.

## Règle de base (utilisateur, 21/12/2026)

« Ce que je veux à la fin, c'est vraiment un jeu Roblox identique à mon web plus ce que je t'ai demandé de rajouter. »
Le web n'est qu'un prototype : **tout le nouveau travail se fait dans Roblox**. Le JS reste seulement la source
des données exportées (`tools/export-data.mjs`).

### Ajouts demandés en plus du web (à faire dans Roblox)

| Ajout | Détail |
| --- | --- |
| Groupe d'amis automatique | Pas de bouton « Créer » : chacun arrive chef de son groupe, code à 5 caractères, bouton Inviter (fenêtre d'invitation Roblox), rejoindre par code, le chef expulse, le groupe part en partie ensemble |
| Révélation des caisses | Plus c'est rare, plus c'est fou, avec « 1 chance sur X caisses » (référence : `src/caseReveal.js` du web) |
| Couteaux ultra-rares + cinématiques 3D | ✅ v32 — 7 couteaux Légende (IDs 1000–1006) tirés à part à chaque caisse : Mille échos 1/500, Foudre dans le rocher 1/2 000, Tempête de glace 1/5 000, Forge du Vide 1/10 000, Éruption 1/25 000, Abysse 1/100 000, Météore et cratère 1/1 000 000. Une cinématique 3D par couteau entre la bande et la révélation (client/Lobby/Locker/Cinematic), scène courte pour les couteaux ultra, annonce à tout le salon, éléments en orbite (Shared/Visual/Orbit) dans la vitrine et autour du héros. Testé dans le moteur (8 scènes, 7 orbites) ; le rendu reste à voir en vrai |
| Auras et effets de skins | D'après la vidéo d'exemple (21/12) : faisceau vers le ciel, anneaux holographiques en orbite, soleils et flammes, anneaux à pointes qui tournent, onde au sol en spirale, ailes lumineuses, éclats sombres et éclairs, trou noir. Créations originales, intensité selon la rareté, visibles par tous, qualité réglable sur téléphone |
| Passe de combat | Ligne gratuite en haut, ligne payante en bas, skins exclusifs ; prix et durée de saison à confirmer |
| Auras | fait (22/12) : 5 paliers selon la rareté du héros (rare → mythique) et palier 5 pour les couteaux ultra ; halo + traînée + étincelles, spirale + éclats en orbite, anneaux gyroscopiques + faisceau, ailes (ou éclats noirs du Vide) + éclairs + onde de choc, colonne jusqu'au ciel + soleil (ou trou noir) + hexagones ; dessinées par chaque client pour tous, qualité réduite sur téléphone, masquées en vue 1re personne sauf au sol ; bots parfois en héros ; vérifié dans le moteur (construction et animation, pas le rendu) |
| Armes | Modèles détaillés et vrais noms (pistolet lourd, fusil d'assaut, carabine spéciale, bullpup…), viseur jamais masqué en visée |
| Cosmétiques des autres | Voir les skins d'armes et couteaux des autres joueurs, animations comprises |

### Décisions du 21/12 au soir (avant la nuit de travail autonome)

- Ordre : jouabilité d'abord (combat, butin, HUD, bots, matchmaking), puis caisses, skins et auras, cinématiques, passe de combat.
- Mise en ligne : chaque étape vérifiée est publiée **en ligne** (`publish.sh published`) sur l'expérience, qui reste privée.
- Prix validés : Éclats 80 / 200 / 450 / 1000 R$ (500 / 1 400 / 3 400 / 8 000), Pass VIP 299 R$ (XP et Éclats +25 %),
  passe de combat 399 R$ par saison de 8 semaines (50 paliers), skins directs 150 / 300 / 500 / 800 R$ (rare → mythique),
  caisses 50 (Arsenal) / 100 (Héros) / 150 (Légendaire) / 250 R$ (Couteaux).
- JOUER : matchmaking entre groupes (attente courte, ~20 s), puis bots pour compléter, comme sur le web.

### Salon et parties (architecture)

- Un seul lieu, deux rôles : serveur **public = salon** (groupes, casier, boutique), serveur **réservé = partie**
  (`game.PrivateServerId ~= ""` et `PrivateServerOwnerId == 0`).
- Le chef lance : `ReserveServer` puis `TeleportAsync` de tout le groupe, avec les données du groupe ; en fin de partie,
  chaque groupe repart ensemble vers un salon et s'y reforme avec le même code.
- Codes partagés entre serveurs par MemoryStore (code → serveur) : rejoindre un code d'un autre serveur téléporte le joueur
  vers ce serveur. Invitation Roblox : le code passe dans `LaunchData` ; « Rejoindre » sur le profil d'un ami
  (`FollowUserId`) fait entrer dans son groupe.

## Décisions (validées par l'utilisateur le 21/12/2026)

| Décision | Choix | Pourquoi |
| --- | --- | --- |
| Publication | Claude publie via Open Cloud (clé API de l'utilisateur, saisie dans le formulaire sécurisé) | « le plus simple, que tu peux faire toi-même » |
| Personnage | Avatar Roblox du joueur **avec par-dessus les vêtements et accessoires des héros** | choix utilisateur |
| Robux dès la v1 | Packs d'Éclats, caisses en Robux, Pass VIP, skins en achat direct | choix utilisateur |
| Langue | Français + anglais, choisi selon la langue du joueur | Roblox est surtout anglophone |
| Contenu v1 | Tout le contenu web : BR, classé + ELO, arène, bac à sable, véhicules, événements, émotes, progression, boutique, caisses, héros, couteaux, planeurs, skins d'armes | choix utilisateur |
| Emplacement du code | Dossier `roblox/` dans le repo Echofall (Vercel ne le construit pas) | une seule source, les données restent synchronisées |
| Données | Exportées automatiquement des modules JS vers des modules Luau (`roblox/tools/export-data.mjs`) | le web reste la source unique des données (IDs stables) |
| Modèles 3D | Exportés des modèles three.js en GLB (Playwright + GLTFExporter), envoyés par l'API Assets (type Model) | réutilise tous les modèles déjà faits |
| Tests | Lune (logique pure, local) + Open Cloud **Luau Execution** (vrai moteur Roblox, à distance) + `luau-analyze` | Roblox Studio ne tourne pas sur Linux |
| Sauvegarde | DataStoreService, verrou de session maison (UpdateAsync) | pas de dépendance tierce |
| Admin | Le propriétaire de l'expérience (`game.CreatorId`) a tout débloqué | remplace le code admin du web |
| Progression web ↔ Roblox | Séparées (pas de lien entre comptes) | systèmes de comptes différents |

## Écarts imposés par Roblox (à annoncer à l'utilisateur)

- Pas de shaders personnalisés sur Roblox : les finitions animées (couteaux, armes), l'herbe et l'eau
  sont refaites avec ce que Roblox offre (Terrain avec herbe et eau intégrées, textures animées,
  SurfaceAppearance, particules, Beams, Highlight).
- Les héros deviennent des **tenues posées sur l'avatar Roblox** (pièces ajustées aux parties R15),
  donc les proportions changent par rapport aux personnages chibi du web.
- Caisses en Robux : chances affichées avant l'achat et achat bloqué là où c'est interdit
  (`PolicyService.ArePaidRandomItemsRestricted`). Les caisses gagnées en jouant restent partout.

## Phases

### Phase 0 : outils et squelette (S)
Vérifié quand : `roblox/scripts/build.sh` produit `roblox/build/echofall.rbxlx`, `luau-analyze` ne signale rien, `lune run tests` passe.
Fichiers : `roblox/default.project.json`, `roblox/scripts/*.sh`, `roblox/src/{server,client,shared}/`, `roblox/tests/`.

### Phase 1 : publication et tests dans le moteur (S) — risque d'abord
Bloqué par : l'expérience créée par l'utilisateur + la clé API.
Vérifié quand : une version privée est publiée sur l'expérience et un script de test tourne dans le moteur via Luau Execution et renvoie « ok ».
Fichiers : `roblox/scripts/publish.mjs`, `roblox/scripts/run-engine-tests.mjs`.

### Phase 2 : données et logique pure (M)
Vérifié quand : les tests Lune reproduisent les résultats JS (courbe d'XP, chances des caisses, paliers ELO, prix).
Fichiers : `roblox/tools/export-data.mjs`, `roblox/src/shared/Data/*`, `roblox/src/shared/Logic/*`.

### Phase 3 : chaîne des modèles 3D (M)
Vérifié quand : une arme, un couteau, un planeur et une pièce de tenue sont envoyés et chargés dans le moteur (test Luau Execution).
Fichiers : `roblox/tools/export-models.cjs`, `roblox/tools/upload-assets.mjs`, `roblox/src/shared/Assets.luau`.

### Phase 4 : monde (L → découpé par carte)
Génération déterministe des 3 cartes (biomes, relief, lacs, bâtiments, coffres, végétation) sur le Terrain Roblox.

### Phase 5 : boucle battle royale côté serveur (L → découpé)
Salon, vaisseau, saut et planeur, butin, inventaire, armes, dégâts, plaques, objets, effondrement, bots, fin de partie.

### Phase 6 : client (L → découpé)
Caméra 1re personne, mains et armes, commandes clavier/souris, tactile, manette, HUD, effets, sons.

### Phase 7 : progression et économie (M)
DataStore, niveaux, défis, Éclats, casier, boutique, caisses avec ouverture animée.

### Phase 8 : cosmétiques sur l'avatar (L → découpé)
Tenues des héros (armures + tenues), skins d'armes, couteaux et leurs animations, planeurs.

### Phase 9 : Robux (M)
Produits développeur (Éclats, caisses, skins directs), Pass VIP, `ProcessReceipt` sans doublon, règle des pays.

### Phase 10 : autres modes (L → découpé)
Classé + ELO + matchmaking, arène 1v1–4v4, bac à sable créatif, véhicules, événements de secteur, émotes, promotion.

### Phase 11 : interface et langues (M)
Interface style Blocky, paramètres et touches, FR/EN.

### Phase 12 : sortie (S)
Icône, vignettes, description FR/EN, publication privée finale ; l'utilisateur remplit le questionnaire de maturité et rend le jeu public.

## Pas encore précisé

- Phase 4 : budget de pièces/voxels par carte sur mobile (mesuré au moment venu).
- Phase 8 : ajustement exact des pièces de tenue sur les avatars très grands/petits (mesuré sur avatars types).
- Phase 9 : prix exacts en Robux (proposés : Éclats 80/200/450/1000 R$, Pass VIP 299 R$) — à confirmer avec l'utilisateur avant d'activer la vente.
- Phase 10 : matchmaking classé entre serveurs (MemoryStore + serveurs réservés) : brouillard, étudié à son tour.

## Toujours / Jamais

- Toujours : jeu original (aucun modèle, son ou visuel d'un autre jeu), IDs des skins/couteaux/planeurs identiques au web, génération déterministe, clé API uniquement dans le stockage sécurisé de l'environnement.
- Jamais : clé ou secret dans le code ou le chat, publication publique sans l'accord de l'utilisateur, copie de jeux existants.

## Avancement

| Phase | État |
| --- | --- |
| 0 outils | fait (Rojo, Luau, Lune, luau-lsp, `scripts/check.sh`) |
| 1 publication | fait : versions enregistrées par `publish.sh saved`, tests dans le moteur par `engine.mjs` |
| 2 données + logique | fait : données exportées, caisses / ELO / niveaux / défis portés à la main (299 tests) ; génération du monde, physique et véhicules **traduites automatiquement** du JS (`tools/js2luau.mjs`), 4 cartes de référence identiques au web (48 tests) |
| 4 monde | code écrit, à valider dans le moteur : terrain voxel (`shared/World/TerrainGrid`, testé), constructeur serveur (`server/World/Builder` + `Decor`), chute des secteurs (serveur efface terrain + collisions, client anime) |
| 5 boucle BR | première version (`server/Match`) : carte au hasard, apparition sur le secteur final, calendrier d'effondrement du web, mort dans le vide, nouvelle carte |
| Salon + groupe | fait (21/12) : île du salon, groupe automatique avec code, invitation Roblox, rejoindre par code (même entre serveurs), expulsion, départ en partie et retour ensemble ; vérifié dans le moteur (terrain, décor, MemoryStore) ; téléportations à tester sur Roblox (impossibles dans Studio et en session d'exécution) |
| Combat serveur | fait (22/12) : 11 armes du web en modèles 3D tenues en main, butin et coffres (tables du web), fusion, munitions, plaques, soins, grenades et lance-grenades, tirs vérifiés par le serveur, dégâts bouclier puis PV, tête, mort et butin lâché, victoire ; vérifié dans le moteur (tests/engine/combat.luau) |
| Joueur en partie | fait (22/12) : 1re personne, arme vue avec mains, recul, visée qui ne cache jamais le viseur, tir auto/coup par coup/plombs, ramassage et coffres (E, X manette, bouton tactile), HUD (PV, bouclier, armes, munitions, objets, fil des éliminations, chiffres de dégâts, flèches de dégâts), boutons tactiles, écran de fin et spectateur ; modules chargés et HUD construit dans le moteur (tests/engine/client.luau) ; à jouer sur Roblox |
| Vaisseau et largage | fait (22/12) : vaisseau qui traverse la carte, caméra à bord, saut, chute libre et planeur avec la physique du web, éjection automatique, planeurs visibles par tous ; à jouer sur Roblox |
| Bots | fait (22/12) : complètent jusqu'à 30 combattants, corps R15 animés, saut depuis le vaisseau, chute et planeur, ramassage (intérêt des objets), coffres, combat avec la table du web (repérage, réaction, rotation, précision, rafales, tête), soins, fuite des secteurs qui tombent ; régénération des PV coupée ; vérifié dans le moteur (tests/engine/bots.luau : ramassage et combat ; la physique ne tourne pas en session de test, la chute est à voir sur Roblox) |
| Recherche de partie | fait (22/12) : JOUER met le groupe dans une file partagée entre serveurs du salon (MemoryStore) ; un serveur élu réunit les groupes (départ à 24 joueurs ou après 20 s d'attente, 30 maximum), les bots complètent ; bouton « RECHERCHE… 12 s », appuyer à nouveau annule ; vérifié dans le moteur (tests/engine/matchmaking.luau : deux groupes, même serveur après 22 s) |
| Écho | fait (22/12) : première élimination → fantôme qui vole (40 s, 40 PV d'Écho), 3 éclats autour sur des secteurs sûrs, retour à 50 PV, dispersé ou éteint sinon, élimination comptée au premier coup ; bots en Écho volent vers leurs éclats ; vérifié dans le moteur |
| Profils et casier | fait (22/12) : profils sauvegardés (DataStore, créateur tout débloqué), récompenses de fin de partie (XP, Éclats, défis, caisses), casier du salon (Caisses / Héros / Armes / Couteaux), achats en Éclats, équiper, ouverture de caisse animée par palier avec « 1 chance sur X caisses », aperçu 3D (armes peintes, couteaux en pièces, mannequin héros) ; vérifié dans le moteur (côté serveur) |
| Robux | fait (22/12) : 13 produits + Pass VIP créés via Open Cloud aux prix validés (scripts/products.mjs → Data/Products.luau) ; reçus traités une seule fois, profil sauvegardé avant confirmation ; onglet « Boutique R$ » du casier, achat direct des skins de héros en Robux ; VIP +25 % XP/Éclats ; vérifié dans le moteur (attributions + prix côté Roblox) |
| Cosmétiques en partie | fait (22/12) : skins d'armes peints sur l'arme en main (vus par tous, et dans la vue 1re personne), couteau équipé à la place des poings, tenue du héros sur l'avatar (salon et partie, rechargée quand on change de héros), bots avec skins au hasard ; vérifié dans le moteur |
| Passe de combat | fait (22/12) : saison 1 « Premier Écho », 50 paliers (800 XP chacun, XP des parties), ligne gratuite en haut, ligne payante en bas (R$ 399), 6 skins exclusifs + tenue VIP (IDs 1000+, roblox/data/roblox-skins.mjs), réclamation palier par palier ; testé (Lune + moteur) |
| Minuteur de chute | fait (22/12) : en haut au centre, Prochaine Chute / Effondrement (orange qui pulse) / Éveil du Vide / Le Vide dévore, comme le web ; testé (Lune) |
| Sons | fait (22/12) : les 52 sons du web + la musique, rendus à l'identique dans Chromium (tools/export-sounds.mjs) en une seule planche audio (asset 88735115184966, validé par Roblox), chaque son joué comme une portion du fichier, placé dans le monde avec la portée du web ; tirs (les siens et ceux des autres), impacts, tête, bouclier, élimination, blessure, recharge, chargeur vide, ramassage, fusion, coffres, grenades, fumée, saut du vaisseau, planeur, atterrissage, Écho et éclats, sirène et grondement des secteurs, victoire, révélation des caisses (tic, cœur, montée, révélation, scintillement), cinématiques, clic des boutons, musique ; vérifié dans le moteur (52 sons joués, planche chargée) |
| Classé | fait (22/12) : le chef choisit PARTIE RAPIDE ou CLASSÉ dans le panneau du groupe (vu par tous), file de recherche séparée (les classés ne sont réunis qu'entre eux), cote ELO du web (survie, éliminations, top 1/10/15/20, mise d'entrée selon le salon), bots à la cote des joueurs (niveau selon l'ELO, formules du web), rang et cote dans le bandeau du salon, gain ou perte d'ELO et promotion sur l'écran de fin, caisses de passage de rang ; vérifié dans le moteur (files séparées, 1000 → 1128 ELO après une victoire) |
| Cartes | fait (22/12) : minicarte en haut à droite (nord en haut, 130 m autour du joueur) et grande carte (M, bouton Select de la manette, toucher la minicarte) comme drawHexMap du web : secteurs aux couleurs du biome, alerte qui pulse en rouge avec compte à rebours, secteurs tombés effacés, secteur final doré après la première chute, trajet et position du vaisseau, coéquipiers, éclats d'Écho, flèche du joueur, noms des secteurs et liste des chutes ; vérifié dans le moteur (37 secteurs, effacés au fil des chutes) |
| Véhicules | fait (22/12) : voitures (modèles Kenney du web), bateaux et hélicoptères (en pièces, mesures du web) posés aux emplacements du monde ; montée avec E (ou X, ou le bouton tactile), conduite calculée chez le conducteur avec la physique traduite du web (collisions du monde envoyées une fois en buffer de 66 Ko, sol du terrain Roblox, eau, secteurs qui tombent, plaques turbo), position relayée par le serveur 15 fois par seconde et lissée chez les autres, renversements (dégâts du web), sons (dérapage, turbo, chocs), caméra de poursuite, boutons monter/descendre de l'hélicoptère au tactile, véhicules libres sur la minicarte ; vérifié dans le moteur (32 véhicules sur 32 emplacements, conduite de chaque type, suppression quand un secteur tombe) et par 21 tests Lune |
| Événements de secteur | fait (22/12) : comme le web, un événement à la fois sur un secteur du bon biome (types de la carte dans un ordre tiré au hasard, premier vers 100 s, puis 30–65 s après la fin), annoncé 7 s avant (fil + son), bandeau au début si on est tout près, contour et icône sur les cartes ; pluie de lave (une bombe sur deux vise un joueur du secteur, cercle d'alerte qui se remplit, roche en arc depuis le cratère, explosion, dégâts et recul du web, panache du volcan), panne de courant (le quartier s'assombrit, carte « SIGNAL PERDU »), marée haute (une couche d'eau gagne la plage du lagon), blizzard et tempête de sable (brouillard de 30 m coloré, flocons ou sable) ; vérifié dans le moteur (panne puis marée en 4 min simulées, 34 bombes de lave, icônes et brouillage sur les cartes) |
| Anomalies | fait (22/12) : une anomalie tirée au hasard à chaque partie (battle royale et classé), pastille sous le minuteur et annonce au départ ; gravité lunaire (moitié, remise à la normale ensuite), ruée vers l'or (butin plus rare, coffres épiques), chasseurs de primes (meilleur tueur révélé toutes les 5 s sur les cartes, les bots armés le traquent, butin légendaire à sa mort), adrénaline (+16 % de vitesse, 4 PV/s après 5 s sans dégâts), pluie de reliquaires (un par minute, colonne de lumière et caisse qui tombe, posé 14 s après l'annonce), brume (vue à 92 m, bots qui voient moins loin), festin (+50 PV, +25 bouclier par élimination), chaos (événements enchaînés) ; vérifié dans le moteur (v40) |
| Contrats | fait (22/12) : comme le web, une mission personnelle à la fois en battle royale et classé (première à 45 s) : chasseur, pilleur, artilleur, éclaireur (balise dans un secteur sûr à 110–420 m, colonne de lumière, repère sur les cartes, distance), pilote ; 150 s pour réussir, carte sous la minicarte avec barre et minuteur, récompense posée devant soi de plus en plus belle (rare → épique → légendaire), 70 XP par contrat en fin de partie (et primes 120 XP, reliquaires 40 XP) ; les bots armés traquent la prime ; vérifié dans le moteur (v41) |
| Émotes et pose de victoire | fait (22/12) : roue des émotes comme le web (V, bouton tactile ☺, flèche gauche de la manette ; clic, toucher ou 1 à 8, la souris est libérée même en 1re personne), 8 émotes (salut, danse, victoire, bravo, costaud, oui, non, pause) en poses procédurales sur les articulations R15 (Motor6D ou AnimationConstraint), relayées par le serveur et jouées chez tous, caméra face à son personnage, arrêt dès qu'on bouge ; le gagnant enchaîne les émotes derrière l'écran de fin, caméra de face ; vérifié dans le moteur (v45 : bras levé, corps assis, arrêt, retour en place) |
| Cérémonie de promotion | fait (22/12) : comme showPromotion du web, après l'écran de fin d'une partie classée qui fait monter de rang : rayons qui tournent, emblème forgé (six éclats qui arrivent et se soudent autour du symbole du rang), éclair et gerbe d'étincelles, « PROMOTION », nom du rang à sa couleur, saison, skins exclusifs du rang avec Équiper (règles du casier, sauvegardé) ou Continuer, sons forge puis fusion ; vérifié dans le moteur (v47) |
| Arène (1v1 à 4v4) | fait (22/12) : comme le web, le chef choisit ARÈNE, la taille des équipes et le nombre de manches dans le panneau du groupe ; le groupe part seul sur un serveur neuf, les bots complètent les deux équipes (alternées) ; petite carte de 7 secteurs avec butin et coffres, sans vaisseau, véhicules, événements, anomalies ni contrats ; à chaque manche tout le monde revient en vie sur le secteur de son équipe avec le kit imposé, règle tirée (classique, faible gravité, ancre seulement avec poings ×1,8, tireurs d'élite), 3 s de gel avec compte à rebours, prolongation après 70 s (mur violet qui se referme, cercle sur les cartes, 8 PV/s dehors), bots qui chassent ; score en haut, bandeaux de manche, score final et XP « Victoire en arène » ; vérifié dans le moteur (v49) |
| Ancre, Résonance, ping, sprint, accroupi, glissade | fait (22/12) : comme le web — sprint [MAJ]/L3 (automatique au doigt) à 8,2 m/s, accroupi [C]/B à 2,9 m/s avec la caméra plus basse, glissade en s'accroupissant lancé ; vitesse × arme, × 0,62 en visée, × 0,5 en soin, × adrénaline ; Ancre [F]/LB/⚓ (60 m, 30 m/s, 2 charges, 9 s, illimitée en arène « Ancre seulement », corde vue par tous) ; Résonance (dégâts, éliminations, temps en vie, prime, contrat) et pulsation [Q]/R3/◉ qui surligne à travers les murs les ennemis à moins de 75 m pendant 6 s ; ping molette/croix gauche/◆ (ennemi, butin, endroit) vu par l'équipe avec la distance ; HUD des charges et de la jauge ; statistiques et défis Ancre/Pulsation ; vérifié dans le moteur (v50) |
| Inspection d'arme, écran d'inventaire | fait (22/12) : [TAB] / croix droite / 🎒 ouvre l'inventaire du web (armes avec rareté, description, dégâts, cadence, chargeur ; armure ; munitions ; objets) avec Utiliser et Lâcher (action serveur « drop », testée) ; [Y] inspecte l'arme (2,4 s) ou le couteau (3,2 s, une face, l'autre, un tour) ; croix gauche : appui court ping, appui long émotes ; corrige le couteau à la 1re personne, posé sur la caméra donc invisible ; v51 |
| Bac à sable (mode) | fait (22/12) : 4e mode du salon avec le nombre de bots (sans, 4, 8, 12, 24) et le créatif oui/non ; toute la carte, sans vaisseau, sans Chute, sans fin ; chacun pour soi ; réapparition 4 s après l'élimination en chute libre à 70 m (planeur), pistolet tactique rare, 60 munitions légères, un pansement ; événements de secteur toutes les 45 s ; « Retour au salon » dans l'inventaire ; corps neufs partagés avec l'arène (Respawn) ; vérifié dans le moteur (v52) |
| Bac à sable créatif (constructions, circuits, codes, menu B) | fait (22/12) : menu [B] (bouton 🛠, appui long sur la croix droite de la manette) avec rareté, 11 armes et leurs munitions, voiture, bateau, hélico, munitions, soins et plaque à ses pieds ; 5 pièces du web (mur, plateforme, rampe, tremplin turbo, porte de course) posées sur la grille d'1 m avec aperçu bleu ou rouge, tir pour poser, recharger pour tourner, viser pour supprimer, 400 pièces au plus ; portes numérotées « DÉPART » puis « CP n », tour chronométré, record de la partie annoncé à tous ; codes « EFC1-… » identiques au web (vérifiés octet par octet), 200 pièces par code ; pièces prises en compte par la physique des véhicules (collisions, tremplins turbo) ; vérifié dans le moteur (v54) |
| Paramètres | fait (22/12) : écran ⚙ (bouton du salon, [P] et bouton de l'inventaire en partie) en 5 onglets : champ de vision, visée maintenue ou basculée, accroupi et course en bascule, course automatique ; touches du clavier et boutons de la manette réaffectables (échange si la touche servait déjà) ; ombres, effets de lumière, images par seconde, secousses réduites ; volumes général, effets, musique ; viseur (croix, point, cercle, aucun ; 6 couleurs ; taille) ; opacité et taille des boutons tactiles. Gardés dans le profil (salon et parties), nettoyés par le serveur. La sensibilité reste celle du menu Roblox. Vérifié dans le moteur (v55) |
| 3, 6–12 | à faire |

### Traduction automatique JS → Luau (`roblox/tools/js2luau.mjs`)

TypeScriptToLua 1.37.6 (cible Luau) plus une passe maison sur l'AST TypeScript, parce que la cible Luau a des défauts qui changent la carte :

- opérateurs binaires et `Math.imul` / `hypot`… → `jsbit.luau` (sémantique 32 bits exacte), tableaux typés → tables avec arrondi `fround` ;
- valeurs sans type utilisées comme tableaux → annotées `any[]` / `number` (sinon pas de décalage d'indice 0 → 1) ;
- appels de méthode sur une valeur sans type (`rng.int`) → typés RNG / World (sinon `.` au lieu de `:`) ;
- `continue` dans un `for(;;)` : l'incrément est recopié devant (sinon boucle infinie) ;
- ordre des clés d'objet : littéraux de données enregistrés, `for…in` / `Object.keys` passent par `jsbit.keys` ;
- `a ? b : c` : parenthèses et effets de branche corrigés par le plugin `tstl-luau-fix.cjs` ;
- vérité JS (`0`, `""`, `NaN` faux) : `jsbit.truthy` là où le type n'est pas booléen ;
- `tostring` → `jsbit.str` (`-0` donne `"0"`, clés `${q},${r}`).

### Carte dans Roblox (décisions)

- 1 m du web = 3 studs ; terrain Roblox (voxels de 4 studs) : collisions fiables, eau, herbe animée, matériaux teintés par biome (`SetMaterialColor`).
- Chaque secteur = île flottante : dessus au relief du web, dessous en cône rocheux (comme le rendu web).
- Collisions = colliders du web (boîtes, cylindres, rampes) en pièces invisibles ; une boîte visible identique sert directement de collision.
- Les secteurs ne font que tomber : à la chute, le serveur efface voxels et collisions, ajoute un bloc de sol (hexagone + cône) au Model du secteur, et les clients l'animent avec la loi du web.

Le code généré (`src/shared/Gen/`) est versionné pour que Rojo construise sans Node ; `check.sh` le régénère.
