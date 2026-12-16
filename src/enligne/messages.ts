import { questionValide, TOUS_AVATARS } from '../securite/sauvegarde'
import { pseudoAffichable } from '../securite/pseudo'
import { COULEURS } from '../recompenses'
import { MAX_JOUEURS, type JoueurEnLigne, type MessageHote, type MessageInvite, type ReglagesEnLigne, type Vue } from './salon'
import type { Joueur, Reponse, ThemeId, Tour } from '../types'

/**
 * Tout ce qui arrive d'un autre téléphone est vérifié ici avant d'être utilisé.
 * Un message mal formé (bug, ancienne version, ou message fabriqué exprès) est simplement ignoré.
 * Les pseudos reçus sont nettoyés et filtrés, même s'ils viennent de l'hôte.
 */

const THEME_IDS: ThemeId[] = ['maths', 'francais', 'histoire-geo', 'sciences', 'nature', 'divertissement']
const ID = /^[A-Za-z0-9_-]{1,64}$/
const MAX_MANCHES = 30

const estObjet = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const entier = (x: unknown, min: number, max: number): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max
const id = (x: unknown): x is string => typeof x === 'string' && ID.test(x)
const texte = (x: unknown, max: number): x is string => typeof x === 'string' && x.length <= max
const theme = (x: unknown): x is ThemeId => THEME_IDS.includes(x as ThemeId)
const liste = <T>(x: unknown, max: number, f: (v: unknown) => T | null): T[] | null => {
  if (!Array.isArray(x) || x.length > max) return null
  const r: T[] = []
  for (const v of x) {
    const ok = f(v)
    if (ok === null) return null
    r.push(ok)
  }
  return r
}

function joueur(x: unknown): Joueur | null {
  if (!estObjet(x) || !id(x.id) || typeof x.nom !== 'string' || x.nom.length > 200 || !entier(x.niveau, 1, 5)) return null
  if (typeof x.avatar !== 'string' || !TOUS_AVATARS.has(x.avatar)) return null
  const j: Joueur = { id: x.id, nom: pseudoAffichable(x.nom), avatar: x.avatar, niveau: x.niveau as Joueur['niveau'] }
  if (typeof x.couleur === 'string' && COULEURS.some((c) => c.id === x.couleur)) j.couleur = x.couleur
  return j
}

function joueurEnLigne(x: unknown): JoueurEnLigne | null {
  const j = joueur(x)
  return j && estObjet(x) && typeof x.connecte === 'boolean' ? { ...j, connecte: x.connecte } : null
}

function reponse(x: unknown): Reponse | null {
  if (!estObjet(x) || !id(x.joueurId) || !texte(x.questionId, 80) || !theme(x.theme) || typeof x.correcte !== 'boolean') return null
  if (x.bonus !== undefined && typeof x.bonus !== 'boolean') return null
  return { joueurId: x.joueurId, questionId: x.questionId, theme: x.theme, correcte: x.correcte, bonus: x.bonus === true }
}

function reglages(x: unknown): ReglagesEnLigne | null {
  if (!estObjet(x) || !entier(x.manches, 1, MAX_MANCHES)) return null
  const themes = liste(x.themes, THEME_IDS.length, (t) => (theme(t) ? t : null))
  const bools = ['chrono', 'lectureAuto', 'bonusRapidite'] as const
  if (!themes || !bools.every((b) => typeof x[b] === 'boolean')) return null
  return { manches: x.manches, themes, chrono: x.chrono as boolean, lectureAuto: x.lectureAuto as boolean, bonusRapidite: x.bonusRapidite as boolean }
}

function tour(x: unknown): Tour | null {
  if (!estObjet(x) || !id(x.joueurId) || !questionValide(x.question)) return null
  const choix = liste(x.choix, 6, (c) => (texte(c, 200) ? c : null))
  if (!choix || !entier(x.bonne, -1, choix.length - 1)) return null
  return { joueurId: x.joueurId, question: x.question, choix, bonne: x.bonne }
}

function vue(x: unknown): Vue | null {
  if (!estObjet(x) || !['attente', 'question', 'fin'].includes(x.phase as string)) return null
  if (!entier(x.partie, 0, 1e6) || !id(x.hoteId) || !entier(x.manche, 0, MAX_MANCHES + 1) || !entier(x.total, 0, MAX_MANCHES)) return null
  const joueurs = liste(x.joueurs, MAX_JOUEURS, joueurEnLigne)
  const r = reglages(x.reglages)
  const ontRepondu = liste(x.ontRepondu, MAX_JOUEURS, (v) => (id(v) ? v : null))
  const reponses = liste(x.reponses, MAX_JOUEURS * MAX_MANCHES, reponse)
  if (!joueurs || !r || !ontRepondu || !reponses) return null
  if (x.theme !== null && !theme(x.theme)) return null
  const t = x.tour === null ? null : tour(x.tour)
  if (x.tour !== null && !t) return null
  return {
    phase: x.phase as Vue['phase'], partie: x.partie, hoteId: x.hoteId, joueurs, reglages: r,
    manche: x.manche, total: x.total, theme: x.theme as ThemeId | null, tour: t, ontRepondu, reponses,
  }
}

/** Message reçu par l'hôte de la part d'un invité. */
export function lireMessageInvite(x: unknown): MessageInvite | null {
  if (!estObjet(x)) return null
  if (x.t === 'rejoindre') {
    const j = joueur(x.joueur)
    if (!j || (x.jeton !== undefined && !texte(x.jeton, 64))) return null
    return x.jeton === undefined ? { t: 'rejoindre', joueur: j } : { t: 'rejoindre', joueur: j, jeton: x.jeton as string }
  }
  if (x.t === 'reponse') {
    const r = reponse(x.reponse)
    return r && { t: 'reponse', reponse: r }
  }
  return null
}

/** Message reçu par un invité de la part de l'hôte. */
export function lireMessageHote(x: unknown): MessageHote | null {
  if (!estObjet(x)) return null
  if (x.t === 'attente') return { t: 'attente' }
  if (x.t === 'bienvenue') return texte(x.jeton, 64) && x.jeton ? { t: 'bienvenue', jeton: x.jeton } : null
  if (x.t === 'refus') return texte(x.raison, 200) ? { t: 'refus', raison: x.raison } : null
  if (x.t === 'vue') {
    const v = vue(x.vue)
    return v && { t: 'vue', vue: v }
  }
  return null
}
