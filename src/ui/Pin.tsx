import { useEffect, useState } from 'react'
import { attenteRestante, verifierPin } from '../securite/parental'

const TOUCHES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫']

/** Clavier à chiffres, pour taper ou choisir un code. */
export function ClavierPin({ valeur, onChange, max = 8, desactive = false }: { valeur: string; onChange: (v: string) => void; max?: number; desactive?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex h-8 items-center gap-3" aria-label={`${valeur.length} chiffres tapés`}>
        {Array.from({ length: Math.max(4, valeur.length) }, (_, i) => (
          <span key={i} className={`h-4 w-4 rounded-full ${i < valeur.length ? 'bg-indigo-600' : 'bg-indigo-200'}`} />
        ))}
      </div>
      <div className="grid w-full max-w-xs grid-cols-3 gap-3">
        {TOUCHES.map((t, i) =>
          t === '' ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              disabled={desactive}
              aria-label={t === '⌫' ? 'Effacer' : t}
              onClick={() => onChange(t === '⌫' ? valeur.slice(0, -1) : (valeur + t).slice(0, max))}
              className="h-16 rounded-2xl bg-white text-2xl font-black shadow disabled:opacity-40"
            >
              {t}
            </button>
          ),
        )}
      </div>
    </div>
  )
}

/** Fenêtre qui demande le code parental avant une action protégée. */
export function DemandePin({ raison, onOk, onAnnuler }: { raison: string; onOk: () => void; onAnnuler: () => void }) {
  const [pin, setPin] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [attente, setAttente] = useState(() => attenteRestante())
  const [verif, setVerif] = useState(false)

  const bloque = attente > 0
  useEffect(() => {
    if (!bloque) return
    const t = setInterval(() => setAttente(attenteRestante()), 1000)
    return () => clearInterval(t)
  }, [bloque])

  async function valider(code: string) {
    setVerif(true)
    const r = await verifierPin(code)
    setVerif(false)
    setPin('')
    if (r.ok) return onOk()
    if (r.attente > 0) {
      setAttente(r.attente)
      setMessage('Trop d’essais.')
    } else setMessage(`Code incorrect. Encore ${r.restants} essai${r.restants > 1 ? 's' : ''}.`)
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Code parental" className="fixed inset-0 z-50 grid place-items-center bg-indigo-950/60 p-4">
      <form
        className="flex w-full max-w-sm flex-col gap-4 rounded-3xl bg-indigo-50 p-6 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault()
          if (pin.length >= 4 && !bloque) valider(pin)
        }}
      >
        <h2 className="text-center text-2xl font-black">🔒 Code parental</h2>
        <p className="text-center text-indigo-900/70">{raison}</p>
        <ClavierPin valeur={pin} onChange={setPin} desactive={bloque || verif} />
        {bloque ? (
          <p className="text-center font-bold text-red-700">Trop d’essais. Réessaie dans {Math.ceil(attente / 1000)} s.</p>
        ) : (
          message && <p className="text-center font-bold text-red-700">{message}</p>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={onAnnuler} className="flex-1 rounded-2xl bg-white py-3 text-lg font-bold text-indigo-700 shadow">Annuler</button>
          <button type="submit" disabled={pin.length < 4 || bloque || verif} className="flex-1 rounded-2xl bg-indigo-600 py-3 text-lg font-bold text-white shadow disabled:bg-indigo-300">
            Valider
          </button>
        </div>
      </form>
    </div>
  )
}
