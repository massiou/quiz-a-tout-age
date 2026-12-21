import { useState } from 'react'
import { Bouton, Ecran } from '../ui/Bouton'
import { AVATARS, NIVEAUX } from '../themes'
import { niveauPourAge } from '../banque'
import type { Joueur, Niveau } from '../types'
import { Avatar } from '../ui/Avatar'
import { nettoyerPseudo, pseudoGrossier } from '../securite/pseudo'
import { retirer } from '../classement'

const MAX = 6

export function Joueurs(props: {
  survie?: boolean
  mode: 'famille' | 'solo'
  joueurs: Joueur[]
  selection: string[]
  onChange: (joueurs: Joueur[], selection: string[]) => void
  /** Demande le code parental (s'il y en a un) avant une action sensible. */
  proteger: (raison: string, action: () => void) => void
  onSuite: () => void
  onRetour: () => void
}) {
  const { mode, joueurs, selection, onChange } = props
  const max = mode === 'solo' ? 1 : MAX
  const [nom, setNom] = useState('')
  const [avatar, setAvatar] = useState(AVATARS[joueurs.length % AVATARS.length])
  const [niveau, setNiveau] = useState<Niveau>(3)
  const [age, setAge] = useState('')
  const [refus, setRefus] = useState<string | null>(null)
  const changerAge = (v: string) => {
    setAge(v)
    const n = Number(v)
    if (v && Number.isInteger(n) && n >= 3 && n <= 120) setNiveau(niveauPourAge(n))
  }

  const ajouter = () => {
    const n = nettoyerPseudo(nom)
    if (!n) return
    if (pseudoGrossier(n)) return setRefus('Ce prénom contient un mot qui n’est pas permis. Choisis-en un autre.')
    setRefus(null)
    const a = Number(age)
    const j: Joueur = { id: crypto.randomUUID(), nom: n, avatar, niveau, ...(age && a > 0 ? { age: a } : {}) }
    const sel = mode === 'solo' ? [j.id] : selection.length < max ? [...selection, j.id] : selection
    onChange([...joueurs, j], sel)
    setNom('')
    setAge('')
    setAvatar(AVATARS[(joueurs.length + 1) % AVATARS.length])
  }
  const basculer = (id: string) => {
    if (selection.includes(id)) onChange(joueurs, selection.filter((s) => s !== id))
    else if (mode === 'solo') onChange(joueurs, [id])
    else if (selection.length < max) onChange(joueurs, [...selection, id])
  }
  const changerNiveau = (id: string, delta: number) =>
    onChange(
      joueurs.map((j) => (j.id === id ? { ...j, niveau: Math.min(5, Math.max(1, j.niveau + delta)) as Niveau } : j)),
      selection,
    )
  const supprimer = (id: string) => {
    const j = joueurs.find((x) => x.id === id)
    props.proteger(`Supprimer le joueur ${j?.nom ?? ''} ?`, () => {
      void retirer(id) // et du classement, s'il y était inscrit
      onChange(joueurs.filter((j) => j.id !== id), selection.filter((s) => s !== id))
    })
  }

  const pret = mode === 'solo' ? selection.length === 1 : selection.length >= 2

  return (
    <Ecran large titre={props.survie ? '❤️ Mode Survie' : mode === 'solo' ? 'Qui joue ?' : 'Les joueurs'} retour={props.onRetour}>
      {props.survie && (
        <p className="rounded-2xl bg-rose-50 p-4 font-bold text-rose-900">
          Tu as 3 vies. Une bonne réponse rapporte 1 point, une erreur coûte une vie.
          Tous les 5 points, tu montes d’un niveau jusqu’au niveau 5. Ton profil garde son niveau de départ.
        </p>
      )}
      <p className="text-indigo-900/70">
        {mode === 'solo' ? 'Choisis ton profil ou crée-le.' : `Touche un joueur pour le faire participer (2 à ${MAX}).`}{' '}
        Ajuste le niveau avec − et +.
      </p>

      {/* Sur ordinateur : les joueurs à gauche, le formulaire « Nouveau joueur » à droite. */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
        {joueurs.length > 0 && (
          <ul className="flex flex-col gap-3">
            {joueurs.map((j) => {
              const actif = selection.includes(j.id)
              const nv = NIVEAUX[j.niveau - 1]
              return (
                <li key={j.id} className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow ${actif ? 'ring-4 ring-indigo-500' : 'opacity-70'}`}>
                  <button onClick={() => basculer(j.id)} className="flex flex-1 items-center gap-3 text-left">
                    <Avatar joueur={j} />
                    <span>
                      <span className="block text-xl font-bold">{j.nom}</span>
                      <span className="text-sm text-indigo-900/60">{j.age ? `${j.age} ans · ` : ''}Niveau {j.niveau} · {nv.nom} ({nv.ages})</span>
                    </span>
                  </button>
                  <div className="flex items-center gap-1">
                    <button aria-label="Niveau plus facile" onClick={() => changerNiveau(j.id, -1)} disabled={j.niveau === 1} className="h-10 w-10 rounded-full bg-indigo-100 text-xl font-bold disabled:opacity-30">−</button>
                    <button aria-label="Niveau plus difficile" onClick={() => changerNiveau(j.id, 1)} disabled={j.niveau === 5} className="h-10 w-10 rounded-full bg-indigo-100 text-xl font-bold disabled:opacity-30">+</button>
                    <button aria-label={`Supprimer ${j.nom}`} onClick={() => supprimer(j.id)} className="h-10 w-10 rounded-full text-lg text-indigo-900/40">✕</button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        <section className="flex flex-col gap-3 rounded-2xl bg-white/70 p-4 lg:col-start-2 lg:p-6">
          <h2 className="text-lg font-bold">Nouveau joueur</h2>
          <input
            value={nom}
            onChange={(e) => { setNom(e.target.value); setRefus(null) }}
            onKeyDown={(e) => e.key === 'Enter' && ajouter()}
            placeholder="Prénom"
            maxLength={16}
            className="rounded-xl border-2 border-indigo-200 bg-white px-4 py-3 text-xl outline-none focus:border-indigo-500"
          />
          {refus && <p className="text-sm font-bold text-red-700">{refus}</p>}
          <p className="text-xs text-indigo-900/60">Un prénom ou un surnom suffit, sans nom de famille.</p>
          <label className="flex items-center gap-3">
            <span className="font-bold">Âge</span>
            <input
              value={age}
              onChange={(e) => changerAge(e.target.value.replace(/\D/g, ''))}
              inputMode="numeric"
              placeholder="ans"
              maxLength={3}
              aria-label="Âge"
              className="w-24 rounded-xl border-2 border-indigo-200 bg-white px-3 py-2 text-xl outline-none focus:border-indigo-500"
            />
            <span className="text-sm text-indigo-900/60">facultatif, choisit le niveau tout seul</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {AVATARS.map((a) => (
              <button key={a} onClick={() => setAvatar(a)} className={`h-12 w-12 rounded-xl text-3xl ${a === avatar ? 'bg-indigo-200 ring-2 ring-indigo-500' : 'bg-white'}`}>
                {a}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-5 gap-2">
            {NIVEAUX.map((n) => (
              <button
                key={n.niveau}
                onClick={() => setNiveau(n.niveau)}
                className={`rounded-xl px-1 py-2 text-center ${n.niveau === niveau ? 'bg-indigo-600 text-white' : 'bg-white'}`}
              >
                <span className="block text-lg font-bold">{n.niveau}</span>
                <span className="block text-xs leading-tight">{n.ages}</span>
              </button>
            ))}
          </div>
          <p className="text-sm text-indigo-900/60">
            {NIVEAUX[niveau - 1].nom} : {NIVEAUX[niveau - 1].classe}
          </p>
          <Bouton variante="secondaire" onClick={ajouter} disabled={!nom.trim()}>+ Ajouter</Bouton>
        </section>
      </div>

      <Bouton onClick={props.onSuite} disabled={!pret} className="mt-auto lg:self-center lg:w-full lg:max-w-md">
        {props.survie ? 'Commencer la survie' : 'Continuer'}
      </Bouton>
    </Ecran>
  )
}
