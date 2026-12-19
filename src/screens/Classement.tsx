import { useEffect, useState } from 'react'
import { Ecran } from '../ui/Bouton'
import { Avatar } from '../ui/Avatar'
import { NIVEAUX, THEMES } from '../themes'
import {
  AGE_MIN, ageAutorise, chargerInscrits, chargerRefus, erreurPseudo, inscrire, joursRestants, lireClassement, MIN_QUESTIONS, MIN_QUESTIONS_THEME,
  pseudoAuto, retirer, type Ligne,
} from '../classement'
import { LONGUEUR_PSEUDO, nettoyerPseudo } from '../securite/pseudo'
import type { Joueur, Niveau, ThemeId } from '../types'

const MEDAILLES = ['🥇', '🥈', '🥉']

const pourcent = (bonnes: number, total: number) => `${Math.round((100 * bonnes) / total)} %`

/**
 * Classement de la semaine, un onglet par niveau : petits et grands ne sont jamais comparés entre eux.
 * On y compte le taux de réussite (corrigé pour ceux qui ont peu joué), au général ou dans un thème.
 */
export function Classement({ joueurs, onRetour }: { joueurs: Joueur[]; onRetour: () => void }) {
  const inscrits = chargerInscrits()
  const miens = new Set(Object.values(inscrits).map((i) => i.id))
  const premier = joueurs.find((j) => inscrits[j.id])?.niveau ?? 5
  const [niveau, setNiveau] = useState<Niveau>(premier)
  const [theme, setTheme] = useState<ThemeId | null>(null)
  const [lignes, setLignes] = useState<Ligne[] | null | 'chargement'>('chargement')
  const themes = THEMES.filter((t) => niveau >= (t.niveauMin ?? 1))
  const minimum = theme ? MIN_QUESTIONS_THEME : MIN_QUESTIONS

  useEffect(() => {
    let actif = true
    void lireClassement(niveau, theme).then((l) => actif && setLignes(l))
    return () => { actif = false }
  }, [niveau, theme])

  function choisirNiveau(n: Niveau) {
    if (n === niveau) return
    setLignes('chargement')
    setNiveau(n)
    // Un thème réservé aux grands (NBA) n'existe pas aux autres niveaux.
    if (theme && n < (THEMES.find((t) => t.id === theme)?.niveauMin ?? 1)) setTheme(null)
  }
  function choisirTheme(t: ThemeId | null) {
    if (t === theme) return
    setLignes('chargement')
    setTheme(t)
  }

  const jours = joursRestants()
  const nomTheme = theme ? THEMES.find((t) => t.id === theme)?.nom : null
  return (
    <Ecran titre="🏆 Classement de la semaine" retour={onRetour}>
      <p className="text-center text-indigo-900/70">
        Classé au taux de bonnes réponses, dès {minimum} questions jouées{theme ? ' dans ce thème' : ''}. Nouveau classement{' '}
        {jours === 1 ? 'demain' : `dans ${jours} jours`} (lundi).
      </p>
      <div role="tablist" aria-label="Niveau" className="flex flex-wrap justify-center gap-2">
        {NIVEAUX.map((n) => (
          <button
            key={n.niveau}
            role="tab"
            aria-selected={n.niveau === niveau}
            onClick={() => choisirNiveau(n.niveau)}
            className={`rounded-full px-4 py-2 font-bold shadow ${n.niveau === niveau ? 'bg-indigo-600 text-white' : 'bg-white'}`}
          >
            Niv. {n.niveau} <span className="font-normal">{n.ages}</span>
          </button>
        ))}
      </div>
      <div role="tablist" aria-label="Thème" className="flex flex-wrap justify-center gap-1.5">
        <button
          role="tab"
          aria-selected={theme === null}
          onClick={() => choisirTheme(null)}
          className={`rounded-full px-3 py-1 text-sm font-bold ${theme === null ? 'bg-indigo-600 text-white' : 'bg-white shadow-sm'}`}
        >
          🏅 Général
        </button>
        {themes.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={theme === t.id}
            onClick={() => choisirTheme(t.id)}
            className={`rounded-full px-3 py-1 text-sm font-bold ${theme === t.id ? `${t.bg} text-white` : 'bg-white shadow-sm'}`}
          >
            {t.emoji} {t.nom}
          </button>
        ))}
      </div>

      {lignes === 'chargement' ? (
        <p className="text-center text-indigo-900/60">Chargement…</p>
      ) : lignes === null ? (
        <p className="rounded-2xl bg-orange-100 p-4 text-center font-bold">Le classement ne répond pas. Vérifie la connexion et réessaie.</p>
      ) : lignes.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center shadow">
          Personne n’est encore classé au niveau {niveau}{nomTheme ? ` en ${nomTheme}` : ''} cette semaine. À toi de commencer !
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {lignes.map((l, i) => {
            const avant = lignes[i - 1]
            const coupure = i > 0 && (l.rang === null ? avant.rang !== null : avant.rang !== null && l.rang > avant.rang + 1)
            const moi = miens.has(l.joueur)
            const manque = l.total !== null ? minimum - l.total : 0
            return (
              <li key={l.joueur}>
                {coupure && <p className="py-1 text-center text-indigo-900/40" aria-hidden="true">⋯</p>}
                <div className={`flex items-center gap-3 rounded-2xl p-3 shadow ${moi ? 'bg-yellow-100 ring-2 ring-yellow-400' : 'bg-white'}`}>
                  <span className="w-10 text-center text-xl font-black">{l.rang === null ? '–' : (MEDAILLES[l.rang - 1] ?? l.rang)}</span>
                  <Avatar joueur={{ avatar: l.avatar, couleur: l.couleur ?? undefined }} taille="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-lg font-bold">{l.pseudo}</span>
                    {l.rang === null && manque > 0 && (
                      <span className="block text-xs text-indigo-900/60">
                        Encore {manque} {manque > 1 ? 'questions' : 'question'} pour être classé
                      </span>
                    )}
                  </span>
                  <span className="text-right">
                    {l.total !== null && l.total > 0 ? (
                      <>
                        <span className="text-xl font-black">{pourcent(l.points, l.total)}</span>
                        <span className="block text-xs text-indigo-900/60">
                          {l.points}/{l.total} · {l.parties} {l.parties > 1 ? 'parties' : 'partie'}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-xl font-black">{l.points}</span>
                        <span className="block text-xs text-indigo-900/60">{l.parties} {l.parties > 1 ? 'parties' : 'partie'}</span>
                      </>
                    )}
                  </span>
                </div>
              </li>
            )
          })}
        </ol>
      )}

      <p className="text-center text-sm text-indigo-900/60">
        Le taux est un peu corrigé pour ceux qui ont peu joué : 18 sur 20 compte moins que 88 sur 100, parce qu’on en est moins sûr.
      </p>
      <p className="text-center text-sm text-indigo-900/60">
        Réservé aux joueurs de {AGE_MIN} ans et plus, qui y apparaissent dès leur première partie. Pseudo ou retrait : 🔒 Parents › Classement.
      </p>
    </Ecran>
  )
}

