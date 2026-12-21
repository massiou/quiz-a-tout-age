import { NIVEAUX, THEMES, AVATARS } from '../themes'
import {
  AVATARS_A_GAGNER, BADGES, COULEURS, ETOILES_MAX, PALIERS_ETOILES, cleCase, conditionRemplie, couleur, etoilesCase, medaille,
  texteCondition, totalEtoiles, type Gains, type Progression,
} from '../recompenses'
import { Avatar } from '../ui/Avatar'
import type { Joueur } from '../types'

/** Grille thèmes × niveaux : jusqu'à 3 étoiles par case. */
export function CarteProgression({ progression }: { progression: Progression }) {
  const total = totalEtoiles(progression)
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-bold">Carte de progression</h2>
        <span className="font-black text-yellow-600">⭐ {total}/{ETOILES_MAX}</span>
      </div>
      <div className="h-3 rounded-full bg-indigo-100">
        <div className="h-3 rounded-full bg-yellow-400" style={{ width: `${(100 * total) / ETOILES_MAX}%` }} />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1 text-center">
          <thead>
            <tr>
              <th />
              {NIVEAUX.map((n) => (
                <th key={n.niveau} className="text-xs font-bold text-indigo-900/60" title={n.nom}>
                  Niv. {n.niveau}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {THEMES.map((t) => (
              <tr key={t.id}>
                <th className="pr-1 text-left text-sm font-bold whitespace-nowrap">
                  {t.emoji} <span className="hidden sm:inline">{t.nom}</span>
                </th>
                {NIVEAUX.map((n) => {
                  if (n.niveau < (t.niveauMin ?? 1)) {
                    return <td key={n.niveau} title={`${t.nom} : à partir du niveau ${t.niveauMin}`} className="rounded-lg py-1.5 text-sm leading-none text-indigo-900/30">—</td>
                  }
                  const bonnes = progression.carte[cleCase(t.id, n.niveau)] ?? 0
                  const e = etoilesCase(bonnes)
                  const suivant = PALIERS_ETOILES[e]
                  return (
                    <td
                      key={n.niveau}
                      title={`${t.nom}, niveau ${n.niveau} : ${bonnes} bonne${bonnes > 1 ? 's' : ''} réponse${bonnes > 1 ? 's' : ''}${suivant ? ` (prochaine étoile à ${suivant})` : ''}`}
                      className={`rounded-lg py-1.5 text-sm leading-none ${e === 3 ? t.bg : e > 0 ? 'bg-yellow-50' : 'bg-indigo-50'}`}
                    >
                      {[0, 1, 2].map((i) => (
                        <span key={i} className={i < e ? '' : 'opacity-20 grayscale'}>⭐</span>
                      ))}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-indigo-900/60">
        Une étoile à {PALIERS_ETOILES[0]}, {PALIERS_ETOILES[1]} et {PALIERS_ETOILES[2]} bonnes réponses dans un thème à un niveau. Joue à d'autres niveaux pour remplir toute la carte.
      </p>
    </section>
  )
}

/** Tous les badges : obtenus en couleur, les autres grisés avec leur avancement. */
export function ListeBadges({ progression }: { progression: Progression }) {
  const obtenus = BADGES.filter((b) => progression.badges[b.id]).length
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-bold">Badges</h2>
        <span className="font-black text-indigo-600">{obtenus}/{BADGES.length}</span>
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {BADGES.map((b) => {
          const date = progression.badges[b.id]
          const { valeur, objectif } = b.avance(progression)
          const m = medaille(b)
          return (
            <li key={b.id} className={`flex flex-col items-center gap-1 rounded-xl p-2 text-center ${date ? 'bg-yellow-50 ring-2 ring-yellow-300' : 'bg-indigo-50'}`}>
              <span className={`relative text-3xl ${date ? '' : 'opacity-30 grayscale'}`}>
                {b.emoji}
                {m && <span className="absolute -right-3 -bottom-1 text-lg">{m}</span>}
              </span>
              <span className="text-sm leading-tight font-bold">{b.nom}</span>
              <span className="text-xs leading-tight text-indigo-900/60">{b.description}</span>
              {date ? (
                <span className="text-xs font-bold text-yellow-700">
                  ✓ {new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                </span>
              ) : objectif > 1 ? (
                <span className="w-full">
                  <span className="block h-1.5 rounded-full bg-white">
                    <span className="block h-1.5 rounded-full bg-indigo-400" style={{ width: `${(100 * valeur) / objectif}%` }} />
                  </span>
                  <span className="text-xs text-indigo-900/60">{valeur}/{objectif}</span>
                </span>
              ) : null}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Choix de l'avatar et de sa couleur, avec ce qu'il reste à débloquer. */
export function Personnaliser({ joueur, progression, onChange }: { joueur: Joueur; progression: Progression; onChange: (j: Joueur) => void }) {
  const avatars = [...AVATARS.map((avatar) => ({ avatar, condition: null })), ...AVATARS_A_GAGNER]
  const libres = avatars.filter((a) => !a.condition || conditionRemplie(a.condition, progression)).length
  const couleursLibres = COULEURS.filter((c) => !c.condition || conditionRemplie(c.condition, progression)).length
  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow">
      <div className="flex items-center gap-4">
        <Avatar joueur={joueur} taille="lg" />
        <div>
          <h2 className="text-lg font-bold">Personnaliser {joueur.nom}</h2>
          <p className="text-sm text-indigo-900/60">Gagne des badges et des étoiles pour débloquer de nouveaux avatars et couleurs.</p>
        </div>
      </div>

      <div>
        <h3 className="mb-2 font-bold">Avatars <span className="font-normal text-indigo-900/60">({libres}/{avatars.length})</span></h3>
        <div className="flex flex-wrap gap-2">
          {avatars.map((a) => {
            const ouvert = !a.condition || conditionRemplie(a.condition, progression)
            const choisi = a.avatar === joueur.avatar
            return (
              <button
                key={a.avatar}
                disabled={!ouvert}
                onClick={() => onChange({ ...joueur, avatar: a.avatar })}
                title={ouvert ? undefined : `À débloquer : ${texteCondition(a.condition!)}`}
                aria-label={ouvert ? `Avatar ${a.avatar}` : `Avatar verrouillé, à débloquer : ${texteCondition(a.condition!)}`}
                className={`relative h-12 w-12 rounded-xl text-3xl ${choisi ? 'bg-indigo-200 ring-2 ring-indigo-500' : 'bg-indigo-50'}`}
              >
                <span className={ouvert ? '' : 'opacity-25 grayscale'}>{a.avatar}</span>
                {!ouvert && <span className="absolute -right-1 -bottom-1 text-sm">🔒</span>}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <h3 className="mb-2 font-bold">Couleurs <span className="font-normal text-indigo-900/60">({couleursLibres}/{COULEURS.length})</span></h3>
        <div className="flex flex-wrap gap-2">
          {COULEURS.map((c) => {
            const ouvert = !c.condition || conditionRemplie(c.condition, progression)
            const choisi = c.id === couleur(joueur.couleur).id
            return (
              <button
                key={c.id}
                disabled={!ouvert}
                onClick={() => onChange({ ...joueur, couleur: c.id })}
                title={ouvert ? c.nom : `${c.nom}, à débloquer : ${texteCondition(c.condition!)}`}
                aria-label={ouvert ? `Couleur ${c.nom}` : `Couleur ${c.nom} verrouillée, à débloquer : ${texteCondition(c.condition!)}`}
                className={`relative grid h-12 w-12 place-items-center rounded-full ${choisi ? 'ring-4 ring-indigo-500' : 'ring-1 ring-indigo-100'}`}
                style={{ background: c.fond }}
              >
                {!ouvert && <span className="text-lg">🔒</span>}
              </button>
            )
          })}
        </div>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer font-bold text-indigo-600">Comment débloquer la suite ?</summary>
        <ul className="mt-2 flex flex-col gap-1">
          {AVATARS_A_GAGNER.filter((a) => !conditionRemplie(a.condition, progression)).map((a) => (
            <li key={a.avatar}>{a.avatar} {texteCondition(a.condition)}</li>
          ))}
          {COULEURS.filter((c) => c.condition && !conditionRemplie(c.condition, progression)).map((c) => (
            <li key={c.id}>
              <span className="inline-block h-3 w-3 rounded-full align-middle" style={{ background: c.fond }} /> {c.nom} : {texteCondition(c.condition!)}
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}

/** Encart de fin de partie : badges, avatars et couleurs gagnés. */
export function GainsJoueur({ gains }: { gains?: Gains }) {
  if (!gains || (!gains.medaille && gains.badges.length === 0 && gains.avatars.length === 0 && gains.couleurs.length === 0)) return null
  return (
    <div className="animate-[apparition_0.5s_ease-out] mt-3 flex flex-col gap-2 rounded-xl bg-yellow-50 p-3 ring-2 ring-yellow-300">
      {gains.medaille && <p className="font-bold text-indigo-800">🏅 Défi du jour réussi ! +1 médaille</p>}
      {gains.badges.length > 0 && (
        <div>
          <p className="font-bold text-yellow-800">🎖️ {gains.badges.length > 1 ? 'Nouveaux badges' : 'Nouveau badge'} !</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {gains.badges.map((b) => (
              <li key={b.id} className="rounded-full bg-white px-3 py-1 text-sm font-bold shadow-sm">
                {b.emoji}{medaille(b) ?? ''} {b.nom}
              </li>
            ))}
          </ul>
        </div>
      )}
      {(gains.avatars.length > 0 || gains.couleurs.length > 0) && (
        <p className="flex flex-wrap items-center gap-2 font-bold text-yellow-800">
          🔓 Débloqué :
          {gains.avatars.map((a) => <span key={a} className="text-2xl">{a}</span>)}
          {gains.couleurs.map((c) => (
            <span key={c.id} className="inline-flex items-center gap-1 text-sm">
              <span className="inline-block h-5 w-5 rounded-full" style={{ background: c.fond }} /> {c.nom}
            </span>
          ))}
          <span className="text-sm font-normal">(à choisir dans Profils)</span>
        </p>
      )}
    </div>
  )
}
