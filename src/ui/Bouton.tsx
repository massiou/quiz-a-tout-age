import type { ButtonHTMLAttributes } from 'react'

type Variante = 'principal' | 'secondaire' | 'discret'
const STYLES: Record<Variante, string> = {
  principal: 'bg-indigo-600 text-white enabled:hover:bg-indigo-700 shadow-[0_5px_0_#3730a3] active:translate-y-1 active:shadow-[0_1px_0_#3730a3] disabled:bg-indigo-300 disabled:shadow-none',
  secondaire: 'bg-white text-indigo-700 enabled:hover:bg-indigo-50 shadow-[0_5px_0_#c7d2fe] active:translate-y-1 active:shadow-[0_1px_0_#c7d2fe]',
  discret: 'bg-transparent text-indigo-600 underline underline-offset-4',
}

export function Bouton({ variante = 'principal', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  return (
    <button
      {...props}
      className={`rounded-2xl px-6 py-4 text-xl font-bold transition-transform ${STYLES[variante]} ${className}`}
    />
  )
}

/**
 * Cadre d'un écran. Sur téléphone, une colonne. Sur ordinateur, `large` donne plus de place
 * aux écrans qui se mettent en plusieurs colonnes (accueil, joueurs, réglages, jeu, résultats).
 */
export function Ecran({ children, titre, retour, large = false }: { children: React.ReactNode; titre?: string; retour?: () => void; large?: boolean }) {
  return (
    <div className={`mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-5 p-4 pb-8 sm:p-6 lg:gap-6 lg:px-10 lg:py-10 ${large ? 'lg:max-w-5xl' : 'lg:max-w-3xl'}`}>
      {(titre || retour) && (
        <header className="flex items-center gap-3">
          {retour && (
            <button onClick={retour} aria-label="Retour" className="grid h-11 w-11 place-items-center rounded-full bg-white text-2xl shadow transition hover:bg-indigo-50">
              ←
            </button>
          )}
          {titre && <h1 className="text-2xl font-extrabold sm:text-3xl lg:text-4xl">{titre}</h1>}
        </header>
      )}
      {children}
    </div>
  )
}

/** Bouton principal d'un écran à défiler : toujours visible en bas. */
export function BarreAction({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-auto flex flex-col items-center gap-2 bg-[#eef2ff]/95 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 [&>button:first-child]:w-full lg:[&>button:first-child]:max-w-md">
      {children}
    </div>
  )
}
