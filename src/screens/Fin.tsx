import { useEffect, useState } from 'react'
import { Bouton, Ecran } from '../ui/Bouton'
import { NIVEAUX, THEMES } from '../themes'
import { scores, suggestionNiveau } from '../game'
import type { Joueur, Niveau, Reponse, Tour } from '../types'
import { jouer } from '../effets'
import { Confettis } from '../ui/Confettis'
import { BoutonSon } from '../ui/BoutonSon'
import { libelleSource } from '../banque'
import type { Gains } from '../recompenses'
import { texteDefi, type Defi } from '../defi'
import { BoutonPartageDefi } from './Defi'
import { Avatar } from '../ui/Avatar'
import { GainsJoueur } from './Collection'

const MEDAILLES = ['🥇', '🥈', '🥉']

export function Fin({ revision, joueurs, reponses, tours, record, gains, defi, onChangerNiveau, onRejouer, onAccueil }: {
  revision?: boolean
  joueurs: Joueur[]
  /** Questions posées pendant la partie, pour revoir les erreurs. */
  tours: Tour[]
  /** En solo : défi à envoyer à un proche (mêmes questions, score à battre). */
  defi?: Defi
  onChangerNiveau: (joueurId: string, niveau: Niveau) => void
  reponses: Reponse[]
  record: { nouveau: boolean; meilleur: number | null } | null
  gains: Record<string, Gains>
  onRejouer: () => void
  onAccueil: () => void
}) {
  // Niveaux pendant la partie, pour proposer un changement même après qu'on l'a accepté.
  const [niveauxJoues] = useState(() => Object.fromEntries(joueurs.map((j) => [j.id, j.niveau])) as Record<string, Niveau>)
  const classement = scores(joueurs, reponses)
  const solo = joueurs.length === 1
  const meilleur = classement[0]?.points ?? 0
  const gagnants = classement.filter((s) => s.points === meilleur)
  // On fête une victoire en famille, ou au moins la moitié de bonnes réponses en solo.
  const fete = solo ? classement[0].total > 0 && classement[0].bonnes * 2 >= classement[0].total : meilleur > 0
  useEffect(() => {
    if (fete) jouer('victoire')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <Ecran large={!solo} titre={revision ? 'Bilan de révision' : solo ? 'Résultat' : 'Fin de partie'}>
      {fete && <Confettis />}
      {solo ? (
        <div className="rounded-3xl bg-white p-6 text-center shadow">
          <Avatar joueur={joueurs[0]} taille="lg" />
          <p className="mt-2 text-5xl font-black">{classement[0].points}/{classement[0].total}</p>
          {revision && <p className="mt-2">Les erreurs seront à revoir demain. Les bonnes réponses espacent les révisions.</p>}
          {record?.nouveau ? (
            <p className="mt-2 text-xl font-bold text-green-600">🏆 Nouveau record !</p>
          ) : (
            record?.meilleur != null && <p className="mt-2 text-indigo-900/60">Ton record : {record.meilleur}/10</p>
          )}
        </div>
      ) : (
        <div className="rounded-3xl bg-white p-6 text-center shadow">
          <p className="text-lg text-indigo-900/60">{gagnants.length > 1 ? 'Égalité entre' : 'Victoire de'}</p>
          <p className="text-3xl font-black">{gagnants.map((g) => `${g.joueur.avatar} ${g.joueur.nom}`).join(' et ')}</p>
        </div>
      )}

      <ul className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4">
        {classement.map((s) => {
          const rang = classement.findIndex((x) => x.points === s.points)
          return (
            <li key={s.joueur.id} className="rounded-2xl bg-white p-4 shadow">
              <div className="flex items-center gap-3">
                {!solo && <span className="w-8 text-2xl">{MEDAILLES[rang] ?? `${rang + 1}.`}</span>}
                <Avatar joueur={s.joueur} />
                <span className="flex-1 text-xl font-bold">{s.joueur.nom}</span>
                <span className="text-right text-2xl font-black">
                  {s.bonnes}<span className="text-base font-bold text-indigo-900/50">/{s.total}</span>
                  {s.bonus > 0 && <span className="block text-sm font-bold text-yellow-600">+{s.bonus} ⚡ = {s.points} pts</span>}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {THEMES.filter((t) => s.parTheme[t.id]).map((t) => (
                  <span key={t.id} className={`${t.bg} rounded-full px-2 py-0.5 text-sm font-bold text-white`}>
                    {t.emoji} {s.parTheme[t.id]!.bonnes}/{s.parTheme[t.id]!.total}
                  </span>
                ))}
              </div>
              <GainsJoueur gains={gains[s.joueur.id]} />
              <Erreurs
                tours={tours.filter((t) => t.joueurId === s.joueur.id)}
                reponses={reponses.filter((r) => r.joueurId === s.joueur.id)}
                nom={solo ? null : s.joueur.nom}
              />
              {!revision && <Suggestion
                avant={niveauxJoues[s.joueur.id]}
                actuel={s.joueur.niveau}
                bonnes={s.bonnes}
                total={s.total}
                onChoisir={(n) => onChangerNiveau(s.joueur.id, n)}
              />}
            </li>
          )
        })}
      </ul>

      <div className="flex justify-end"><BoutonSon /></div>
      <div className="mt-auto flex flex-col gap-3 lg:flex-row lg:justify-center lg:gap-4 lg:[&>*]:min-w-64">
        {defi && defi.scores[0] && (
          <BoutonPartageDefi defi={defi} moi={defi.scores[0]} texte={texteDefi(defi.scores[0], defi.niveau)}>⚔️ Défier un proche</BoutonPartageDefi>
        )}
        {!revision && <Bouton variante={defi ? 'secondaire' : 'principal'} onClick={onRejouer}>🔁 Rejouer</Bouton>}
        <Bouton variante="secondaire" onClick={onAccueil}>Accueil</Bouton>
      </div>
    </Ecran>
  )
}

function Suggestion({ avant, actuel, bonnes, total, onChoisir }: {
  avant: Niveau
  actuel: Niveau
  bonnes: number
  total: number
  onChoisir: (n: Niveau) => void
}) {
  const propose = suggestionNiveau(avant, bonnes, total)
  if (!propose) return null
  const nom = NIVEAUX[propose - 1].nom
  if (actuel === propose)
    return <p className="mt-3 rounded-xl bg-indigo-50 p-3 font-bold text-indigo-700">✓ Niveau {propose} ({nom}) pour la prochaine partie</p>
  const monte = propose > avant
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-indigo-50 p-3">
      <span>{monte ? '🚀 Trop facile ?' : '🙂 Un peu dur ?'} Essaie le niveau {propose} ({nom}).</span>
      <button onClick={() => onChoisir(propose)} className="rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white">
        {monte ? 'Monter' : 'Descendre'} au niveau {propose}
      </button>
    </div>
  )
}

