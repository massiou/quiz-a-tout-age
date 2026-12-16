import { preparerTour, type Rng } from './game'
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
}

const MAX_SCORES = 12

/** Encode en base64 « URL » (sans + / =) un texte UTF-8. */
function versBase64Url(texte: string): string {
  const octets = new TextEncoder().encode(texte)
  let binaire = ''
  for (const o of octets) binaire += String.fromCharCode(o)
  return btoa(binaire).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function depuisBase64Url(code: string): string {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/')
  const binaire = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return new TextDecoder().decode(Uint8Array.from(binaire, (c) => c.charCodeAt(0)))
}

export function encoderDefi(defi: Defi): string {
  return versBase64Url(JSON.stringify(defi))
}

/** Lit un défi ; renvoie null si le code est abîmé ou ne ressemble pas à un défi. */
export function decoderDefi(code: string): Defi | null {
  try {
    const d = JSON.parse(depuisBase64Url(code)) as Defi
    const ok =
      d?.v === 1 &&
      [1, 2, 3, 4, 5].includes(d.niveau) &&
      Array.isArray(d.ids) && d.ids.length > 0 && d.ids.length <= 30 && d.ids.every((id) => typeof id === 'string') &&
      Array.isArray(d.scores) &&
      d.scores.every((s) => typeof s?.nom === 'string' && typeof s.avatar === 'string' && Number.isFinite(s.points) && Number.isFinite(s.total))
    if (!ok) return null
    return {
      v: 1,
      niveau: d.niveau,
      ids: d.ids,
      chrono: !!d.chrono,
      bonus: !!d.bonus,
      scores: d.scores.slice(-MAX_SCORES).map((s) => ({ nom: s.nom.slice(0, 16), avatar: s.avatar.slice(0, 8), points: s.points, total: s.total })),
    }
  } catch {
    return null
  }
}

/** Ajoute (ou remplace, si le même prénom a déjà joué) le score d'un joueur. */
export function ajouterScore(defi: Defi, score: ScoreDefi): Defi {
  const autres = defi.scores.filter((s) => s.nom.trim().toLowerCase() !== score.nom.trim().toLowerCase())
  return { ...defi, scores: [...autres, score].slice(-MAX_SCORES) }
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
