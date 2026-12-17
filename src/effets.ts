/**
 * Sons et vibrations du jeu.
 * Les sons sont fabriqués par le navigateur (Web Audio) : aucun fichier à télécharger, rien ne sort de l'appareil.
 * Le joueur peut les couper (choix gardé sur l'appareil).
 */

export type Son = 'bonne' | 'mauvaise' | 'tic' | 'victoire' | 'pret'

const CLE_SON = 'quiz.son'

/** Notes (fréquence en Hz, début et durée en secondes) de chaque son. */
const NOTES: Record<Son, { f: number; t: number; d: number; forme?: OscillatorType }[]> = {
  bonne: [{ f: 659, t: 0, d: 0.12 }, { f: 988, t: 0.1, d: 0.22 }],
  mauvaise: [{ f: 220, t: 0, d: 0.18, forme: 'triangle' }, { f: 165, t: 0.15, d: 0.3, forme: 'triangle' }],
  tic: [{ f: 1200, t: 0, d: 0.05, forme: 'square' }],
  victoire: [523, 659, 784, 1047].map((f, i) => ({ f, t: i * 0.13, d: i === 3 ? 0.45 : 0.15 })),
  pret: [{ f: 784, t: 0, d: 0.1 }],
}
const VIBRATIONS: Record<Son, number | number[]> = {
  bonne: 40,
  mauvaise: [80, 60, 80],
  tic: 0,
  victoire: [60, 40, 60, 40, 120],
  pret: 0,
}

export function sonActif(): boolean {
  try {
    return localStorage.getItem(CLE_SON) !== 'non'
  } catch {
    return true
  }
}
export function changerSon(actif: boolean) {
  try {
    localStorage.setItem(CLE_SON, actif ? 'oui' : 'non')
  } catch {
    /* stockage indisponible : le choix vaut pour cette visite seulement */
  }
  if (!actif) contexte?.suspend().catch(() => {})
}

let contexte: AudioContext | null = null
function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  try {
    contexte ??= new AudioContext()
    if (contexte.state === 'suspended') contexte.resume().catch(() => {})
    return contexte
  } catch {
    return null
  }
}

/** Joue un son et la vibration qui va avec (si le son est activé). */
export function jouer(son: Son) {
  if (!sonActif()) return
  const v = VIBRATIONS[son]
  if (v && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try { navigator.vibrate(v) } catch { /* vibration refusée : on ignore */ }
  }
  const ctx = audio()
  if (!ctx) return
  const maintenant = ctx.currentTime
  for (const n of NOTES[son]) {
    const osc = ctx.createOscillator()
    const vol = ctx.createGain()
    osc.type = n.forme ?? 'sine'
    osc.frequency.value = n.f
    const debut = maintenant + n.t
    vol.gain.setValueAtTime(0.0001, debut)
    vol.gain.exponentialRampToValueAtTime(son === 'tic' ? 0.05 : 0.18, debut + 0.01)
    vol.gain.exponentialRampToValueAtTime(0.0001, debut + n.d)
    osc.connect(vol).connect(ctx.destination)
    osc.start(debut)
    osc.stop(debut + n.d + 0.02)
  }
}
