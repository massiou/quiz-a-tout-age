import { banqueDeBase } from './banque'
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
  /** Questions, dans l'ordre : ids, ou empreintes (« ~a1b2c3 ») quand le défi vient d'un lien court. */
  ids: string[]
  chrono: boolean
  bonus: boolean
  scores: ScoreDefi[]
  /**
   * Présent quand les scores reçus ont été retirés parce que le lien a été modifié à la main
   * (ou vient d'une ancienne version sans signature). Jamais mis dans le lien.
   */
  scoresRetires?: boolean
  /** Numéro qui permet de renvoyer son résultat à l'expéditeur (voir src/retours.ts). Lien court seulement. */
  id?: string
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

/** Ancien code, long (#defi=…) : le contenu en JSON, un point, puis la signature. Encore lu, et écrit si le code court est impossible. */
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

/** Vérifie le contenu d'un lien, court ou long. */
function verifierDefi(d: Record<string, unknown> | null, signe: boolean): Defi | null {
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
}

/**
 * Lit un ancien code long ; renvoie null si le code est abîmé ou ne ressemble pas à un défi.
 * Si la signature manque ou ne correspond pas, les questions restent jouables mais les scores sont retirés.
 */
export function decoderDefi(code: string): Defi | null {
  if (code.length > MAX_CODE) return null
  try {
    const [contenu, signature, ...reste] = code.split('.')
    if (reste.length > 0 || !/^[A-Za-z0-9_-]+$/.test(contenu)) return null
    const signe = typeof signature === 'string' && egaux(signature, signer(contenu))
    return verifierDefi(JSON.parse(depuisBase64Url(contenu)) as Record<string, unknown> | null, signe)
  } catch {
    return null
  }
}

/**
 * Code court (#d=…), en octets : réglages, nombre de questions, numéro du défi (9 octets, facultatif), empreinte de chaque question (3 octets),
 * puis pour chaque score l'avatar, le nom (précédés de leur longueur), les points et le total, et enfin la signature.
 * Ne pas changer ce format ni `empreinte` : les liens déjà envoyés ne marcheraient plus.
 */
const OCTETS_EMPREINTE = 3
const OCTETS_SIGNATURE = 6
const OCTETS_NUMERO = 9

/** Empreinte d'une question : FNV-1a sur 32 bits, repliée sur 24. */
export function empreinte(id: string): string {
  if (/^~[0-9a-f]{6}$/.test(id)) return id
  let h = 0x811c9dc5
  for (const o of new TextEncoder().encode(id)) h = Math.imul(h ^ o, 0x01000193) >>> 0
  return `~${((h >>> 24) ^ (h & 0xffffff)).toString(16).padStart(6, '0')}`
}

const signerCourt = (contenu: Uint8Array) => hmacSha256(CLE_SIGNATURE, contenu).slice(0, OCTETS_SIGNATURE)

/** Code court du défi ; null s'il ne peut pas l'exprimer (deux questions de la banque ont la même empreinte, nom démesuré…). */
export function encoderDefiCourt(defi: Defi, banque: readonly Question[] = banqueDeBase): string | null {
  const { niveau, ids, chrono, bonus, scores } = defi
  const parEmpreinte = new Map(ids.map((id) => [empreinte(id), id]))
  const ambigu = (id: string, e: string) => {
    const voulu = parEmpreinte.get(e)
    return voulu !== undefined && voulu !== e && voulu !== id
  }
  if (ids.some((id) => ambigu(id, empreinte(id))) || banque.some((q) => ambigu(q.id, empreinte(q.id)))) return null

  const numero = defi.id ? octetsDepuisBase64Url(defi.id) : []
  if (defi.id && numero.length !== OCTETS_NUMERO) return null
  const octets = [niveau | (chrono ? 8 : 0) | (bonus ? 16 : 0) | (defi.id ? 32 : 0), ids.length, ...numero]
  for (const id of ids) {
    const n = parseInt(empreinte(id).slice(1), 16)
    octets.push(n >>> 16, (n >>> 8) & 255, n & 255)
  }
  for (const s of scores) {
    for (const texte of [s.avatar, s.nom]) {
      const t = new TextEncoder().encode(texte)
      octets.push(t.length, ...t)
    }
    octets.push(s.points, s.total)
  }
  if (octets.some((o) => !entier(o, 0, 255))) return null
  const contenu = Uint8Array.from(octets)
  return octetsVersBase64Url(Uint8Array.from([...contenu, ...signerCourt(contenu)]))
}

