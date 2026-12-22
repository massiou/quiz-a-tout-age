import { useState } from 'react'
import { Bouton, Ecran } from '../ui/Bouton'
import { QuestionCarte } from '../ui/QuestionCarte'
import { scores } from '../game'
import { NIVEAUX } from '../themes'
import { jouer } from '../effets'
import { Avatar } from '../ui/Avatar'
import { BoutonSon } from '../ui/BoutonSon'
import { BoutonQuitter } from '../ui/Quitter'
import { useToucheSuivant } from '../ui/clavier'
import type { Joueur, Reglages, Reponse, ThemeId, Tour } from '../types'

export interface Manche { manche: number; theme: ThemeId; tours: Tour[] }

export function Jeu({ manches, joueurs, reglages, messageQuitter, onReponse, onFin, onQuitter }: {
  manches: Manche[]
  joueurs: Joueur[]
  reglages: Reglages
  messageQuitter?: string
  /** Appelé à chaque réponse, pour enregistrer ce qui doit survivre à une partie quittée. */
  onReponse: (reponse: Reponse) => void
  onFin: (reponses: Reponse[]) => void
  onQuitter: () => void
}) {
  const [m, setM] = useState(0)
  const [t, setT] = useState(0)
  const [repondu, setRepondu] = useState(false)
  const [reponses, setReponses] = useState<Reponse[]>([])
  /** À plusieurs sur un appareil : le joueur dont c'est le tour a pris l'appareil et touché « Je suis prêt ». */
  const [pret, setPret] = useState(false)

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
    setPret(false)
  }

  useToucheSuivant(repondu, suivant)

  const solo = reglages.mode === 'solo'
  const libelleSuivant = dernierTour && derniereManche ? 'Voir les résultats 🏆' : solo || dernierTour ? 'Question suivante' : 'Joueur suivant'
  const prochain = !dernierTour ? joueurs.find((j) => j.id === manche.tours[t + 1].joueurId) : null
  const passerAppareil = joueurs.length > 1 && !pret
  // Avancement : questions déjà posées sur toute la partie.
  const totalTours = manches.reduce((n, x) => n + x.tours.length, 0)
  const faits = manches.slice(0, m).reduce((n, x) => n + x.tours.length, 0) + t + (repondu ? 1 : 0)

  return (
    <Ecran large>
      <header className="flex items-center justify-between gap-2 text-sm font-bold text-indigo-900/60">
        <BoutonQuitter onQuitter={onQuitter} aConfirmer={reponses.length > 0} message={messageQuitter} />
        <span>{solo ? `Question ${m + 1}/${manches.length}` : `Manche ${m + 1}/${manches.length}`}</span>
        <BoutonSon />
      </header>
      <div
        role="progressbar"
        aria-label="Avancement de la partie"
        aria-valuemin={0}
        aria-valuemax={totalTours}
        aria-valuenow={faits}
        className="-mt-2 h-2 overflow-hidden rounded-full bg-indigo-100"
      >
        <div className="h-full rounded-full bg-indigo-500 transition-[width] duration-500" style={{ width: `${(faits / Math.max(1, totalTours)) * 100}%` }} />
      </div>

      {passerAppareil ? (
        <section className="apparition flex flex-1 flex-col items-center justify-center gap-6 rounded-3xl bg-white p-8 text-center shadow">
          <p className="text-lg font-bold text-indigo-900/60">{t === 0 ? `Manche ${m + 1}` : 'Au suivant !'}</p>
          <Avatar joueur={joueur} taille="lg" />
          <h2 className="text-3xl font-black">C'est au tour de {joueur.nom} !</h2>
          <p className="text-indigo-900/70">
            Niveau {joueur.niveau} · {NIVEAUX[joueur.niveau - 1].nom}
            <br />
            Prends l'appareil, puis touche le bouton quand tu es prêt.
          </p>
          <Bouton autoFocus className="w-full max-w-xs" onClick={() => { jouer('pret'); setPret(true) }}>Je suis prêt 👍</Bouton>
        </section>
      ) : (
      <QuestionCarte
        key={`${m}-${t}`}
        tour={tour}
        joueur={joueur}
        reglages={reglages}
        afficherNom={!solo}
        onReponse={(r) => {
          setReponses((rs) => [...rs, r])
          setRepondu(true)
          onReponse(r)
        }}
      />
      )}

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

          <Bouton onClick={suivant} className="lg:self-center lg:w-full lg:max-w-md">
            {libelleSuivant}
            <span className="hidden text-base font-normal opacity-80 pointer-fine:inline"> (Entrée)</span>
            {prochain && <span className="block text-sm font-normal opacity-80">Passe l'appareil à {prochain.avatar} {prochain.nom}</span>}
          </Bouton>
        </section>
      )}
    </Ecran>
  )
}
