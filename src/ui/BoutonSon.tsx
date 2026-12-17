import { useState } from 'react'
import { changerSon, jouer, sonActif } from '../effets'

/** Active ou coupe les sons et vibrations du jeu. */
export function BoutonSon() {
  const [actif, setActif] = useState(sonActif)
  return (
    <button
      type="button"
      onClick={() => {
        changerSon(!actif)
        setActif(!actif)
        if (!actif) jouer('pret')
      }}
      aria-pressed={actif}
      aria-label={actif ? 'Couper les sons' : 'Activer les sons'}
      title={actif ? 'Couper les sons' : 'Activer les sons'}
      className="grid h-10 w-10 place-items-center rounded-full bg-white text-xl shadow"
    >
      {actif ? '🔔' : '🔕'}
    </button>
  )
}
