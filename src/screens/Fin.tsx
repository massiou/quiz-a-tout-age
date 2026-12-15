import { Bouton, Ecran } from '../ui/Bouton'
import { THEMES } from '../themes'
import { scores } from '../game'
import type { Joueur, Reponse } from '../types'

const MEDAILLES = ['🥇', '🥈', '🥉']

export function Fin({ joueurs, reponses, record, onRejouer, onAccueil }: {
  joueurs: Joueur[]
  reponses: Reponse[]
  record: { nouveau: boolean; meilleur: number | null } | null
  onRejouer: () => void
  onAccueil: () => void
}) {
  const classement = scores(joueurs, reponses)
  const solo = joueurs.length === 1
  const meilleur = classement[0]?.points ?? 0
  const gagnants = classement.filter((s) => s.points === meilleur)

  return (
    <Ecran titre={solo ? 'Résultat' : 'Fin de partie'}>
      {solo ? (
        <div className="rounded-3xl bg-white p-6 text-center shadow">
          <p className="text-6xl">{joueurs[0].avatar}</p>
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
                <span className="text-3xl">{s.joueur.avatar}</span>
                <span className="flex-1 text-xl font-bold">{s.joueur.nom}</span>
                <span className="text-2xl font-black">{s.points}<span className="text-base font-bold text-indigo-900/50">/{s.total}</span></span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {THEMES.filter((t) => s.parTheme[t.id]).map((t) => (
                  <span key={t.id} className={`${t.bg} rounded-full px-2 py-0.5 text-sm font-bold text-white`}>
                    {t.emoji} {s.parTheme[t.id]!.bonnes}/{s.parTheme[t.id]!.total}
                  </span>
                ))}
              </div>
            </li>
          )
        })}
      </ul>

      <div className="mt-auto flex flex-col gap-3">
        <Bouton onClick={onRejouer}>🔁 Rejouer</Bouton>
        <Bouton variante="secondaire" onClick={onAccueil}>Accueil</Bouton>
      </div>
    </Ecran>
  )
}
