import type { Niveau, Question, Reponse } from './types'

export const DELAIS = [1, 3, 7, 15]
export const MAX_REVISIONS = 2000
export const TAILLE_SEANCE = 10

export interface Revision {
  id: string
  etape: number
  jour: string
}

// Le jour local est déjà au format AAAA-MM-JJ. Addition civile, sans effet du changement d'heure.
function echeance(jour: string, etape: number) {
  const date = new Date(jour)
  date.setUTCDate(date.getUTCDate() + DELAIS[etape])
  return date.toISOString().slice(0, 10)
}

export function planifier(avant: readonly Revision[] = [], reponses: readonly Reponse[], joueurId: string, jour: string): Revision[] {
  const suivi = new Map(avant.map(r => [r.id, r]))
  for (const r of reponses) {
    if (r.joueurId !== joueurId) continue
    const id = r.questionId
    const ancienne = suivi.get(id)
    // Une réussite anticipée ne saute pas d'étape. Toute erreur relance le cycle.
    if (r.correcte && (!ancienne || ancienne.jour > jour)) continue
    const etape = r.correcte && ancienne ? ancienne.etape + 1 : 0
    suivi.delete(id)
    if (etape < DELAIS.length) suivi.set(id, { id, etape, jour: echeance(jour, etape) })
  }
  return [...suivi.values()].slice(-MAX_REVISIONS)
}

export function revisionsDisponibles(suivi: readonly Revision[] = [], banque: readonly Question[], niveau: Niveau) {
  if (!suivi.length) return []
  const questions = new Map(banque.filter(q => q.valide && q.niveau === niveau).map(q => [q.id, q]))
  return suivi.flatMap(r => {
    const question = questions.get(r.id)
    return question ? [{ question, jour: r.jour }] : []
  }).sort((a, b) => a.jour.localeCompare(b.jour))
}

export function aRevoir(suivi: Revision[] | undefined, banque: readonly Question[], niveau: Niveau, jour: string) {
  return revisionsDisponibles(suivi, banque, niveau).filter(r => r.jour <= jour).map(r => r.question)
}
