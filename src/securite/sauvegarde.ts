import { DELAIS, MAX_REVISIONS } from '../revisions'
import { AVATARS, THEME_IDS } from '../themes'
import { AVATARS_A_GAGNER, COULEURS } from '../recompenses'
import { nettoyerPseudo } from './pseudo'
import { chargerInscrits, retirer } from '../classement'
import type { Joueur, PartieJouee, Question, ThemeId } from '../types'

/**
 * Sauvegarde de toutes les données du jeu dans un fichier, et restauration.
 * Le fichier est vérifié champ par champ avant d'être accepté : un fichier abîmé ou trafiqué est refusé
 * en entier, sans rien changer aux données actuelles.
 */

export const CLES = {
  joueurs: 'quiz.joueurs',
  records: 'quiz.records',
  historique: 'quiz.historique',
  progression: 'quiz.progression',
  questionsPerso: 'quiz.questionsPerso',
} as const
type Cle = keyof typeof CLES
/** Préférences de l'appareil (réglages, son, questions déjà posées) : effacées avec le reste, mais pas sauvegardées. */
const PREFERENCES = ['quiz.reglages', 'quiz.groupes', 'quiz.son', 'quiz.questionsVues', 'quiz.defis', 'quiz.defis.prenoms']

export const TAILLE_MAX = 5 * 1024 * 1024
const APP = 'quiz-a-tout-age'

export interface Sauvegarde {
  app: typeof APP
  v: 1
  date: string
  donnees: Partial<Record<Cle, unknown>>
}

export const TOUS_AVATARS = new Set([...AVATARS, ...AVATARS_A_GAGNER.map((a) => a.avatar)])
const ID = /^[A-Za-z0-9_-]{1,64}$/

const estObjet = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const entier = (x: unknown, min = 0, max = 1e9): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max
const texte = (x: unknown, max: number): x is string => typeof x === 'string' && x.length <= max
const niveau = (x: unknown): x is 1 | 2 | 3 | 4 | 5 => entier(x, 1, 5)
const date = (x: unknown): x is string => texte(x, 40) && !Number.isNaN(Date.parse(x))

export function exporter(lire: (cle: string) => string | null = (c) => localStorage.getItem(c)): Sauvegarde {
  const donnees: Sauvegarde['donnees'] = {}
  for (const [nom, cle] of Object.entries(CLES) as [Cle, string][]) {
    try {
      const brut = lire(cle)
      if (brut) donnees[nom] = JSON.parse(brut)
    } catch {
      /* donnée illisible : on ne l'exporte pas */
    }
  }
  return { app: APP, v: 1, date: new Date().toISOString(), donnees }
}

function joueur(x: unknown): Joueur | null {
  if (!estObjet(x) || !texte(x.id, 64) || !ID.test(x.id) || typeof x.nom !== 'string' || !niveau(x.niveau)) return null
  const nom = nettoyerPseudo(x.nom)
  if (!nom || typeof x.avatar !== 'string' || !TOUS_AVATARS.has(x.avatar)) return null
  const j: Joueur = { id: x.id, nom, avatar: x.avatar, niveau: x.niveau }
  if (typeof x.couleur === 'string' && COULEURS.some((c) => c.id === x.couleur)) j.couleur = x.couleur
  if (entier(x.age, 1, 120)) j.age = x.age
  return j
}

function compte(x: unknown): boolean {
  return estObjet(x) && entier(x.bonnes) && entier(x.total) && x.bonnes <= x.total
}

function partie(x: unknown): PartieJouee | null {
  if (!estObjet(x) || !date(x.date) || !texte(x.joueurId, 64) || !ID.test(x.joueurId)) return null
  if ((x.mode !== 'famille' && x.mode !== 'solo') || !niveau(x.niveau) || !compte(x) || !estObjet(x.parTheme)) return null
  const parTheme: PartieJouee['parTheme'] = {}
  for (const [t, v] of Object.entries(x.parTheme)) {
    if (!THEME_IDS.includes(t as ThemeId) || !compte(v)) return null
    const c = v as { bonnes: number; total: number }
    parTheme[t as ThemeId] = { bonnes: c.bonnes, total: c.total }
  }
  const p: PartieJouee = { date: x.date, joueurId: x.joueurId, mode: x.mode, niveau: x.niveau, bonnes: x.bonnes as number, total: x.total as number, parTheme }
  if (typeof x.gagne === 'boolean') p.gagne = x.gagne
  return p
}

function progression(x: unknown): boolean {
  if (!estObjet(x)) return false
  const nombres = ['parties', 'bonnes', 'sansFaute', 'victoires', 'jours'].every((k) => entier(x[k]))
  const carte = estObjet(x.carte) && Object.entries(x.carte).every(([k, v]) => texte(k, 40) && entier(v))
  const parTheme = estObjet(x.parTheme) && Object.entries(x.parTheme).every(([k, v]) => THEME_IDS.includes(k as ThemeId) && entier(v))
  const badges = estObjet(x.badges) && Object.entries(x.badges).every(([k, v]) => texte(k, 60) && date(v))
  const niveaux = Array.isArray(x.niveauxReussis) && x.niveauxReussis.every(niveau)
  const survie = x.survie
  if (survie !== undefined && !(estObjet(survie) && entier(survie.parties) && entier(survie.record))) return false
  const revisions = x.revisions
  if (revisions !== undefined && !(Array.isArray(revisions) && revisions.length <= MAX_REVISIONS &&
    revisions.every(r => estObjet(r) && texte(r.id, 80) && r.id && entier(r.etape, 0, DELAIS.length - 1) &&
      date(r.jour) && /^\d{4}-\d{2}-\d{2}$/.test(r.jour) && new Date(r.jour).toISOString().startsWith(r.jour)) &&
    new Set(revisions.map(r => r.id)).size === revisions.length)) return false
  const q = x.quotidien
  if (q !== undefined && !(estObjet(q) && texte(q.jour, 10) && niveau(q.niveau) &&
    THEME_IDS.includes(q.theme as ThemeId) && entier(q.avance) && entier(q.medailles) && typeof q.termine === 'boolean')) return false
  return nombres && carte && parTheme && badges && niveaux && texte(x.dernierJour, 10)
}

