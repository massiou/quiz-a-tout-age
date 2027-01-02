# Quiz à tout âge (MVP)

Jeu de questions-réponses de culture générale où petits et grands jouent ensemble : chaque joueur reçoit des questions de son niveau (1 à 5), dans le même thème, et chaque bonne réponse vaut 1 point.

## Classement de la semaine

- **🏆 Classement** sur l'accueil : un classement par niveau (1 à 5), remis à zéro chaque lundi (heure de Paris). Classé au taux de bonnes réponses, lissé pour ceux qui ont peu joué (score = (bonnes + 5) / (questions + 10)), dès 20 questions dans la semaine ; un onglet par thème (dès 10 questions dans ce thème). Le bonus de rapidité, facultatif, ne compte pas. Les 100 premiers sont affichés, plus les joueurs de l'appareil où qu'ils soient.
- **16 ans et plus** : seuls les joueurs dont l'âge indiqué est d'au moins 16 ans (ou, sans âge, de niveau 5) apparaissent au classement ; rien n'est envoyé pour les autres, et un joueur inscrit qui ne remplit plus la condition est retiré à sa partie suivante (`ageAutorise` dans `src/classement.ts`).
- **Sans compte, inscription automatique** : chaque joueur de 16 ans et plus est inscrit à sa première partie, sous son nom (filtré comme les autres pseudos). Dans *🔒 Parents › Classement*, on peut lui donner un pseudo ou le retirer (il n'est alors plus inscrit tout seul, `quiz.classement.refus`). L'appareil tire un identifiant et un jeton secret (`quiz.classement`) ; le service n'en garde qu'une empreinte SHA-256. Sans le jeton, impossible d'envoyer un score pour ce joueur ni de le retirer.
- **Ce qui compte** : toutes les parties, en famille, seul, à distance et les défis par lien (au niveau du défi). La survie et les révisions n'y comptent pas : elles sont seulement dans les statistiques de la page admin.
- **Envoyé** : nom ou pseudo, avatar, couleur, et pour chaque partie le niveau et le nombre de bonnes réponses. Jamais le prénom, l'âge ou les questions. Parties effacées après 8 semaines, joueurs absents depuis un an effacés.
- **Retirer** un joueur (espace parents), le supprimer ou *Tout effacer* l'efface du classement avec ses scores.
- **Mise à jour** : l'appli se recharge d'elle-même quand une nouvelle version est publiée (`registerSW` dans `src/main.tsx`), au lieu d'attendre la visite suivante.
- **Limites** : le score est calculé sur l'appareil, donc quelqu'un qui lit le code peut envoyer un faux score. Le service refuse les parties de plus de 15 questions, plus de bonnes réponses que de questions, et plus de 20 parties par heure et par joueur.
- **Pas de SDK** : l'appli appelle elle-même quatre fonctions SQL (`src/classement.ts`) ; les tables ne sont lisibles ni modifiables directement (`supabase/classement.sql`).

Mise en route (sans ces variables, le classement n'apparaît pas et rien n'est envoyé) :

1. Créer un projet gratuit sur [supabase.com](https://supabase.com), région Europe (par exemple Paris ou Francfort).
2. *SQL Editor › New query* : coller `supabase/classement.sql`, puis *Run*. À relancer après chaque modification de ce fichier : il met la base à jour sans rien perdre.
3. *Project Settings › API* : copier l'URL du projet et la clé publique (*publishable* ou *anon*, jamais la clé *secret* / *service_role*).
4. Dans GitHub › *Settings › Secrets and variables › Actions › Variables*, créer `VITE_SUPABASE_URL` et `VITE_SUPABASE_CLE`.
5. Relancer le déploiement (*Actions › Déploiement GitHub Pages › Run workflow*).

Un projet Supabase gratuit se met en pause après une semaine sans aucune requête : le classement ne répond plus jusqu'à ce qu'on le relance depuis le tableau de bord. L'offre payante (25 $/mois) n'a pas cette limite.

## Page admin

- **Adresse** : `admin.html` (par exemple `https://quiz.matthieu-velay.com/admin.html`), sans lien depuis le jeu et non indexée.
- **Réservée à l'admin par la base** : connexion par un lien (ou un code) reçu par e-mail (Supabase Auth). Chaque fonction de `supabase/admin.sql` vérifie que l'adresse connectée est dans la table `admin_comptes` ; tout autre compte n'obtient rien, même en appelant le service directement.
- **📊 Tableau de bord** : parties, joueurs actifs, questions et taux de réussite de la semaine, inscrits, nouveaux, bannis, parties par jour sur 28 jours, niveaux et thèmes joués.
- **🎯 Réussite** : couples niveau × thème du plus raté au plus réussi sur 8 semaines, pour repérer les questions trop dures. Par thème seulement : le service ne reçoit rien sur les questions elles-mêmes.
- **🛡️ Joueurs** : tous les inscrits, avec recherche et tri ; imposer un pseudo (l'appareil ne peut plus le changer), effacer les parties de la semaine (score suspect), bannir (retiré avec ses scores, et son identifiant ne peut plus s'inscrire) ou lever un bannissement.
- **👀 Visites** : visiteurs et parties comptés par GoatCounter (tous les joueurs, pas seulement les 16 ans et plus), et lien vers son tableau de bord, qui donne aussi les pays, appareils, navigateurs et provenances. Le temps de jeu est mesuré par le jeu lui-même (tableau de bord, profils, top questions).
- **📰 Questions** : questions d'actualité du jour, des 7 derniers jours et à venir, avec la réponse et la source ; nombre de questions de la banque par thème et par niveau.
- **Tous les joueurs, tous âges** : à la fin de chaque partie, le jeu envoie pour chaque joueur ses statistiques (niveau, sorte de partie, questions et bonnes réponses par thème ; en survie, au niveau réel de chaque question) et le temps passé (durée de la partie partagée entre les joueurs, sauf à distance), avec un numéro de profil tiré au hasard sur l'appareil (`quiz.profils`), l'avatar et sa couleur ; jamais le prénom ni l'âge (`stats_envoyer` dans `supabase/classement.sql`, gardées un an). Supprimer un joueur ou Tout effacer efface aussi son profil chez le service (`stats_oublier`).
- **🏅 Top questions** : profils classés au nombre de questions répondues, sur la semaine, le mois ou depuis le début, tous niveaux ou par niveau.
- **👥 Profils** : tous les profils de tous les niveaux (« Profil 3F2A », avatar, niveau, parties, taux), filtrables par niveau ; l'onglet **🛡️ Classement** garde la modération des inscrits au classement (16 ans et plus).

Mise en route (une fois) :

1. *SQL Editor* : relancer `supabase/classement.sql`, puis coller et lancer `supabase/admin.sql`.
2. Toujours dans le SQL Editor, s'ajouter comme admin : `insert into public.admin_comptes (email) values ('votre@adresse.fr');` (en minuscules).
3. *Authentication › Users › Add user › Send invitation* (ou *Create new user*) avec la même adresse : la page ne crée jamais de compte.
4. *Authentication › Sign In / Providers* : laisser *Email* activé et désactiver *Allow new users to sign up*, pour que personne d'autre ne puisse créer de compte.
5. *Authentication › URL Configuration* : *Site URL* = l'adresse du jeu (`https://quiz.matthieu-velay.com`), et ajouter `https://quiz.matthieu-velay.com/admin.html` dans *Redirect URLs*. On se connecte en touchant « Sign in » dans l'e-mail, sur l'appareil où la page admin est ouverte. Facultatif, si le projet a son propre serveur d'envoi (SMTP) : ajouter `{{ .Token }}` au modèle *Magic Link* pour recevoir aussi un code à taper.

## Thème NBA (16 ans et plus)

- Nouveau thème **🏀 NBA** : 206 questions, **toutes de niveau 5**. Le thème est marqué « Niveau 5 seulement » dans les réglages ; en famille, un joueur plus jeune reçoit à la place une question d'un autre thème choisi, et ses cases NBA de la carte des étoiles sont grisées (`niveauMin` dans `src/themes.ts`).
- **Historique** : naissance de la ligue en 1946, fusion avec l'ABA, franchises déménagées, records (100 points de Chamberlain, 81 de Kobe, 11 titres de Bill Russell, Stockton, triples-doubles), grandes équipes (Celtics des années 1960, Bad Boys, Bulls, Spurs, Warriors), drafts célèbres, Français en NBA.
- **Récent** : titres du Thunder (2025) et des Knicks (2026), MVP de Shai Gilgeous-Alexander, Wembanyama meilleur défenseur 2026, draft 2026, trophées 2026, NBA Cup jusqu'à celle de décembre 2026.
- Chaque réponse est vérifiée dans l'article Wikipédia cité (`npm run verifier`), y compris les statistiques. Les questions n'ont pas encore été relues par un humain.
- Les joueurs qui avaient coché tous les thèmes retrouvent NBA coché ; les autres gardent leur sélection.

## Thème Cuisine (16 ans et plus)

- Nouveau thème **🍳 Cuisine** : 230 questions, **toutes de niveau 5**, réservé au niveau 5 comme NBA et Musique classique (`niveauMin` dans `src/themes.ts`). Elles sont écrites pour des adultes, sans être toutes difficiles.
- Sauces, techniques et ustensiles, plats des régions de France et du monde, pâtisserie, fromages, épices, boissons, grands chefs et histoire de la gastronomie.
- 213 QCM, 8 vrai/faux, 9 réponses à taper.
- La réponse, ou un mot clé du sujet, est retrouvée automatiquement dans l'article Wikipédia cité (`npm run verifier`). Les questions n'ont pas encore été relues par un humain.
- Les joueurs qui avaient coché tous les thèmes retrouvent Cuisine coché ; les autres gardent leur sélection.

## Thème Musique classique (16 ans et plus)

- Nouveau thème **🎻 Musique classique** : 100 questions, **toutes de niveau 5**, réservé au niveau 5 comme NBA (`niveauMin` dans `src/themes.ts`).
- Du Moyen Âge à aujourd'hui : Guido d'Arezzo, Hildegarde de Bingen, Machaut, Monteverdi, le baroque (Lully, Rameau, Bach, Haendel, Vivaldi), le classicisme (Haydn, Mozart, Beethoven), le romantisme et l'opéra (Schubert, Chopin, Liszt, Wagner, Verdi, Puccini), les écoles nationales et le XXe siècle (Rachmaninov, Chostakovitch, Messiaen, Boulez, Pärt, Lili Boulanger).
- 85 QCM, 6 vrai/faux, 9 réponses à taper. Aucune ne reprend une question de musique déjà posée dans Divertissement (`npm run doublons`).
- Chaque réponse est vérifiée dans l'article Wikipédia cité (`npm run verifier`). Les questions n'ont pas encore été relues par un humain.
- Les joueurs qui avaient coché tous les thèmes retrouvent Musique classique coché ; les autres gardent leur sélection.

## 200 questions de niveau 5 chaque jour

- Chaque jour, une tâche programmée ajoute 200 nouvelles questions de niveau 5, réparties dans les 9 thèmes (22 ou 23 par thème), et les publie sur `main`. Consigne suivie : [docs/niveau5-du-jour.md](docs/niveau5-du-jour.md).
- Chaque réponse est vérifiée dans Wikipédia (`npm run verifier`), et `npm run doublons` refuse une question qui reprend une question existante (même texte, ou même source et même réponse).

## 579 questions de plus pour les enfants

- **Au moins 80 questions par thème aux niveaux 1, 2 et 3** (4 à 11 ans), dans les 9 thèmes ouverts à tous, hors Actualité : il y en avait parfois deux fois moins (35 en Jeux vidéo au niveau 1). Un test vérifie ce minimum.
- Ajouts par thème : Jeux vidéo 123, Divertissement 95, Sport 93, Mythologie 77, Nature 65, Histoire-géo 61, Français 54, Maths 6, Sciences 5.
- 515 questions ont leurs mots clés retrouvés dans l'article Wikipédia cité (`npm run verifier`) ; les 64 autres sont des calculs, des règles de langue ou des évidences. Elles n'ont pas encore été relues par un humain.

## 937 questions de plus, surtout pour les grands

- **Plus de 100 nouvelles questions dans chacun des 9 thèmes** (hors Actualité) : Maths 105, Français 105, Histoire-géo 105, Sciences 103, Nature 104, Divertissement 103, Sport 103, Jeux vidéo 103, Mythologie 106.
- **Le niveau 5 est favorisé** : 558 des 937 questions (60 %) sont de niveau 5, pour que les adultes et grands ados voient moins souvent les mêmes questions.
- Chaque réponse est vérifiée dans l'article Wikipédia cité (`npm run verifier`), sauf les calculs et les règles de langue. Les questions trop proches d'une question existante (même source et même réponse) ont été retirées. Elles n'ont pas encore été relues par un humain.

## Nouveaux thèmes : Sport, Jeux vidéo, Mythologie

- **⚽ Sport** (199 questions) : 145 nouvelles, plus les 54 questions de sport qui étaient rangées dans Divertissement.
- **🎮 Jeux vidéo** (154 questions) : 150 nouvelles, plus les 4 de Divertissement. Uniquement des jeux adaptés aux enfants (Mario, Pokémon, Minecraft, Zelda…) et l'histoire du jeu vidéo pour les grands.
- **🏛️ Mythologie** (250 questions, 50 par niveau) : grecque et romaine surtout, mais aussi nordique, égyptienne, hindoue, japonaise, aztèque, maya, mésopotamienne, celte et arthurienne.
- **Maths** et **Sciences** : 95 et 98 questions de plus, sur d'autres sujets que le calcul (formes et solides, logique, binaire, statistiques, probabilités, histoire des maths, grands problèmes ; inventions, informatique, Terre et climat, espace, physique moderne, génétique).
- Chaque réponse est vérifiée automatiquement dans l'article Wikipédia cité (`npm run verifier`). Les questions n'ont pas encore été relues par un humain.
- Les joueurs qui avaient coché tous les thèmes retrouvent les trois nouveaux cochés ; les autres gardent leur sélection.

## Questions du jour

- Nouveau thème **📰 Actualité** : chaque matin, 50 nouvelles questions, 10 par niveau, publiées automatiquement.
- Niveaux 1 à 3 : culture de leur âge liée au moment (saisons, fêtes, films et sport pour enfants). Niveaux 4 et 5 : faits d'actualité des derniers jours. Aucun sujet violent ou angoissant.
- Chaque question est datée, sourcée dans Wikipédia et vérifiée automatiquement avant publication. Les questions des 30 derniers jours sortent en priorité.
- Règles suivies par la tâche quotidienne : [docs/questions-du-jour.md](docs/questions-du-jour.md).

## Améliorations du jour

- Chaque jour, une tâche programmée relit le code, corrige un défaut ou allège l'appli, met les tests à jour et ouvre une pull request à relire. Elle ne publie rien elle-même. Consigne suivie : [docs/amelioration-du-jour.md](docs/amelioration-du-jour.md).
- Chaque pull request est vérifiée automatiquement (lint, tests, build, sécurité du site) par `.github/workflows/verification.yml`.
- **Un fichier de questions par thème** dans la version publiée (`codeSplitting` dans `vite.config.ts`) : après une publication, un joueur ne retélécharge que les thèmes modifiés.

## Confort de jeu

- **Passer l'appareil** : à plusieurs sur un même téléphone, un écran « C'est au tour de Léa ! » s'affiche avant chaque question. La question et le chrono ne démarrent qu'au « Je suis prêt », et le joueur suivant ne voit pas la correction du précédent.
- **Quitter** : une fois la partie commencée, « ✕ Quitter » demande confirmation (aussi en partie à distance).
- **Sons et vibrations** : bonne réponse, erreur, dernières secondes du chrono, fanfare de fin. Sons fabriqués par le navigateur (Web Audio), aucun fichier ni service externe. Bouton 🔔 / 🔕 pendant la partie, choix gardé sur l'appareil.
- **Animations** : la bonne réponse rebondit, la mauvaise tremble, confettis pour une victoire (ou au moins la moitié de bonnes réponses en solo). Coupées si l'appareil demande moins d'animations (`prefers-reduced-motion`).
- **Chrono et avancement en barres** : la barre du chrono se vide (lisible sans savoir lire les nombres), une barre montre l'avancement de la partie.
- **Revoir ses erreurs** en fin de partie : chaque question ratée avec la bonne réponse, l'explication et la source.
- **Rejouer en un geste** : l'accueil propose « Rejouer avec… », avec les mêmes joueurs et réglages (`quiz.groupes`, effacé par « Tout effacer »).
- **Démarrage court** : un prénom et un âge suffisent pour jouer. Les réglages sont facultatifs.
- **Thèmes visibles** : l'écran des joueurs affiche les thèmes choisis juste au-dessus de « C'est parti ! », avant même d'écrire un prénom ; les toucher ouvre « Thèmes et réglages ».
- **Aperçu des liens** : un lien du jeu, d'un défi ou d'une partie envoyé sur WhatsApp s'affiche avec une image (`public/apercu-lien.png`), un titre et une description (balises `og:` de `index.html`). L'aperçu est le même pour tous les liens : ce qui suit le `#` n'est jamais transmis au site.
- **Réglages gardés** : thèmes, nombre de manches et options sont repris à la partie suivante (`quiz.reglages`, effacé par « Tout effacer »).

## Sécurité et vie privée

- **Code parental** (« 🔒 Parents ») : un code de 4 à 8 chiffres protège l'espace parents, l'éditeur de questions, la suppression d'un joueur et de son historique. Seule une empreinte PBKDF2 salée est gardée ; après 5 erreurs, attente de 30 s, puis de plus en plus longue. C'est une barrière pour les enfants : vider les données du navigateur l'efface aussi.
- **Sauvegarde** : l'espace parents télécharge toutes les données (profils, historique, records, badges, questions perso) dans un fichier JSON, et les restaure. Le fichier est vérifié champ par champ ; un fichier abîmé ou trafiqué est refusé sans rien changer. « Tout effacer » remet l'appareil à zéro.
- **Jeu à distance** : code de 6 lettres tiré avec `crypto.getRandomValues` (≈ 190 millions de codes) ; l'hôte accepte ou refuse chaque joueur, et peut en retirer un ; un joueur accepté reçoit un jeton secret qui seul permet de reprendre sa place après une coupure. Chaque message reçu d'un autre téléphone est vérifié (`src/enligne/messages.ts`) ; un téléphone qui envoie trop de messages, ou des messages mal formés, est déconnecté.
- **Pseudos** : caractères invisibles et d'inversion retirés, insultes françaises et anglaises bloquées, même écrites avec des chiffres (`src/securite/pseudo.ts`).
- **Défi par lien** : signé (HMAC-SHA256). Un lien modifié à la main garde ses questions mais perd ses scores. La clé est dans le code de l'appli, faute de serveur : cela empêche la triche facile, pas un tricheur qui lirait le code source.
- **Site** : politique de sécurité du contenu (CSP) en balise `<meta>` (GitHub Pages ne permet pas d'en-têtes), ajoutée au build : seuls les scripts du site s'exécutent et la page ne se connecte qu'à PeerJS. `Referrer-Policy: no-referrer`. PeerJS est inclus dans le bundle (pas de CDN) : son intégrité est garantie par `package-lock.json` et vérifiée en CI par `npm audit signatures`. `scripts/verifier-build.mjs` bloque le déploiement si la CSP manque, si une ressource externe ou un pisteur apparaît.
- **Confidentialité** : page en français, accessible depuis l'accueil et l'espace parents.

## Statistiques : combien de personnes jouent

Le jeu peut compter les visiteurs et les parties lancées, sans cookie et sans garder d'adresse IP, avec [GoatCounter](https://www.goatcounter.com) (libre, gratuit pour un site non commercial, sans publicité).

- **Ce qui est compté** : l'ouverture du jeu (page `/`, une fois par personne sur ~8 h), et chaque partie lancée, en *événement* compté à chaque fois : `partie/famille`, `partie/solo`, `partie/survie`, `partie/revision`, `partie/defi`, `partie/distance-hote`, `partie/distance-invite`.
- **Affiché sur l'accueil** : « 🎲 N quiz joués · 👀 N visiteurs », lus dans les compteurs publics de GoatCounter (`/counter/….json`, au plus ~10 min de retard : le cache de 4 h de GoatCounter est contourné en changeant la période demandée, voir `periode` dans `src/stats.ts`). Il faut cocher *Allow adding visitor counts on your website* dans les réglages GoatCounter (déjà fait pour `quiz-a-tout-age`). Si les compteurs ne répondent pas, la ligne ne s'affiche pas.
- **Personnes différentes** : GoatCounter reconnaît un visiteur par son adresse IP et son navigateur, gardés seulement en mémoire 8 heures ([détails](https://www.goatcounter.com/help/sessions)). Le tableau de bord montre donc des *visiteurs* (personnes différentes sur ~8 h) et pas seulement des pages vues. Une même personne qui revient le lendemain compte à nouveau : c'est le prix de ne rien garder sur elle.
- **Vie privée (RGPD)** : aucune adresse IP ni identifiant enregistré, aucun cookie, rien de stocké sur l'appareil, pas de suivi d'un site à l'autre ; GoatCounter estime qu'un bandeau de consentement [n'est pas nécessaire](https://www.goatcounter.com/help/gdpr). Rien n'est envoyé si le navigateur refuse le suivi avec Global Privacy Control ; Do Not Track, abandonné par les navigateurs, n'est plus pris en compte (sinon de nombreux joueurs n'étaient jamais comptés). La page Confidentialité l'explique aux parents dès que les statistiques sont actives.
- **Pas de script externe** : l'appli envoie elle-même la requête de comptage (`src/stats.ts`) ; la CSP n'autorise que `https://<code>.goatcounter.com` en connexion, et seulement si le compteur est configuré.

Mise en route :

1. Créer un compte sur [goatcounter.com](https://www.goatcounter.com/signup) en choisissant un code, par exemple `quiz-a-tout-age` (le tableau de bord sera sur `https://quiz-a-tout-age.goatcounter.com`).
2. Conseillé, dans *Settings › Data collection* : décocher ce qui ne sert pas pour compter les joueurs (référent, région…) : moins de données collectées.
3. Dans GitHub › *Settings › Secrets and variables › Actions › Variables*, créer la variable `VITE_GOATCOUNTER` avec ce code.
4. Relancer le déploiement (*Actions › Déploiement GitHub Pages › Run workflow*).

Sans la variable, rien n'est envoyé et la page Confidentialité dit toujours qu'il n'y a aucune mesure d'audience.

## Nouveautés : jouer à distance

- **Partie à distance** (« 📱 Jouer à distance ») : chacun joue sur son téléphone, où qu'il soit. Un joueur crée la partie et envoie le lien ou le code à 6 lettres, puis accepte chaque joueur ; à chaque manche, tout le monde répond en même temps à une question de son niveau, et les joueurs du même niveau ont la même question (mêmes choix, dans le même ordre). Un joueur dont la connexion coupe peut revenir (en rouvrant le lien) et garde ses points.
- **Défi par lien** (« ⚔️ Défier un proche », en fin de partie solo) : envoie la même série de 10 questions avec ton score. Celui qui relève le défi joue les mêmes questions, voit le classement et peut renvoyer le lien avec son score à son tour.

Le défi tient entièrement dans le lien : aucun serveur. Le lien est court (`#d=…`, une centaine de caractères) car chaque question y est réduite à une empreinte de 3 octets ; les anciens liens (`#defi=…`) marchent toujours.

**Résultat du défi** : si Supabase est configuré, celui qui a envoyé le lien voit sur l'accueil, à l'ouverture du jeu, l'avatar, le score et, s'il est envoyé, le prénom de ceux qui l'ont terminé (`src/retours.ts`). Mise en route : *SQL Editor › New query*, coller `supabase/defis.sql`, puis *Run*. À relancer après chaque modification de ce fichier. Le prénom est envoyé à partir de 16 ans (ou au niveau 5 sans âge indiqué) ; avant 16 ans, seulement si un parent l'accepte dans *🔒 Parents › Prénom dans les défis*, ce qui demande un code parental. Le service garde ces résultats 7 jours ; seul l'appareil qui a envoyé le lien a le jeton pour les lire (`quiz.defis`). Un tricheur peut envoyer un faux score. Sans ce script, le défi marche, mais sans retour.
 La partie à distance relie les téléphones directement (WebRTC, bibliothèque [PeerJS](https://peerjs.com/)) ; le serveur public et gratuit de PeerJS sert seulement à se trouver grâce au code, sans compte ni réglage. Pour utiliser un autre serveur PeerJS, définir `VITE_PEER_HOST`, `VITE_PEER_PORT`, `VITE_PEER_PATH` et `VITE_PEER_SECURE` au moment du build.

### Relais TURN (indispensable entre deux réseaux différents)

Deux appareils sur des réseaux différents (deux maisons, 4G, réseau d'entreprise ou d'école) ne peuvent souvent pas se relier directement : il faut alors un **relais TURN**. Celui que PeerJS fournissait par défaut a été arrêté en 2024, d'où des parties à distance qui restaient bloquées sur « Connexion en cours… ». L'appli utilise maintenant le relais défini au build :

1. Créer un compte gratuit sur [Metered](https://www.metered.ca/tools/openrelay/) (20 Go de relais par mois, largement assez : une partie échange quelques kilo-octets).
2. Dans le tableau de bord Metered, créer des identifiants TURN, puis dans GitHub › *Settings › Secrets and variables › Actions* :
   - variable `VITE_TURN_URLS` : `turn:global.relay.metered.ca:80,turn:global.relay.metered.ca:80?transport=tcp,turn:global.relay.metered.ca:443,turns:global.relay.metered.ca:443?transport=tcp` ;
   - secrets `VITE_TURN_USERNAME` et `VITE_TURN_CREDENTIAL` : l'identifiant et le mot de passe donnés par Metered.
3. Relancer le déploiement (*Actions › Déploiement GitHub Pages › Run workflow*).

Variante : secret `VITE_TURN_CREDENTIALS_URL` = `https://<app>.metered.live/api/v1/turn/credentials?apiKey=<clé>` ; l'appli y demande les identifiants au lancement (adresse ajoutée automatiquement à la CSP). Tout autre service TURN, ou un serveur coturn à soi, marche de la même façon.

Ces identifiants finissent dans le code de la page (c'est inévitable sans serveur) : n'importe qui pourrait utiliser le quota. Metered permet de plafonner l'usage. Sans relais configuré, le jeu à distance marche toujours sur un même wifi, et un message clair s'affiche quand les deux appareils n'arrivent pas à se relier.

## Nouveau pack de questions

- 600 questions de plus : 1 596 en tout, soit environ 53 par thème et par niveau (20 nouvelles dans chacune des 30 cases thème × niveau).
- 1 195 réponses sont désormais vérifiées automatiquement dans l'article Wikipédia cité (413 des 600 nouvelles) ; les autres sont des calculs, des règles de langue ou des évidences.
- Aucun doublon avec la banque existante (même texte, ou même question avec la même réponse). Les questions n'ont pas encore été relues par un humain.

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
NODE_USE_ENV_PROXY=1 npm run verifier -- --nouvelles   # seulement les questions ajoutées ou modifiées depuis le dernier commit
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
- `src/screens/` : écrans Accueil, Joueurs, Réglages, Jeu, Fin, Défi, JeuEnLigne.
- `src/ui/QuestionCarte.tsx` : une question, ses réponses et la correction (partagée par tous les modes).
- `src/defi.ts` : défi encodé dans le lien. `src/enligne/salon.ts` : règles de la partie à distance (testées) ; `src/enligne/reseau.ts` : liaison PeerJS.
- `src/storage.ts` : joueurs et records mémorisés dans le navigateur.

## Choix par défaut pris pour le MVP

- Nom provisoire « Quiz à tout âge » (« Incollables » est une marque déposée).
- Usage privé, sans compte ni serveur : rien ne quitte l'appareil, sauf en partie à distance (prénom, avatar, niveau et réponses envoyés aux autres joueurs de la partie), dans un lien de défi (prénoms et scores), pour le résultat d'un défi (avatar, score, et prénom dès 16 ans ou avec l'accord d'un parent) et pour le classement (nom ou pseudo, avatar, niveau et bonnes réponses).
- Questions rédigées par Claude et vérifiées dans Wikipédia ; une relecture humaine reste conseillée rédigées par Claude, à relire ; objectif 1 500.
- Pas de dépôt GitHub créé : le code est livré dans ce dossier.
