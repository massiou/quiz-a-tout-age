/**
 * Classement de la semaine, par niveau, sans compte.
 *
 * Réservé aux joueurs de 16 ans et plus (âge indiqué, ou niveau 5 « 16 ans et + » si l'âge n'est pas indiqué).
 * Chacun est inscrit tout seul à sa première partie, sous son nom (nettoyé, remplacé s'il est grossier).
 * L'appareil tire alors un identifiant et un jeton secret, gardés dans le navigateur (quiz.classement) : le jeton seul permet
 * d'envoyer des scores pour ce joueur ou de le retirer du classement. Le service (Supabase, voir supabase/classement.sql)
 * n'en garde qu'une empreinte. Dans l'espace parents, on peut changer le pseudo ou retirer un joueur ; un joueur retiré
 * n'est plus inscrit tout seul (quiz.classement.refus).
 *
 * Seuls le nom (ou le pseudo choisi), l'avatar, sa couleur, le niveau et les bonnes réponses par thème sont envoyés :
 * jamais l'âge ni les questions.
 *
 * Le classement compte le taux de réussite, pas le nombre de parties : score = (bonnes + 5) / (questions + 10), comme si chacun
 * partait de 10 questions réussies à moitié. Il faut 20 questions dans la semaine pour être classé (10 dans un onglet de thème). Le service est choisi au build avec VITE_SUPABASE_URL et VITE_SUPABASE_CLE ; sans eux,
 * le classement n'existe pas dans cette version du site.
 *
 * Les scores sont calculés sur l'appareil : un tricheur qui lit le code peut envoyer un faux score. Le service limite les dégâts
 * (20 parties par heure, 15 questions au plus par partie).
 */

import type { Joueur, Niveau, PartieJouee, ThemeId } from './types'
import { adresseClassement } from './compteur'
import { aleatoire, versBase64Url } from './securite/sha256'
import { nettoyerPseudo, pseudoAffichable, pseudoGrossier } from './securite/pseudo'

const SERVICE = adresseClassement(import.meta.env.VITE_SUPABASE_URL)
const CLE = (import.meta.env.VITE_SUPABASE_CLE as string | undefined)?.trim() ?? ''
/** Le classement existe dans cette version du site. */
export const classementActif = SERVICE !== null && CLE !== ''

const CLE_INSCRITS = 'quiz.classement'
const CLE_REFUS = 'quiz.classement.refus'

/** Inscription d'un joueur de cet appareil au classement. */
export interface Inscription {
  id: string
  jeton: string
  pseudo: string
}

/** Questions qu'il faut avoir jouées dans la semaine pour être classé (au général, puis dans un thème). */
export const MIN_QUESTIONS = 20
export const MIN_QUESTIONS_THEME = 10

/** Ligne du classement renvoyée par le service. */
export interface Ligne {
  /** null : joueur de cet appareil, pas encore classé (trop peu de questions). */
  rang: number | null
  joueur: string
  pseudo: string
  avatar: string
  couleur: string | null
  /** Bonnes réponses de la semaine. */
  points: number
  /** Questions jouées dans la semaine (null : service pas encore mis à jour, qui ne le renvoie pas). */
  total: number | null
  parties: number
}

/** Même calcul que le service : taux de réussite corrigé pour ceux qui ont peu joué. */
export const scoreLisse = (bonnes: number, total: number) => (bonnes + 5) / (total + 10)

/** Résultat d'une partie dans un thème. En survie, le niveau change en cours de partie : il est donné pour chaque ligne. */
export interface DetailTheme { theme: ThemeId; bonnes: number; total: number; niveau?: Niveau }

/** Détail par thème d'une partie, au format attendu par le service (thèmes sans question retirés). */
export function detailThemes(parTheme: PartieJouee['parTheme']): DetailTheme[] {
  return (Object.entries(parTheme) as [ThemeId, { bonnes: number; total: number }][])
    .filter(([, t]) => t && t.total > 0)
    .map(([theme, t]) => ({ theme, bonnes: t.bonnes, total: t.total }))
}

