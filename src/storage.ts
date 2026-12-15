import type { Joueur, Niveau } from './types'

const CLE_JOUEURS = 'quiz.joueurs'
const CLE_RECORDS = 'quiz.records'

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
