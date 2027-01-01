# Une amélioration par jour

Chaque jour, une tâche programmée améliore le code du quiz et ouvre **une pull request**, que Matt relit et fusionne. Elle ne fusionne rien et ne pousse jamais sur `main`. Cette page est la consigne que suit la tâche ; on peut la modifier pour changer ses règles.

Les questions ont leurs propres tâches ([questions-du-jour.md](questions-du-jour.md), [niveau5-du-jour.md](niveau5-du-jour.md)) : ne pas toucher à `src/data/`, sauf pour corriger une erreur constatée.

## Avant de commencer

1. Partir de `main` à jour.
2. Si la pull request d'un jour précédent est encore ouverte, ne pas en ouvrir une deuxième : corriger ce qui y bloque (conflit, test, commentaire), sans y ajouter de nouveau sujet.
3. Relire les commits récents : le code neuf est le plus susceptible de contenir un défaut.

## Quoi faire, dans cet ordre

1. **Défaut** : un comportement faux ou un plantage, prouvé par un test qui échoue avant la correction.
2. **Tests** : une règle du jeu ou une donnée enregistrée qui n'est pas testée ; un test devenu faux ou inutile.
3. **Optimisation** : taille téléchargée, temps de démarrage, calcul répété, code mort ou en double. Mesurer avant et après.
4. **Dépendances** : mises à jour mineures et failles signalées par `npm audit`.

Une petite pull request, facile à relire, vaut mieux qu'une grosse. S'il n'y a rien d'utile à changer, le dire et ne pas ouvrir de pull request.

Ce qui change ce que voit le joueur, ce qui est envoyé à un service, la base Supabase ou la page Confidentialité n'est pas fait d'office : c'est une **proposition**, ajoutée à la liste ci-dessous, et réalisée quand Matt dit oui.

## Contrôles avant la pull request

```bash
npm ci && npm run lint && npm test && npm run build && node scripts/verifier-build.mjs dist
```

Essayer aussi dans un navigateur, en taille téléphone, ce qui a changé à l'écran ou dans le chargement.

## Propositions en attente

- **Aperçu des liens partagés** : image, titre et description quand on envoie le lien du jeu sur WhatsApp ou un réseau social.
- **Compter les parties de Survie et les révisions** dans les statistiques : elles n'y apparaissent pas aujourd'hui.
- **Plus de questions pour les enfants** : les ajouts quotidiens vont surtout au niveau 5, qui en compte environ dix fois plus que le niveau 1 dans certains thèmes.