/** Questions ratées par un joueur, avec la bonne réponse et l'explication : pour apprendre de ses erreurs. */
function Erreurs({ tours, reponses, nom }: { tours: Tour[]; reponses: Reponse[]; nom: string | null }) {
  const ratees = tours.filter((t) => reponses.some((r) => r.questionId === t.question.id && !r.correcte))
  if (ratees.length === 0) return null
  return (
    <details className="mt-3 rounded-xl bg-red-50 p-3">
      <summary className="cursor-pointer font-bold text-red-800">
        📝 Revoir {ratees.length === 1 ? 'l’erreur' : `les ${ratees.length} erreurs`}{nom ? ` de ${nom}` : ''}
      </summary>
      <ol className="mt-3 flex flex-col gap-3">
        {ratees.map((t) => {
          const q = t.question
          const bonne = q.type === 'saisie' ? q.reponse : t.choix[t.bonne]
          const source = libelleSource(q.source)
          return (
            <li key={q.id} className="rounded-lg bg-white p-3">
              <p className="font-bold">{q.image && <span aria-hidden="true">{q.image} </span>}{q.question}</p>
              <p className="mt-1 font-bold text-green-700">✓ {bonne}</p>
              <p className="mt-1 text-sm text-indigo-900/80">{q.explication}</p>
              {source?.url && (
                <a className="mt-1 inline-block text-xs text-indigo-900/60 underline" href={source.url} target="_blank" rel="noreferrer">
                  Source : {source.texte}
                </a>
              )}
            </li>
          )
        })}
      </ol>
    </details>
  )
}