export function chargerInscrits(): Record<string, Inscription> {
  try {
    const brut = JSON.parse(localStorage.getItem(CLE_INSCRITS) ?? '{}') as unknown
    return typeof brut === 'object' && brut !== null && !Array.isArray(brut) ? (brut as Record<string, Inscription>) : {}
  } catch {
    return {}
  }
}
function sauverInscrits(i: Record<string, Inscription>) {
  try {
    localStorage.setItem(CLE_INSCRITS, JSON.stringify(i))
  } catch {
    /* stockage indisponible */
  }
}
export const inscription = (joueurId: string): Inscription | null => chargerInscrits()[joueurId] ?? null

/** Joueurs retirés du classement dans l'espace parents : ils ne sont plus inscrits tout seuls. */
export function chargerRefus(): string[] {
  try {
    const r = JSON.parse(localStorage.getItem(CLE_REFUS) ?? '[]') as unknown
    return Array.isArray(r) ? r.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
function sauverRefus(ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(CLE_REFUS, JSON.stringify([...new Set(ids)]))
    else localStorage.removeItem(CLE_REFUS)
  } catch {
    /* stockage indisponible */
  }
}

export const AGE_MIN = 16

/** Le joueur peut apparaître au classement : 16 ans et plus, ou niveau 5 (« 16 ans et + ») si son âge n'est pas indiqué. */
export function ageAutorise(j: Pick<Joueur, 'age' | 'niveau'>): boolean {
  return j.age ? j.age >= AGE_MIN : j.niveau === 5
}

/** Pseudo donné automatiquement : le nom du joueur, nettoyé, ou « Joueur mystère » s'il est trop court ou grossier. */
export function pseudoAuto(nom: string): string {
  const p = pseudoAffichable(nom)
  return Array.from(p).length < 2 ? 'Joueur mystère' : p
}

/** Vérifie un pseudo pour le classement : null s'il convient, sinon la raison du refus. */
export function erreurPseudo(pseudo: string): string | null {
  const p = nettoyerPseudo(pseudo)
  if (Array.from(p).length < 2) return 'Le pseudo doit avoir au moins 2 caractères.'
  if (pseudoGrossier(p)) return 'Ce pseudo n’est pas accepté. Choisis-en un autre.'
  return null
}

/** Nombre de bonnes réponses qu'une partie apporte au classement : le bonus de rapidité, facultatif, n'est pas compté. */
export function pointsClassement(bonnes: number, total: number): { bonnes: number; total: number } | null {
  if (!Number.isInteger(bonnes) || !Number.isInteger(total) || total < 1 || total > 15 || bonnes < 0 || bonnes > total) return null
  return { bonnes, total }
}

export async function appeler<T>(fonction: string, corps: Record<string, unknown>): Promise<T> {
  if (!SERVICE || !CLE) throw new Error('classement non configuré')
  const r = await fetch(`${SERVICE}/rest/v1/rpc/${fonction}`, {
    method: 'POST',
    headers: { apikey: CLE, 'Content-Type': 'application/json' },
    body: JSON.stringify(corps),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  })
  if (!r.ok) throw new Error(`classement ${fonction} : ${r.status}`)
  return (await r.json()) as T
}

const profil = (i: Inscription, j: Pick<Joueur, 'avatar' | 'couleur'>) => ({
  p_id: i.id,
  p_jeton: i.jeton,
  p_pseudo: i.pseudo,
  p_avatar: j.avatar,
  p_couleur: j.couleur ?? null,
})

/** Inscrit le joueur (ou change son pseudo). Renvoie false s'il a moins de 16 ans, ou si le service refuse ou ne répond pas. */
export async function inscrire(joueur: Joueur, pseudo: string): Promise<boolean> {
  if (!ageAutorise(joueur)) return false
  const tous = chargerInscrits()
  const avant = tous[joueur.id]
  const i: Inscription = { id: avant?.id ?? crypto.randomUUID(), jeton: avant?.jeton ?? versBase64Url(aleatoire(32)), pseudo: nettoyerPseudo(pseudo) }
  try {
    if (!(await appeler<boolean>('classement_inscrire', profil(i, joueur)))) return false
  } catch {
    return false
  }
  // Relu après l'attente : en famille, plusieurs joueurs s'inscrivent en même temps.
  sauverInscrits({ ...chargerInscrits(), [joueur.id]: i })
  sauverRefus(chargerRefus().filter((id) => id !== joueur.id))
  return true
}

/**
 * Retire le joueur du classement (et toutes ses parties chez le service). Oublié sur l'appareil même si le service ne répond pas.
 * Avec refuser, il ne sera plus inscrit tout seul à sa prochaine partie (retrait demandé dans l'espace parents).
 */
export async function retirer(joueurId: string, refuser = false): Promise<boolean> {
  if (refuser) sauverRefus([...chargerRefus(), joueurId])
  const tous = chargerInscrits()
  const i = tous[joueurId]
  if (!i) return true
  delete tous[joueurId]
  sauverInscrits(tous)
  try {
    return await appeler<boolean>('classement_retirer', { p_id: i.id, p_jeton: i.jeton })
  } catch {
    return false
  }
}

/**
 * Envoie la partie d'un joueur, en l'inscrivant d'abord sous son nom s'il ne l'est pas encore
 * (sauf s'il a été retiré dans l'espace parents). Les erreurs sont ignorées : le jeu continue.
 */
export async function envoyerPartie(
  joueur: Joueur,
  niveau: Niveau,
  bonnes: number,
  total: number,
  parTheme: PartieJouee['parTheme'] = {},
): Promise<void> {
  const pts = pointsClassement(bonnes, total)
  if (!classementActif || !pts) return
  if (!ageAutorise(joueur)) {
    // Moins de 16 ans (âge ou niveau changé depuis) : retiré s'il était inscrit.
    if (inscription(joueur.id)) await retirer(joueur.id)
    return
  }
  if (!inscription(joueur.id)) {
    if (chargerRefus().includes(joueur.id) || !(await inscrire(joueur, pseudoAuto(joueur.nom)))) return
  }
  const i = inscription(joueur.id)
  if (!i) return
  try {
    // Pseudo, avatar et couleur à jour, puis la partie.
    await appeler('classement_inscrire', profil(i, joueur))
    const partie = { p_id: i.id, p_jeton: i.jeton, p_niveau: niveau, p_bonnes: pts.bonnes, p_total: pts.total }
    try {
      await appeler('classement_envoyer', { ...partie, p_themes: detailThemes(parTheme) })
    } catch {
      // Service pas encore mis à jour (sans les thèmes) : la partie est envoyée comme avant.
      await appeler('classement_envoyer', partie)
    }
  } catch {
    /* hors ligne : la partie ne compte pas au classement */
  }
}

/** Lit une ligne renvoyée par le service, en refusant ce qui n'a pas la bonne forme. */
export function lireLigne(x: unknown): Ligne | null {
  if (typeof x !== 'object' || x === null) return null
  const o = x as Record<string, unknown>
  const nombre = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN)
  const rang = o.rang === null ? null : nombre(o.rang)
  const points = nombre(o.points)
  const total = o.total === undefined || o.total === null ? null : nombre(o.total)
  const parties = nombre(o.parties)
  if (![rang ?? 0, points, total ?? 0, parties].every(Number.isFinite)) return null
  if (typeof o.joueur !== 'string' || typeof o.pseudo !== 'string' || typeof o.avatar !== 'string') return null
  return {
    rang,
    joueur: o.joueur,
    pseudo: nettoyerPseudo(o.pseudo) || 'Joueur mystère',
    avatar: Array.from(o.avatar).slice(0, 8).join(''),
    couleur: typeof o.couleur === 'string' ? o.couleur : null,
    points,
    total,
    parties,
  }
}

