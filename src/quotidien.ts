import { THEMES } from './themes'
import type { Niveau, PartieJouee, Question, ThemeId } from './types'

export interface BilanQuotidien {
  jour: string
  niveau: Niveau
  theme: ThemeId
  avance: number
  termine: boolean
  medailles: number
}

// Numéro du jour civil local, indépendant des journées de 23 ou 25 heures.
export function jourLocal(date: Date) {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())).toISOString().slice(0, 10)
}

export function objectifDuJour(jour: string, niveau: Niveau, banque: readonly Question[]) {
  const index = Date.parse(jour) / 86400000
  const disponibles = new Set(banque.filter(q => q.valide && q.niveau === niveau).map(q => q.theme))
  const themes = THEMES.filter(t => niveau >= (t.niveauMin ?? 1) && disponibles.has(t.id))
  if (!themes.length) return null
  const rang = index % themes.length
  const theme = themes[rang]
  // La consigne s'inverse à chaque tour complet des thèmes : un même thème n'a pas toujours la même.
  const participation = (rang + Math.floor(index / themes.length)) % 2 === 0
  const cible = participation ? niveau + 4 : niveau + 1
  const consigne = participation ? `Réponds à ${cible} questions` : `Donne ${cible} bonnes réponses`
  return { jour, niveau, theme, cible, consigne, participation }
}

export function bilanDuJour(obj: NonNullable<ReturnType<typeof objectifDuJour>>, avant?: BilanQuotidien): BilanQuotidien {
  const { jour, niveau, theme } = obj
  if (avant?.jour === jour && (avant.termine || (avant.niveau === niveau && avant.theme === theme.id))) return avant
  return { jour, niveau, theme: theme.id, avance: 0, termine: false, medailles: avant?.medailles ?? 0 }
}

export function avancerDefi(avant: BilanQuotidien | undefined, partie: PartieJouee, niveau: Niveau, banque: readonly Question[]) {
  if (partie.niveau !== niveau) return avant
  const obj = objectifDuJour(jourLocal(new Date(partie.date)), niveau, banque)
  if (!obj) return avant
  const bilan = bilanDuJour(obj, avant)
  const score = partie.parTheme[obj.theme.id]
  if (bilan.termine || !score) return avant
  const avance = Math.min(obj.cible, bilan.avance + (obj.participation ? score.total : score.bonnes))
  const termine = avance === obj.cible
  return { ...bilan, avance, termine, medailles: bilan.medailles + Number(termine) }
}
