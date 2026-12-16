import { preparerTour, type Rng } from './game'
import { depuisBase64Url as octetsDepuisBase64Url, egaux, hmacSha256, versBase64Url as octetsVersBase64Url } from './securite/sha256'
import { pseudoAffichable } from './securite/pseudo'
import { TOUS_AVATARS } from './securite/sauvegarde'
import type { Joueur, Niveau, Question, ThemeId, Tour } from './types'

/** Score d'un joueur qui a relevé le défi. */
export interface ScoreDefi { nom: string; avatar: string; points: number; total: number }

/**
 * Défi partagé par lien : la même série de questions pour tout le monde, et les scores de ceux qui l'ont déjà joué.
 * Tout tient dans l'adresse (après le #), il n'y a donc besoin d'aucun serveur.
 */
export interface Defi {
  v: 1
  niveau: Niveau
  /** Ids des questions, dans l'ordre. */
  ids: string[]
  chrono: boolean
  bonus: boolean
  scores: ScoreDefi[]
  /**
   * Présent quand les scores reçus ont été retirés parce que le lien a été modifié à la main
   * (ou vient d'une ancienne version sans signature). Jamais mis dans le lien.
   */
  scoresRetires?: boolean
}

const MAX_SCORES = 12
const MAX_QUESTIONS = 30
const MAX_CODE = 4000

/**
 * Signature du lien. Le jeu n'a pas de serveur : la clé est donc dans le code de l'appli, et quelqu'un de motivé
 * qui lit ce code peut fabriquer un faux lien. La signature empêche en revanche de trafiquer un score en modifiant
 * simplement l'adresse, ce qui suffit entre amis et en famille.
 */
const CLE_SIGNATURE = new TextEncoder().encode('quiz-a-tout-age/defi/v1/9f3c2a71e4b8d05c')
const LONGUEUR_SIGNATURE = 22

const signer = (contenu: string) => octetsVersBase64Url(hmacSha256(CLE_SIGNATURE, new TextEncoder().encode(contenu))).slice(0, LONGUEUR_SIGNATURE)

const versBase64Url = (texte: string) => octetsVersBase64Url(new TextEncoder().encode(texte))
const depuisBase64Url = (code: string) => new TextDecoder('utf-8', { fatal: true }).decode(octetsDepuisBase64Url(code))

/** Code du défi pour le lien : le contenu, un point, puis la signature. */
export function encoderDefi(defi: Defi): string {
  const { v, niveau, ids, chrono, bonus, scores } = defi
  const contenu = versBase64Url(JSON.stringify({ v, niveau, ids, chrono, bonus, scores }))
  return `${contenu}.${signer(contenu)}`
}

const entier = (x: unknown, min: number, max: number): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max

/** Un score reçu, vérifié et nettoyé ; null s'il est impossible (plus de points que de questions, par exemple). */
function lireScore(s: unknown, nbQuestions: number): ScoreDefi | null {
  if (typeof s !== 'object' || s === null) return null
  const { nom, avatar, points, total } = s as Record<string, unknown>
  if (typeof nom !== 'string' || nom.length > 200 || typeof avatar !== 'string') return null
  if (!entier(total, 1, nbQuestions) || !entier(points, 0, 2 * total)) return null
  return { nom: pseudoAffichable(nom), avatar: TOUS_AVATARS.has(avatar) ? avatar : '🙂', points, total }
}

/**
 * Lit un défi ; renvoie null si le code est abîmé ou ne ressemble pas à un défi.
 * Si la signature manque ou ne correspond pas, les questions restent jouables mais les scores sont retirés.
 */
export function decoderDefi(code: string): Defi | null {
  if (code.length > MAX_CODE) return null
  try {
    const [contenu, signature, ...reste] = code.split('.')
    if (reste.length > 0 || !/^[A-Za-z0-9_-]+$/.test(contenu)) return null
    const signe = typeof signature === 'string' && egaux(signature, signer(contenu))
    const d = JSON.parse(depuisBase64Url(contenu)) as Record<string, unknown>
    const ok =
      d?.v === 1 &&
      entier(d.niveau, 1, 5) &&
      Array.isArray(d.ids) && d.ids.length > 0 && d.ids.length <= MAX_QUESTIONS &&
      d.ids.every((id) => typeof id === 'string' && id.length <= 80) &&
      Array.isArray(d.scores)
    if (!ok) return null
    const ids = d.ids as string[]
    const scores = (d.scores as unknown[]).slice(-MAX_SCORES).map((s) => lireScore(s, ids.length))
    const valides = scores.filter((s): s is ScoreDefi => s !== null)
    const defi: Defi = { v: 1, niveau: d.niveau as Niveau, ids, chrono: !!d.chrono, bonus: !!d.bonus, scores: signe ? valides : [] }
    if (!signe && scores.length > 0) defi.scoresRetires = true
    return defi
  } catch {
    return null
  }
}

/** Ajoute (ou remplace, si le même prénom a déjà joué) le score d'un joueur. */
export function ajouterScore(defi: Defi, score: ScoreDefi): Defi {
  const autres = defi.scores.filter((s) => s.nom.trim().toLowerCase() !== score.nom.trim().toLowerCase())
  return { ...defi, scoresRetires: false, scores: [...autres, score].slice(-MAX_SCORES) }
}

/** Retrouve les questions du défi dans la banque, dans l'ordre (les questions inconnues sont ignorées). */
export function toursDuDefi(defi: Defi, banque: readonly Question[], joueur: Joueur, rng?: Rng): { manche: number; theme: ThemeId; tours: Tour[] }[] {
  const parId = new Map(banque.map((q) => [q.id, q]))
  return defi.ids
    .map((id) => parId.get(id))
    .filter((q): q is Question => !!q)
    .map((q, i) => ({ manche: i + 1, theme: q.theme, tours: [preparerTour(joueur.id, q, rng)] }))
}

export function lienDefi(defi: Defi, base = `${location.origin}${location.pathname}`): string {
  return `${base}#defi=${encoderDefi(defi)}`
}

/** Texte qui accompagne le lien envoyé. */
export function texteDefi(s: ScoreDefi, niveau: number) {
  return `${s.avatar} ${s.nom} a fait ${s.points}/${s.total} au Quiz à tout âge (niveau ${niveau}). Feras-tu mieux ?`
}

/** Classement des scores du défi, du meilleur au moins bon. */
export function classementDefi(scores: readonly ScoreDefi[]): ScoreDefi[] {
  return [...scores].sort((a, b) => b.points - a.points)
}

/**
 * Partage un lien avec le menu de partage du téléphone, ou le copie dans le presse-papiers.
 * Renvoie ce qui a marché, pour afficher le bon message.
 */
export async function partagerLien(url: string, texte: string): Promise<'partage' | 'copie' | 'annule' | 'echec'> {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Quiz à tout âge', text: texte, url })
      return 'partage'
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return 'annule'
    }
  }
  try {
    await navigator.clipboard.writeText(`${texte} ${url}`)
    return 'copie'
  } catch {
    return 'echec'
  }
}
