import type { Joueur, Niveau, PartieJouee, Question, Reglages, ThemeId } from './types'
import { THEMES } from './themes'
import { depuisHistorique, type Progression } from './recompenses'
import type { Memoire } from './game'

const CLE_JOUEURS = 'quiz.joueurs'
const CLE_RECORDS = 'quiz.records'
const CLE_HISTORIQUE = 'quiz.historique'
const CLE_PERSO = 'quiz.questionsPerso'
const CLE_PROGRESSION = 'quiz.progression'
const CLE_REGLAGES = 'quiz.reglages'
const MAX_HISTORIQUE = 500
export const CLE_QUESTIONS_VUES = 'quiz.questionsVues'
/** Nombre de questions posées gardées en mémoire pour chaque joueur (les plus anciennes sont oubliées). */
export const MAX_QUESTIONS_VUES = 2000

function lire<T>(cle: string, defaut: T): T {
  try {
    const brut = localStorage.getItem(cle)
    return brut ? (JSON.parse(brut) as T) : defaut
  } catch {
    return defaut
  }
}
function ecrire(cle: string, valeur: unknown) {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur))
  } catch {
    /* stockage indisponible (navigation privée) : on ignore */
  }
}

export const chargerJoueurs = () => lire<Joueur[]>(CLE_JOUEURS, [])
export const sauverJoueurs = (j: Joueur[]) => ecrire(CLE_JOUEURS, j)

const cleRecord = (nom: string, niveau: Niveau) => `${nom.trim().toLowerCase()}|${niveau}`
export const lireRecord = (nom: string, niveau: Niveau) =>
  lire<Record<string, number>>(CLE_RECORDS, {})[cleRecord(nom, niveau)] ?? null

/** Enregistre le score s'il bat le record ; renvoie true si c'est un nouveau record. */
export function enregistrerRecord(nom: string, niveau: Niveau, score: number): boolean {
  const records = lire<Record<string, number>>(CLE_RECORDS, {})
  const cle = cleRecord(nom, niveau)
  if (records[cle] !== undefined && records[cle] >= score) return false
  records[cle] = score
  ecrire(CLE_RECORDS, records)
  return true
}

export const chargerHistorique = () => lire<PartieJouee[]>(CLE_HISTORIQUE, [])
export function ajouterHistorique(parties: PartieJouee[]) {
  ecrire(CLE_HISTORIQUE, [...chargerHistorique(), ...parties].slice(-MAX_HISTORIQUE))
}
export function effacerHistorique(joueurId: string) {
  ecrire(CLE_HISTORIQUE, chargerHistorique().filter((p) => p.joueurId !== joueurId))
  const progression = chargerProgression(joueurId)
  if (progression.revisions) sauverProgression(joueurId, { ...progression, revisions: [] })
  const vues = lireVues()
  if (joueurId in vues) {
    delete vues[joueurId]
    ecrire(CLE_QUESTIONS_VUES, vues)
  }
}

/** Ids des questions déjà posées à chaque joueur, de la plus ancienne à la plus récente. */
const lireVues = () => lire<Record<string, string[]>>(CLE_QUESTIONS_VUES, {})

/** Mémoire des questions posées à ces joueurs, pour ne pas les reposer trop tôt. */
export function chargerMemoires(joueurIds: readonly string[]): Record<string, Memoire> {
  const vues = lireVues()
  const memoires: Record<string, Memoire> = {}
  for (const id of joueurIds) {
    const liste = Array.isArray(vues[id]) ? vues[id] : []
    memoires[id] = new Map(liste.map((q, rang) => [q, rang]))
  }
  return memoires
}

/** Ajoute les questions qui viennent d'être posées (id de joueur → ids de questions, dans l'ordre). */
export function retenirQuestions(parJoueur: Readonly<Record<string, readonly string[]>>) {
  const vues = lireVues()
  for (const [joueurId, ids] of Object.entries(parJoueur)) {
    if (ids.length === 0) continue
    const nouvelles = new Set(ids)
    const avant = (Array.isArray(vues[joueurId]) ? vues[joueurId] : []).filter((q) => !nouvelles.has(q))
    vues[joueurId] = [...avant, ...nouvelles].slice(-MAX_QUESTIONS_VUES)
  }
  ecrire(CLE_QUESTIONS_VUES, vues)
}

/** Questions ajoutées ou corrigées dans l'éditeur, gardées sur cet appareil. */
export interface QuestionsPerso {
  /** Questions nouvelles ou versions corrigées, indexées par id. */
  questions: Record<string, Question>
  /** Ids des questions de base retirées du jeu. */
  masquees: string[]
}
export const chargerPerso = () => lire<QuestionsPerso>(CLE_PERSO, { questions: {}, masquees: [] })
export const sauverPerso = (p: QuestionsPerso) => ecrire(CLE_PERSO, p)

