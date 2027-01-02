import type { Revision } from './revisions'
import { jourLocal, type BilanQuotidien } from './quotidien'
import { NIVEAUX, THEMES } from './themes'
import type { Niveau, PartieJouee, ThemeId } from './types'

/**
 * Progression cumulée d'un joueur, mise à jour après chaque partie.
 * Elle est gardée à part de l'historique : effacer l'historique ne fait pas perdre les badges ni les avatars.
 */
export interface Progression {
  survie?: { parties: number; record: number }
  revisions?: Revision[]
  quotidien?: BilanQuotidien
  parties: number
  bonnes: number
  /** Parties sans faute d'au moins 5 questions. */
  sansFaute: number
  /** Parties en famille gagnées (égalités comprises). */
  victoires: number
  /** Nombre de jours différents où le joueur a joué, et le dernier (AAAA-MM-JJ). */
  jours: number
  dernierJour: string
  /** Bonnes réponses par thème. */
  parTheme: Partial<Record<ThemeId, number>>
  /** Bonnes réponses par case de la carte, clé `theme|niveau`. */
  carte: Record<string, number>
  /** Niveaux où le joueur a réussi une partie à 80 % ou plus (au moins 5 questions). */
  niveauxReussis: Niveau[]
  /** Badges obtenus, avec leur date. */
  badges: Record<string, string>
}

export const progressionVide = (): Progression => ({
  parties: 0,
  bonnes: 0,
  sansFaute: 0,
  victoires: 0,
  jours: 0,
  dernierJour: '',
  parTheme: {},
  carte: {},
  niveauxReussis: [],
  badges: {},
})

export const cleCase = (t: ThemeId, n: Niveau) => `${t}|${n}`

/** Ajoute une partie terminée à la progression (sans toucher aux badges). */
export function ajouterPartie(p: Progression, partie: PartieJouee): Progression {
  // Jour du joueur, pas celui de Greenwich : une partie jouée à 0 h 30 compte pour la journée qui commence.
  const jour = jourLocal(new Date(partie.date))
  const parTheme = { ...p.parTheme }
  const carte = { ...p.carte }
  for (const [t, v] of Object.entries(partie.parTheme) as [ThemeId, { bonnes: number }][]) {
    parTheme[t] = (parTheme[t] ?? 0) + v.bonnes
    const cle = cleCase(t, partie.niveau)
    carte[cle] = (carte[cle] ?? 0) + v.bonnes
  }
  const reussi = partie.total >= 5 && partie.bonnes / partie.total >= 0.8
  return {
    ...p,
    parties: p.parties + 1,
    bonnes: p.bonnes + partie.bonnes,
    sansFaute: p.sansFaute + (partie.total >= 5 && partie.bonnes === partie.total ? 1 : 0),
    victoires: p.victoires + (partie.gagne ? 1 : 0),
    jours: jour !== p.dernierJour ? p.jours + 1 : p.jours,
    dernierJour: jour,
    parTheme,
    carte,
    niveauxReussis: reussi && !p.niveauxReussis.includes(partie.niveau) ? [...p.niveauxReussis, partie.niveau] : p.niveauxReussis,
  }
}

/** Reconstruit la progression d'un joueur à partir de son historique (joueurs créés avant les badges). */
export function depuisHistorique(parties: readonly PartieJouee[]): Progression {
  const triees = [...parties].sort((a, b) => a.date.localeCompare(b.date))
  return triees.reduce(ajouterPartie, progressionVide())
}

// ---------- Carte de progression ----------

/** Bonnes réponses qu'il faut dans une case (thème × niveau) pour 1, 2 et 3 étoiles. */
export const PALIERS_ETOILES = [3, 10, 25] as const
export const etoilesCase = (bonnes: number) => PALIERS_ETOILES.filter((s) => bonnes >= s).length
// Les cases d'un thème réservé aux grands (ex. NBA, niveau 5) ne comptent qu'à partir de son niveau.
export const ETOILES_MAX = THEMES.reduce((s, t) => s + NIVEAUX.filter((n) => n.niveau >= (t.niveauMin ?? 1)).length, 0) * PALIERS_ETOILES.length

export function totalEtoiles(p: Progression): number {
  return Object.values(p.carte).reduce((s, b) => s + etoilesCase(b), 0)
}

// ---------- Badges ----------

export interface Badge {
  id: string
  emoji: string
  nom: string
  description: string
  /** Avancement : valeur actuelle et objectif. */
  avance: (p: Progression) => { valeur: number; objectif: number }
}

const compteur = (objectif: number, lire: (p: Progression) => number) => (p: Progression) => ({ valeur: Math.min(lire(p), objectif), objectif })

