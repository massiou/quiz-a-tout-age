import { QUESTIONS } from './data'
import type { Question } from './types'
import type { QuestionsPerso } from './storage'

/** Banque de jeu : questions de base, corrigées ou masquées par l'éditeur, plus les ajouts. */
export function fusionner(base: readonly Question[], perso: QuestionsPerso): Question[] {
  const masquees = new Set(perso.masquees)
  const fusion = base.filter((q) => !masquees.has(q.id)).map((q) => perso.questions[q.id] ?? q)
  const ids = new Set(base.map((q) => q.id))
  const ajouts = Object.values(perso.questions).filter((q) => !ids.has(q.id) && !masquees.has(q.id))
  return [...fusion, ...ajouts]
}

export const banqueDeBase = QUESTIONS

/** Lien lisible vers la source d'une question. */
export function libelleSource(source?: string): { texte: string; url?: string } | null {
  if (!source) return null
  if (source === 'calcul') return { texte: 'Calcul' }
  if (source === 'langue') return { texte: 'Règle de langue française' }
  if (source === 'evident') return { texte: 'Observation courante' }
  const prefixe = 'https://fr.wikipedia.org/wiki/'
  if (source.startsWith(prefixe)) {
    const page = source.slice(prefixe.length)
    let titre = page
    try {
      titre = decodeURIComponent(page)
    } catch {
      // Adresse tapée à la main dans l'éditeur avec un « % » isolé : on l'affiche telle quelle.
    }
    titre = titre.replace(/_/g, ' ')
    return { texte: `Wikipédia : ${titre}`, url: source }
  }
  // Seuls les liens https sont cliquables (jamais javascript:, data:…).
  return { texte: source, url: /^https:\/\//.test(source) ? source : undefined }
}

/** Niveau conseillé selon l'âge. */
export function niveauPourAge(age: number): 1 | 2 | 3 | 4 | 5 {
  if (age <= 6) return 1
  if (age <= 8) return 2
  if (age <= 11) return 3
  if (age <= 15) return 4
  return 5
}
