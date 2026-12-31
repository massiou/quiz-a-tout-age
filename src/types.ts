export type ThemeId = 'maths' | 'francais' | 'histoire-geo' | 'sciences' | 'nature' | 'divertissement' | 'sport' | 'jeux-video' | 'mythologie' | 'nba' | 'musique-classique' | 'cuisine' | 'actualite'
export type Niveau = 1 | 2 | 3 | 4 | 5

interface QuestionBase {
  id: string
  theme: ThemeId
  niveau: Niveau
  question: string
  explication: string
  image?: string | null
  /** Lien vers l'article Wikipédia qui confirme la réponse, ou 'calcul' / 'langue' / 'evident'. */
  source?: string
  /** Mots qui doivent figurer dans l'article source (vérification automatique). */
  verif?: string[]
  /** Questions d'actualité : jour de publication (AAAA-MM-JJ). */
  date?: string
  valide: boolean
}
export interface QuestionQcm extends QuestionBase { type: 'qcm'; choix: string[]; reponse: number }
export interface QuestionVf extends QuestionBase { type: 'vf'; reponse: boolean }
/** Réponse à taper au clavier : nombre ou mot court. `variantes` liste les autres écritures acceptées. */
export interface QuestionSaisie extends QuestionBase { type: 'saisie'; reponse: string; variantes?: string[] }
export type Question = QuestionQcm | QuestionVf | QuestionSaisie

export interface Joueur {
  id: string
  nom: string
  avatar: string
  /** Couleur de fond de l'avatar (id de COULEURS dans recompenses.ts). */
  couleur?: string
  niveau: Niveau
  /** Âge en années, facultatif : sert à proposer un niveau. */
  age?: number
}

/** Résumé d'une partie, gardé dans l'historique du joueur (sur l'appareil). */
export interface PartieJouee {
  date: string
  joueurId: string
  mode: 'famille' | 'solo'
  niveau: Niveau
  bonnes: number
  total: number
  parTheme: Partial<Record<ThemeId, { bonnes: number; total: number }>>
  /** Partie en famille gagnée (égalités comprises). */
  gagne?: boolean
}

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
