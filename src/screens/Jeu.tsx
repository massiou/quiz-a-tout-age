import { useEffect, useState } from 'react'
import { Bouton, Ecran } from '../ui/Bouton'
import { NIVEAUX, theme } from '../themes'
import { dureeChrono, scores } from '../game'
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
  const [choix, setChoix] = useState<number | null>(null) // -1 = temps écoulé
  const [reponses, setReponses] = useState<Reponse[]>([])

  const manche = manches[m]
  const tour = manche.tours[t]
  const joueur = joueurs.find((j) => j.id === tour.joueurId)!
  const th = theme(tour.question.theme)
  const duree = dureeChrono(joueur.niveau, reglages.chrono)
  const [reste, setReste] = useState(duree)
  const repondu = choix !== null

  // Relance le chrono à chaque nouvelle question.
  useEffect(() => { setReste(duree) }, [m, t, duree])
  useEffect(() => {
    if (reste === null || repondu) return
    if (reste <= 0) {
      repondre(-1)
      return
    }
    const id = setTimeout(() => setReste((r) => (r === null ? r : r - 1)), 1000)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reste, repondu])

  function repondre(i: number) {
    if (repondu) return
    setChoix(i)
    setReponses((rs) => [...rs, { joueurId: joueur.id, questionId: tour.question.id, theme: tour.question.theme, correcte: i === tour.bonne }])
  }

  const dernierTour = t === manche.tours.length - 1
  const derniereManche = m === manches.length - 1
  function suivant() {
    if (!dernierTour) setT(t + 1)
    else if (!derniereManche) {
      setM(m + 1)
      setT(0)
    } else return onFin(reponses)
    setChoix(null)
  }

  const solo = reglages.mode === 'solo'
  const libelleSuivant = dernierTour && derniereManche ? 'Voir les résultats 🏆' : solo || dernierTour ? 'Question suivante' : 'Joueur suivant'
  const prochain = !dernierTour ? joueurs.find((j) => j.id === manche.tours[t + 1].joueurId) : null
  const correct = choix === tour.bonne

  return (
    <Ecran>
      <header className="flex items-center justify-between gap-2 text-sm font-bold text-indigo-900/60">
        <button onClick={onQuitter} className="rounded-full bg-white px-3 py-2 shadow">✕ Quitter</button>
        <span>{solo ? `Question ${m + 1}/${manches.length}` : `Manche ${m + 1}/${manches.length}`}</span>
      </header>

      <div className={`${th.bg} rounded-3xl p-5 text-white shadow-lg`}>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-bold uppercase tracking-wide opacity-90">{th.emoji} {th.nom}</span>
          {reste !== null && !repondu && (
            <span className={`grid h-12 w-12 place-items-center rounded-full bg-white text-xl font-black ${reste <= 5 ? 'animate-pulse text-red-600' : th.text}`}>{reste}</span>
          )}
        </div>
        {!solo && (
          <p className="mt-3 text-2xl font-black">
            À toi, {joueur.avatar} {joueur.nom} !
          </p>
        )}
        <p className="mt-1 text-xs opacity-80">Niveau {joueur.niveau} · {NIVEAUX[joueur.niveau - 1].nom}</p>
      </div>

      <h2 className="text-2xl font-extrabold leading-snug sm:text-3xl">{tour.question.question}</h2>

      <div className={`grid gap-3 ${tour.choix.length === 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
        {tour.choix.map((c, i) => {
          let style = 'bg-white shadow-[0_5px_0_#c7d2fe] active:translate-y-1'
          if (repondu) {
            if (i === tour.bonne) style = 'bg-green-500 text-white shadow-[0_5px_0_#15803d]'
            else if (i === choix) style = 'bg-red-500 text-white shadow-[0_5px_0_#b91c1c]'
            else style = 'bg-white opacity-50'
          }
          return (
            <button key={i} disabled={repondu} onClick={() => repondre(i)} className={`min-h-16 rounded-2xl px-4 py-4 text-xl font-bold transition ${style}`}>
              {c}
            </button>
          )
        })}
      </div>

      {repondu && (
        <section className="flex flex-col gap-4">
          <div className={`rounded-2xl p-4 ${correct ? 'bg-green-100' : 'bg-red-100'}`}>
            <p className="text-2xl font-black">{correct ? '🎉 Bravo !' : choix === -1 ? '⏰ Temps écoulé !' : '😅 Raté !'}</p>
            {!correct && (
              <p className="mt-1 font-bold">La bonne réponse : {tour.choix[tour.bonne]}</p>
            )}
            <p className="mt-2">{tour.question.explication}</p>
          </div>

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