const GENERAUX: Badge[] = [
  { id: 'survie-debut', emoji: '❤️', nom: 'Trois vies', description: 'Terminer une partie de survie', avance: compteur(1, p => p.survie?.parties ?? 0) },
  { id: 'survie-dix', emoji: '🛡️', nom: 'Tenace', description: 'Atteindre 10 points en survie', avance: compteur(10, p => p.survie?.record ?? 0) },
  { id: 'survie-vingt', emoji: '🔥', nom: 'Inarrêtable', description: 'Atteindre 20 points en survie', avance: compteur(20, p => p.survie?.record ?? 0) },
  { id: 'quotidien', emoji: '🏅', nom: 'Défi relevé', description: 'Réussir un défi quotidien', avance: compteur(1, p => p.quotidien?.medailles ?? 0) },
  { id: 'premiere', emoji: '🎉', nom: 'Première partie', description: 'Terminer une partie', avance: compteur(1, (p) => p.parties) },
  { id: 'habitue', emoji: '🎲', nom: 'Habitué', description: 'Terminer 10 parties', avance: compteur(10, (p) => p.parties) },
  { id: 'pilier', emoji: '🏛️', nom: 'Pilier du quiz', description: 'Terminer 50 parties', avance: compteur(50, (p) => p.parties) },
  { id: 'cent', emoji: '💪', nom: 'Cent bonnes réponses', description: '100 bonnes réponses en tout', avance: compteur(100, (p) => p.bonnes) },
  { id: 'cinq-cents', emoji: '🚀', nom: 'Fusée', description: '500 bonnes réponses en tout', avance: compteur(500, (p) => p.bonnes) },
  { id: 'sans-faute', emoji: '💯', nom: 'Sans faute', description: 'Une partie sans erreur (5 questions ou plus)', avance: compteur(1, (p) => p.sansFaute) },
  { id: 'perfection', emoji: '🌟', nom: 'Perfectionniste', description: '5 parties sans faute', avance: compteur(5, (p) => p.sansFaute) },
  { id: 'victoire', emoji: '🏆', nom: 'Victoire', description: 'Gagner une partie en famille', avance: compteur(1, (p) => p.victoires) },
  { id: 'champion', emoji: '👑', nom: 'Champion de la maison', description: 'Gagner 10 parties en famille', avance: compteur(10, (p) => p.victoires) },
  { id: 'regulier', emoji: '📅', nom: 'Régulier', description: 'Jouer 3 jours différents', avance: compteur(3, (p) => p.jours) },
  { id: 'fidele', emoji: '🗓️', nom: 'Fidèle', description: 'Jouer 10 jours différents', avance: compteur(10, (p) => p.jours) },
  { id: 'curieux', emoji: '🧭', nom: 'Curieux', description: `Une bonne réponse dans chacun des ${THEMES.length} thèmes`, avance: compteur(THEMES.length, (p) => THEMES.filter((t) => (p.parTheme[t.id] ?? 0) > 0).length) },
  { id: 'cartographe', emoji: '🗺️', nom: 'Cartographe', description: `Gagner ${ETOILES_MAX / 3} étoiles sur la carte`, avance: compteur(ETOILES_MAX / 3, totalEtoiles) },
]

/** Trois paliers par thème : bronze, argent, or. */
const PALIERS_THEME = [
  { cle: 'bronze', objectif: 10, medaille: '🥉', titre: 'Apprenti' },
  { cle: 'argent', objectif: 50, medaille: '🥈', titre: 'Fort' },
  { cle: 'or', objectif: 150, medaille: '🥇', titre: 'As' },
] as const

const PAR_THEME: Badge[] = THEMES.flatMap((t) =>
  PALIERS_THEME.map((pal) => ({
    id: `${t.id}-${pal.cle}`,
    emoji: t.emoji,
    nom: `${pal.titre} en ${t.nom}`,
    description: `${pal.objectif} bonnes réponses en ${t.nom} ${pal.medaille}`,
    avance: compteur(pal.objectif, (p) => p.parTheme[t.id] ?? 0),
  })),
)

const PAR_NIVEAU: Badge[] = NIVEAUX.map((n) => ({
  id: `niveau-${n.niveau}`,
  emoji: ['🌱', '🔎', '🧗', '🎓', '🧙'][n.niveau - 1],
  nom: `Diplôme ${n.nom}`,
  description: `Réussir 80 % d'une partie au niveau ${n.niveau}`,
  avance: compteur(1, (p) => (p.niveauxReussis.includes(n.niveau) ? 1 : 0)),
}))

export const BADGES: Badge[] = [...GENERAUX, ...PAR_THEME, ...PAR_NIVEAU]
export const badge = (id: string) => BADGES.find((b) => b.id === id)
/** Médaille d'un badge de thème (pour l'affichage), sinon null. */
export const medaille = (b: Badge) => PALIERS_THEME.find((pal) => b.id.endsWith(`-${pal.cle}`))?.medaille ?? null

const atteint = (b: Badge, p: Progression) => {
  const a = b.avance(p)
  return a.valeur >= a.objectif
}

