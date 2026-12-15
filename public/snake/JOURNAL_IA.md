# Journal IA — Snake Néon

IA utilisée : assistant de code Claude (gratuit pour ce projet, aucune API payante appelée par le jeu).

## Prompts utilisés

| # | Prompt | Résultat |
|---|---|---|
| 1 | « Fais le Snake du projet 01 (photo de la fiche) et héberge-le sur Vercel, puis complète la liste d'objectifs. » | Création de `index.html`, `style.css`, `script.js`, des tests et de ce journal. |
| 2 | *(à compléter par l'élève : tes propres prompts de la séance)* | |

## Corrections notées

| # | Défaut constaté | Cause | Correction |
|---|---|---|---|
| 1 | Les yeux du serpent étaient mal placés quand il allait vers le haut ou le bas. | Calcul de position écrit au cas par cas, faux pour les directions verticales. | Les yeux sont placés de chaque côté de la direction avec un vecteur perpendiculaire (`cote = {x: -direction.y, y: direction.x}`). |
| 2 | L'étoile bonus continuait à disparaître pendant la pause. | Son heure de fin (`finA`) est une heure réelle, qui continue d'avancer en pause. | À la pause on garde le temps restant (`etoile.reste`), à la reprise on recalcule `finA`. |
| 3 | Risque classique : demi-tour en appuyant très vite sur deux touches (ex. haut puis gauche quand on va à droite) → le serpent se mord. | Si on compare la nouvelle touche à la direction *demandée* et pas à la direction *réelle*. | On compare toujours avec `direction` (la direction réellement suivie au dernier pas). Vérifié par le test T7b. |

## Ce que j'ai vérifié moi-même
- J'ai lu et compris les trois portions expliquées dans le README.
- J'ai rejoué chaque test de la fiche de tests.