/**
 * Classement de la semaine pour un niveau, et pour un thème s'il est donné (100 premiers + les joueurs de cet appareil).
 * null si le service ne répond pas.
 */
export async function lireClassement(niveau: Niveau, theme: ThemeId | null = null): Promise<Ligne[] | null> {
  if (!classementActif) return null
  const moi = Object.values(chargerInscrits()).map((i) => i.id)
  try {
    const r = await appeler<unknown>('classement_semaine', { p_niveau: niveau, p_moi: moi, ...(theme ? { p_theme: theme } : {}) })
    return Array.isArray(r) ? r.map(lireLigne).filter((l): l is Ligne => l !== null) : null
  } catch {
    return null
  }
}

/** Jours restants avant le nouveau classement (lundi, heure de Paris). */
export function joursRestants(maintenant = new Date()): number {
  const jour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short' }).format(maintenant)
  const index = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(jour)
  return 7 - index
}

/** Sorte de partie pour les statistiques anonymes. */
export type Sorte = 'famille' | 'solo' | 'defi' | 'distance' | 'survie' | 'revision'

/** Questions au plus dans une partie, comme dans stats_envoyer : une survie n'a pas de longueur fixée. */
const maxQuestions = (sorte: Sorte) => (sorte === 'survie' ? 500 : 15)

