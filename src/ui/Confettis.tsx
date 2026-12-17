const COULEURS = ['#6366f1', '#facc15', '#22c55e', '#ef4444', '#3b82f6', '#a855f7', '#f97316']

/** Valeur entre 0 et 1 qui semble tirée au hasard, mais toujours la même pour un confetti (rendu stable). */
function hasard(i: number, graine: number) {
  const x = Math.sin(i * 12.9898 + graine * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/** Pluie de confettis (décorative, coupée si l'appareil demande moins d'animations). */
export function Confettis({ nombre = 60 }: { nombre?: number }) {
  const morceaux = Array.from({ length: nombre }, (_, i) => ({
    gauche: hasard(i, 1) * 100,
    delai: hasard(i, 2) * 0.8,
    duree: 2.2 + hasard(i, 3) * 1.6,
    couleur: COULEURS[i % COULEURS.length],
    taille: 6 + hasard(i, 4) * 6,
    rond: i % 3 === 0,
  }))
  return (
    <div aria-hidden="true" className="confettis pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {morceaux.map((m, i) => (
        <span
          key={i}
          style={{
            left: `${m.gauche}%`,
            width: m.taille,
            height: m.rond ? m.taille : m.taille * 1.6,
            background: m.couleur,
            borderRadius: m.rond ? '50%' : 2,
            animationDelay: `${m.delai}s`,
            animationDuration: `${m.duree}s`,
          }}
        />
      ))}
    </div>
  )
}
