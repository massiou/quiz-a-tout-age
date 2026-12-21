# Vérifier les défis quotidiens dans Chrome

Utiliser un profil temporaire et le build de production (`npm run build`, puis `npm run preview`). Le serveur de développement ne fournit pas le cache de production.

1. Ouvrir le jeu en ligne, préparer deux joueurs de niveaux 2 et 4 et attendre l’activation du service worker. Choisir une journée où le défi consiste à répondre aux questions.
2. Passer le navigateur hors ligne et recharger. Vérifier que les deux cartes s’affichent. Terminer le défi du premier joueur. Après rechargement, seul ce joueur doit avoir une médaille. Terminer celui du second.
3. Laisser l’accueil ouvert à minuit local. Vérifier sans recharger que le thème et la consigne changent, que les deux compteurs repartent de zéro et que les médailles restent acquises.
4. Jouer avec le second profil en donnant moins de bonnes réponses que la cible. Recharger hors ligne et comparer le compteur avec le résultat. Le premier profil doit rester inchangé.
5. Dans une session distincte, terminer une partie du défi avant minuit et rester sur les résultats. Après minuit, choisir « Rejouer ». La première question doit porter sur le **nouveau** thème au niveau actuel du joueur. Une partie solo ordinaire doit conserver ses propres réglages.

Pour accélérer le contrôle, simuler le passage de 23 h 59 à 0 h 00 et 1 seconde dans le navigateur, par exemple du 21 au 22 décembre 2026 dans le fuseau Europe/Paris. Ne pas modifier l’horloge de la machine.
