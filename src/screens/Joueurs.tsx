import { useState } from 'react'
import { BarreAction, Bouton, Ecran } from '../ui/Bouton'
import { AVATARS, NIVEAUX, THEMES, resumeThemes } from '../themes'
import { niveauPourAge } from '../banque'
import type { Joueur, Niveau, ThemeId } from '../types'
import { Avatar } from '../ui/Avatar'
import { nettoyerPseudo, pseudoGrossier } from '../securite/pseudo'
import { oublierProfils, retirer } from '../classement'

const MAX = 6
const NIVEAU_DEPART: Niveau = 3

const groupeDe = (joueurs: Joueur[], ids: string[]) => ids.map((id) => joueurs.find((j) => j.id === id)).filter((j): j is Joueur => !!j)

export function Joueurs(props: {
  survie?: boolean
  mode: 'famille' | 'solo'
  joueurs: Joueur[]
  selection: string[]
  onChange: (joueurs: Joueur[], selection: string[]) => void
  /** Demande le code parental (s'il y en a un) avant une action sensible. */
  proteger: (raison: string, action: () => void) => void
  /** Reçoit les joueurs de la partie, y compris celui qu'on vient d'écrire. */
  onSuite: (groupe: Joueur[]) => void
  libelleSuite?: string
  /** Partie sur cet appareil : thèmes choisis, et ouverture des réglages (facultatifs), même si les joueurs ne sont pas encore prêts. */
  themes?: { choisis: ThemeId[]; onChoisir: () => void }
  onRetour: () => void
}) {
  const { mode, joueurs, selection, onChange } = props
  const max = mode === 'solo' ? 1 : MAX
  const [nom, setNom] = useState('')
  const [avatar, setAvatar] = useState(AVATARS[joueurs.length % AVATARS.length])
  const [niveau, setNiveau] = useState<Niveau>(NIVEAU_DEPART)
  const [age, setAge] = useState('')
  /** Formulaire ouvert à la demande ; il l'est toujours tant qu'il manque des joueurs. */
  const [ouvert, setOuvert] = useState(false)
  const [refus, setRefus] = useState<string | null>(null)
  const changerAge = (v: string) => {
    setAge(v)
    const n = Number(v)
    if (v && Number.isInteger(n) && n >= 3 && n <= 120) setNiveau(niveauPourAge(n))
  }

  /** Ajoute le joueur écrit dans le formulaire. Renvoie les joueurs de la partie, ou null si le prénom est refusé. */
  const ajouter = (): Joueur[] | null => {
    const n = nettoyerPseudo(nom)
    if (!n) return null
    if (pseudoGrossier(n)) {
      setRefus('Ce prénom contient un mot qui n’est pas permis. Choisis-en un autre.')
      return null
    }
    setRefus(null)
    const a = Number(age)
    const j: Joueur = { id: crypto.randomUUID(), nom: n, avatar, niveau, ...(age && a > 0 ? { age: a } : {}) }
    const sel = mode === 'solo' ? [j.id] : selection.length < max ? [...selection, j.id] : selection
    onChange([...joueurs, j], sel)
    setNom('')
    setAge('')
    setAvatar(AVATARS[(joueurs.length + 1) % AVATARS.length])
    setNiveau(NIVEAU_DEPART)
    setOuvert(false)
    return groupeDe([...joueurs, j], sel)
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
      oublierProfils([id]) // et des statistiques de jeu
      onChange(joueurs.filter((j) => j.id !== id), selection.filter((s) => s !== id))
    })
  }

  const minimum = mode === 'solo' ? 1 : 2
  const formulaire = ouvert || joueurs.length < minimum
  const ecrit = formulaire && nettoyerPseudo(nom) !== ''
  // Un prénom écrit mais pas encore ajouté compte : le bouton principal l'ajoute avant de continuer.
  const prets = mode === 'solo' && ecrit ? 1 : Math.min(max, selection.length + Number(ecrit))
  const pret = prets >= minimum
  const manque =
    mode === 'solo' ? (joueurs.length ? 'Choisis un joueur' : 'Écris ton prénom')
      : joueurs.length + Number(ecrit) >= 2 ? 'Choisis au moins 2 joueurs'
        : joueurs.length + Number(ecrit) === 1 ? 'Ajoute encore un joueur' : 'Ajoute 2 joueurs'
  const continuer = (suite: (groupe: Joueur[]) => void) => {
    const groupe = ecrit ? ajouter() : groupeDe(joueurs, selection)
    if (groupe) suite(groupe)
  }

  return (
    <Ecran large titre={props.survie ? '❤️ Mode Survie' : mode === 'solo' ? 'Qui joue ?' : 'Les joueurs'} retour={props.onRetour}>
      {props.survie && (
        <p className="rounded-2xl bg-rose-50 p-4 font-bold text-rose-900">
          Tu as 3 vies. Une bonne réponse rapporte 1 point, une erreur coûte une vie.
          Tous les 5 points, tu montes d’un niveau jusqu’au niveau 5. Ton profil garde son niveau de départ.
        </p>
      )}
      <p className="text-indigo-900/70">
        {joueurs.length === 0
          ? mode === 'solo' ? 'Ton prénom, ton âge, et c’est parti.' : 'Ajoute chaque joueur. Son âge choisit des questions à son niveau.'
          : `${mode === 'solo' ? 'Touche ton profil.' : `Touche un joueur pour l’ajouter ou le retirer (2 à ${MAX}).`} − et + changent la difficulté.`}
      </p>

      {/* Sur ordinateur : les joueurs à gauche, le formulaire « Nouveau joueur » à droite. */}
      <div className={`flex flex-col gap-5 ${joueurs.length > 0 ? 'lg:grid lg:grid-cols-2 lg:items-start lg:gap-8' : 'lg:mx-auto lg:w-full lg:max-w-xl'}`}>
        {joueurs.length > 0 && (
          <ul className="flex flex-col gap-3">
            {joueurs.map((j) => {
              const actif = selection.includes(j.id)
              const nv = NIVEAUX[j.niveau - 1]
              return (
                <li key={j.id} className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow ${actif ? 'ring-4 ring-indigo-500' : 'opacity-70'}`}>
                  <button aria-pressed={actif} onClick={() => basculer(j.id)} className="flex flex-1 items-center gap-3 text-left">
                    <Avatar joueur={j} />
                    <span>
                      <span className="block text-xl font-bold">{j.nom}</span>
                      <span className="text-sm text-indigo-900/60">{j.age ? `${j.age} ans · ` : ''}Niveau {j.niveau} · {nv.nom}</span>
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

        {!formulaire ? (
          <Bouton variante="secondaire" onClick={() => setOuvert(true)}>+ Nouveau joueur</Bouton>
        ) : (
        <form
          className="flex flex-col gap-3 rounded-2xl bg-white/70 p-4 lg:col-start-2 lg:p-6"
          onSubmit={(e) => {
            e.preventDefault()
            // En solo, le prénom écrit est celui qui joue : « OK » au clavier lance la suite.
            if (mode === 'solo') { if (ecrit) continuer(props.onSuite) } else ajouter()
          }}
        >
          <h2 className="text-lg font-bold">{joueurs.length || mode === 'famille' ? `Joueur ${joueurs.length + 1}` : 'Toi'}</h2>
          <input
            value={nom}
            onChange={(e) => { setNom(e.target.value); setRefus(null) }}
            aria-label="Prénom"
            autoComplete="off"
            enterKeyHint={mode === 'solo' ? 'go' : 'done'}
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
            <span className="text-sm text-indigo-900/60">Niveau {niveau} · {NIVEAUX[niveau - 1].nom}</span>
          </label>
          <details>
            <summary className="cursor-pointer py-1 font-bold text-indigo-700">{avatar} Changer l’avatar ou le niveau</summary>
          <div className="mt-3 flex flex-wrap gap-2">
            {AVATARS.map((a) => (
              <button type="button" aria-label={`Avatar ${a}`} aria-pressed={a === avatar} key={a} onClick={() => setAvatar(a)} className={`h-12 w-12 rounded-xl text-3xl ${a === avatar ? 'bg-indigo-200 ring-2 ring-indigo-500' : 'bg-white'}`}>
                {a}
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-5 gap-2">
            {NIVEAUX.map((n) => (
              <button
                type="button"
                aria-pressed={n.niveau === niveau}
                key={n.niveau}
                onClick={() => setNiveau(n.niveau)}
                className={`rounded-xl px-1 py-2 text-center ${n.niveau === niveau ? 'bg-indigo-600 text-white' : 'bg-white'}`}
              >
                <span className="block text-lg font-bold">{n.niveau}</span>
                <span className="block text-xs leading-tight">{n.ages}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-indigo-900/60">
            {NIVEAUX[niveau - 1].nom} : {NIVEAUX[niveau - 1].classe}
          </p>
          </details>
          {mode === 'famille'
            ? <Bouton type="submit" variante="secondaire" disabled={!ecrit}>+ Ajouter</Bouton>
            // Sans bouton d'envoi, « OK » au clavier ne validerait pas le formulaire : le bouton visible est en bas de l'écran.
            : <button type="submit" hidden />}
        </form>
        )}
      </div>

      <BarreAction>
        {props.themes && <CarteThemes choisis={props.themes.choisis} onClick={() => continuer(props.themes!.onChoisir)} />}
        <Bouton onClick={() => continuer(props.onSuite)} disabled={!pret}>{pret ? props.libelleSuite ?? 'Continuer' : manque}</Bouton>
      </BarreAction>
    </Ecran>
  )
}

/** Toujours visible au-dessus de « C'est parti ! » : un nouveau joueur voit les thèmes et sait qu'il peut les choisir. */
function CarteThemes({ choisis, onClick }: { choisis: ThemeId[]; onClick: () => void }) {
  const resume = resumeThemes(choisis)
  return (
    <button onClick={onClick} aria-label={`Thèmes : ${resume}. Choisir les thèmes et les réglages`}
      className="rounded-2xl border-2 border-indigo-200 bg-white px-3 py-2 text-left transition hover:border-indigo-400">
      <span className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate font-bold">Thèmes : {resume}</span>
        <span className="shrink-0 rounded-full bg-indigo-100 px-3 py-1 text-sm font-bold text-indigo-700">Choisir ›</span>
      </span>
      <span className="mt-1 flex justify-between" aria-hidden="true">
        {THEMES.map((t) => <span key={t.id} className={choisis.includes(t.id) ? '' : 'opacity-25 grayscale'}>{t.emoji}</span>)}
      </span>
    </button>
  )
}