/** Ajoute les badges nouvellement atteints. Un badge obtenu le reste toujours. */
export function attribuerBadges(p: Progression, date: string): { progression: Progression; nouveaux: Badge[] } {
  const nouveaux = BADGES.filter((b) => !p.badges[b.id] && atteint(b, p))
  if (nouveaux.length === 0) return { progression: p, nouveaux }
  const badges = { ...p.badges }
  for (const b of nouveaux) badges[b.id] = date
  return { progression: { ...p, badges }, nouveaux }
}

// ---------- Avatars et couleurs à débloquer ----------

export type Condition = { badges: number } | { etoiles: number } | { badge: string }

export function conditionRemplie(c: Condition, p: Progression): boolean {
  if ('badges' in c) return Object.keys(p.badges).length >= c.badges
  if ('etoiles' in c) return totalEtoiles(p) >= c.etoiles
  return Boolean(p.badges[c.badge])
}

export function texteCondition(c: Condition): string {
  if ('badges' in c) return `${c.badges} badges`
  if ('etoiles' in c) return `${c.etoiles} étoiles sur la carte`
  const b = badge(c.badge)
  return b ? `badge « ${b.nom} »` : 'un badge'
}

/** Avatars gagnés en jouant (les avatars de base restent libres). */
export const AVATARS_A_GAGNER: { avatar: string; condition: Condition }[] = [
  { avatar: '🐢', condition: { badge: 'premiere' } },
  { avatar: '🦉', condition: { badge: 'sans-faute' } },
  { avatar: '🦋', condition: { badge: 'curieux' } },
  { avatar: '🐳', condition: { badge: 'regulier' } },
  { avatar: '🦜', condition: { badges: 5 } },
  { avatar: '🦩', condition: { etoiles: 10 } },
  { avatar: '🐲', condition: { badge: 'victoire' } },
  { avatar: '🤖', condition: { badge: 'maths-argent' } },
  { avatar: '🧑‍🚀', condition: { badge: 'sciences-argent' } },
  { avatar: '🦕', condition: { badge: 'histoire-geo-argent' } },
  { avatar: '✍️', condition: { badge: 'francais-argent' } },
  { avatar: '🌻', condition: { badge: 'nature-argent' } },
  { avatar: '🎸', condition: { badge: 'divertissement-argent' } },
  { avatar: '🦸', condition: { badges: 12 } },
  { avatar: '🧙', condition: { badge: 'niveau-5' } },
  { avatar: '👽', condition: { etoiles: 30 } },
  { avatar: '🐉', condition: { badge: 'champion' } },
  { avatar: '🦚', condition: { badges: 25 } },
]

export interface Couleur { id: string; nom: string; fond: string; condition: Condition | null }

/** Couleurs de fond de l'avatar. Les deux premières sont libres. */
export const COULEURS: Couleur[] = [
  { id: 'lavande', nom: 'Lavande', fond: '#e0e7ff', condition: null },
  { id: 'soleil', nom: 'Soleil', fond: '#fef08a', condition: null },
  { id: 'menthe', nom: 'Menthe', fond: '#bbf7d0', condition: { etoiles: 3 } },
  { id: 'ciel', nom: 'Ciel', fond: '#bae6fd', condition: { badges: 3 } },
  { id: 'corail', nom: 'Corail', fond: '#fecaca', condition: { etoiles: 15 } },
  { id: 'bonbon', nom: 'Bonbon', fond: '#fbcfe8', condition: { badges: 8 } },
  { id: 'orange', nom: 'Orange', fond: '#fed7aa', condition: { etoiles: 25 } },
  { id: 'nuit', nom: 'Nuit étoilée', fond: 'linear-gradient(135deg,#312e81,#7c3aed)', condition: { badges: 15 } },
  { id: 'or', nom: 'Or', fond: 'linear-gradient(135deg,#fde68a,#f59e0b)', condition: { badges: 20 } },
  { id: 'arc-en-ciel', nom: 'Arc-en-ciel', fond: 'linear-gradient(135deg,#fca5a5,#fde68a,#86efac,#93c5fd,#c4b5fd)', condition: { etoiles: 45 } },
]
export const couleur = (id?: string) => COULEURS.find((c) => c.id === id) ?? COULEURS[0]

/** Avatars et couleurs débloqués entre deux états de la progression. */
export function deblocages(avant: Progression, apres: Progression) {
  return {
    avatars: AVATARS_A_GAGNER.filter((a) => !conditionRemplie(a.condition, avant) && conditionRemplie(a.condition, apres)).map((a) => a.avatar),
    couleurs: COULEURS.filter((c) => c.condition && !conditionRemplie(c.condition, avant) && conditionRemplie(c.condition, apres)),
  }
}

/** Ce que le joueur a gagné à la fin d'une partie. */
export interface Gains { medaille?: boolean; badges: Badge[]; avatars: string[]; couleurs: Couleur[] }
