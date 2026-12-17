import { useEffect, useRef } from 'react'

/** Vrai si la touche est tapée dans un champ de texte (elle ne doit alors pas déclencher de raccourci). */
export function champDeSaisie(cible: EventTarget | null): boolean {
  return cible instanceof HTMLElement && (cible.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(cible.tagName))
}

/**
 * Sur ordinateur : Entrée ou Espace lance `action` (par exemple « Question suivante »),
 * sauf si un bouton, un lien ou un champ a le focus : la touche garde alors son effet habituel.
 */
export function useToucheSuivant(actif: boolean, action: () => void) {
  const ref = useRef(action)
  useEffect(() => { ref.current = action })
  useEffect(() => {
    if (!actif) return
    function touche(e: KeyboardEvent) {
      if (e.key !== 'Enter' && e.key !== ' ') return
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || champDeSaisie(e.target)) return
      if (e.target instanceof HTMLElement && e.target.closest('button:not(:disabled), a, [role="button"]')) return
      e.preventDefault()
      ref.current()
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [actif])
}
