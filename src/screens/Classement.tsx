import { useEffect, useState } from 'react'
import { Ecran } from '../ui/Bouton'
import { Avatar } from '../ui/Avatar'
import { NIVEAUX } from '../themes'
import { AGE_MIN, ageAutorise, chargerInscrits, chargerRefus, erreurPseudo, inscrire, joursRestants, lireClassement, pseudoAuto, retirer, type Ligne } from '../classement'
import { LONGUEUR_PSEUDO, nettoyerPseudo } from '../securite/pseudo'
import type { Joueur, Niveau } from '../types'

const MEDAILLES = ['🥇', '🥈', '🥉']

/** Classement de la semaine, un onglet par niveau : petits et grands ne sont jamais comparés entre eux. */
export function Classement({ joueurs, onRetour }: { joueurs: Joueur[]; onRetour: () => void }) {
  const inscrits = chargerInscrits()
  const miens = new Set(Object.values(inscrits).map((i) => i.id))
  const premier = joueurs.find((j) => inscrits[j.id])?.niveau ?? 5
  const [niveau, setNiveau] = useState<Niveau>(premier)
  const [lignes, setLignes] = useState<Ligne[] | null | 'chargement'>('chargement')

  useEffect(() => {
    let actif = true
    void lireClassement(niveau).then((l) => actif && setLignes(l))
    return () => { actif = false }
  }, [niveau])

  const jours = joursRestants()
  return (
    <Ecran titre="🏆 Classement de la semaine" retour={onRetour}>
      <p className="text-center text-indigo-900/70">
        Une bonne réponse = 1 point. Nouveau classement {jours === 1 ? 'demain' : `dans ${jours} jours`} (lundi).
      </p>
      <div role="tablist" className="flex flex-wrap justify-center gap-2">
        {NIVEAUX.map((n) => (
          <button
            key={n.niveau}
            role="tab"
            aria-selected={n.niveau === niveau}
            onClick={() => { if (n.niveau !== niveau) { setLignes('chargement'); setNiveau(n.niveau) } }}
            className={`rounded-full px-4 py-2 font-bold shadow ${n.niveau === niveau ? 'bg-indigo-600 text-white' : 'bg-white'}`}
          >
            Niv. {n.niveau} <span className="font-normal">{n.ages}</span>
          </button>
        ))}
      </div>

      {lignes === 'chargement' ? (
        <p className="text-center text-indigo-900/60">Chargement…</p>
      ) : lignes === null ? (
        <p className="rounded-2xl bg-orange-100 p-4 text-center font-bold">Le classement ne répond pas. Vérifie la connexion et réessaie.</p>
      ) : lignes.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center shadow">Personne n’a encore joué au niveau {niveau} cette semaine. À toi de commencer !</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {lignes.map((l, i) => {
            const coupure = i > 0 && l.rang > lignes[i - 1].rang + 1
            const moi = miens.has(l.joueur)
            return (
              <li key={l.joueur}>
                {coupure && <p className="py-1 text-center text-indigo-900/40" aria-hidden="true">⋯</p>}
                <div className={`flex items-center gap-3 rounded-2xl p-3 shadow ${moi ? 'bg-yellow-100 ring-2 ring-yellow-400' : 'bg-white'}`}>
                  <span className="w-10 text-center text-xl font-black">{MEDAILLES[l.rang - 1] ?? l.rang}</span>
                  <Avatar joueur={{ avatar: l.avatar, couleur: l.couleur ?? undefined }} taille="sm" />
                  <span className="flex-1 truncate text-lg font-bold">{l.pseudo}</span>
                  <span className="text-right">
                    <span className="text-xl font-black">{l.points}</span>
                    <span className="block text-xs text-indigo-900/60">{l.parties} {l.parties > 1 ? 'parties' : 'partie'}</span>
                  </span>
                </div>
              </li>
            )
          })}
        </ol>
      )}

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
        retirer. Seuls le nom ou le pseudo, l’avatar, le niveau et les bonnes réponses sont envoyés : jamais l’âge.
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
