import { useEffect, useRef, useState } from 'react'
import { Bouton, Ecran } from '../ui/Bouton'
import { QuestionCarte } from '../ui/QuestionCarte'
import { THEMES } from '../themes'
import { scores } from '../game'
import { partagerLien } from '../defi'
import {
  creerSalon, deconnecter, lienSalon, lancer, mancheSuivante, mancheTerminee, rejoindre, rejouer, repondre, vuePour,
  type EtatSalon, type MessageHote, type MessageInvite, type ReglagesEnLigne, type Vue,
} from '../enligne/salon'
import { ouvrirSalon, rejoindreSalon, type Canal } from '../enligne/reseau'
import type { Joueur, Question, Reponse } from '../types'

const MEDAILLES = ['🥇', '🥈', '🥉']

/** Téléphone qui crée la partie : il garde l'état et l'envoie aux autres. */
export function SalonHote({ joueur, reglages, banque, onFin, onQuitter }: {
  joueur: Joueur
  reglages: ReglagesEnLigne
  banque: readonly Question[]
  onFin: (reponses: Reponse[], joueurs: Joueur[]) => void
  onQuitter: () => void
}) {
  const [etat, setEtat] = useState<EtatSalon>(() => creerSalon(joueur, reglages))
  const etatRef = useRef(etat)
  const canaux = useRef(new Map<string, Canal<MessageInvite, MessageHote>>())
  const [code, setCode] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [essai, setEssai] = useState(0)

  function maj(f: (e: EtatSalon) => EtatSalon) {
    const n = f(etatRef.current)
    if (n === etatRef.current) return
    etatRef.current = n
    setEtat(n)
  }

  useEffect(() => {
    const liste = canaux.current
    const fermer = ouvrirSalon<MessageInvite, MessageHote>({
      onPret: setCode,
      onErreur: setErreur,
      onArrivee: (c) => {
        let id: string | null = null
        c.surMessage((m) => {
          if (m.t === 'rejoindre' && !id) {
            const res = rejoindre(etatRef.current, m.joueur)
            if (typeof res === 'string') {
              c.envoyer({ t: 'refus', raison: res })
              setTimeout(() => c.fermer(), 500)
              return
            }
            id = m.joueur.id
            liste.get(id)?.fermer()
            liste.set(id, c)
            maj(() => res)
            c.envoyer({ t: 'vue', vue: vuePour(etatRef.current, id) })
          } else if (m.t === 'reponse' && id && m.reponse.joueurId === id) {
            maj((e) => repondre(e, m.reponse))
          }
        })
        c.surFermeture(() => {
          if (id && liste.get(id) === c) {
            liste.delete(id)
            maj((e) => deconnecter(e, id!))
          }
        })
      },
    })
    return () => {
      fermer()
      liste.clear()
    }
  }, [essai])

  // Chaque changement est envoyé à tous les joueurs.
  useEffect(() => {
    for (const [id, c] of canaux.current) c.envoyer({ t: 'vue', vue: vuePour(etat, id) })
  }, [etat])

  const vue = vuePour(etat, joueur.id)
  return (
    <VueSalon
      vue={vue}
      moi={joueur}
      code={code}
      estHote
      alerte={erreur && (
        <div className="rounded-2xl bg-red-100 p-4">
          <p className="font-bold">{erreur}</p>
          {!code && <button className="mt-2 font-bold text-indigo-600 underline" onClick={() => { setErreur(null); setEssai((n) => n + 1) }}>Réessayer</button>}
        </div>
      )}
      peutContinuer={mancheTerminee(etat)}
      onReponse={(r) => maj((e) => repondre(e, r))}
      onLancer={() => maj((e) => lancer(e, banque))}
      onSuivante={() => maj(mancheSuivante)}
      onRejouer={() => maj(rejouer)}
      onFin={onFin}
      onQuitter={onQuitter}
    />
  )
}

type Statut = { kind: 'connexion' } | { kind: 'connecte' } | { kind: 'perdu' } | { kind: 'erreur'; message: string }

