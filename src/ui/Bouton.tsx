import type { ButtonHTMLAttributes } from 'react'

type Variante = 'principal' | 'secondaire' | 'discret'
const STYLES: Record<Variante, string> = {
  principal: 'bg-indigo-600 text-white shadow-[0_5px_0_#3730a3] active:translate-y-1 active:shadow-[0_1px_0_#3730a3] disabled:bg-indigo-300 disabled:shadow-none',
  secondaire: 'bg-white text-indigo-700 shadow-[0_5px_0_#c7d2fe] active:translate-y-1 active:shadow-[0_1px_0_#c7d2fe]',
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

export function Ecran({ children, titre, retour }: { children: React.ReactNode; titre?: string; retour?: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-5 p-4 pb-8 sm:p-6">
      {(titre || retour) && (
        <header className="flex items-center gap-3">
          {retour && (
            <button onClick={retour} aria-label="Retour" className="grid h-11 w-11 place-items-center rounded-full bg-white text-2xl shadow">
              ←
            </button>
          )}
          {titre && <h1 className="text-2xl font-extrabold sm:text-3xl">{titre}</h1>}
        </header>
      )}
      {children}
    </div>
  )
}