/** Espace parents : inscrire un joueur au classement avec un pseudo, changer son pseudo, ou l'en retirer. */
export function ParentsClassement({ joueurs }: { joueurs: Joueur[] }) {
  const [inscrits, setInscrits] = useState(chargerInscrits)
  const [refus, setRefus] = useState(chargerRefus)
  const [pseudos, setPseudos] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | null>(null)
  const [occupe, setOccupe] = useState<string | null>(null)

  async function valider(j: Joueur) {
    const pseudo = (pseudos[j.id] ?? inscrits[j.id]?.pseudo ?? '').trim()
    const erreur = erreurPseudo(pseudo)
    if (erreur) return setMessage(erreur)
    setOccupe(j.id)
    const ok = await inscrire(j, pseudo)
    setOccupe(null)
    setInscrits(chargerInscrits())
    setRefus(chargerRefus())
    setPseudos((p) => Object.fromEntries(Object.entries(p).filter(([id]) => id !== j.id)))
    setMessage(ok ? `✓ ${j.nom} apparaît au classement sous le pseudo « ${nettoyerPseudo(pseudo)} ».` : 'Le classement ne répond pas. Réessaie plus tard.')
  }
  async function enlever(j: Joueur) {
    setOccupe(j.id)
    const ok = await retirer(j.id, true)
    setOccupe(null)
    setInscrits(chargerInscrits())
    setRefus(chargerRefus())
    setMessage(ok ? `✓ ${j.nom} et ses scores sont retirés du classement.` : `${j.nom} n’enverra plus de scores. Ses anciens scores disparaîtront d’eux-mêmes après 8 semaines.`)
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow">
      <h2 className="text-lg font-bold">🏆 Classement</h2>
      <p className="text-sm text-indigo-900/70">
        Réservé aux joueurs de {AGE_MIN} ans et plus (ou de niveau 5 si leur âge n’est pas indiqué). Ils apparaissent au classement
        de la semaine dès leur première partie, sous leur nom, visible par tous. Tu peux leur donner un pseudo à la place, ou les
        retirer. Seuls le nom ou le pseudo, l’avatar, le niveau et les bonnes réponses par thème sont envoyés : jamais l’âge.
      </p>
      {message && <p className="rounded-xl bg-indigo-100 p-3 text-sm font-bold">{message}</p>}
      {joueurs.length === 0 && <p className="text-sm text-indigo-900/60">Crée d’abord un joueur.</p>}
      <ul className="flex flex-col gap-3">
        {joueurs.map((j) => {
          const i = inscrits[j.id]
          if (!ageAutorise(j) && !i)
            return (
              <li key={j.id} className="flex items-center gap-2 rounded-xl bg-indigo-50 p-3">
                <Avatar joueur={j} taille="sm" />
                <span className="flex-1 font-bold">{j.nom}</span>
                <span className="text-sm text-indigo-900/60">Moins de {AGE_MIN} ans : pas de classement</span>
              </li>
            )
          const retire = refus.includes(j.id)
          const valeur = pseudos[j.id] ?? i?.pseudo ?? (retire ? '' : pseudoAuto(j.nom))
          return (
            <li key={j.id} className="flex flex-col gap-2 rounded-xl bg-indigo-50 p-3">
              <div className="flex items-center gap-2">
                <Avatar joueur={j} taille="sm" />
                <span className="flex-1 font-bold">{j.nom}</span>
                <span className="text-sm">{i ? '✓ Au classement' : retire ? 'Retiré' : 'Inscrit à sa 1re partie'}</span>
              </div>
              <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void valider(j) }}>
                <input
                  aria-label={`Pseudo de ${j.nom} au classement`}
                  placeholder="Nom ou pseudo"
                  maxLength={LONGUEUR_PSEUDO}
                  value={valeur}
                  onChange={(e) => setPseudos((p) => ({ ...p, [j.id]: e.target.value }))}
                  className="min-w-0 flex-1 rounded-xl border-2 border-indigo-200 px-3 py-2"
                />
                <button type="submit" disabled={occupe === j.id || !ageAutorise(j) || (!!i && valeur === i.pseudo)} className="rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white disabled:opacity-40">
                  {i ? 'Changer' : retire ? 'Remettre' : 'Inscrire'}
                </button>
                {(i || !retire) && (
                  <button type="button" disabled={occupe === j.id} onClick={() => void enlever(j)} className="rounded-xl bg-white px-4 py-2 font-bold text-red-700 disabled:opacity-40">
                    Retirer
                  </button>
                )}
              </form>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
