import { Ecran } from '../ui/Bouton'
import { statistiquesActives } from '../stats'
import { AGE_MIN, classementActif } from '../classement'

function Bloc({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow">
      <h2 className="text-lg font-bold">{titre}</h2>
      {children}
    </section>
  )
}

/** Page confidentialité, en mots simples, pour les parents. */
export function Confidentialite({ onRetour }: { onRetour: () => void }) {
  return (
    <Ecran titre="Confidentialité" retour={onRetour}>
      <p className="rounded-2xl bg-green-100 p-4 font-bold">
        En bref : pas de compte, pas de publicité, pas de pisteur, pas de cookie. Les profils restent sur cet appareil.
      </p>

      <Bloc titre="Ce qui est gardé sur cet appareil">
        <ul className="list-disc pl-5">
          <li>Les joueurs : prénom ou pseudo, avatar, couleur, niveau, et l'âge s'il a été indiqué.</li>
          <li>L'historique des parties, les records, les badges et la carte de progression.</li>
          <li>Les questions ajoutées ou corrigées dans l'éditeur.</li>
          <li>Le code parental, s'il y en a un : seule une empreinte chiffrée est gardée, jamais le code lui-même.</li>
        </ul>
        <p>
          Tout est rangé dans le stockage de ce navigateur. Rien n'est envoyé à un serveur, ni au créateur du jeu, ni à personne d'autre
          {classementActif ? ', sauf ce qui sert au classement de la semaine et aux statistiques de jeu (voir plus bas).' : '.'}
          L'appli marche même sans Internet, une fois ouverte une première fois.
        </p>
      </Bloc>

      <Bloc titre="Jouer à distance">
        <p>
          Les téléphones des joueurs se relient directement entre eux. Chacun voit le pseudo, l'avatar, le niveau et les points des autres joueurs
          de la partie, et rien d'autre : ni l'âge, ni l'historique.
        </p>
        <p>
          Pour se trouver grâce au code de partie, les téléphones passent par le service gratuit PeerJS (peerjs.com). Ce service voit le code
          de la partie et l'adresse IP des téléphones, comme n'importe quel site. Si la liaison directe est impossible, les messages de jeu
          passent par un relais de PeerJS, chiffrés. Le serveur public de Google (STUN) aide aussi les téléphones à se trouver.
        </p>
        <p>L'hôte accepte chaque joueur avant qu'il entre, et les pseudos grossiers sont remplacés. Envoyez le code seulement à des proches.</p>
      </Bloc>

      <Bloc titre="Défi par lien">
        <p>
          Le lien de défi contient les questions, et le pseudo, l'avatar et le score de chaque joueur qui l'a relevé. Toute personne qui reçoit
          le lien les voit. {classementActif ? "S'y ajoute un numéro tiré au hasard, qui sert à renvoyer le résultat." : "Rien d'autre n'y est mis."}
        </p>
        {classementActif && (
          <p>
            Quand quelqu'un termine le défi, quel que soit son âge, son avatar et son score sont envoyés à Supabase, pour que la personne qui a
            envoyé le lien les voie en ouvrant le jeu. Son prénom (ou surnom) est envoyé aussi à partir de {AGE_MIN} ans (ou au niveau 5 si l'âge n'est
            pas indiqué). Avant {AGE_MIN} ans, il ne l'est que si un parent l'accepte dans Espace parents › Prénom dans les défis, accord
            qu'il peut retirer au même endroit. Jamais l'âge ni les questions. Seul l'appareil qui a envoyé le lien peut
            les lire, et ils sont effacés après 7 jours. Comme pour tout service en ligne, l'hébergeur voit l'adresse IP de l'appareil.
          </p>
        )}
      </Bloc>

      <Bloc titre="Hébergement">
        <p>
          Le site est hébergé par GitHub Pages. Comme tout hébergeur, GitHub peut garder des journaux techniques des visites (adresse IP, date)
          pour la sécurité de son service.{!statistiquesActives && " Le jeu n'y ajoute aucune mesure d'audience."}
        </p>
      </Bloc>

      {statistiquesActives && (
        <Bloc titre="Statistiques de fréquentation">
          <p>
            Pour savoir combien de personnes jouent, le jeu compte les visites et les parties lancées (en famille, seul, survie, révision, défi ou à distance)
            avec GoatCounter (goatcounter.com), un service de mesure d'audience sans publicité, conçu pour respecter la vie privée.
          </p>
          <ul className="list-disc pl-5">
            <li>Pas de cookie, rien n'est gardé sur l'appareil pour cela.</li>
            <li>
              L'adresse IP n'est jamais enregistrée : avec le type de navigateur, elle sert seulement à ne pas compter deux fois la même
              personne. Le service la garde pour cela en mémoire 8 heures au plus, puis l'oublie. Seuls des totaux sont gardés.
            </li>
            <li>Ne sont envoyés que la sorte de partie et la largeur de l'écran : jamais un prénom, un âge, un score ou un code de partie.</li>
            <li>
              Seuls deux totaux sont affichés sur l'accueil : le nombre de quiz joués et le nombre de visiteurs. Le reste sert uniquement au
              créateur du jeu ; rien n'est vendu ni croisé avec d'autres sites.
            </li>
            <li>Si le navigateur refuse le suivi avec « Global Privacy Control », rien n'est compté.</li>
          </ul>
        </Bloc>
      )}

      {classementActif && (
        <Bloc titre="Statistiques de jeu">
          <p>
            À la fin de chaque partie, pour chaque joueur quel que soit son âge, le jeu envoie le niveau, la sorte de partie (en famille,
            solo, survie, révision, défi, à distance) et, pour chaque thème, le nombre de questions et de bonnes réponses, le temps passé sur la partie, avec un numéro de profil tiré au
            hasard sur cet appareil, l'avatar et sa couleur. Jamais le prénom, l'âge, ni les questions elles-mêmes, et ce numéro n'a aucun
            lien avec le classement. Elles servent au créateur du jeu à voir quels niveaux et thèmes sont joués, lesquels sont trop durs,
            et combien de questions chaque profil a répondu. Gardées un an chez Supabase. Supprimer un joueur, ou Tout effacer dans
            l'espace parents, efface aussi son profil et ses parties chez Supabase.
          </p>
        </Bloc>
      )}

      {classementActif && (
        <Bloc titre="Classement de la semaine">
          <p>
            Le classement est réservé aux joueurs de 16 ans et plus (selon l'âge indiqué, ou le niveau 5 « 16 ans et + » si l'âge ne
            l'est pas). Ils y apparaissent dès leur première partie, sous leur nom (ou le pseudo choisi dans l'espace parents).
            Le classement est visible par tous les joueurs du site, niveau par niveau. Rien n'est envoyé pour les plus jeunes, à part les statistiques de jeu et les résultats de défi décrits ci-dessus.
          </p>
          <ul className="list-disc pl-5">
            <li>
              Sont envoyés : le nom ou le pseudo, l'avatar et sa couleur, et pour chaque partie le niveau et, pour chaque thème joué,
              le nombre de questions et de bonnes réponses. Jamais l'âge ni les questions elles-mêmes. Il n'y a ni compte, ni e-mail, ni mot de passe.
            </li>
            <li>
              Ces données sont gardées chez Supabase (supabase.com), un hébergeur de bases de données. Les parties sont effacées après
              8 semaines, et un joueur qui ne joue plus pendant un an est effacé.
            </li>
            <li>
              Espace parents › Classement : choisir un pseudo à la place du nom, ou Retirer, qui efface le joueur et tous ses scores
              et ne l'inscrit plus. Supprimer le joueur ou tout effacer le retire aussi.
            </li>
            <li>Comme pour tout service en ligne, l'hébergeur voit l'adresse IP de l'appareil quand il envoie un score.</li>
          </ul>
        </Bloc>
      )}

      <Bloc titre="Effacer ou garder les données">
        <ul className="list-disc pl-5">
          <li>Profils › Effacer l'historique d'un joueur.</li>
          <li>Espace parents › Tout effacer, pour supprimer toutes les données du jeu.</li>
          <li>Espace parents › Télécharger une sauvegarde, pour les garder ou les changer d'appareil.</li>
          <li>Vider les données du site dans les réglages du navigateur efface aussi tout.</li>
        </ul>
      </Bloc>

      <Bloc titre="Conseils pour les enfants">
        <ul className="list-disc pl-5">
          <li>Utiliser un prénom seul ou un surnom, jamais le nom de famille{classementActif ? ' : il est visible au classement' : ''}.</li>
          <li>Ne partager le code d'une partie qu'avec des personnes connues.</li>
          <li>Choisir un code parental pour éviter qu'un profil soit effacé par erreur.</li>
        </ul>
      </Bloc>
    </Ecran>
  )
}
