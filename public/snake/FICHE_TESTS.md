# Fiche de tests — Snake Néon

Tests faits le 15/12/2026 dans Chromium (automatisés avec Playwright, puis à refaire à la main pour la démo).

| N° | Test | Manipulation | Résultat attendu | Résultat |
|---|---|---|---|---|
| T1 | Collision mur | Facile, aller tout droit vers la droite | « Tu as touché un mur ! » + écran de fin | ✅ OK |
| T2 | Collision corps | Faire une boucle serrée pour se mordre | « Tu t'es mordu la queue ! » | ✅ OK |
| T3 | Collision rocher | Normal, foncer sur un rocher gris | « Tu as percuté un rocher ! » | ✅ OK |
| T4 | Pomme | Manger une pomme | Score +1, serpent +1 case | ✅ OK |
| T5 | Accélération | Atteindre 5 points (seuil) | Délai 180 ms → 170 ms | ✅ OK |
| T6 | Pause | Appuyer sur P, attendre, réappuyer | Le serpent est figé puis repart | ✅ OK |
| T7 | Demi-tour (test d'erreur) | Aller à droite, appuyer sur gauche | Ignoré, pas de mort | ✅ OK |
| T7b | Demi-tour rapide (test d'erreur) | Aller à droite, appuyer très vite haut puis gauche | Gauche ignorée | ✅ OK |
| T8 | Étoile bonus | Manger l'étoile jaune | Score +3 ; elle disparaît seule après 5 s | ✅ OK |
| T9 | Record | Battre le record puis recharger la page (F5) | « Nouveau record ! », record toujours affiché après F5 | ✅ OK |
| T10 | Redémarrage | Cliquer sur Recommencer | Score 0, serpent de 3 cases, partie relancée | ✅ OK |
| T11 | Touche inconnue (test d'erreur) | Appuyer sur X pendant la partie | Rien ne se passe, aucune erreur dans la console (F12) | ✅ OK |

Bilan : 12 / 12 tests réussis, aucune erreur dans la console.