/** Vérifie une question (ajoutée ou corrigée) : champs attendus, tailles raisonnables, pas de lien autre que https. */
export function questionValide(x: unknown): x is Question {
  if (!estObjet(x) || !texte(x.id, 80) || !x.id || !THEME_IDS.includes(x.theme as ThemeId) || !niveau(x.niveau)) return false
  if (!texte(x.question, 500) || !texte(x.explication, 2000) || typeof x.valide !== 'boolean') return false
  if (x.image != null && !texte(x.image, 40)) return false
  if (x.source != null && !(texte(x.source, 300) && (/^https:\/\//.test(x.source) || !/^[a-z][a-z0-9+.-]*:/i.test(x.source)))) return false
  if (x.date != null && !(typeof x.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.date))) return false
  if (x.verif != null && !(Array.isArray(x.verif) && x.verif.every((v) => texte(v, 100)))) return false
  if (x.type === 'qcm') return Array.isArray(x.choix) && x.choix.length >= 2 && x.choix.length <= 6 && x.choix.every((c) => texte(c, 200)) && entier(x.reponse, 0, x.choix.length - 1)
  if (x.type === 'vf') return typeof x.reponse === 'boolean'
  if (x.type === 'saisie') return texte(x.reponse, 100) && (x.variantes == null || (Array.isArray(x.variantes) && x.variantes.length <= 20 && x.variantes.every((v) => texte(v, 100))))
  return false
}

export type ResultatImport = { ok: true; donnees: Partial<Record<Cle, unknown>>; joueurs: number; parties: number } | { ok: false; erreur: string }

/** Vérifie un fichier de sauvegarde. Ne modifie rien : renvoie les données propres à écrire. */
export function verifierSauvegarde(brut: string): ResultatImport {
  const refus = (erreur: string): ResultatImport => ({ ok: false, erreur })
  if (brut.length > TAILLE_MAX) return refus('Ce fichier est trop gros pour être une sauvegarde du quiz.')
  let s: unknown
  try {
    s = JSON.parse(brut)
  } catch {
    return refus("Ce fichier n'est pas une sauvegarde du quiz.")
  }
  if (!estObjet(s) || s.app !== APP || s.v !== 1 || !estObjet(s.donnees)) return refus("Ce fichier n'est pas une sauvegarde du quiz.")
  const d = s.donnees
  const propres: Partial<Record<Cle, unknown>> = {}
  const abime = refus('Cette sauvegarde est abîmée ou a été modifiée : rien n’a été changé.')

  const joueurs: Joueur[] = []
  if (d.joueurs !== undefined) {
    if (!Array.isArray(d.joueurs) || d.joueurs.length > 100) return abime
    for (const x of d.joueurs) {
      const j = joueur(x)
      if (!j) return abime
      joueurs.push(j)
    }
    propres.joueurs = joueurs
  }
  const historique: PartieJouee[] = []
  if (d.historique !== undefined) {
    if (!Array.isArray(d.historique) || d.historique.length > 5000) return abime
    for (const x of d.historique) {
      const p = partie(x)
      if (!p) return abime
      historique.push(p)
    }
    propres.historique = historique
  }
  if (d.records !== undefined) {
    if (!estObjet(d.records) || !Object.entries(d.records).every(([k, v]) => texte(k, 40) && entier(v, 0, 1000))) return abime
    propres.records = d.records
  }
  if (d.progression !== undefined) {
    if (!estObjet(d.progression) || !Object.entries(d.progression).every(([k, v]) => ID.test(k) && progression(v))) return abime
    propres.progression = d.progression
  }
  if (d.questionsPerso !== undefined) {
    const p = d.questionsPerso
    if (!estObjet(p) || !estObjet(p.questions) || !Array.isArray(p.masquees)) return abime
    if (!Object.entries(p.questions).every(([k, q]) => questionValide(q) && q.id === k)) return abime
    if (!p.masquees.every((m) => texte(m, 80))) return abime
    propres.questionsPerso = { questions: p.questions, masquees: p.masquees }
  }
  return { ok: true, donnees: propres, joueurs: joueurs.length, parties: historique.length }
}

/** Remplace toutes les données du jeu par celles de la sauvegarde (déjà vérifiée). */
export function restaurer(donnees: Partial<Record<Cle, unknown>>) {
  effacerTout()
  for (const [nom, valeur] of Object.entries(donnees) as [Cle, unknown][]) localStorage.setItem(CLES[nom], JSON.stringify(valeur))
}

/** Efface toutes les données du jeu sur cet appareil (le code parental est gardé). */
export function effacerTout() {
  // Les joueurs inscrits au classement en sont retirés (jetons oubliés tout de suite, service prévenu s'il répond).
  for (const id of Object.keys(chargerInscrits())) void retirer(id)
  localStorage.removeItem('quiz.classement.refus')
  for (const cle of [...Object.values(CLES), ...PREFERENCES]) localStorage.removeItem(cle)
  for (let i = sessionStorage.length - 1; i >= 0; i--) {
    const k = sessionStorage.key(i)
    if (k?.startsWith('quiz.')) sessionStorage.removeItem(k)
  }
}

export function nomFichier(maintenant = new Date()) {
  return `quiz-a-tout-age-sauvegarde-${maintenant.toISOString().slice(0, 10)}.json`
}
