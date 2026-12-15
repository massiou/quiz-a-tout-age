import { Bouton, Ecran } from '../ui/Bouton'
import { THEMES } from '../themes'
import { QUESTIONS } from '../data'

export function Accueil({ onJouer }: { onJouer: (mode: 'famille' | 'solo') => void }) {
  return (
    <Ecran>
      <div className="flex flex-1 flex-col items-center justify-center gap-8 text-center">
        <div className="grid h-28 w-28 place-items-center rounded-[2rem] bg-indigo-600 text-6xl shadow-lg">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-yellow-400 font-black text-indigo-600">?</span>
        </div>
        <div>
          <h1 className="text-4xl font-black sm:text-5xl">Quiz à tout âge</h1>
          <p className="mt-3 text-lg text-indigo-900/70">Petits et grands jouent ensemble : chacun reçoit des questions de son niveau.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {THEMES.map((t) => (
            <span key={t.id} className={`${t.bg} rounded-full px-3 py-1 text-sm font-bold text-white`}>
              {t.emoji} {t.nom}
            </span>
          ))}
        </div>
        <div className="flex w-full max-w-sm flex-col gap-4">
          <Bouton onClick={() => onJouer('famille')}>👨‍👩‍👧 Jouer en famille</Bouton>
          <Bouton variante="secondaire" onClick={() => onJouer('solo')}>🙋 Jouer seul</Bouton>
        </div>
        <p className="text-sm text-indigo-900/50">{QUESTIONS.length} questions · 6 thèmes · 5 niveaux</p>
      </div>
    </Ecran>
  )
}
