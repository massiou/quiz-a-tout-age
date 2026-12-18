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

/** Une question du jour reste « fraîche » ce nombre de jours, puis ne sort plus qu'en renfort. */
export const JOURS_ACTUALITE = 30

export function estRecente(q: Question, maintenant = Date.now()): boolean {
  if (!q.date) return false
  const age = (maintenant - Date.parse(q.date + 'T00:00:00Z')) / 86_400_000
  return age >= -1 && age <= JOURS_ACTUALITE
}

/**
 * Tire une question jamais vue dans la partie, du niveau du joueur et du thème demandé.
 * Si le thème est épuisé à ce niveau, prend une question de ce niveau dans un autre thème autorisé,
 * puis, en dernier recours, autorise les questions déjà vues.
 * En Actualité, les questions des 30 derniers jours passent avant les plus anciennes.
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
    themeId === 'actualite' ? jouables.filter((q) => q.theme === themeId && !dejaVues.has(q.id) && estRecente(q)) : [],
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
  if (question.type === 'saisie') return { joueurId, question, choix: [], bonne: -1 }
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
    // Un thème épuisé pour l'un des joueurs (ex. Actualité, qui grandit chaque jour) cède sa place au suivant du sac.
    const garni = (t: ThemeId) => joueurs.every((j) => banque.some((q) => q.valide && q.niveau === j.niveau && q.theme === t && !vues.has(q.id)))
    const i = sac.findLastIndex(garni)
    const themeId = sac.splice(i >= 0 ? i : sac.length - 1, 1)[0]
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

/**
 * Niveau de la question commune de chaque manche, pour une partie où tout le monde a la même question.
 * Les niveaux des joueurs passent chacun leur tour, du plus facile au plus difficile :
 * chacun tombe régulièrement sur une question à sa portée.
 */
export function niveauxCommuns(joueurs: readonly Joueur[], manches: number): Niveau[] {
  const niveaux = [...new Set(joueurs.map((j) => j.niveau))].sort((a, b) => a - b)
  if (niveaux.length === 0) return []
  return Array.from({ length: manches }, (_, m) => niveaux[m % niveaux.length])
}

/**
 * Comme construirePartie, mais à chaque manche tous les joueurs reçoivent LA MÊME question,
 * avec les choix dans le même ordre (partie à distance).
 */
export function construirePartieCommune(
  banque: readonly Question[],
  joueurs: readonly Joueur[],
  reglages: Pick<Reglages, 'manches' | 'themes'>,
  rng: Rng = Math.random,
): { manche: number; theme: ThemeId; tours: Tour[] }[] {
  const vues = new Set<string>()
  const niveaux = niveauxCommuns(joueurs, reglages.manches)
  const manches = []
  let sac: ThemeId[] = []
  for (let m = 0; m < niveaux.length; m++) {
    const niveau = niveaux[m]
    if (sac.length === 0) sac = melanger(reglages.themes, rng)
    const garni = (t: ThemeId) => banque.some((q) => q.valide && q.niveau === niveau && q.theme === t && !vues.has(q.id))
    const i = sac.findLastIndex(garni)
    const themeId = sac.splice(i >= 0 ? i : sac.length - 1, 1)[0]
    const q = tirerQuestion(banque, niveau, themeId, reglages.themes, vues, rng)
    const tours: Tour[] = []
    if (q) {
      vues.add(q.id)
      const modele = preparerTour('', q, rng)
      for (const j of joueurs) tours.push({ ...modele, joueurId: j.id })
    }
    manches.push({ manche: m + 1, theme: q?.theme ?? themeId, tours })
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
      const bonnes = siennes.filter((r) => r.correcte).length
      const bonus = siennes.filter((r) => r.correcte && r.bonus).length
      return { joueur: j, points: bonnes + bonus, bonnes, bonus, total: siennes.length, parTheme }
    })
    .sort((a, b) => b.points - a.points)
}

const ARTICLES = /^(le|la|les|l|un|une|des|du|de|d)\s+/

/** Met une réponse tapée sous une forme comparable : minuscules, sans accents, ponctuation ni article au début. */
export function normaliser(texte: string): string {
  let t = texte
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/[^a-z0-9.]+/g, ' ')
    .trim()
  while (ARTICLES.test(t)) t = t.replace(ARTICLES, '')
  return t.replace(/\.$/, '')
}

export function verifierSaisie(question: Extract<Question, { type: 'saisie' }>, texte: string): boolean {
  const tape = normaliser(texte)
  if (!tape) return false
  return [question.reponse, ...(question.variantes ?? [])].some((r) => normaliser(r) === tape)
}

/** Seuil de vitesse pour le bonus de rapidité, en millisecondes. */
export const BONUS_MS = 5000

/**
 * Propose un changement de niveau après une partie : au moins 5 réponses,
 * 80 % de bonnes réponses ou plus → niveau au-dessus, 40 % ou moins → niveau en dessous.
 */
export function suggestionNiveau(niveau: Niveau, bonnes: number, total: number): Niveau | null {
  if (total < 5) return null
  const taux = bonnes / total
  if (taux >= 0.8 && niveau < 5) return (niveau + 1) as Niveau
  if (taux <= 0.4 && niveau > 1) return (niveau - 1) as Niveau
  return null
}