/** Téléphone qui rejoint la partie d'un autre avec le code. */
export function SalonInvite({ joueur, code, onFin, onQuitter }: {
  joueur: Joueur
  code: string
  onFin: (reponses: Reponse[], joueurs: Joueur[]) => void
  onQuitter: () => void
}) {
  const [vue, setVue] = useState<Vue | null>(null)
  const [statut, setStatut] = useState<Statut>({ kind: 'connexion' })
  const [essai, setEssai] = useState(0)
  const canalRef = useRef<Canal<MessageHote, MessageInvite> | null>(null)

  useEffect(() => {
    let refuse = false
    const fermer = rejoindreSalon<MessageHote, MessageInvite>(code, {
      onErreur: (message) => setStatut({ kind: 'erreur', message }),
      onConnecte: (c) => {
        canalRef.current = c
        setStatut({ kind: 'connecte' })
        c.surMessage((m) => {
          if (m.t === 'vue') setVue(m.vue)
          else if (m.t === 'refus') {
            refuse = true
            setStatut({ kind: 'erreur', message: m.raison })
          }
        })
        c.surFermeture(() => {
          canalRef.current = null
          if (!refuse) setStatut({ kind: 'perdu' })
        })
        c.envoyer({ t: 'rejoindre', joueur: { id: joueur.id, nom: joueur.nom, avatar: joueur.avatar, niveau: joueur.niveau } })
      },
    })
    return () => {
      canalRef.current = null
      fermer()
    }
  }, [code, joueur.id, joueur.nom, joueur.avatar, joueur.niveau, essai])

  const reessayer = <Bouton variante="secondaire" onClick={() => { setStatut({ kind: 'connexion' }); setEssai((n) => n + 1) }}>🔄 Se reconnecter</Bouton>
  let alerte = null
  if (statut.kind === 'erreur') alerte = <div className="flex flex-col gap-3 rounded-2xl bg-red-100 p-4"><p className="font-bold">{statut.message}</p>{reessayer}</div>
  if (statut.kind === 'perdu')
    alerte = (
      <div className="flex flex-col gap-3 rounded-2xl bg-orange-100 p-4">
        <p className="font-bold">Connexion perdue avec la partie. Si l'hôte est toujours là, tu peux revenir : tu gardes tes points.</p>
        {reessayer}
      </div>
    )

  if (!vue)
    return (
      <Ecran titre="Rejoindre une partie" retour={onQuitter}>
        <p className="rounded-3xl bg-white p-6 text-center text-2xl font-black tracking-[0.3em] shadow">{code}</p>
        {alerte ?? <p className="text-center text-lg font-bold text-indigo-900/60 animate-pulse">Connexion en cours…</p>}
      </Ecran>
    )
  return (
    <VueSalon
      vue={vue}
      moi={joueur}
      code={code}
      estHote={false}
      alerte={alerte}
      peutContinuer={false}
      onReponse={(r) => canalRef.current?.envoyer({ t: 'reponse', reponse: r })}
      onFin={onFin}
      onQuitter={onQuitter}
    />
  )
}

