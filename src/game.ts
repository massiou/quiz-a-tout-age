import type { Joueur, Niveau, Question, Reglages, Reponse, ThemeId, Tour } from './types'

export type Rng = () => number

export function melanger<T>(liste: readonly T[], rng: Rng = Math.random): T[] {
  const copie = [...liste]
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[copie[i], copie[j]] = [copie[j], copie[i]]
  }
  return copie
}

/** Durée du chrono en secondes, ou null si pas de chrono (jamais aux niveaux 1 et 2). */
export function dureeChrono(niveau: Niveau, chronoActif: boolean): number | null {
  return chronoActif && niveau >= 3 ? 20 : null
}

/**
 * Tire une question jamais vue dans la partie, du niveau du joueur et du thème demandé.
 * Si le thème est épuisé à ce niveau, prend une question de ce niveau dans un autre thème autorisé,
 * puis, en dernier recours, autorise les questions déjà vues.
 */
export function tirerQuestion(
  banque: readonly Question[],
  niveau: Niveau,
  themeId: ThemeId,
  themesAutorises: readonly ThemeId[],
  dejaVues: ReadonlySet<string>,
  rng: Rng = Math.random,
): Question | null {
  const jouables = banque.filter((q) => q.valide && q.niveau === niveau)
  const essais = [
    jouables.filter((q) => q.theme === themeId && !dejaVues.has(q.id)),
    jouables.filter((q) => themesAutorises.includes(q.theme) && !dejaVues.has(q.id)),
    jouables.filter((q) => q.theme === themeId),
    jouables.filter((q) => themesAutorises.includes(q.theme)),
  ]
  const candidates = essais.find((l) => l.length > 0)
  if (!candidates) return null
  return candidates[Math.floor(rng() * candidates.length)]
}

export function preparerTour(joueurId: string, question: Question, rng: Rng = Math.random): Tour {
  if (question.type === 'vf') {
    return { joueurId, question, choix: ['Vrai', 'Faux'], bonne: question.reponse ? 0 : 1 }
  }
  const ordre = melanger(question.choix.map((_, i) => i), rng)
  return { joueurId, question, choix: ordre.map((i) => question.choix[i]), bonne: ordre.indexOf(question.reponse) }
}

/**
 * Construit toute la partie à l'avance.
 * Famille : à chaque manche, un thème est tiré et chaque joueur reçoit une question de SON niveau dans ce thème.
 * Solo : chaque manche a son propre thème (tiré parmi les thèmes choisis).
 */
export function construirePartie(
  banque: readonly Question[],
  joueurs: readonly Joueur[],
  reglages: Reglages,
  rng: Rng = Math.random,
): { manche: number; theme: ThemeId; tours: Tour[] }[] {
  const vues = new Set<string>()
  const manches = []
  let sac: ThemeId[] = []
  for (let m = 0; m < reglages.manches; m++) {
    // Sac de thèmes : chaque thème sort une fois avant qu'un thème ne se répète.
    if (sac.length === 0) sac = melanger(reglages.themes, rng)
    const themeId = sac.pop()!
    const tours: Tour[] = []
    for (const j of joueurs) {
      const q = tirerQuestion(banque, j.niveau, themeId, reglages.themes, vues, rng)
      if (!q) continue
      vues.add(q.id)
      tours.push(preparerTour(j.id, q, rng))
    }
    manches.push({ manche: m + 1, theme: themeId, tours })
  }
  return manches
}

export function scores(joueurs: readonly Joueur[], reponses: readonly Reponse[]) {
  return joueurs
    .map((j) => {
      const siennes = reponses.filter((r) => r.joueurId === j.id)
      const parTheme: Partial<Record<ThemeId, { bonnes: number; total: number }>> = {}
      for (const r of siennes) {
        const t = (parTheme[r.theme] ??= { bonnes: 0, total: 0 })
        t.total++
        if (r.correcte) t.bonnes++
      }
      return { joueur: j, points: siennes.filter((r) => r.correcte).length, total: siennes.length, parTheme }
    })
    .sort((a, b) => b.points - a.points)
}
