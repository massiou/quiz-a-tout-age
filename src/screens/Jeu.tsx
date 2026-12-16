import { useState } from 'react'
import { Bouton, Ecran } from '../ui/Bouton'
import { QuestionCarte } from '../ui/QuestionCarte'
import { scores } from '../game'
import type { Joueur, Reglages, Reponse, ThemeId, Tour } from '../types'

export interface Manche { manche: number; theme: ThemeId; tours: Tour[] }

export function Jeu({ manches, joueurs, reglages, onFin, onQuitter }: {
  manches: Manche[]
  joueurs: Joueur[]
  reglages: Reglages
  onFin: (reponses: Reponse[]) => void
  onQuitter: () => void
}) {
  const [m, setM] = useState(0)
  const [t, setT] = useState(0)
  const [repondu, setRepondu] = useState(false)
  const [reponses, setReponses] = useState<Reponse[]>([])

  const manche = manches[m]
  const tour = manche.tours[t]
  const joueur = joueurs.find((j) => j.id === tour.joueurId)!

  const dernierTour = t === manche.tours.length - 1
  const derniereManche = m === manches.length - 1
  function suivant() {
    if (!dernierTour) setT(t + 1)
    else if (!derniereManche) {
      setM(m + 1)
      setT(0)
    } else return onFin(reponses)
    setRepondu(false)
  }

  const solo = reglages.mode === 'solo'
  const libelleSuivant = dernierTour && derniereManche ? 'Voir les résultats 🏆' : solo || dernierTour ? 'Question suivante' : 'Joueur suivant'
  const prochain = !dernierTour ? joueurs.find((j) => j.id === manche.tours[t + 1].joueurId) : null

  return (
    <Ecran>
      <header className="flex items-center justify-between gap-2 text-sm font-bold text-indigo-900/60">
        <button onClick={onQuitter} className="rounded-full bg-white px-3 py-2 shadow">✕ Quitter</button>
        <span>{solo ? `Question ${m + 1}/${manches.length}` : `Manche ${m + 1}/${manches.length}`}</span>
      </header>

      <QuestionCarte
        key={`${m}-${t}`}
        tour={tour}
        joueur={joueur}
        reglages={reglages}
        afficherNom={!solo}
        onReponse={(r) => {
          setReponses((rs) => [...rs, r])
          setRepondu(true)
        }}
      />

      {repondu && (
        <section className="flex flex-col gap-4">
          {!solo && (
            <ul className="flex flex-wrap gap-2">
              {scores(joueurs, reponses).map((s) => (
                <li key={s.joueur.id} className="rounded-full bg-white px-3 py-1 font-bold shadow">
                  {s.joueur.avatar} {s.joueur.nom} : {s.points}
                </li>
              ))}
            </ul>
          )}

          <Bouton onClick={suivant}>
            {libelleSuivant}
            {prochain && <span className="block text-sm font-normal opacity-80">Passe l'appareil à {prochain.avatar} {prochain.nom}</span>}
          </Bouton>
        </section>
      )}
    </Ecran>
  )
}