function VueSalon({ vue, moi, code, estHote, alerte, peutContinuer, onReponse, onLancer, onSuivante, onRejouer, onFin, onQuitter }: {
  vue: Vue
  moi: Joueur
  code: string | null
  estHote: boolean
  alerte: React.ReactNode
  peutContinuer: boolean
  onReponse: (r: Reponse) => void
  onLancer?: () => void
  onSuivante?: () => void
  onRejouer?: () => void
  onFin: (reponses: Reponse[], joueurs: Joueur[]) => void
  onQuitter: () => void
}) {
  // Questions auxquelles ce téléphone a répondu (pour garder la correction affichée).
  const [repondues, setRepondues] = useState<string[]>([])
  const [partage, setPartage] = useState<string | null>(null)
  const hote = vue.joueurs.find((j) => j.id === vue.hoteId)
  const classement = scores(vue.joueurs, vue.reponses)
  const cleTour = vue.tour ? `${vue.partie}-${vue.manche}-${vue.tour.question.id}` : ''

  // Fin de partie : on garde mes résultats dans mon historique, une seule fois par partie.
  const finEnregistree = useRef(0)
  useEffect(() => {
    if (vue.phase === 'fin' && finEnregistree.current !== vue.partie) {
      finEnregistree.current = vue.partie
      onFin(vue.reponses, vue.joueurs)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vue.phase, vue.partie])

  const quitter = (
    <button onClick={onQuitter} className="rounded-full bg-white px-3 py-2 shadow">✕ Quitter</button>
  )

  if (vue.phase === 'attente') {
    const connectes = vue.joueurs.filter((j) => j.connecte)
    return (
      <Ecran titre="Partie à distance" retour={onQuitter}>
        {alerte}
        <section className="rounded-3xl bg-white p-5 text-center shadow">
          <p className="text-indigo-900/60">Code de la partie</p>
          <p className="text-5xl font-black tracking-[0.3em] text-indigo-600">{code ?? '…'}</p>
          {estHote && code && (
            <>
              <p className="mt-2 text-sm text-indigo-900/60">Les autres joueurs ouvrent le lien, ou choisissent « Jouer à distance » puis tapent ce code.</p>
              <Bouton
                variante="secondaire"
                className="mt-4 w-full"
                onClick={async () => {
                  const r = await partagerLien(lienSalon(code), `Rejoins ma partie de Quiz à tout âge (code ${code}) :`)
                  setPartage(r === 'copie' ? 'Lien copié ! Colle-le dans un message.' : r === 'echec' ? lienSalon(code) : null)
                }}
              >
                📤 Envoyer le lien
              </Bouton>
              {partage && <p className="mt-2 break-all text-sm font-bold text-indigo-700">{partage}</p>}
            </>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">Joueurs ({connectes.length})</h2>
          <ul className="flex flex-col gap-2">
            {connectes.map((j) => (
              <li key={j.id} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow">
                <span className="text-3xl">{j.avatar}</span>
                <span className="flex-1 text-xl font-bold">{j.nom}{j.id === moi.id && ' (moi)'}</span>
                <span className="text-sm text-indigo-900/60">Niveau {j.niveau}{j.id === vue.hoteId && ' · hôte'}</span>
              </li>
            ))}
          </ul>
        </section>

        <p className="text-sm text-indigo-900/60">
          {vue.reglages.manches} manches · {vue.reglages.themes.length === THEMES.length ? 'tous les thèmes' : THEMES.filter((t) => vue.reglages.themes.includes(t.id)).map((t) => t.emoji).join(' ')}
          {vue.reglages.chrono && ' · chrono'}{vue.reglages.bonusRapidite && ' · bonus de rapidité'}
        </p>

        {estHote ? (
          <Bouton className="mt-auto" disabled={connectes.length < 2} onClick={onLancer}>
            {connectes.length < 2 ? 'En attente des joueurs…' : `C'est parti ! (${connectes.length} joueurs)`}
          </Bouton>
        ) : (
          <p className="mt-auto rounded-2xl bg-white/70 p-4 text-center font-bold">
            En attente que {hote?.avatar} {hote?.nom} lance la partie…
          </p>
        )}
      </Ecran>
    )
  }

  if (vue.phase === 'fin') {
    const meilleur = classement[0]?.points ?? 0
    const gagnants = classement.filter((s) => s.points === meilleur)
    return (
      <Ecran titre="Fin de partie">
        {alerte}
        <div className="rounded-3xl bg-white p-6 text-center shadow">
          <p className="text-lg text-indigo-900/60">{gagnants.length > 1 ? 'Égalité entre' : 'Victoire de'}</p>
          <p className="text-3xl font-black">{gagnants.map((g) => `${g.joueur.avatar} ${g.joueur.nom}`).join(' et ')}</p>
        </div>
        <Classement classement={classement} moi={moi.id} />
        <div className="mt-auto flex flex-col gap-3">
          {estHote ? (
            <Bouton onClick={onRejouer}>🔁 Nouvelle partie</Bouton>
          ) : (
            <p className="rounded-2xl bg-white/70 p-4 text-center font-bold">{hote?.avatar} {hote?.nom} peut lancer une nouvelle partie.</p>
          )}
          <Bouton variante="secondaire" onClick={onQuitter}>Accueil</Bouton>
        </div>
      </Ecran>
    )
  }

  const jAiRepondu = vue.ontRepondu.includes(moi.id)
  const carteVisible = vue.tour && (!jAiRepondu || repondues.includes(cleTour))
  const tousOntRepondu = vue.joueurs.filter((j) => j.connecte).every((j) => vue.ontRepondu.includes(j.id))
  const derniere = vue.manche === vue.total

  return (
    <Ecran>
      <header className="flex items-center justify-between gap-2 text-sm font-bold text-indigo-900/60">
        {quitter}
        <span>Manche {vue.manche}/{vue.total}</span>
      </header>
      {alerte}

      {carteVisible && vue.tour ? (
        <QuestionCarte
          key={cleTour}
          tour={vue.tour}
          joueur={moi}
          reglages={vue.reglages}
          afficherNom={false}
          onReponse={(r) => {
            setRepondues((l) => [...l, cleTour])
            onReponse(r)
          }}
        />
      ) : (
        <p className="rounded-2xl bg-white/70 p-4 text-center font-bold">
          {vue.tour ? '✓ Ta réponse est enregistrée.' : 'Pas de question pour toi cette manche.'}
        </p>
      )}

      {(jAiRepondu || !vue.tour) && (
        <section className="flex flex-col gap-4">
          <ul className="flex flex-wrap gap-2">
            {classement.map((s) => {
              const enLigne = vue.joueurs.find((j) => j.id === s.joueur.id)?.connecte
              const fait = vue.ontRepondu.includes(s.joueur.id)
              return (
                <li key={s.joueur.id} className={`rounded-full bg-white px-3 py-1 font-bold shadow ${enLigne ? '' : 'opacity-50'}`}>
                  {fait ? '✓' : enLigne ? '⏳' : '📵'} {s.joueur.avatar} {s.joueur.nom} : {s.points}
                </li>
              )
            })}
          </ul>
          {estHote ? (
            <>
              <Bouton onClick={onSuivante} disabled={!peutContinuer}>
                {!peutContinuer ? 'En attente des réponses…' : derniere ? 'Voir les résultats 🏆' : 'Manche suivante'}
              </Bouton>
              {!peutContinuer && (
                <Bouton variante="discret" onClick={onSuivante}>Passer sans attendre</Bouton>
              )}
            </>
          ) : (
            <p className="rounded-2xl bg-white/70 p-4 text-center font-bold">
              {tousOntRepondu ? `${hote?.avatar} ${hote?.nom} va lancer la suite…` : 'On attend les autres joueurs…'}
            </p>
          )}
        </section>
      )}
    </Ecran>
  )
}

function Classement({ classement, moi }: { classement: ReturnType<typeof scores>; moi: string }) {
  return (
    <ul className="flex flex-col gap-3">
      {classement.map((s) => {
        const rang = classement.findIndex((x) => x.points === s.points)
        return (
          <li key={s.joueur.id} className={`flex items-center gap-3 rounded-2xl bg-white p-4 shadow ${s.joueur.id === moi ? 'ring-4 ring-indigo-300' : ''}`}>
            <span className="w-8 text-2xl">{MEDAILLES[rang] ?? `${rang + 1}.`}</span>
            <span className="text-3xl">{s.joueur.avatar}</span>
            <span className="flex-1 text-xl font-bold">{s.joueur.nom}</span>
            <span className="text-right text-2xl font-black">
              {s.bonnes}<span className="text-base font-bold text-indigo-900/50">/{s.total}</span>
              {s.bonus > 0 && <span className="block text-sm font-bold text-yellow-600">+{s.bonus} ⚡ = {s.points} pts</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** Choix entre créer une partie et en rejoindre une avec un code. */
export function ChoixEnLigne({ joueur, onCreer, onRejoindre, onRetour }: {
  joueur: Joueur
  onCreer: () => void
  onRejoindre: (code: string) => void
  onRetour: () => void
}) {
  const [code, setCode] = useState('')
  const propre = code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4)
  return (
    <Ecran titre="Jouer à distance" retour={onRetour}>
      <p className="text-indigo-900/70">
        Chacun joue sur son téléphone, où qu'il soit, avec des questions de son niveau. Tu joues en tant que {joueur.avatar} <b>{joueur.nom}</b>.
      </p>
      <section className="flex flex-col gap-3 rounded-2xl bg-white/70 p-4">
        <h2 className="text-lg font-bold">Créer une partie</h2>
        <p className="text-sm text-indigo-900/60">Tu choisis les thèmes, puis tu envoies le lien ou le code aux autres.</p>
        <Bouton onClick={onCreer}>📱 Créer une partie</Bouton>
      </section>
      <form
        className="flex flex-col gap-3 rounded-2xl bg-white/70 p-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (propre.length === 4) onRejoindre(propre)
        }}
      >
        <h2 className="text-lg font-bold">Rejoindre une partie</h2>
        <input
          value={propre}
          onChange={(e) => setCode(e.target.value)}
          placeholder="CODE"
          aria-label="Code de la partie"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          className="rounded-xl border-2 border-indigo-200 bg-white px-4 py-3 text-center text-3xl font-black tracking-[0.3em] outline-none focus:border-indigo-500"
        />
        <Bouton variante="secondaire" type="submit" disabled={propre.length !== 4}>Rejoindre</Bouton>
      </form>
    </Ecran>
  )
}
