import { useState } from 'react'
import { Bouton } from './Bouton'

/**
 * Bouton « Quitter » d'une partie en cours : demande confirmation pour qu'un tap par erreur
 * ne fasse pas perdre la partie. Sans confirmation si `aConfirmer` est faux (rien à perdre).
 */
export function BoutonQuitter({ onQuitter, aConfirmer = true, message = 'Les points de cette partie seront perdus.' }: {
  onQuitter: () => void
  aConfirmer?: boolean
  message?: string
}) {
  const [ouvert, setOuvert] = useState(false)
  return (
    <>
      <button onClick={() => (aConfirmer ? setOuvert(true) : onQuitter())} className="rounded-full bg-white px-3 py-2 shadow">✕ Quitter</button>
      {ouvert && (
        <div role="dialog" aria-modal="true" aria-labelledby="titre-quitter" className="fixed inset-0 z-50 grid place-items-center bg-indigo-950/50 p-4">
          <div className="apparition flex w-full max-w-sm flex-col gap-4 rounded-3xl bg-white p-6 text-center shadow-xl">
            <p className="text-5xl" aria-hidden="true">🤔</p>
            <h2 id="titre-quitter" className="text-2xl font-black text-indigo-950">Quitter la partie ?</h2>
            <p className="font-normal text-indigo-900/70">{message}</p>
            <Bouton autoFocus onClick={() => setOuvert(false)}>Continuer à jouer</Bouton>
            <Bouton variante="secondaire" onClick={onQuitter}>Quitter</Bouton>
          </div>
        </div>
      )}
    </>
  )
}
