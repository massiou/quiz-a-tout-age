# Quiz à tout âge (MVP)

Jeu de questions-réponses de culture générale où petits et grands jouent ensemble : chaque joueur reçoit des questions de son niveau (1 à 5), dans le même thème, et chaque bonne réponse vaut 1 point.

## Nouveautés V2

- Questions à réponse tapée (tolérantes aux accents, majuscules et articles) et questions illustrées au niveau 1.
- Lecture à voix haute avec la synthèse vocale du navigateur : automatique au niveau 1, bouton 🔊 partout.
- En fin de partie, proposition de monter ou descendre d'un niveau (≥ 80 % ou ≤ 40 % de bonnes réponses, au moins 5 questions).
- Bonus de rapidité optionnel (+1 point sous 5 secondes), désactivé par défaut.

## Lancer

```bash
npm install
npm run dev      # développement
npm test         # tests (Vitest)
npm run build    # version de production dans dist/ (PWA installable, hors ligne)
```

## Organisation

- `src/data/*.json` : banque de questions, un fichier par thème (format décrit dans le cahier des charges).
- `src/game.ts` : règles (tirage sans répétition, rotation des thèmes, chrono, scores), testées dans `src/game.test.ts`.
- `src/screens/` : écrans Accueil, Joueurs, Réglages, Jeu (question + résultat), Fin.
- `src/storage.ts` : joueurs et records mémorisés dans le navigateur.

## Choix par défaut pris pour le MVP

- Nom provisoire « Quiz à tout âge » (« Incollables » est une marque déposée).
- Usage privé, sans compte ni serveur : rien ne quitte l'appareil.
- 186 questions de départ (dont 24 à saisir et 12 en images) rédigées par Claude, à relire ; objectif 1 500.
- Pas de dépôt GitHub créé : le code est livré dans ce dossier.
