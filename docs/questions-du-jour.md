# Questions du jour (thème 📰 Actualité)

Chaque matin, une tâche programmée ajoute **50 questions, 10 par niveau**, à `src/data/actualite.json`, puis les publie directement sur `main` (le site se redéploie tout seul). Cette page est la consigne que suit la tâche ; on peut la modifier pour changer ses règles.

## Ce qu'on pose à chaque niveau

| Niveau | Âges | Contenu |
|---|---|---|
| 1 Pousse | 4–6 ans | Culture de leur âge, liée au moment : saison, fête du calendrier, animaux, contes et dessins animés connus. **Pas d'actualité.** |
| 2 Explorateur | 7–8 ans | Idem, un cran plus dur : fêtes et traditions, saisons, sport ou film pour enfants du moment. |
| 3 Aventurier | 9–11 ans | Culture de leur âge liée au moment ; un fait d'actualité seulement s'il est joyeux et facile (sport, espace, film pour enfants, record). |
| 4 Expert | 12–15 ans | Actualité des 30 derniers jours : sport, sciences, espace, culture, environnement, grandes rencontres internationales. Pour compléter : éphéméride du jour (page Wikipédia « 18 décembre »…) et culture liée au moment. |
| 5 Maître | 16 ans et + | Actualité des 30 derniers jours, y compris politique et international (élections, sommets, nominations). Pour compléter : éphéméride du jour et culture liée au moment. |

## Sujets interdits (tous niveaux)

Morts, attentats, fusillades, guerres et combats, catastrophes avec victimes, accidents, crimes, maladies graves et épidémies, sujets sexuels, drogues. Pas de question qui prend parti (politique, religion) : seulement des faits neutres (« qui a été élu », « où s'est tenu »). En cas de doute, choisir un autre sujet.

## Sources

- Faits d'actualité : pages Wikipédia du mois (« Décembre 2026 »…) et articles liés. `NODE_USE_ENV_PROXY=1 node scripts/actualite-evenements.mjs` les liste, avec les questions déjà posées.
- Culture et saisons : articles Wikipédia classiques (Noël, Solstice, Galette des rois, Renne…).
- `source` = lien `https://fr.wikipedia.org/wiki/…` ; `verif` = 1 à 3 mots présents dans l'article qui confirment la réponse.
- Ne pas reposer une question déjà posée (voir `actualite.json`). Un même fait peut servir à plusieurs questions si elles demandent des choses différentes (lieu, date, vainqueur…), au plus 3 par fait et par niveau.
- Varier les sujets dans la journée : pas plus de 3 questions du même sujet par niveau.

## Format

```json
{
  "id": "act-AAAAMMJJ-N-K",        // N = niveau, K = 1 à 10
  "theme": "actualite",
  "niveau": N,
  "date": "AAAA-MM-JJ",           // jour de publication
  "type": "qcm",                  // ou "vf" / "saisie" (avec verif obligatoire)
  "question": "…",                // situer dans le temps : « En décembre 2026, … »
  "choix": ["bonne réponse", "…", "…"],   // 3 choix aux niveaux 1-2, 4 ensuite
  "reponse": 0,
  "explication": "1 ou 2 phrases simples qui racontent le fait.",
  "valide": true,
  "source": "https://fr.wikipedia.org/wiki/…",
  "verif": ["…"]
}
```

Phrases courtes, vocabulaire de l'âge, mauvaises réponses plausibles mais clairement fausses.

## Contrôles avant publication

```bash
NODE_USE_ENV_PROXY=1 node scripts/verifier-sources.mjs --nouvelles --strict
npm test && npm run build
```

Les trois doivent passer. À lancer **avant le commit** : `--nouvelles` ne vérifie que les questions ajoutées ou modifiées depuis le dernier commit. Après un commit, ajouter `--depuis origin/main`. Si une question échoue, la corriger ou la remplacer ; ne jamais publier une question non vérifiée.

Dans l'appli, les questions des 30 derniers jours sortent en priorité dans le thème Actualité ; les plus anciennes restent jouables en renfort.