const CLE_PROFILS = 'quiz.profils'

/** Numéros de profil des joueurs de cet appareil (tirés au hasard, sans lien avec le prénom ni le classement). */
function chargerProfils(): Record<string, string> {
  try {
    const brut = JSON.parse(localStorage.getItem(CLE_PROFILS) ?? '{}') as unknown
    return typeof brut === 'object' && brut !== null && !Array.isArray(brut) ? (brut as Record<string, string>) : {}
  } catch {
    return {}
  }
}
function sauverProfils(p: Record<string, string>) {
  try {
    if (Object.keys(p).length) localStorage.setItem(CLE_PROFILS, JSON.stringify(p))
    else localStorage.removeItem(CLE_PROFILS)
  } catch {
    /* stockage indisponible : la partie reste anonyme */
  }
}
/** Numéro de profil du joueur, créé à sa première partie. null si le stockage est indisponible. */
export function profilDe(joueurId: string): string | null {
  const tous = chargerProfils()
  if (tous[joueurId]) return tous[joueurId]
  const id = crypto.randomUUID()
  sauverProfils({ ...tous, [joueurId]: id })
  return chargerProfils()[joueurId] === id ? id : null
}

/** Oublie le profil d'un joueur (supprimé de l'appareil) ou de tous (Tout effacer), et efface ses parties chez le service. */
export function oublierProfils(joueurIds?: string[]) {
  const tous = chargerProfils()
  const ids = joueurIds ?? Object.keys(tous)
  for (const j of ids) {
    const profil = tous[j]
    delete tous[j]
    if (profil && classementActif) void appeler('stats_oublier', { p_profil: profil }).catch(() => {})
  }
  sauverProfils(tous)
}

/**
 * Statistiques de jeu, pour tous les joueurs quel que soit leur âge (page admin) : le niveau, la sorte de partie et,
 * pour chaque thème, le nombre de questions et de bonnes réponses, le temps passé en secondes, avec le profil du joueur
 * (numéro tiré au hasard, avatar et couleur). Jamais le prénom ni l'âge. Les erreurs sont ignorées : le jeu continue.
 */
export async function envoyerStats(
  joueur: Pick<Joueur, 'id' | 'avatar' | 'couleur'>,
  niveau: Niveau,
  sorte: Sorte,
  themes: DetailTheme[],
  /** Secondes passées par ce joueur sur la partie (null : inconnu, par exemple à distance). */
  duree: number | null = null,
): Promise<void> {
  const total = themes.reduce((s, t) => s + t.total, 0)
  if (!classementActif || themes.length === 0 || total > maxQuestions(sorte)) return
  const secondes = duree !== null && Number.isFinite(duree) && duree >= 1 && duree <= 7200 ? Math.round(duree) : null
  const base = { p_niveau: niveau, p_sorte: sorte, p_themes: themes, ...(secondes ? { p_duree: secondes } : {}) }
  const profil = profilDe(joueur.id)
  try {
    await appeler('stats_envoyer', profil ? { ...base, p_profil: profil, p_avatar: joueur.avatar, p_couleur: joueur.couleur ?? null } : base)
  } catch {
    /* hors ligne, ou service pas encore mis à jour */
  }
}
