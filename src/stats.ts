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
 * un code de partie ou un lien de défi. Le navigateur qui demande à ne pas être suivi (Do Not Track, Global Privacy Control) n'est pas compté.
 */

import { adresseCompteur } from './compteur'

/** Adresse du compteur, fixée au build (null : pas de statistiques). */
const COMPTEUR = adresseCompteur(import.meta.env.VITE_GOATCOUNTER)
/** Les statistiques sont actives dans cette version du site (pour la page Confidentialité). */
export const statistiquesActives = COMPTEUR !== null

/** Ce que l'appli compte : l'ouverture du jeu, et chaque partie lancée selon sa sorte. */
export type Evenement = 'partie/famille' | 'partie/solo' | 'partie/defi' | 'partie/distance-hote' | 'partie/distance-invite'

const TITRES: Record<Evenement, string> = {
  'partie/famille': 'Partie en famille',
  'partie/solo': 'Partie solo',
  'partie/defi': 'Défi par lien',
  'partie/distance-hote': 'Partie à distance (hôte)',
  'partie/distance-invite': 'Partie à distance (invité)',
}

/** Le navigateur demande à ne pas être suivi. */
function refusSuivi(): boolean {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean }
  return n.doNotTrack === '1' || n.globalPrivacyControl === true || n.webdriver === true
}

/** Construit l'adresse de comptage (exportée pour les tests). */
export function urlComptage(base: string, chemin: string, titre: string, evenement: boolean, largeurEcran?: number): string {
  const p = new URLSearchParams({ p: chemin, t: titre })
  if (evenement) p.set('e', 'true')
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