/** Badges, étoiles et compteurs de chaque joueur, gardés même si l'historique est effacé. */
export function chargerProgression(joueurId: string): Progression {
  const toutes = lire<Record<string, Progression>>(CLE_PROGRESSION, {})
  return toutes[joueurId] ?? depuisHistorique(chargerHistorique().filter((p) => p.joueurId === joueurId))
}
export function sauverProgression(joueurId: string, p: Progression) {
  ecrire(CLE_PROGRESSION, { ...lire<Record<string, Progression>>(CLE_PROGRESSION, {}), [joueurId]: p })
}

/** Réglages choisis la dernière fois (thèmes, manches en famille, options), gardés sur l'appareil. */
export type ReglagesGardes = Omit<Reglages, 'mode'>
export const REGLAGES_PAR_DEFAUT: ReglagesGardes = {
  manches: 10,
  themes: THEMES.map((t) => t.id),
  chrono: true,
  lectureAuto: true,
  bonusRapidite: false,
}
/** Thèmes qui existaient avant que les réglages ne gardent la liste des thèmes connus. */
const THEMES_AVANT_ACTUALITE = ['maths', 'francais', 'histoire-geo', 'sciences', 'nature', 'divertissement']
/** Relit les réglages gardés ; chaque valeur abîmée ou inconnue est remplacée par celle par défaut. */
export function chargerReglages(): ReglagesGardes {
  const brut = lire<Record<string, unknown>>(CLE_REGLAGES, {})
  const d = REGLAGES_PAR_DEFAUT
  const ids = THEMES.map((t) => t.id as string)
  const themes = Array.isArray(brut?.themes) ? (brut.themes.filter((t) => ids.includes(t as string)) as ThemeId[]) : []
  // Un thème ajouté depuis la dernière partie (ex. Actualité) est coché si tous les thèmes connus l'étaient.
  const connus = Array.isArray(brut?.themesConnus) ? (brut.themesConnus as string[]) : THEMES_AVANT_ACTUALITE
  if (connus.every((t) => !ids.includes(t) || themes.includes(t as ThemeId))) {
    for (const t of ids) if (!connus.includes(t) && !themes.includes(t as ThemeId)) themes.push(t as ThemeId)
  }
  const bool = (v: unknown, defaut: boolean) => (typeof v === 'boolean' ? v : defaut)
  return {
    manches: [5, 10, 15].includes(brut?.manches as number) ? (brut.manches as number) : d.manches,
    themes: themes.length > 0 ? [...new Set(themes)] : d.themes,
    chrono: bool(brut?.chrono, d.chrono),
    lectureAuto: bool(brut?.lectureAuto, d.lectureAuto),
    bonusRapidite: bool(brut?.bonusRapidite, d.bonusRapidite),
  }
}
export function sauverReglages(r: Reglages) {
  const avant = chargerReglages()
  ecrire(CLE_REGLAGES, {
    // En solo, la partie fait toujours 10 questions : on garde le nombre de manches choisi en famille.
    manches: r.mode === 'famille' ? r.manches : avant.manches,
    themes: r.themes,
    themesConnus: THEMES.map((t) => t.id),
    chrono: r.chrono,
    lectureAuto: r.lectureAuto,
    bonusRapidite: r.bonusRapidite,
  })
}

/** Derniers joueurs d'une partie en famille et en solo, pour rejouer en un geste. `dernier` est la plus récente des deux. */
export interface Groupes { famille: string[]; solo: string[]; dernier: 'famille' | 'solo' }
const CLE_GROUPES = 'quiz.groupes'
/** Relit les groupes ; les joueurs supprimés depuis en sortent. */
export function chargerGroupes(joueurs: readonly Joueur[]): Groupes {
  const brut = lire<Partial<Record<keyof Groupes, unknown>> | null>(CLE_GROUPES, null)
  const ids = (x: unknown, max: number) => (Array.isArray(x) ? [...new Set(x)].filter((id) => joueurs.some((j) => j.id === id)).slice(0, max) : []) as string[]
  const famille = ids(brut?.famille, 6)
  return { famille: famille.length >= 2 ? famille : [], solo: ids(brut?.solo, 1), dernier: brut?.dernier === 'solo' ? 'solo' : 'famille' }
}
export function retenirGroupe(joueurs: readonly Joueur[], mode: 'famille' | 'solo', ids: string[]) {
  ecrire(CLE_GROUPES, { ...chargerGroupes(joueurs), [mode]: ids, dernier: mode })
}
