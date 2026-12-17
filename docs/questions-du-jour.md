# Questions du jour (thème 📰 Actualité)

Chaque matin, une tâche programmée ajoute **5 questions, une par niveau**, à `src/data/actualite.json`, puis les publie directement sur `main` (le site se redéploie tout seul). Cette page est la consigne que suit la tâche ; on peut la modifier pour changer ses règles.

## Ce qu'on pose à chaque niveau

| Niveau | Âges | Contenu |
|---|---|---|
| 1 Pousse | 4–6 ans | Culture de leur âge, liée au moment : saison, fête du calendrier, animaux, contes et dessins animés connus. **Pas d'actualité.** |
| 2 Explorateur | 7–8 ans | Idem, un cran plus dur : fêtes et traditions, saisons, sport ou film pour enfants du moment. |
| 3 Aventurier | 9–11 ans | Culture de leur âge liée au moment ; un fait d'actualité seulement s'il est joyeux et facile (sport, espace, film pour enfants, record). |
| 4 Expert | 12–15 ans | Actualité des 10 derniers jours : sport, sciences, espace, culture, environnement, grandes rencontres internationales. |
| 5 Maître | 16 ans et + | Actualité des 10 derniers jours, y compris politique et international (élections, sommets, nominations). |

## Sujets interdits (tous niveaux)

Morts, attentats, fusillades, guerres et combats, catastrophes avec victimes, accidents, crimes, maladies graves et épidémies, sujets sexuels, drogues. Pas de question qui prend parti (politique, religion) : seulement des faits neutres (« qui a été élu », « où s'est tenu »). En cas de doute, choisir un autre sujet.

## Sources

- Faits d'actualité : pages Wikipédia du mois (« Décembre 2026 »…) et articles liés. `NODE_USE_ENV_PROXY=1 node scripts/actualite-evenements.mjs` les liste, avec les questions déjà posées.
- Culture et saisons : articles Wikipédia classiques (Noël, Solstice, Galette des rois, Renne…).
- `source` = lien `https://fr.wikipedia.org/wiki/…` ; `verif` = 1 à 3 mots présents dans l'article qui confirment la réponse.
- Ne pas reposer un fait déjà utilisé (voir la fin de la sortie du script ou `actualite.json`).

## Format

```json
{
  "id": "act-AAAAMMJJ-N",          // N = niveau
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
NODE_USE_ENV_PROXY=1 node scripts/verifier-sources.mjs --fichier actualite.json --strict
npm test && npm run build
```

Les trois doivent passer. Si une question échoue, la corriger ou la remplacer ; ne jamais publier une question non vérifiée.

Dans l'appli, les questions des 30 derniers jours sortent en priorité dans le thème Actualité ; les plus anciennes restent jouables en renfort.
