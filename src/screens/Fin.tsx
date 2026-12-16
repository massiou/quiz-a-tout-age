import { useState } from 'react'
import { Bouton, Ecran } from '../ui/Bouton'
import { NIVEAUX, THEMES } from '../themes'
import { scores, suggestionNiveau } from '../game'
import type { Joueur, Niveau, Reponse } from '../types'
import type { Gains } from '../recompenses'
import { texteDefi, type Defi } from '../defi'
import { BoutonPartageDefi } from './Defi'
import { Avatar } from '../ui/Avatar'
import { GainsJoueur } from './Collection'

const MEDAILLES = ['🥇', '🥈', '🥉']

export function Fin({ joueurs, reponses, record, gains, defi, onChangerNiveau, onRejouer, onAccueil }: {
  joueurs: Joueur[]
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

  return (
    <Ecran titre={solo ? 'Résultat' : 'Fin de partie'}>
      {solo ? (
        <div className="rounded-3xl bg-white p-6 text-center shadow">
          <Avatar joueur={joueurs[0]} taille="lg" />
          <p className="mt-2 text-5xl font-black">{classement[0].points}/{classement[0].total}</p>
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

      <ul className="flex flex-col gap-3">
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
              <Suggestion
                avant={niveauxJoues[s.joueur.id]}
                actuel={s.joueur.niveau}
                bonnes={s.bonnes}
                total={s.total}
                onChoisir={(n) => onChangerNiveau(s.joueur.id, n)}
              />
            </li>
          )
        })}
      </ul>

      <div className="mt-auto flex flex-col gap-3">
        {defi && defi.scores[0] && (
          <BoutonPartageDefi defi={defi} texte={texteDefi(defi.scores[0], defi.niveau)}>⚔️ Défier un proche</BoutonPartageDefi>
        )}
        <Bouton variante={defi ? 'secondaire' : 'principal'} onClick={onRejouer}>🔁 Rejouer</Bouton>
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
