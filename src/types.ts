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
/** Réponse à taper au clavier : nombre ou mot court. `variantes` liste les autres écritures acceptées. */
export interface QuestionSaisie extends QuestionBase { type: 'saisie'; reponse: string; variantes?: string[] }
export type Question = QuestionQcm | QuestionVf | QuestionSaisie

export interface Joueur { id: string; nom: string; avatar: string; niveau: Niveau }

export interface Reglages {
  mode: 'famille' | 'solo'
  manches: number
  themes: ThemeId[]
  chrono: boolean
  /** Lit automatiquement les questions à voix haute pour les joueurs de niveau 1. */
  lectureAuto: boolean
  /** +1 point pour une bonne réponse donnée en moins de 5 secondes. */
  bonusRapidite: boolean
}

/** Une question posée à un joueur, avec ses choix déjà mélangés. */
export interface Tour {
  joueurId: string
  question: Question
  /** Choix mélangés (vide pour une question à saisir). */
  choix: string[]
  /** Index de la bonne réponse dans `choix` (-1 pour une question à saisir). */
  bonne: number
}

export interface Reponse { joueurId: string; questionId: string; theme: ThemeId; correcte: boolean; bonus?: boolean }
