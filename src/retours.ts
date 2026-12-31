import { ageAutorise, appeler, classementActif } from './classement'
import type { ScoreDefi } from './defi'
import { pinActif } from './securite/parental'
import { pseudoAffichable } from './securite/pseudo'
import { aleatoire, sha256, versBase64Url } from './securite/sha256'
import { TOUS_AVATARS } from './securite/sauvegarde'
import type { Joueur } from './types'

/**
 * Retours de défi : celui qui a envoyé un défi voit, à l'ouverture du jeu, le score de ceux qui l'ont relevé.
 *
 * L'appareil de l'expéditeur garde un jeton secret (quiz.defis) ; le lien ne contient que le début de son empreinte, qui permet
 * d'envoyer un résultat mais pas de lire ceux des autres. Le service (Supabase, voir supabase/defis.sql) garde 7 jours
 * l'avatar et le score, et le prénom à partir de 16 ans ou avec l'accord d'un parent (quiz.defis.prenoms, espace parents). Sans service, ou s'il ne répond pas, le défi marche comme avant, sans retour.
 */
interface DefiEnvoye {
  jeton: string
  id: string
  /** Score de l'expéditeur, pour comparer. */
  avatar: string
  points: number
  total: number
  date: string
  /** Numéro du dernier résultat déjà vu. */
  vu: number
}

export interface Retour {
  numero: number
  /** null : prénom non envoyé (moins de 16 ans, sans accord d'un parent). */
  nom: string | null
  avatar: string
  points: number
  total: number
  moi: { avatar: string; points: number; total: number }
}

export const retoursActifs = classementActif
const CLE = 'quiz.defis'
const MAX_DEFIS = 50
const DUREE_MS = 60 * 24 * 3600 * 1000

export const numeroDefi = (jeton: string) => versBase64Url(sha256(new TextEncoder().encode(jeton)).slice(0, 9))

function charger(): DefiEnvoye[] {
  try {
    const l = JSON.parse(localStorage.getItem(CLE) ?? '[]') as unknown
    return Array.isArray(l) ? (l as DefiEnvoye[]).filter((d) => typeof d?.jeton === 'string' && typeof d.id === 'string' && Date.now() - Date.parse(d.date) < DUREE_MS) : []
  } catch {
    return []
  }
}
function sauver(l: DefiEnvoye[]) {
  try {
    localStorage.setItem(CLE, JSON.stringify(l.slice(-MAX_DEFIS)))
  } catch {
    /* stockage indisponible */
  }
}

/** Retient un défi qu'on envoie ; renvoie le numéro à mettre dans le lien. */
export function retenirDefi(moi: ScoreDefi): string {
  const jeton = versBase64Url(aleatoire(18))
  const id = numeroDefi(jeton)
  sauver([...charger(), { jeton, id, avatar: moi.avatar, points: moi.points, total: moi.total, date: new Date().toISOString(), vu: 0 }])
  return id
}

const CLE_PRENOMS = 'quiz.defis.prenoms'

/** Joueurs de moins de 16 ans dont un parent accepte que le prénom soit envoyé. */
export function chargerAccords(): string[] {
  try {
    const l = JSON.parse(localStorage.getItem(CLE_PRENOMS) ?? '[]') as unknown
    return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
export function donnerAccord(joueurId: string, accord: boolean): string[] {
  const l = chargerAccords().filter((id) => id !== joueurId)
  if (accord) l.push(joueurId)
  try {
    localStorage.setItem(CLE_PRENOMS, JSON.stringify(l))
  } catch {
    /* stockage indisponible */
  }
  return chargerAccords()
}

/**
 * Le prénom du joueur peut être envoyé : dès 16 ans (ou niveau 5 sans âge indiqué, comme pour le classement), sinon avec
 * l'accord d'un parent. Cet accord ne vaut qu'avec un code parental : sans lui, un enfant pourrait le donner lui-même.
 */
export const prenomAutorise = (j: Pick<Joueur, 'id' | 'age' | 'niveau'>) => ageAutorise(j) || (pinActif() && chargerAccords().includes(j.id))

/** Envoie son résultat à celui qui a lancé le défi (sauf si c'est cet appareil). Les erreurs sont ignorées. */
export async function envoyerRetour(id: string | undefined, joueur: Joueur, score: ScoreDefi): Promise<void> {
  if (!retoursActifs || !id || charger().some((d) => d.id === id)) return
  try {
    const resultat = { p_defi: id, p_avatar: score.avatar, p_points: score.points, p_total: score.total }
    if (!prenomAutorise(joueur)) {
      await appeler('defi_envoyer', resultat)
      return
    }
    try {
      await appeler('defi_envoyer', { ...resultat, p_nom: pseudoAffichable(joueur.nom) })
    } catch {
      // Service pas encore mis à jour (sans le prénom).
      await appeler('defi_envoyer', resultat)
    }
  } catch {
    /* hors ligne, ou service pas encore mis à jour */
  }
}

/** Associe les lignes reçues du service aux défis envoyés, sans celles déjà vues ou mal formées. */
export function trierRetours(lignes: unknown, defis: readonly DefiEnvoye[]): Retour[] {
  if (!Array.isArray(lignes)) return []
  return lignes.flatMap((x: unknown) => {
    if (typeof x !== 'object' || x === null) return []
    const { id, defi, avatar, points, total, nom } = x as Record<string, unknown>
    const d = defis.find((e) => e.id === defi)
    if (!d || ![id, points, total].every(Number.isInteger) || (id as number) <= d.vu) return []
    return [{
      numero: id as number,
      nom: typeof nom === 'string' && nom ? pseudoAffichable(nom) : null,
      avatar: typeof avatar === 'string' && TOUS_AVATARS.has(avatar) ? avatar : '🙂',
      points: points as number,
      total: total as number,
      moi: { avatar: d.avatar, points: d.points, total: d.total },
    }]
  })
}

/** Nouveaux résultats de mes défis ; vide si le service ne répond pas. */
export async function lireRetours(): Promise<Retour[]> {
  const defis = charger()
  if (!retoursActifs || !defis.length) return []
  try {
    return trierRetours(await appeler<unknown>('defi_lire', { p_jetons: defis.map((d) => d.jeton) }), defis)
  } catch {
    return []
  }
}

/** Ne plus montrer les résultats jusqu'à ce numéro (les numéros augmentent pour tout le service). */
export function marquerVus(numero: number) {
  sauver(charger().map((d) => ({ ...d, vu: Math.max(d.vu, numero) })))
}
