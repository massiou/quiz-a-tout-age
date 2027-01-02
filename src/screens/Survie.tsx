import { useState } from 'react'
import { bilanSurvie, enregistrerSurvie, PALIER, resultatSurvie, tourSurvie, VIES } from '../survie'
import { chargerMemoires, chargerProgression, retenirQuestions, sauverProgression } from '../storage'
import type { Joueur, Question, Reponse } from '../types'
import { Bouton, Ecran } from '../ui/Bouton'
import { BoutonQuitter } from '../ui/Quitter'
import { BoutonSon } from '../ui/BoutonSon'
import { Confettis } from '../ui/Confettis'
import { QuestionCarte } from '../ui/QuestionCarte'
import { useToucheSuivant } from '../ui/clavier'
import { GainsJoueur } from './Collection'

export function Survie({ joueur, banque, lectureAuto, onFin, onAccueil, onRejouer }: {
  joueur: Joueur
  banque: Question[]
  lectureAuto: boolean
  /** Dernière vie perdue : toutes les réponses de la partie. */
  onFin: (reponses: Reponse[]) => void
  onAccueil: () => void
  onRejouer: () => void
}) {
  const [memoire] = useState(() => chargerMemoires([joueur.id])[joueur.id])
  const [debut] = useState(() => chargerProgression(joueur.id))
  const record = debut.survie?.record ?? 0
  const [tour, setTour] = useState(() => tourSurvie(banque, joueur, [], memoire))
  const [reponses, setReponses] = useState<Reponse[]>([])
  const [repondu, setRepondu] = useState(false)
  const [fin, setFin] = useState<ReturnType<typeof resultatSurvie> | null>(null)
  const { vies, score, niveau } = bilanSurvie(joueur.niveau, reponses)

  function repondre(r: Reponse) {
    const suite = [...reponses, r]
    setReponses(suite)
    setRepondu(true)
    const progression = enregistrerSurvie(chargerProgression(joueur.id), joueur, suite, new Date())
    sauverProgression(joueur.id, progression)
    retenirQuestions({ [joueur.id]: [r.questionId] })
    if (!bilanSurvie(joueur.niveau, suite).vies) {
      setFin(resultatSurvie(debut, progression))
      onFin(suite)
    }
  }

  function suivant() {
    if (!fin) setTour(tourSurvie(banque, joueur, reponses, memoire))
    setRepondu(false)
  }
  useToucheSuivant(repondu, suivant)

  if (!tour) return (
    <Ecran titre="Mode Survie" retour={onAccueil}>
      <p>Aucune question disponible à ce niveau. Choisis un autre niveau pour jouer.</p>
    </Ecran>
  )

  if (fin && !repondu) return (
    <Ecran titre="Bilan de survie">
      {fin.recordBattu && <Confettis />}
      <section className="rounded-3xl bg-white p-6 text-center shadow">
        <h2 className="text-xl font-bold">{joueur.avatar} {joueur.nom}</h2>
        <p className="my-3 text-5xl font-black">{score} point{score !== 1 ? 's' : ''}</p>
        <p>{reponses.length} questions · Niveau atteint {tour.question.niveau}</p>
        <p className="mt-3 font-bold text-indigo-700">{fin.recordBattu ? '🏆 Nouveau record !' : `🏆 Record personnel : ${record}`}</p>
        <GainsJoueur gains={fin.gains} />
      </section>
      <Bouton onClick={onRejouer}>❤️ Rejouer</Bouton>
      <Bouton variante="secondaire" onClick={onAccueil}>Accueil</Bouton>
    </Ecran>
  )

  return (
    <Ecran large>
      <header className="flex items-center justify-between gap-2">
        {fin ? <button className="font-bold" onClick={onAccueil}>Accueil</button> :
          <BoutonQuitter onQuitter={onAccueil} aConfirmer={reponses.length > 0}
            message={score > record ? `Ton record de ${score} point${score > 1 ? 's' : ''} est déjà enregistré.` : 'La partie s’arrêtera ici. Ton record ne change pas.'} />}
        <strong>Survie · Q{reponses.length + Number(!repondu)}</strong>
        <BoutonSon />
      </header>
      <section aria-live="polite" className="rounded-2xl bg-indigo-950 px-4 py-3 text-white">
        <div className="flex items-center justify-between gap-2 font-bold">
          <span role="img" aria-label={`${vies} vies restantes`}>{'❤️'.repeat(vies)}{'🤍'.repeat(VIES - vies)}</span>
          <span>{score} pt{score !== 1 ? 's' : ''}</span>
          <span>🏆 {Math.max(record, score)}</span>
        </div>
        <p className="mt-2 text-sm text-indigo-100">
          {fin ? 'Plus de vies · Partie terminée' : niveau === 5 ? 'Niveau maximum' :
            `Prochain niveau à ${score + PALIER - score % PALIER} points`}
        </p>
      </section>
      <QuestionCarte key={reponses.length - Number(repondu)} tour={tour} joueur={joueur}
        reglages={{ chrono: false, bonusRapidite: false, lectureAuto }} afficherNom={false} onReponse={repondre} />
      {repondu && <Bouton onClick={suivant}>{fin ? 'Voir les résultats 🏆' : 'Question suivante'}</Bouton>}
    </Ecran>
  )
}
