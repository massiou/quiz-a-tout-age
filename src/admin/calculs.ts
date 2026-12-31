/** Calculs de la page admin, sans dépendance au navigateur (testés dans calculs.test.ts). */

import type { Question } from '../types'
import type { Reussite } from './service'

/** Jour à Paris, au format AAAA-MM-JJ. */
export function jourParis(d = new Date()): string {
  return new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

/** Ajoute des jours à une date AAAA-MM-JJ. */
export function decaler(jour: string, n: number): string {
  const d = new Date(`${jour}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export interface Difficulte { niveau: number; theme: string; questions: number; bonnes: number; taux: number; joueurs: number }

/**
 * Couples niveau × thème du plus raté au plus réussi, à partir de min questions jouées (moins, le taux ne veut rien dire).
 * Les anciennes parties sans détail par thème sont laissées de côté.
 */
export function plusDifficiles(lignes: Reussite[], min = 20): Difficulte[] {
  return lignes
    .filter((l): l is Reussite & { theme: string } => l.theme !== null && l.questions >= min)
    .map((l) => ({ niveau: l.niveau, theme: l.theme, questions: l.questions, bonnes: l.bonnes, taux: l.bonnes / l.questions, joueurs: l.joueurs }))
    .sort((a, b) => a.taux - b.taux || b.questions - a.questions)
}

/** Réussite par niveau, tous thèmes confondus. */
export function parNiveau(lignes: Reussite[]): { niveau: number; questions: number; bonnes: number; duree: number; minutees: number }[] {
  const m = new Map<number, { niveau: number; questions: number; bonnes: number; duree: number; minutees: number }>()
  for (const l of lignes) {
    const n = m.get(l.niveau) ?? { niveau: l.niveau, questions: 0, bonnes: 0, duree: 0, minutees: 0 }
    n.questions += l.questions
    n.bonnes += l.bonnes
    n.duree += l.duree ?? 0
    n.minutees += l.questions_minutees ?? 0
    m.set(l.niveau, n)
  }
  return [...m.values()].sort((a, b) => a.niveau - b.niveau)
}

/** Questions jouées par thème, tous niveaux confondus, des plus jouées aux moins jouées. */
export function parTheme(lignes: Reussite[]): { theme: string; questions: number; bonnes: number }[] {
  const m = new Map<string, { theme: string; questions: number; bonnes: number }>()
  for (const l of lignes) {
    if (!l.theme) continue
    const t = m.get(l.theme) ?? { theme: l.theme, questions: 0, bonnes: 0 }
    t.questions += l.questions
    t.bonnes += l.bonnes
    m.set(l.theme, t)
  }
  return [...m.values()].sort((a, b) => b.questions - a.questions)
}

/** Questions d'actualité datées entre debut et fin (inclus), regroupées par jour, du plus récent au plus ancien. */
export function actualiteParJour(questions: Question[], debut: string, fin: string): { jour: string; questions: Question[] }[] {
  const m = new Map<string, Question[]>()
  for (const q of questions) {
    if (q.theme !== 'actualite' || !q.date || q.date < debut || q.date > fin) continue
    m.set(q.date, [...(m.get(q.date) ?? []), q])
  }
  return [...m.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([jour, qs]) => ({ jour, questions: qs.sort((a, b) => a.niveau - b.niveau || a.id.localeCompare(b.id)) }))
}

/** Nombre de questions de la banque par thème et par niveau (index 0 à 4 pour les niveaux 1 à 5). */
export function banque(questions: Question[]): Map<string, number[]> {
  const m = new Map<string, number[]>()
  for (const q of questions) {
    if (!q.valide) continue
    const t = m.get(q.theme) ?? [0, 0, 0, 0, 0]
    t[q.niveau - 1]++
    m.set(q.theme, t)
  }
  return m
}

export const pourcent = (bonnes: number, total: number) => (total ? `${Math.round((100 * bonnes) / total)} %` : '–')

export type Periode = 'semaine' | 'mois' | 'total'

/** Chiffres d'un profil sur une période (semaine depuis lundi, mois depuis le 1er, total depuis le début). */
export function surPeriode(
  p: { parties_semaine: number; questions_semaine: number; bonnes_semaine: number; parties_mois: number; questions_mois: number; bonnes_mois: number; parties: number; questions: number; bonnes: number },
  periode: Periode,
): { parties: number; questions: number; bonnes: number } {
  if (periode === 'semaine') return { parties: p.parties_semaine, questions: p.questions_semaine, bonnes: p.bonnes_semaine }
  if (periode === 'mois') return { parties: p.parties_mois, questions: p.questions_mois, bonnes: p.bonnes_mois }
  return { parties: p.parties, questions: p.questions, bonnes: p.bonnes }
}

/** Classement par nombre de questions répondues sur la période (à égalité, le plus de bonnes réponses), rangs ex aequo. */
export function classementQuestions<T extends Parameters<typeof surPeriode>[0]>(profils: T[], periode: Periode, max = 50): { rang: number; profil: T; parties: number; questions: number; bonnes: number }[] {
  const lignes = profils
    .map((profil) => ({ profil, ...surPeriode(profil, periode) }))
    .filter((l) => l.questions > 0)
    .sort((a, b) => b.questions - a.questions || b.bonnes - a.bonnes)
    .slice(0, max)
  let rang = 0
  return lignes.map((l, i) => {
    const avant = lignes[i - 1]
    if (!avant || avant.questions !== l.questions || avant.bonnes !== l.bonnes) rang = i + 1
    return { ...l, rang }
  })
}

/** Durée lisible : « 45 s », « 12 min », « 1 h 05 ». « – » si rien n'est connu. */
export function duree(secondes: number | undefined | null): string {
  if (!secondes || secondes < 1) return '–'
  const s = Math.round(secondes)
  if (s < 60) return `${s} s`
  const min = Math.round(s / 60)
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`
}

/** Secondes moyennes par question, sur les seules questions dont la durée est connue. */
export const parQuestion = (secondes: number | undefined, questions: number | undefined) =>
  secondes && questions ? `${Math.round(secondes / questions)} s/question` : '–'