/** Lit un code court, avec les mêmes règles que `decoderDefi`. */
export function decoderDefiCourt(code: string): Defi | null {
  if (code.length > MAX_CODE || !/^[A-Za-z0-9_-]+$/.test(code)) return null
  try {
    const tout = octetsDepuisBase64Url(code)
    if (tout.length < 2 + OCTETS_SIGNATURE) return null
    const contenu = tout.slice(0, -OCTETS_SIGNATURE)
    const signe = egaux(octetsVersBase64Url(tout.slice(-OCTETS_SIGNATURE)), octetsVersBase64Url(signerCourt(contenu)))
    let i = 0
    const lire = (n: number) => {
      if (i + n > contenu.length) throw new Error('code tronqué')
      return contenu.slice(i, (i += n))
    }
    const lireTexte = () => new TextDecoder('utf-8', { fatal: true }).decode(lire(lire(1)[0]))
    const [reglages, nb] = lire(2)
    const id = reglages & 32 ? octetsVersBase64Url(lire(OCTETS_NUMERO)) : null
    const ids = Array.from({ length: nb }, () => `~${Array.from(lire(OCTETS_EMPREINTE), (o) => o.toString(16).padStart(2, '0')).join('')}`)
    const scores: ScoreDefi[] = []
    while (i < contenu.length) {
      const avatar = lireTexte()
      const nom = lireTexte()
      const [points, total] = lire(2)
      scores.push({ nom, avatar, points, total })
    }
    const defi = verifierDefi({ v: 1, niveau: reglages & 7, ids, chrono: !!(reglages & 8), bonus: !!(reglages & 16), scores }, signe)
    return defi && signe && id ? { ...defi, id } : defi
  } catch {
    return null
  }
}

/** Lit le défi contenu dans la fin de l'adresse : lien court (#d=…) ou ancien lien (#defi=…). */
export function lireDefi(hash: string): Defi | null {
  if (hash.startsWith('#d=')) return decoderDefiCourt(hash.slice(3))
  return hash.startsWith('#defi=') ? decoderDefi(hash.slice(6)) : null
}

/** Ajoute (ou remplace, si le même prénom a déjà joué) le score d'un joueur. */
export function ajouterScore(defi: Defi, score: ScoreDefi): Defi {
  const autres = defi.scores.filter((s) => s.nom.trim().toLowerCase() !== score.nom.trim().toLowerCase())
  return { ...defi, scoresRetires: false, scores: [...autres, score].slice(-MAX_SCORES) }
}

/** Retrouve les questions du défi dans la banque, dans l'ordre (les questions inconnues sont ignorées). */
export function toursDuDefi(defi: Defi, banque: readonly Question[], joueur: Joueur, rng?: Rng): { manche: number; theme: ThemeId; tours: Tour[] }[] {
  const parId = new Map(banque.map((q) => [q.id, q]))
  // Lien court : les questions y sont désignées par leur empreinte.
  if (defi.ids.some((id) => id.startsWith('~'))) {
    for (const q of banque) {
      const e = empreinte(q.id)
      if (!parId.has(e)) parId.set(e, q)
    }
  }
  return defi.ids
    .map((id) => parId.get(id))
    .filter((q): q is Question => !!q)
    .map((q, i) => ({ manche: i + 1, theme: q.theme, tours: [preparerTour(joueur.id, q, rng)] }))
}

export function lienDefi(defi: Defi, base = `${location.origin}${location.pathname}`): string {
  const court = encoderDefiCourt(defi)
  return court ? `${base}#d=${court}` : `${base}#defi=${encoderDefi(defi)}`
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
