import { useEffect, useRef, useState } from 'react'
import { Bouton, Ecran } from '../ui/Bouton'
import { NIVEAUX, theme } from '../themes'
import { BONUS_MS, dureeChrono, scores, verifierSaisie } from '../game'
import { libelleSource } from '../banque'
import { arreterLecture, lire, texteALire, voixDisponible } from '../voix'
import type { Joueur, Reglages, Reponse, ThemeId, Tour } from '../types'

export interface Manche { manche: number; theme: ThemeId; tours: Tour[] }

/** Choix fait par le joueur : index d'un bouton, texte tapé, ou temps écoulé. */
type Choix = { kind: 'bouton'; index: number } | { kind: 'saisie'; texte: string } | { kind: 'temps' }

export function Jeu({ manches, joueurs, reglages, onFin, onQuitter }: {
  manches: Manche[]
  joueurs: Joueur[]
  reglages: Reglages
  onFin: (reponses: Reponse[]) => void
  onQuitter: () => void
}) {
  const [m, setM] = useState(0)
  const [t, setT] = useState(0)
  const [choix, setChoix] = useState<Choix | null>(null)
  const [correct, setCorrect] = useState(false)
  const [bonus, setBonus] = useState(false)
  const [texte, setTexte] = useState('')
  const [reponses, setReponses] = useState<Reponse[]>([])
  const debut = useRef(Date.now())

  const manche = manches[m]
  const tour = manche.tours[t]
  const q = tour.question
  const joueur = joueurs.find((j) => j.id === tour.joueurId)!
  const th = theme(q.theme)
  const duree = dureeChrono(joueur.niveau, reglages.chrono)
  const [reste, setReste] = useState(duree)
  const repondu = choix !== null
  const lecture = texteALire(q.question, tour.choix)

  // Nouvelle question : chrono, minuterie du bonus, lecture automatique au niveau 1.
  useEffect(() => {
    setReste(duree)
    setTexte('')
    debut.current = Date.now()
    if (reglages.lectureAuto && joueur.niveau === 1) lire(lecture)
    return () => { arreterLecture() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m, t])

  useEffect(() => {
    if (reste === null || repondu) return
    if (reste <= 0) {
      repondre({ kind: 'temps' })
      return
    }
    const id = setTimeout(() => setReste((r) => (r === null ? r : r - 1)), 1000)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reste, repondu])

  function repondre(c: Choix) {
    if (repondu) return
    arreterLecture()
    let ok = false
    if (c.kind === 'bouton') ok = c.index === tour.bonne
    else if (c.kind === 'saisie' && q.type === 'saisie') ok = verifierSaisie(q, c.texte)
    const rapide = ok && reglages.bonusRapidite && Date.now() - debut.current < BONUS_MS
    setChoix(c)
    setCorrect(ok)
    setBonus(rapide)
    setReponses((rs) => [...rs, { joueurId: joueur.id, questionId: q.id, theme: q.theme, correcte: ok, bonus: rapide }])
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
  const source = libelleSource(q.source)
  const bonneReponse = q.type === 'saisie' ? q.reponse : tour.choix[tour.bonne]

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

      {q.image && (
        <div className="grid place-items-center rounded-3xl bg-white py-6 text-7xl leading-none tracking-widest shadow sm:text-8xl" role="img" aria-label="Illustration de la question">
          {q.image}
        </div>
      )}

      <div className="flex items-start gap-3">
        <h2 className="flex-1 text-2xl font-extrabold leading-snug sm:text-3xl">{q.question}</h2>
        {voixDisponible && (
          <button onClick={() => lire(lecture)} aria-label="Lire la question à voix haute" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-2xl shadow">
            🔊
          </button>
        )}
      </div>

      {q.type === 'saisie' ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (texte.trim()) repondre({ kind: 'saisie', texte })
          }}
        >
          <input
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            disabled={repondu}
            autoFocus
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
            placeholder="Ta réponse"
            aria-label="Ta réponse"
            className={`rounded-2xl border-4 bg-white px-4 py-4 text-2xl font-bold outline-none ${
              repondu ? (correct ? 'border-green-500' : 'border-red-500') : 'border-indigo-200 focus:border-indigo-500'
            }`}
          />
          {!repondu && <Bouton type="submit" disabled={!texte.trim()}>Valider</Bouton>}
        </form>
      ) : (
        <div className={`grid gap-3 ${tour.choix.length === 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
          {tour.choix.map((c, i) => {
            const choisi = choix?.kind === 'bouton' && choix.index === i
            let style = 'bg-white shadow-[0_5px_0_#c7d2fe] active:translate-y-1'
            if (repondu) {
              if (i === tour.bonne) style = 'bg-green-500 text-white shadow-[0_5px_0_#15803d]'
              else if (choisi) style = 'bg-red-500 text-white shadow-[0_5px_0_#b91c1c]'
              else style = 'bg-white opacity-50'
            }
            return (
              <button key={i} disabled={repondu} onClick={() => repondre({ kind: 'bouton', index: i })} className={`min-h-16 rounded-2xl px-4 py-4 text-xl font-bold ${style}`}>
                {c}
              </button>
            )
          })}
        </div>
      )}

      {repondu && (
        <section className="flex flex-col gap-4">
          <div className={`rounded-2xl p-4 ${correct ? 'bg-green-100' : 'bg-red-100'}`}>
            <p className="text-2xl font-black">
              {correct ? '🎉 Bravo !' : choix.kind === 'temps' ? '⏰ Temps écoulé !' : '😅 Raté !'}
              {bonus && <span className="ml-2 rounded-full bg-yellow-300 px-2 py-0.5 text-base">⚡ +1 rapidité</span>}
            </p>
            {!correct && <p className="mt-1 font-bold">La bonne réponse : {bonneReponse}</p>}
            <p className="mt-2">{q.explication}</p>
            {source?.url && (
              <p className="mt-2 text-xs text-indigo-900/60">
                Source : <a className="underline" href={source.url} target="_blank" rel="noreferrer">{source.texte}</a> (CC BY-SA)
              </p>
            )}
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
