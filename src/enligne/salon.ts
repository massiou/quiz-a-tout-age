import { construirePartie, type Rng } from '../game'
import type { Joueur, Question, Reglages, Reponse, ThemeId, Tour } from '../types'

/**
 * Partie à distance : chaque joueur joue sur son téléphone.
 * Le téléphone de l'hôte garde l'état de la partie (ce fichier) et envoie à chaque joueur sa vue.
 * À chaque manche, tous les joueurs répondent en même temps, chacun à une question de son niveau.
 */

export type JoueurEnLigne = Joueur & { connecte: boolean }
export type ReglagesEnLigne = Pick<Reglages, 'manches' | 'themes' | 'chrono' | 'lectureAuto' | 'bonusRapidite'>
export type Phase = 'attente' | 'question' | 'fin'

export interface EtatSalon {
  phase: Phase
  /** Numéro de la partie, augmenté à chaque lancement. */
  partie: number
  hoteId: string
  joueurs: JoueurEnLigne[]
  reglages: ReglagesEnLigne
  manches: { manche: number; theme: ThemeId; tours: Tour[] }[]
  /** Index de la manche en cours. */
  index: number
  reponses: Reponse[]
}

/** Ce qu'un joueur voit de la partie : sa question à lui, et les scores de tout le monde. */
export interface Vue {
  phase: Phase
  partie: number
  hoteId: string
  joueurs: JoueurEnLigne[]
  reglages: ReglagesEnLigne
  manche: number
  total: number
  theme: ThemeId | null
  tour: Tour | null
  /** Ids des joueurs qui ont répondu à la manche en cours. */
  ontRepondu: string[]
  reponses: Reponse[]
}

/** Messages envoyés par un invité à l'hôte. */
export type MessageInvite = { t: 'rejoindre'; joueur: Joueur } | { t: 'reponse'; reponse: Reponse }
/** Messages envoyés par l'hôte à un invité. */
export type MessageHote = { t: 'vue'; vue: Vue } | { t: 'refus'; raison: string }

export const MAX_JOUEURS = 8

export function creerSalon(hote: Joueur, reglages: ReglagesEnLigne): EtatSalon {
  return { phase: 'attente', partie: 0, hoteId: hote.id, joueurs: [{ ...hote, connecte: true }], reglages, manches: [], index: 0, reponses: [] }
}

/** Un joueur arrive (ou revient après une coupure). Renvoie l'état, ou une raison de refus. */
export function rejoindre(etat: EtatSalon, joueur: Joueur): EtatSalon | string {
  const connu = etat.joueurs.find((j) => j.id === joueur.id)
  if (connu) {
    return { ...etat, joueurs: etat.joueurs.map((j) => (j.id === joueur.id ? { ...j, connecte: true } : j)) }
  }
  if (etat.phase !== 'attente') return 'La partie a déjà commencé. Attends la prochaine !'
  if (etat.joueurs.length >= MAX_JOUEURS) return `La partie est complète (${MAX_JOUEURS} joueurs).`
  const j: JoueurEnLigne = { id: joueur.id, nom: joueur.nom.slice(0, 16), avatar: joueur.avatar, niveau: joueur.niveau, connecte: true }
  return { ...etat, joueurs: [...etat.joueurs, j] }
}

/** Un joueur a quitté ou perdu la connexion : on ne l'attend plus, mais il garde ses points. */
export function deconnecter(etat: EtatSalon, joueurId: string): EtatSalon {
  if (etat.phase === 'attente') return { ...etat, joueurs: etat.joueurs.filter((j) => j.id !== joueurId || j.id === etat.hoteId) }
  return { ...etat, joueurs: etat.joueurs.map((j) => (j.id === joueurId ? { ...j, connecte: false } : j)) }
}

export function lancer(etat: EtatSalon, banque: readonly Question[], rng?: Rng): EtatSalon {
  const joueurs = etat.joueurs.filter((j) => j.connecte)
  const manches = construirePartie(banque, joueurs, { ...etat.reglages, mode: 'famille' }, rng).filter((m) => m.tours.length > 0)
  if (manches.length === 0) return etat
  return { ...etat, phase: 'question', partie: etat.partie + 1, joueurs, manches, index: 0, reponses: [] }
}

/** Enregistre une réponse, si elle correspond bien à la question posée à ce joueur dans la manche en cours. */
export function repondre(etat: EtatSalon, r: Reponse): EtatSalon {
  if (etat.phase !== 'question') return etat
  const tour = etat.manches[etat.index]?.tours.find((t) => t.joueurId === r.joueurId)
  if (!tour || tour.question.id !== r.questionId) return etat
  if (etat.reponses.some((x) => x.joueurId === r.joueurId && x.questionId === r.questionId)) return etat
  const reponse: Reponse = { joueurId: r.joueurId, questionId: r.questionId, theme: tour.question.theme, correcte: !!r.correcte, bonus: !!r.correcte && !!r.bonus }
  return { ...etat, reponses: [...etat.reponses, reponse] }
}

export function ontRepondu(etat: EtatSalon): string[] {
  const manche = etat.manches[etat.index]
  if (etat.phase !== 'question' || !manche) return []
  return manche.tours
    .filter((t) => etat.reponses.some((r) => r.joueurId === t.joueurId && r.questionId === t.question.id))
    .map((t) => t.joueurId)
}

/** Tous les joueurs encore connectés ont-ils répondu à la manche en cours ? */
export function mancheTerminee(etat: EtatSalon): boolean {
  if (etat.phase !== 'question') return false
  const fait = new Set(ontRepondu(etat))
  const connectes = new Set(etat.joueurs.filter((j) => j.connecte).map((j) => j.id))
  return etat.manches[etat.index].tours.every((t) => fait.has(t.joueurId) || !connectes.has(t.joueurId))
}

export function mancheSuivante(etat: EtatSalon): EtatSalon {
  if (etat.phase !== 'question') return etat
  if (etat.index + 1 >= etat.manches.length) return { ...etat, phase: 'fin' }
  return { ...etat, index: etat.index + 1 }
}

/** Retour au salon avec les mêmes joueurs, pour une nouvelle partie. */
export function rejouer(etat: EtatSalon): EtatSalon {
  return { ...etat, phase: 'attente', joueurs: etat.joueurs.filter((j) => j.connecte), manches: [], index: 0, reponses: [] }
}

export function vuePour(etat: EtatSalon, joueurId: string): Vue {
  const manche = etat.phase === 'question' ? etat.manches[etat.index] : undefined
  return {
    phase: etat.phase,
    partie: etat.partie,
    hoteId: etat.hoteId,
    joueurs: etat.joueurs,
    reglages: etat.reglages,
    manche: etat.index + 1,
    total: etat.manches.length,
    theme: manche?.theme ?? null,
    tour: manche?.tours.find((t) => t.joueurId === joueurId) ?? null,
    ontRepondu: ontRepondu(etat),
    reponses: etat.reponses,
  }
}

const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ'

/** Code de partie à 4 lettres, facile à dicter (sans I ni O). */
export function nouveauCode(rng: Rng = Math.random): string {
  return Array.from({ length: 4 }, () => LETTRES[Math.floor(rng() * LETTRES.length)]).join('')
}

export function codeValide(code: string): boolean {
  return new RegExp(`^[${LETTRES}]{4}$`).test(code)
}

/** Lien qui ouvre l'application directement sur la partie. */
export function lienSalon(code: string, base = `${location.origin}${location.pathname}`) {
  return `${base}#salon=${code}`
}
