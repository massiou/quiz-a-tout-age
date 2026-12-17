import { useEffect, useRef, useState } from 'react'
import { Bouton } from './Bouton'
import { NIVEAUX, theme } from '../themes'
import { BONUS_MS, dureeChrono, verifierSaisie } from '../game'
import { libelleSource } from '../banque'
import { jouer } from '../effets'
import { arreterLecture, lire, texteALire, voixDisponible } from '../voix'
import type { Joueur, Reglages, Reponse, Tour } from '../types'

/** Choix fait par le joueur : index d'un bouton, texte tapé, ou temps écoulé. */
type Choix = { kind: 'bouton'; index: number } | { kind: 'saisie'; texte: string } | { kind: 'temps' }

/**
 * Une question posée à un joueur : chrono, réponses, puis correction et explication.
 * À monter avec une `key` différente pour chaque question.
 */
export function QuestionCarte({ tour, joueur, reglages, afficherNom, onReponse }: {
  tour: Tour
  joueur: Joueur
  reglages: Pick<Reglages, 'chrono' | 'lectureAuto' | 'bonusRapidite'>
  /** Affiche « À toi, X ! » (jeu à plusieurs sur un seul appareil). */
  afficherNom: boolean
  onReponse: (r: Reponse) => void
}) {
  const [choix, setChoix] = useState<Choix | null>(null)
  const [correct, setCorrect] = useState(false)
  const [bonus, setBonus] = useState(false)
  const [texte, setTexte] = useState('')
  const debut = useRef(0)

  const q = tour.question
  const th = theme(q.theme)
  const duree = dureeChrono(q.niveau, reglages.chrono)
  const [reste, setReste] = useState(duree)
  const repondu = choix !== null
  const lecture = texteALire(q.question, tour.choix)

  // Lecture automatique au niveau 1.
  useEffect(() => {
    debut.current = Date.now()
    if (reglages.lectureAuto && q.niveau === 1) lire(lecture)
    return () => { arreterLecture() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (reste === null || repondu) return
    if (reste <= 0) {
      repondre({ kind: 'temps' })
      return
    }
    if (reste <= 5) jouer('tic')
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
    jouer(ok ? 'bonne' : 'mauvaise')
    onReponse({ joueurId: joueur.id, questionId: q.id, theme: q.theme, correcte: ok, bonus: rapide })
  }

  const source = libelleSource(q.source)
  const bonneReponse = q.type === 'saisie' ? q.reponse : tour.choix[tour.bonne]

  return (
    <>
      <div className={`${th.bg} rounded-3xl p-5 text-white shadow-lg`}>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-bold uppercase tracking-wide opacity-90">{th.emoji} {th.nom}</span>
          {reste !== null && !repondu && (
            <span className={`grid h-12 w-12 place-items-center rounded-full bg-white text-xl font-black ${reste <= 5 ? 'animate-pulse text-red-600' : th.text}`}>{reste}</span>
          )}
        </div>
        {afficherNom && (
          <p className="mt-3 text-2xl font-black">
            À toi, {joueur.avatar} {joueur.nom} !
          </p>
        )}
        <p className="mt-1 text-xs opacity-80">Niveau {q.niveau} · {NIVEAUX[q.niveau - 1].nom}</p>
        {duree !== null && reste !== null && !repondu && (
          <div
            role="progressbar"
            aria-label="Temps restant"
            aria-valuemin={0}
            aria-valuemax={duree}
            aria-valuenow={reste}
            aria-valuetext={`${reste} secondes`}
            className="mt-3 h-3 overflow-hidden rounded-full bg-white/30"
          >
            <div
              className={`barre-chrono h-full rounded-full ${reste <= 5 ? 'bg-red-300' : 'bg-white'}`}
              style={{ width: `${(Math.max(0, reste - 1) / duree) * 100}%` }}
            />
          </div>
        )}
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
              repondu ? (correct ? 'rebond border-green-500' : 'secousse border-red-500') : 'border-indigo-200 focus:border-indigo-500'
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
              if (i === tour.bonne) style = `bg-green-500 text-white shadow-[0_5px_0_#15803d] ${choisi ? 'rebond' : ''}`
              else if (choisi) style = 'secousse bg-red-500 text-white shadow-[0_5px_0_#b91c1c]'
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
        <div role="status" className={`apparition rounded-2xl p-4 ${correct ? 'bg-green-100' : 'bg-red-100'}`}>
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
      )}
    </>
  )
}
