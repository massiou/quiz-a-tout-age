/**
 * Statistiques de fréquentation, sans cookie et sans garder d'adresse IP.
 *
 * Le comptage passe par GoatCounter (goatcounter.com), un service libre de mesure d'audience respectueux de la vie privée,
 * choisi au build avec VITE_GOATCOUNTER (le code du site GoatCounter, par exemple « quiz-a-tout-age »).
 * Sans cette variable, rien n'est envoyé.
 *
 * GoatCounter reconnaît un même visiteur grâce à son adresse IP et à son navigateur, gardés seulement en mémoire 8 heures
 * (https://www.goatcounter.com/help/sessions) : l'adresse IP n'est jamais enregistrée, seuls des totaux le sont,
 * et on ne peut pas suivre quelqu'un d'un jour à l'autre ni d'un site à l'autre. Pas de script externe : l'appli envoie elle-même une petite requête (comme le pixel sans JavaScript de GoatCounter).
 *
 * Seuls le nom d'une page fixe (« / » ou « partie/famille »…) et la largeur d'écran sont envoyés : jamais un pseudo, un score,
 * un code de partie ou un lien de défi. Le navigateur qui refuse le suivi avec Global Privacy Control n'est pas compté.
 * Do Not Track, abandonné par les navigateurs et souvent activé par défaut, n'est pas pris en compte : rien ne suit la personne.
 */

import { adresseCompteur } from './compteur'

/** Adresse du compteur, fixée au build (null : pas de statistiques). */
const COMPTEUR = adresseCompteur(import.meta.env.VITE_GOATCOUNTER)
/** Les statistiques sont actives dans cette version du site (pour la page Confidentialité). */
export const statistiquesActives = COMPTEUR !== null
/** Tableau de bord GoatCounter (page admin), null sans statistiques. */
export const tableauStatistiques = COMPTEUR

/** Ce que l'appli compte : l'ouverture du jeu, et chaque partie lancée selon sa sorte. */
export type Evenement = 'partie/famille' | 'partie/solo' | 'partie/survie' | 'partie/revision' | 'partie/defi' | 'partie/distance-hote' | 'partie/distance-invite'

const TITRES: Record<Evenement, string> = {
  'partie/famille': 'Partie en famille',
  'partie/solo': 'Partie solo',
  'partie/survie': 'Partie de survie',
  'partie/revision': 'Séance de révision',
  'partie/defi': 'Défi par lien',
  'partie/distance-hote': 'Partie à distance (hôte)',
  'partie/distance-invite': 'Partie à distance (invité)',
}

/** Le navigateur demande à ne pas être suivi. */
function refusSuivi(): boolean {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean }
  return n.globalPrivacyControl === true || n.webdriver === true
}

/** Construit l'adresse de comptage (exportée pour les tests). */
export function urlComptage(base: string, chemin: string, titre: string, evenement: boolean, largeurEcran?: number): string {
  const p = new URLSearchParams({ p: chemin, t: titre })
  // Une partie est comptée à chaque fois (ns : hors « session »), une visite une seule fois par personne sur 8 heures.
  if (evenement) {
    p.set('e', 'true')
    p.set('ns', 'true')
  }
  if (largeurEcran) p.set('s', String(largeurEcran))
  return `${base}/count?${p}`
}

function envoyer(chemin: string, titre: string, evenement: boolean) {
  const base = COMPTEUR
  if (!base || typeof navigator === 'undefined' || refusSuivi()) return
  const url = urlComptage(base, chemin, titre, evenement, window.screen?.width)
  try {
    if (navigator.sendBeacon?.(url)) return
    void fetch(url, { method: 'POST', mode: 'no-cors', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => {})
  } catch {
    /* hors ligne ou bloqué : tant pis, le jeu continue */
  }
}

let visiteComptee = false
/** Compte l'ouverture du jeu (une fois par chargement de page). */
export function compterVisite() {
  if (visiteComptee) return
  visiteComptee = true
  envoyer('/', 'Quiz à tout âge', false)
}

/** Compte une partie lancée. */
export function compterPartie(e: Evenement) {
  envoyer(e, TITRES[e], true)
}

const PARTIES = Object.keys(TITRES) as Evenement[]

/** Lit un compteur public GoatCounter : {"count":"1 234"} (nombre écrit avec des espaces), 0 s'il n'existe pas encore. */
export function lireNombre(json: unknown): number {
  const c = typeof json === 'object' && json !== null ? (json as Record<string, unknown>).count : undefined
  const n = typeof c === 'string' ? Number(c.replace(/\D/g, '')) : typeof c === 'number' ? c : 0
  return Number.isFinite(n) ? n : 0
}

/** Premier jour où le site a compté quelque chose : rien n'existe avant. */
const LANCEMENT = Date.UTC(2026, 11, 18)
const JOUR = 86_400_000
const TRANCHE = 10 * 60_000

/**
 * Période demandée au compteur. GoatCounter garde chaque réponse 4 heures en cache, rangée selon start et end :
 * on change de clé toutes les 10 minutes en reculant start d'un jour par tranche de 10 minutes (avant le lancement,
 * il n'y a rien, donc le total ne change pas), et end est fixé à demain pour inclure aujourd'hui.
 * Les chiffres affichés ont ainsi au plus ~10 minutes de retard au lieu de 4 heures.
 */
export function periode(maintenant = Date.now()): { start: string; end: string } {
  const tranche = Math.floor((maintenant % JOUR) / TRANCHE) // 0 à 143
  const jour = (t: number) => new Date(t).toISOString().slice(0, 10)
  return { start: jour(LANCEMENT - (tranche + 1) * JOUR), end: jour(maintenant + JOUR) }
}

async function compteur(base: string, chemin: string, p: { start: string; end: string }): Promise<number> {
  // Les chemins sont fixes (« / » ou « partie/solo »…) ; « / » seul s'écrit %2F pour former /counter/%2F.json.
  const r = await fetch(`${base}/counter/${chemin === '/' ? '%2F' : chemin}.json?start=${p.start}&end=${p.end}`, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  })
  if (r.status === 404) return 0 // rien de compté encore pour ce chemin
  if (!r.ok) throw new Error(`compteur ${chemin} : ${r.status}`)
  return lireNombre(await r.json())
}

export type Chiffres = { parties: number; visiteurs: number }

/**
 * Chiffres publics du site : nombre de parties lancées (toutes sortes) et de visiteurs.
 * Au plus ~10 minutes de retard (voir periode). null si les statistiques ne sont pas configurées ou injoignables.
 */
export async function lireChiffres(base = COMPTEUR): Promise<Chiffres | null> {
  if (!base) return null
  const per = periode()
  try {
    const [visiteurs, ...parties] = await Promise.all([compteur(base, '/', per), ...PARTIES.map((p) => compteur(base, p, per))])
    return { visiteurs, parties: parties.reduce((a, b) => a + b, 0) }
  } catch {
    return null
  }
}
