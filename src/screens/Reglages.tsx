import { Bouton, Ecran } from '../ui/Bouton'
import { THEMES } from '../themes'
import type { Reglages as R, ThemeId } from '../types'

export function Reglages({ reglages, onChange, onLancer, onRetour, libelleLancer = "C'est parti !" }: {
  reglages: R
  libelleLancer?: string
  onChange: (r: R) => void
  onLancer: () => void
  onRetour: () => void
}) {
  const basculerTheme = (id: ThemeId) => {
    const themes = reglages.themes.includes(id) ? reglages.themes.filter((t) => t !== id) : [...reglages.themes, id]
    onChange({ ...reglages, themes })
  }
  const tous = reglages.themes.length === THEMES.length
  return (
    <Ecran titre="Réglages" retour={onRetour}>
      {reglages.mode === 'famille' ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">Nombre de manches</h2>
          <p className="text-sm text-indigo-900/60">À chaque manche, chaque joueur répond à une question.</p>
          <div className="flex gap-2">
            {[5, 10, 15].map((n) => (
              <button key={n} onClick={() => onChange({ ...reglages, manches: n })} className={`flex-1 rounded-xl py-3 text-xl font-bold ${reglages.manches === n ? 'bg-indigo-600 text-white' : 'bg-white'}`}>
                {n}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <p className="rounded-2xl bg-white/70 p-4">Une série de <b>10 questions</b> à ton niveau. Bats ton record !</p>
      )}

      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Thèmes</h2>
          <button className="text-indigo-600 underline" onClick={() => onChange({ ...reglages, themes: tous ? [] : THEMES.map((t) => t.id) })}>
            {tous ? 'Aucun' : 'Tous'}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {THEMES.map((t) => {
            const actif = reglages.themes.includes(t.id)
            return (
              <button key={t.id} onClick={() => basculerTheme(t.id)} className={`rounded-2xl p-4 text-left font-bold transition ${actif ? `${t.bg} text-white shadow` : 'bg-white text-indigo-900/40'}`}>
                <span className="block text-3xl">{t.emoji}</span>
                {t.nom}
              </button>
            )
          })}
        </div>
      </section>

      <Option
        titre="Chrono de 20 secondes"
        detail="À partir du niveau 3 seulement. Les petits ont tout leur temps."
        actif={reglages.chrono}
        onChange={(v) => onChange({ ...reglages, chrono: v })}
      />
      <Option
        titre="Lecture à voix haute"
        detail="Lit automatiquement les questions des joueurs de niveau 1. Le bouton 🔊 marche à tous les niveaux."
        actif={reglages.lectureAuto}
        onChange={(v) => onChange({ ...reglages, lectureAuto: v })}
      />
      <Option
        titre="Bonus de rapidité"
        detail="+1 point pour une bonne réponse en moins de 5 secondes. Avantage les grands lecteurs."
        actif={reglages.bonusRapidite}
        onChange={(v) => onChange({ ...reglages, bonusRapidite: v })}
      />

      <Bouton onClick={onLancer} disabled={reglages.themes.length === 0} className="mt-auto">
        {libelleLancer}
      </Bouton>
    </Ecran>
  )
}

function Option({ titre, detail, actif, onChange }: { titre: string; detail: string; actif: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-2xl bg-white p-4">
      <span>
        <span className="block text-lg font-bold">{titre}</span>
        <span className="text-sm text-indigo-900/60">{detail}</span>
      </span>
      <input type="checkbox" checked={actif} onChange={(e) => onChange(e.target.checked)} className="h-7 w-7 shrink-0 accent-indigo-600" />
    </label>
  )
}
