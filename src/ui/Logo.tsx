// Logo « Les cases » : les quatre boutons de réponse du jeu, dont une seule bonne case.
// Même dessin que public/favicon.svg et les icônes de l'appli installée.
const CASES = [
  { x: 96, y: 96, couleur: '#3355ff' },
  { x: 266, y: 96, couleur: '#ff6a4d' },
  { x: 96, y: 266, couleur: '#ffc933' },
  { x: 266, y: 266, couleur: '#18b28a' },
]

export function Logo({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={className} role="img" aria-label="Quiz à tout âge">
      <rect width="512" height="512" rx="112" fill="#14142b" />
      {CASES.map((c) => (
        <rect key={c.couleur} x={c.x} y={c.y} width="150" height="150" rx="40" fill={c.couleur} />
      ))}
      <path d="M307 154l28 28 48-56" fill="none" stroke="#fff" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
