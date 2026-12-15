export type ThemeId = 'maths' | 'francais' | 'histoire-geo' | 'sciences' | 'nature' | 'divertissement'
export type Niveau = 1 | 2 | 3 | 4 | 5

interface QuestionBase {
  id: string
  theme: ThemeId
  niveau: Niveau
  question: string
  explication: string
  image?: string | null
  source?: string
  valide: boolean
}
export interface QuestionQcm extends QuestionBase { type: 'qcm'; choix: string[]; reponse: number }
export interface QuestionVf extends QuestionBase { type: 'vf'; reponse: boolean }
export type Question = QuestionQcm | QuestionVf

export interface Joueur { id: string; nom: string; avatar: string; niveau: Niveau }

export interface Reglages { mode: 'famille' | 'solo'; manches: number; themes: ThemeId[]; chrono: boolean }

/** Une question posée à un joueur, avec ses choix déjà mélangés. */
export interface Tour {
  joueurId: string
  question: Question
  choix: string[]
  /** Index de la bonne réponse dans `choix`. */
  bonne: number
}

export interface Reponse { joueurId: string; questionId: string; theme: ThemeId; correcte: boolean }
