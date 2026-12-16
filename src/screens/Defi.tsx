import { useState } from 'react'
import { Bouton, Ecran } from '../ui/Bouton'
import { NIVEAUX } from '../themes'
import { classementDefi, lienDefi, partagerLien, texteDefi, type Defi, type ScoreDefi } from '../defi'

const MEDAILLES = ['🥇', '🥈', '🥉']

/** Bouton qui envoie un lien de défi (menu de partage du téléphone, ou copie). */
export function BoutonPartageDefi({ defi, texte, children, variante = 'principal' }: {
  defi: Defi
  texte: string
  children: React.ReactNode
  variante?: 'principal' | 'secondaire'
}) {
  const [message, setMessage] = useState<string | null>(null)
  return (
    <div className="flex flex-col gap-2">
      <Bouton
        variante={variante}
        onClick={async () => {
          const url = lienDefi(defi)
          const r = await partagerLien(url, texte)
          setMessage(r === 'copie' ? 'Lien copié ! Colle-le dans un message.' : r === 'echec' ? url : null)
        }}
      >
        {children}
      </Bouton>
      {message && <p className="break-all text-center text-sm font-bold text-indigo-700">{message}</p>}
    </div>
  )
}

function Classement({ scores, moi }: { scores: ScoreDefi[]; moi?: string }) {
  const tri = classementDefi(scores)
  return (
    <ul className="flex flex-col gap-2">
      {tri.map((s, i) => {
        const rang = tri.findIndex((x) => x.points === s.points)
        return (
          <li key={`${s.nom}-${i}`} className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow ${s.nom === moi ? 'ring-4 ring-indigo-300' : ''}`}>
            <span className="w-8 text-2xl">{MEDAILLES[rang] ?? `${rang + 1}.`}</span>
            <span className="text-3xl">{s.avatar}</span>
            <span className="flex-1 text-xl font-bold">{s.nom}</span>
            <span className="text-2xl font-black">{s.points}<span className="text-base font-bold text-indigo-900/50">/{s.total}</span></span>
          </li>
        )
      })}
    </ul>
  )
}

/** Écran d'arrivée quand on ouvre un lien de défi. */
export function DefiIntro({ defi, jouables, onRelever, onAccueil }: {
  defi: Defi
  /** Nombre de questions du défi trouvées sur cet appareil. */
  jouables: number
  onRelever: () => void
  onAccueil: () => void
}) {
  const auteur = defi.scores[0]
  const n = NIVEAUX[defi.niveau - 1]
  return (
    <Ecran titre="Un défi pour toi !" retour={onAccueil}>
      <div className="rounded-3xl bg-white p-6 text-center shadow">
        <p className="text-6xl">{auteur?.avatar ?? '🏆'}</p>
        <p className="mt-2 text-2xl font-black">{auteur ? `${auteur.nom} te défie !` : 'Relève le défi !'}</p>
        <p className="mt-2 text-indigo-900/70">
          {jouables} questions de niveau {defi.niveau} ({n.nom}, {n.ages}). Tout le monde a les mêmes questions : fais mieux que les autres !
        </p>
      </div>
      {defi.scoresRetires && (
        <p className="rounded-2xl bg-orange-100 p-4 text-sm font-bold">
          Les scores de ce lien ont été modifiés ou viennent d'une ancienne version : ils ne sont pas affichés. Les questions restent les mêmes.
        </p>
      )}
      {defi.scores.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">Scores à battre</h2>
          <Classement scores={defi.scores} />
        </section>
      )}
      <div className="mt-auto flex flex-col gap-3">
        {jouables > 0 ? (
          <Bouton onClick={onRelever}>💪 Relever le défi</Bouton>
        ) : (
          <p className="rounded-2xl bg-red-100 p-4 font-bold">Les questions de ce défi ne sont pas disponibles sur cet appareil. Mets l'application à jour et réessaie.</p>
        )}
        <Bouton variante="secondaire" onClick={onAccueil}>Accueil</Bouton>
      </div>
    </Ecran>
  )
}

/** Résultat d'un défi : classement avec tous ceux qui l'ont joué, et partage du score. */
export function DefiResultat({ defi, moi, onAccueil }: {
  defi: Defi
  moi: ScoreDefi
  onAccueil: () => void
}) {
  const tri = classementDefi(defi.scores)
  const autres = defi.scores.filter((s) => s.nom !== moi.nom)
  const meilleurAutre = Math.max(...autres.map((s) => s.points), -1)
  const message = autres.length === 0 ? null : moi.points > meilleurAutre ? '🏆 Tu es en tête !' : moi.points === meilleurAutre ? '🤝 Égalité avec le meilleur !' : `Rang ${tri.findIndex((s) => s.points === moi.points) + 1} sur ${tri.length}`
  return (
    <Ecran titre="Résultat du défi">
      <div className="rounded-3xl bg-white p-6 text-center shadow">
        <p className="text-6xl">{moi.avatar}</p>
        <p className="mt-2 text-5xl font-black">{moi.points}/{moi.total}</p>
        {message && <p className="mt-2 text-xl font-bold text-indigo-700">{message}</p>}
      </div>
      <Classement scores={defi.scores} moi={moi.nom} />
      <div className="mt-auto flex flex-col gap-3">
        <BoutonPartageDefi defi={defi} texte={texteDefi(moi, defi.niveau)}>📤 Envoyer mon score</BoutonPartageDefi>
        <Bouton variante="secondaire" onClick={onAccueil}>Accueil</Bouton>
      </div>
    </Ecran>
  )
}
