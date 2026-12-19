import { construirePartieCommune, type Memoire, type Rng } from '../game'
import { aleatoire, versBase64Url } from '../securite/sha256'
import { pseudoAffichable } from '../securite/pseudo'
import type { Joueur, Question, Reglages, Reponse, ThemeId, Tour } from '../types'

/**
 * Partie à distance : chaque joueur joue sur son téléphone.
 * Le téléphone de l'hôte garde l'état de la partie (ce fichier) et envoie à chaque joueur sa vue.
 * À chaque manche, tous les joueurs répondent en même temps, chacun à une question de son niveau :
 * les joueurs du même niveau ont la même question.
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
  /** Joueurs qui demandent à entrer : l'hôte doit les accepter. Jamais montrés aux autres joueurs. */
  demandes: JoueurEnLigne[]
  /** Jeton secret de chaque joueur accepté : il permet de revenir après une coupure sans redemander. Jamais envoyé aux autres. */
  jetons: Record<string, string>
  /** Joueurs refusés ou retirés par l'hôte : ils ne peuvent plus redemander pendant cette partie. */
  exclus: string[]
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
export type MessageInvite = { t: 'rejoindre'; joueur: Joueur; jeton?: string } | { t: 'reponse'; reponse: Reponse }
/** Messages envoyés par l'hôte à un invité. */
export type MessageHote =
  | { t: 'vue'; vue: Vue }
  | { t: 'refus'; raison: string }
  /** La demande est arrivée, l'hôte doit l'accepter. */
  | { t: 'attente' }
  /** L'hôte a accepté : le jeton permet de revenir après une coupure. */
  | { t: 'bienvenue'; jeton: string }

export const MAX_JOUEURS = 8
/** Demandes en attente à la fois, pour qu'un inconnu ne puisse pas noyer l'hôte sous les demandes. */
export const MAX_DEMANDES = 4

export function creerSalon(hote: Joueur, reglages: ReglagesEnLigne): EtatSalon {
  return {
    phase: 'attente', partie: 0, hoteId: hote.id, joueurs: [{ ...hote, connecte: true }], demandes: [], jetons: {}, exclus: [],
    reglages, manches: [], index: 0, reponses: [],
  }
}

/** Jeton secret donné à un joueur accepté. */
export const nouveauJeton = () => versBase64Url(aleatoire(16))

/**
 * Un joueur arrive. S'il revient après une coupure avec son jeton, il reprend sa place.
 * Sinon il est mis en attente jusqu'à ce que l'hôte l'accepte. Renvoie l'état, ou une raison de refus.
 */
export function rejoindre(etat: EtatSalon, joueur: Joueur, jeton?: string): EtatSalon | string {
  if (joueur.id === etat.hoteId || etat.exclus.includes(joueur.id)) return "L'hôte n'a pas accepté ta demande."
  const connu = etat.joueurs.find((j) => j.id === joueur.id)
  if (connu) {
    if (!jeton || etat.jetons[joueur.id] !== jeton) return 'Un joueur avec ce profil est déjà dans la partie.'
    return { ...etat, joueurs: etat.joueurs.map((j) => (j.id === joueur.id ? { ...j, connecte: true } : j)) }
  }
  if (etat.phase !== 'attente') return 'La partie a déjà commencé. Attends la prochaine !'
  if (etat.joueurs.length >= MAX_JOUEURS) return `La partie est complète (${MAX_JOUEURS} joueurs).`
  if (etat.demandes.some((d) => d.id === joueur.id)) return etat
  if (etat.demandes.length >= MAX_DEMANDES) return "Trop de demandes en même temps. Réessaie dans un instant."
  const j: JoueurEnLigne = { id: joueur.id, nom: pseudoAffichable(joueur.nom), avatar: joueur.avatar, niveau: joueur.niveau, connecte: true }
  if (joueur.couleur) j.couleur = joueur.couleur
  return { ...etat, demandes: [...etat.demandes, j] }
}

/** L'hôte accepte un joueur en attente. */
export function accepter(etat: EtatSalon, joueurId: string, jeton: string): EtatSalon {
  const j = etat.demandes.find((d) => d.id === joueurId)
  if (!j || etat.phase !== 'attente' || etat.joueurs.length >= MAX_JOUEURS) return etat
  return { ...etat, demandes: etat.demandes.filter((d) => d.id !== joueurId), joueurs: [...etat.joueurs, j], jetons: { ...etat.jetons, [joueurId]: jeton } }
}

/** L'hôte refuse une demande, ou retire un joueur avant le début : il ne pourra plus revenir dans cette partie. */
export function exclure(etat: EtatSalon, joueurId: string): EtatSalon {
  if (joueurId === etat.hoteId) return etat
  const { [joueurId]: _, ...jetons } = etat.jetons
  return {
    ...etat,
    demandes: etat.demandes.filter((d) => d.id !== joueurId),
    joueurs: etat.phase === 'attente' ? etat.joueurs.filter((j) => j.id !== joueurId) : etat.joueurs.map((j) => (j.id === joueurId ? { ...j, connecte: false } : j)),
    jetons,
    exclus: [...etat.exclus, joueurId],
  }
}

/** Un joueur a quitté ou perdu la connexion : on ne l'attend plus, mais il garde ses points. */
export function deconnecter(etat: EtatSalon, joueurId: string): EtatSalon {
  const demandes = etat.demandes.filter((d) => d.id !== joueurId)
  if (etat.phase === 'attente') return { ...etat, demandes, joueurs: etat.joueurs.filter((j) => j.id !== joueurId || j.id === etat.hoteId) }
  return { ...etat, demandes, joueurs: etat.joueurs.map((j) => (j.id === joueurId ? { ...j, connecte: false } : j)) }
}

export function lancer(etat: EtatSalon, banque: readonly Question[], rng?: Rng, memoires?: Readonly<Record<string, Memoire>>): EtatSalon {
  const joueurs = etat.joueurs.filter((j) => j.connecte)
  const manches = construirePartieCommune(banque, joueurs, etat.reglages, rng, memoires).filter((m) => m.tours.length > 0)
  if (manches.length === 0) return etat
  return { ...etat, phase: 'question', partie: etat.partie + 1, joueurs, demandes: [], manches, index: 0, reponses: [] }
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
/** 6 lettres parmi 24 : environ 190 millions de codes, impossible à deviner au hasard. */
export const LONGUEUR_CODE = 6

/** Code de partie à 6 lettres, facile à dicter (sans I ni O), tiré avec le générateur aléatoire sûr du navigateur. */
export function nouveauCode(): string {
  let code = ''
  while (code.length < LONGUEUR_CODE) {
    for (const o of aleatoire(16)) {
      // On ignore les octets ≥ 240 pour que chaque lettre ait exactement la même chance.
      if (o < 240 && code.length < LONGUEUR_CODE) code += LETTRES[o % LETTRES.length]
    }
  }
  return code
}

export function codeValide(code: string): boolean {
  return new RegExp(`^[${LETTRES}]{${LONGUEUR_CODE}}$`).test(code)
}

/** Lien qui ouvre l'application directement sur la partie. */
export function lienSalon(code: string, base = `${location.origin}${location.pathname}`) {
  return `${base}#salon=${code}`
}
