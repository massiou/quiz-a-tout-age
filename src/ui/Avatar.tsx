import { couleur } from '../recompenses'
import type { Joueur } from '../types'

const TAILLES = {
  sm: 'h-10 w-10 text-2xl',
  md: 'h-12 w-12 text-3xl',
  lg: 'h-24 w-24 text-6xl',
}

/** Avatar du joueur sur sa couleur de fond. */
export function Avatar({ joueur, taille = 'md' }: { joueur: Pick<Joueur, 'avatar' | 'couleur'>; taille?: keyof typeof TAILLES }) {
  return (
    <span className={`inline-grid shrink-0 place-items-center rounded-full ${TAILLES[taille]}`} style={{ background: couleur(joueur.couleur).fond }}>
      {joueur.avatar}
    </span>
  )
}
