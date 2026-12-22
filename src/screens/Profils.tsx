import { useMemo, useState } from 'react'
import { Ecran } from '../ui/Bouton'
import { NIVEAUX, THEMES } from '../themes'
import { chargerHistorique, chargerProgression, effacerHistorique, sauverProgression } from '../storage'
import { attribuerBadges } from '../recompenses'
import { Avatar } from '../ui/Avatar'
import { CarteProgression, ListeBadges, Personnaliser } from './Collection'
import type { Joueur, PartieJouee, ThemeId } from '../types'

const pct = (b: number, t: number) => (t ? Math.round((100 * b) / t) : 0)

export function statistiques(parties: PartieJouee[]) {
  const parTheme: Partial<Record<ThemeId, { bonnes: number; total: number }>> = {}
  let bonnes = 0
  let total = 0
  for (const p of parties) {
    bonnes += p.bonnes
    total += p.total
    for (const [t, v] of Object.entries(p.parTheme) as [ThemeId, { bonnes: number; total: number }][]) {
      const s = (parTheme[t] ??= { bonnes: 0, total: 0 })
      s.bonnes += v.bonnes
      s.total += v.total
    }
  }
  return { parties: parties.length, bonnes, total, parTheme }
}

type Onglet = 'stats' | 'badges' | 'carte' | 'avatar'
const ONGLETS: { id: Onglet; nom: string }[] = [
  { id: 'stats', nom: '📈 Stats' },
  { id: 'badges', nom: '🎖️ Badges' },
  { id: 'carte', nom: '⭐ Carte' },
  { id: 'avatar', nom: '🎨 Avatar' },
]

/** Progression du joueur, avec les badges déjà mérités (utile pour les joueurs créés avant les badges). */
function progressionAJour(joueurId: string) {
  const avant = chargerProgression(joueurId)
  const { progression, nouveaux } = attribuerBadges(avant, new Date().toISOString())
  if (nouveaux.length > 0) sauverProgression(joueurId, progression)
  return progression
}

export function Profils({ joueurs, proteger, onChangerJoueur, onRetour }: {
  joueurs: Joueur[]
  proteger: (raison: string, action: () => void) => void
  onChangerJoueur: (j: Joueur) => void
  onRetour: () => void
}) {
  const [onglet, setOnglet] = useState<Onglet>('stats')
  const [choisi, setChoisi] = useState<string | null>(joueurs[0]?.id ?? null)
  const [version, setVersion] = useState(0)
  const historique = useMemo(() => chargerHistorique(), [version])
  const joueur = joueurs.find((j) => j.id === choisi)
  const siennes = historique.filter((p) => p.joueurId === choisi)
  const stats = statistiques(siennes)
  const recentes = [...siennes].reverse().slice(0, 8)
  const progression = useMemo(() => (choisi ? progressionAJour(choisi) : null), [choisi])

  return (
    <Ecran titre="Profils" retour={onRetour}>
      {joueurs.length === 0 ? (
        <p className="rounded-2xl bg-white p-4">Aucun joueur pour l'instant. Crée des joueurs en lançant une partie.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {joueurs.map((j) => (
              <button
                key={j.id}
                onClick={() => setChoisi(j.id)}
                className={`flex items-center gap-2 rounded-full py-1 pr-4 pl-1 text-lg font-bold shadow ${j.id === choisi ? 'bg-indigo-600 text-white' : 'bg-white'}`}
              >
                <Avatar joueur={j} taille="sm" /> {j.nom}
              </button>
            ))}
          </div>

          {joueur && (
            <nav className="grid grid-cols-4 gap-1 rounded-2xl bg-white p-1 shadow">
              {ONGLETS.map((o) => (
                <button
                  key={o.id}
                  onClick={() => setOnglet(o.id)}
                  className={`rounded-xl px-1 py-2 text-sm font-bold sm:text-base ${onglet === o.id ? 'bg-indigo-600 text-white' : ''}`}
                >
                  {o.nom}
                </button>
              ))}
            </nav>
          )}
          {joueur && progression && onglet === 'badges' && <ListeBadges progression={progression} />}
          {joueur && progression && onglet === 'carte' && <CarteProgression progression={progression} />}
          {joueur && progression && onglet === 'avatar' && <Personnaliser joueur={joueur} progression={progression} onChange={onChangerJoueur} />}
          {joueur && onglet === 'stats' && (
            <>
              {progression?.survie && (
                <p className="rounded-2xl bg-rose-50 p-3 font-bold text-rose-900">
                  ❤️ Survie · Record de {progression.survie.record} point{progression.survie.record > 1 ? 's' : ''}
                  {progression.survie.parties > 0 && ` · ${progression.survie.parties} partie${progression.survie.parties > 1 ? 's' : ''} terminée${progression.survie.parties > 1 ? 's' : ''}`}
                </p>
              )}
              <section className="grid grid-cols-3 gap-3 text-center">
                <Chiffre valeur={stats.parties} libelle="parties" />
                <Chiffre valeur={`${pct(stats.bonnes, stats.total)} %`} libelle="de bonnes réponses" />
                <Chiffre valeur={joueur.niveau} libelle={`niveau ${NIVEAUX[joueur.niveau - 1].nom}${joueur.age ? ` · ${joueur.age} ans` : ''}`} />
              </section>

              <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow">
                <h2 className="text-lg font-bold">Réussite par thème</h2>
                {stats.total === 0 && <p className="text-indigo-900/60">Pas encore de partie terminée.</p>}
                {THEMES.map((t) => {
                  const s = stats.parTheme[t.id]
                  if (!s) return null
                  const p = pct(s.bonnes, s.total)
                  return (
                    <div key={t.id}>
                      <div className="flex justify-between text-sm font-bold">
                        <span>{t.emoji} {t.nom}</span>
                        <span>{p} % <span className="font-normal text-indigo-900/50">({s.bonnes}/{s.total})</span></span>
                      </div>
                      <div className="mt-1 h-3 rounded-full bg-indigo-100">
                        <div className={`${t.bg} h-3 rounded-full`} style={{ width: `${Math.max(p, 3)}%` }} />
                      </div>
                    </div>
                  )
                })}
              </section>

              {recentes.length > 0 && (
                <section className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow">
                  <h2 className="text-lg font-bold">Dernières parties</h2>
                  <ul className="flex flex-col divide-y divide-indigo-50">
                    {recentes.map((p, i) => (
                      <li key={i} className="flex justify-between py-2">
                        <span>
                          {new Date(p.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} · {p.mode === 'solo' ? 'Solo' : 'Famille'} · niv. {p.niveau}
                        </span>
                        <span className="font-bold">{p.bonnes}/{p.total}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    className="self-start text-sm text-indigo-600 underline"
                    onClick={() =>
                      proteger(`Effacer l'historique de ${joueur.nom} ?`, () => {
                        effacerHistorique(joueur.id)
                        setVersion((v) => v + 1)
                      })
                    }
                  >
                    Effacer l'historique de {joueur.nom}
                  </button>
                </section>
              )}
            </>
          )}
        </>
      )}
      <p className="text-sm text-indigo-900/50">Les profils et l'historique restent sur cet appareil, rien n'est envoyé sur Internet. Pour les sauvegarder : Espace parents.</p>
    </Ecran>
  )
}

function Chiffre({ valeur, libelle }: { valeur: number | string; libelle: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow">
      <p className="text-3xl font-black">{valeur}</p>
      <p className="text-xs text-indigo-900/60">{libelle}</p>
    </div>
  )
}
