# Quiz à tout âge (MVP)

Jeu de questions-réponses de culture générale où petits et grands jouent ensemble : chaque joueur reçoit des questions de son niveau (1 à 5), dans le même thème, et chaque bonne réponse vaut 1 point.

## Badges et personnalisation

- 36 badges : généraux (parties, sans-faute, victoires, jours joués…), 3 paliers par thème (bronze, argent, or) et un diplôme par niveau.
- Carte de progression : jusqu'à 3 étoiles par thème et par niveau (90 étoiles en tout).
- 18 avatars et 8 couleurs de fond à débloquer avec les badges et les étoiles, à choisir dans Profils › Avatar.
- Les gains s'affichent en fin de partie. La progression (`quiz.progression`) est gardée même si l'historique est effacé ; pour les joueurs existants, elle est reconstruite depuis leur historique. Règles dans `src/recompenses.ts`.

## Nouveautés V3

- 996 questions (environ 33 par thème et par niveau), chacune avec sa source.
- 782 réponses sont vérifiées automatiquement dans l'article Wikipédia cité (`npm run verifier`) ; les autres sont des calculs, des règles de langue ou des évidences.
- Profils : âge (qui choisit le niveau), historique des parties et réussite par thème, sur l'appareil.
- Éditeur de questions : ajouter, corriger, masquer, exporter et importer (JSON).
- Page « À propos » et lien vers la source sous chaque réponse.

## Sources et licence des questions

Les faits sont vérifiés dans [Wikipédia en français](https://fr.wikipedia.org/), sous licence [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr). Les questions et explications (`src/data/*.json`), rédigées pour le jeu, sont partagées sous la même licence.

Format d'une question : `id`, `theme`, `niveau`, `type` (`qcm`, `vf`, `saisie`), `question`, `choix`, `reponse`, `variantes`, `explication`, `image`, `source` (lien Wikipédia ou `calcul` / `langue` / `evident`), `verif` (mots qui doivent figurer dans l'article).

```bash
NODE_USE_ENV_PROXY=1 npm run verifier   # vérifie toutes les réponses dans Wikipédia (articles en cache dans .cache/)
```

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
- Questions rédigées par Claude et vérifiées dans Wikipédia ; une relecture humaine reste conseillée rédigées par Claude, à relire ; objectif 1 500.
- Pas de dépôt GitHub créé : le code est livré dans ce dossier.
