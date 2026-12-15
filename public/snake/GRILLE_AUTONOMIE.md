# Grille d'autonomie — Projet 01 Snake personnalisé

Nom : ............  Classe : ............  Date : 15/12/2026

## A. Préparer
- [x] Mission reformulée, critères de réussite définis → `README.md`, section « Critères de réussite »
- [x] Dossier et fichiers de travail créés → `snake/index.html`, `style.css`, `script.js`

## B. Produire une V1
- [x] Une première version fonctionne dans le navigateur → test T10, capture du jeu
- [x] Trois éléments du code expliqués → `README.md`, « Trois portions du code expliquées »

## C. Améliorer
- [x] Fonctions obligatoires présentes → tests T1, T2, T4, T10 + écran de fin
- [x] 1er défi : trois difficultés et pause → menu Difficulté, test T6
- [x] 2e défi : meilleur score local → `localStorage`, test T9
- [x] (bonus) 3e défi : rochers + étoile temporaire → tests T3, T8

## D. Tester et finaliser
- [x] Au moins cinq tests dont un test d'erreur → `FICHE_TESTS.md` (12 tests, dont T7, T7b, T11)
- [x] Un défaut corrigé et noté → `JOURNAL_IA.md`, corrections 1 et 2
- [x] Interface / gameplay personnalisés → thème néon, yeux, messages de fin
- [ ] Défi surprise sans IA → **à faire par l'élève** : changer `SEUIL_ACCELERATION` dans `script.js`
- [ ] Démonstration de 2 minutes → **à préparer par l'élève** (plan ci-dessous)

## Mes preuves / fichiers / fonctions modifiées
`script.js` : `avancer()`, `ajouterPoints()`, `finDePartie()`, `basculerPause()`, `dessiner()`

Étape bloquante : aucune
Prochaine action : réaliser le défi surprise sans IA

## Plan de démo (2 min)
1. (20 s) Présenter le jeu et les commandes.
2. (40 s) Jouer en Normal : manger des pommes, montrer l'accélération à 5 points, une étoile, la pause.
3. (20 s) Perdre contre un mur → écran de fin, nouveau record, F5 → record conservé.
4. (40 s) Montrer `avancer()` dans le code et expliquer `unshift` / `pop` et les collisions.
