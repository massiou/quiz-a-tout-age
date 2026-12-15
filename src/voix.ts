/** Lecture à voix haute avec la synthèse vocale du navigateur (aucun service externe). */
export const voixDisponible = typeof window !== 'undefined' && 'speechSynthesis' in window

function voixFrancaise(): SpeechSynthesisVoice | undefined {
  const voix = window.speechSynthesis.getVoices()
  return voix.find((v) => v.lang === 'fr-FR') ?? voix.find((v) => v.lang.startsWith('fr'))
}

export function lire(texte: string) {
  if (!voixDisponible) return
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(texte)
    u.lang = 'fr-FR'
    u.rate = 0.9
    const v = voixFrancaise()
    if (v) u.voice = v
    window.speechSynthesis.speak(u)
  } catch {
    /* synthèse vocale refusée : on ignore */
  }
}

export function arreterLecture() {
  if (voixDisponible) window.speechSynthesis.cancel()
}

/** Texte lu pour une question : l'énoncé puis les choix. */
export function texteALire(question: string, choix: string[]): string {
  if (choix.length === 0) return question
  return `${question} ${choix.map((c, i) => (i === choix.length - 1 ? `ou ${c}` : c)).join(', ')} ?`
}
