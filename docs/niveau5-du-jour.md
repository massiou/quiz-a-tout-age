# 200 questions de niveau 5 par jour

Chaque jour, une tâche programmée ajoute **200 nouvelles questions de niveau 5** (16 ans et plus), réparties dans les 9 thèmes de culture générale, puis les publie directement sur `main` (le site se redéploie tout seul). Cette page est la consigne que suit la tâche ; on peut la modifier pour changer ses règles.

Le thème 📰 Actualité n'en fait pas partie : il a sa propre tâche ([questions-du-jour.md](questions-du-jour.md)).

## Répartition

| Thème | Fichier | Préfixe d'id | Questions par jour |
|---|---|---|---|
| Maths | `maths.json` | `math` | 22 |
| Français | `francais.json` | `fr` | 22 |
| Histoire-géo | `histoire-geo.json` | `geo` | 23 |
| Sciences | `sciences.json` | `sci` | 23 |
| Nature | `nature.json` | `nat` | 22 |
| Divertissement | `divertissement.json` | `div` | 22 |
| Sport | `sport.json` | `spo` | 22 |
| Jeux vidéo | `jeux-video.json` | `jv` | 22 |
| Mythologie | `mythologie.json` | `myt` | 22 |
| **Total** | | | **200** |

Les ids suivent le plus grand numéro déjà utilisé pour ce préfixe et ce niveau : après `myt-5-0116` vient `myt-5-0117`.

## Ce qu'on pose

- Niveau 5 = 16 ans et plus : questions d'adulte cultivé, plus pointues que « la capitale de l'Espagne » ou « l'auteur des Misérables ».
- **Explorer des sujets peu couverts** : avant d'écrire, regarder ce que le thème contient déjà (questions de niveau 4 et 5) et choisir d'autres sujets. Quelques pistes :
  - Maths : histoire des maths, grands théorèmes, géométrie, probabilités, suites, logique, calculs astucieux (`source: "calcul"`).
  - Français : auteurs et œuvres de toutes les époques, francophonie, poésie, étymologie, expressions, conjugaison et accords difficiles (`source: "langue"`).
  - Histoire-géo : toutes les périodes et tous les continents, traités, dynasties, capitales et reliefs moins connus, fleuves, détroits, îles.
  - Sciences : chimie, physique, astronomie, corps humain, médecine, informatique, géologie, inventeurs et savants.
  - Nature : zoologie, botanique, écologie, records du vivant, classification, espèces menacées.
  - Divertissement : peinture, sculpture, architecture, musique classique et populaire, cinéma, BD, mangas, opéra, danse.
  - Sport : records, palmarès, règles précises, histoire des JO, sportives et sportifs du monde entier.
  - Jeux vidéo : histoire du jeu vidéo, studios, créateurs, consoles, séries classiques, jeux récents adaptés à tous.
  - Mythologie : grecque et romaine, mais aussi nordique, égyptienne, hindoue, japonaise, chinoise, celte, arthurienne, mésopotamienne, précolombienne, slave, africaine, océanienne.
- Au plus 3 questions sur un même sujet (personne, œuvre, lieu) dans la journée.
- Ton neutre, aucun sujet sexuel ni gore ; les guerres et les faits historiques se traitent comme dans un manuel (dates, lieux, traités), sans détails violents. Pas de question qui prend parti en politique ou en religion.

## Format

```json
{
  "id": "myt-5-0117",
  "theme": "mythologie",
  "niveau": 5,
  "type": "qcm",                   // ou "vf" / "saisie"
  "question": "…",
  "choix": ["…", "…", "…", "…"],    // 4 choix, la bonne réponse à une place au hasard
  "reponse": 2,
  "explication": "1 ou 2 phrases qui apprennent quelque chose en plus.",
  "valide": true,
  "source": "https://fr.wikipedia.org/wiki/…",
  "verif": ["…"]                    // 1 à 3 mots présents dans l'article qui confirment la réponse
}
```

- Environ 85 % de QCM, le reste en vrai/faux et en saisie (réponse courte, avec `variantes` pour les autres écritures acceptées). Un vrai/faux doit toujours avoir un `verif`.
- Mauvaises réponses plausibles mais clairement fausses, toutes différentes.
- `source` : l'article Wikipédia en français qui confirme la réponse (pas une page d'homonymie : préférer « Charles VII (roi de France) » à « Charles VII »). `"calcul"` pour un calcul, `"langue"` pour une règle de grammaire ou d'orthographe.
- Pas de fait qui change vite (« le record actuel », « le dernier vainqueur ») sans le dater dans la question.

## Contrôles avant publication

```bash
NODE_USE_ENV_PROXY=1 node scripts/verifier-sources.mjs --nouvelles --strict
node scripts/verifier-doublons.mjs --strict
npm test && npm run build
```

Les quatre doivent passer. À lancer **avant le commit** : `--nouvelles` ne vérifie que les questions ajoutées ou modifiées depuis le dernier commit (relire toute la base prendrait près d'une heure, car Wikipédia limite le débit). Après un commit, ajouter `--depuis origin/main`. `verifier-doublons.mjs` refuse une nouvelle question qui reprend le texte d'une question existante, ou la même source avec la même bonne réponse : la remplacer par une question sur un autre sujet. Une question qui échoue à la vérification Wikipédia est corrigée (meilleur article, meilleurs mots de `verif`) ou remplacée ; ne jamais publier une question non vérifiée.
