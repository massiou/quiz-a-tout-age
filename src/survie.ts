import { preparerTour, tirerQuestion, type Memoire, type Rng } from './game'
import { THEMES } from './themes'
import { attribuerBadges, badge, deblocages, type Badge, type Progression } from './recompenses'
import { planifier } from './revisions'
import { jourLocal } from './quotidien'
import type { DetailTheme } from './classement'
import type { Joueur, Niveau, Question, Reponse } from './types'

export const VIES = 3
export const PALIER = 5

export function bilanSurvie(depart: Niveau, reponses: readonly Reponse[]) {
  const score = reponses.filter(r => r.correcte).length
  const vies = Math.max(0, VIES - (reponses.length - score))
  const niveau = Math.min(5, depart + Math.floor(score / PALIER)) as Niveau
  return { score, vies, niveau }
}

export function tourSurvie(banque: readonly Question[], joueur: Joueur, reponses: readonly Reponse[], memoire?: Memoire, rng: Rng = Math.random) {
  const { vies, niveau } = bilanSurvie(joueur.niveau, reponses)
  if (!vies) return null
  // Les thèmes réservés dépendent du profil, même si le niveau augmente pendant la partie.
  const autorises = THEMES.filter(t => (t.niveauMin ?? 1) <= joueur.niveau).map(t => t.id)
  const vues = new Set(reponses.map(r => r.questionId))
  for (let n = niveau; n >= joueur.niveau; n--) {
    const questions = banque.filter(q => q.valide && q.niveau === n && autorises.includes(q.theme))
    if (!questions.length) continue
    const inedites = questions.filter(q => !vues.has(q.id))
    const themes = [...new Set((inedites.length ? inedites : questions).map(q => q.theme))]
    const autres = themes.filter(t => t !== reponses.at(-1)?.theme)
    const choix = autres.length ? autres : themes
    const theme = choix[Math.floor(rng() * choix.length)]
    const q = tirerQuestion(questions, n as Niveau, theme, themes, vues, rng, memoire)
    if (q) return preparerTour(joueur.id, q, rng)
  }
  return null
}

/** Après chaque réponse : le record, ses badges et les révisions restent acquis si la partie est quittée. */
export function enregistrerSurvie(avant: Progression, joueur: Joueur, reponses: readonly Reponse[], date: Date): Progression {
  const { score, vies } = bilanSurvie(joueur.niveau, reponses)
  return attribuerBadges({
    ...avant,
    // Seule une partie menée jusqu'à la dernière vie compte comme terminée.
    survie: { parties: (avant.survie?.parties ?? 0) + Number(vies === 0), record: Math.max(avant.survie?.record ?? 0, score) },
    revisions: planifier(avant.revisions, reponses.slice(-1), joueur.id, jourLocal(date)),
  }, date.toISOString()).progression
}

/** Résultats par thème et par niveau réel des questions (il monte pendant la partie), pour les statistiques de jeu. */
export function detailSurvie(reponses: readonly Reponse[], banque: readonly Question[], depart: Niveau): DetailTheme[] {
  const niveaux = new Map(banque.map(q => [q.id, q.niveau]))
  const lignes = new Map<string, DetailTheme>()
  for (const r of reponses) {
    const niveau = niveaux.get(r.questionId) ?? depart
    const cle = `${r.theme}|${niveau}`
    const ligne = lignes.get(cle) ?? { theme: r.theme, niveau, bonnes: 0, total: 0 }
    ligne.total++
    if (r.correcte) ligne.bonnes++
    lignes.set(cle, ligne)
  }
  return [...lignes.values()]
}

/** Ce que la partie a apporté, entre la progression de départ et celle de la dernière réponse. */
export function resultatSurvie(debut: Progression, fin: Progression) {
  const badges = Object.keys(fin.badges).filter(id => !debut.badges[id]).map(badge).filter((b): b is Badge => !!b)
  return { recordBattu: (fin.survie?.record ?? 0) > (debut.survie?.record ?? 0), gains: { badges, ...deblocages(debut, fin) } }
}
