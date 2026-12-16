import { versBase64Url, depuisBase64Url, aleatoire, egaux } from './sha256'

/**
 * Contrôle parental : un code PIN protège l'éditeur de questions, la suppression des profils,
 * la sauvegarde et la remise à zéro.
 * Le code n'est jamais gardé en clair : seule son empreinte (PBKDF2, avec un sel aléatoire) est stockée.
 * C'est une barrière pour les enfants, pas un coffre-fort : quelqu'un qui sait vider les données du navigateur l'efface.
 */

const CLE = 'quiz.parental'
const CLE_ESSAIS = 'quiz.parental.essais'
const ITERATIONS = 150_000
export const ESSAIS_MAX = 5
/** Blocage après trop d'erreurs, doublé à chaque nouvelle série d'erreurs (30 s, 1 min, 2 min… jusqu'à 1 h). */
const BLOCAGE_MS = 30_000
const BLOCAGE_MAX_MS = 3_600_000
/** Après le bon code, l'espace parents reste ouvert quelques minutes. */
export const DUREE_DEVERROUILLAGE_MS = 5 * 60_000

interface Verrou { sel: string; empreinte: string; iterations: number }
interface Essais { echecs: number; series: number; bloqueJusqua: number }

export const pinValide = (pin: string) => /^\d{4,8}$/.test(pin)

function lireJson<T>(cle: string): T | null {
  try {
    const brut = localStorage.getItem(cle)
    return brut ? (JSON.parse(brut) as T) : null
  } catch {
    return null
  }
}

function verrou(): Verrou | null {
  const v = lireJson<Verrou>(CLE)
  return v && typeof v.sel === 'string' && typeof v.empreinte === 'string' && Number.isInteger(v.iterations) ? v : null
}

export const pinActif = () => verrou() !== null

async function deriver(pin: string, sel: Uint8Array, iterations: number): Promise<string> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sel as BufferSource, iterations }, base, 256)
  return versBase64Url(new Uint8Array(bits))
}

export async function definirPin(pin: string): Promise<void> {
  if (!pinValide(pin)) throw new Error('Le code doit contenir de 4 à 8 chiffres.')
  const sel = aleatoire(16)
  const v: Verrou = { sel: versBase64Url(sel), empreinte: await deriver(pin, sel, ITERATIONS), iterations: ITERATIONS }
  localStorage.setItem(CLE, JSON.stringify(v))
  localStorage.removeItem(CLE_ESSAIS)
}

export function retirerPin() {
  localStorage.removeItem(CLE)
  localStorage.removeItem(CLE_ESSAIS)
}

function essais(): Essais {
  const e = lireJson<Essais>(CLE_ESSAIS)
  return e && Number.isFinite(e.echecs) && Number.isFinite(e.bloqueJusqua) ? { ...e, series: Number.isFinite(e.series) ? e.series : 0 } : { echecs: 0, series: 0, bloqueJusqua: 0 }
}

/** Millisecondes à attendre avant de pouvoir réessayer (0 si on peut essayer). */
export function attenteRestante(maintenant = Date.now()): number {
  return Math.max(0, essais().bloqueJusqua - maintenant)
}

export type ResultatPin = { ok: true } | { ok: false; restants: number; attente: number }

/** Vérifie le code. Sans code défini, tout est permis. */
export async function verifierPin(pin: string, maintenant = Date.now()): Promise<ResultatPin> {
  const v = verrou()
  if (!v) return { ok: true }
  const attente = attenteRestante(maintenant)
  if (attente > 0) return { ok: false, restants: 0, attente }
  const bon = egaux(await deriver(pin, depuisBase64Url(v.sel), v.iterations), v.empreinte)
  if (bon) {
    localStorage.removeItem(CLE_ESSAIS)
    return { ok: true }
  }
  const e = essais()
  e.echecs += 1
  if (e.echecs >= ESSAIS_MAX) {
    const duree = Math.min(BLOCAGE_MS * 2 ** e.series, BLOCAGE_MAX_MS)
    e.series += 1
    e.echecs = 0
    e.bloqueJusqua = maintenant + duree
    localStorage.setItem(CLE_ESSAIS, JSON.stringify(e))
    return { ok: false, restants: 0, attente: duree }
  }
  localStorage.setItem(CLE_ESSAIS, JSON.stringify(e))
  return { ok: false, restants: ESSAIS_MAX - e.echecs, attente: 0 }
}
