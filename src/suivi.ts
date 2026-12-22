import { avancerDefi, jourLocal } from './quotidien'
import type { Progression } from './recompenses'
import { planifier } from './revisions'
import type { Joueur, Niveau, Question, Reponse } from './types'

/**
 * Enregistre une réponse dès qu'elle est donnée : révisions et défi du jour restent acquis si la partie est quittée.
 * `niveau` est celui de la partie (celui du lien pour un défi reçu). Une séance de révision n'avance pas le défi du jour.
 */
export function suivreReponse(avant: Progression, reponse: Reponse, joueur: Joueur, niveau: Niveau, banque: readonly Question[], date: Date, quotidien = true): Progression {
  const revisions = planifier(avant.revisions, [reponse], joueur.id, jourLocal(date))
  if (!quotidien) return { ...avant, revisions }
  const bonnes = Number(reponse.correcte)
  const partie = {
    date: date.toISOString(), joueurId: joueur.id, mode: 'solo' as const, niveau, bonnes, total: 1,
    parTheme: { [reponse.theme]: { bonnes, total: 1 } },
  }
  return { ...avant, revisions, quotidien: avancerDefi(avant.quotidien, partie, joueur.niveau, banque) }
}
