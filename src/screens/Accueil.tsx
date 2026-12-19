import { Bouton, Ecran } from '../ui/Bouton'
import { VERSION } from '../version'
import { THEMES } from '../themes'
import { Logo } from '../ui/Logo'
import { useEffect, useState } from 'react'
import { lireChiffres, type Chiffres } from '../stats'
import { classementActif } from '../classement'

export function Accueil({ nbQuestions, onJouer, onDistance, onAller }: {
  nbQuestions: number
  onJouer: (mode: 'famille' | 'solo') => void
  onDistance: () => void
  onAller: (ecran: 'profils' | 'classement' | 'editeur' | 'apropos' | 'parents' | 'confidentialite') => void
}) {
  const [chiffres, setChiffres] = useState<Chiffres | null>(null)
  useEffect(() => {
    let actif = true
    void lireChiffres().then((c) => actif && setChiffres(c))
    return () => { actif = false }
  }, [])
  return (
    <Ecran large>
      {/* Sur ordinateur : présentation à gauche, boutons de jeu à droite. */}
      <div className="flex flex-1 flex-col items-center justify-center gap-8 text-center lg:grid lg:grid-cols-2 lg:items-center lg:gap-16 lg:text-left">
        <div className="flex flex-col items-center gap-8 lg:items-start">
          <Logo className="h-28 w-28 rounded-3xl shadow-lg" />
          <div>
            <h1 className="text-4xl font-black sm:text-5xl">Quiz à tout âge</h1>
            <p className="mt-3 text-lg text-indigo-900/70 lg:text-xl">Petits et grands jouent ensemble : chacun reçoit des questions de son niveau.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 lg:justify-start">
            {THEMES.map((t) => (
              <span key={t.id} className={`${t.bg} rounded-full px-3 py-1 text-sm font-bold text-white`}>
                {t.emoji} {t.nom}
              </span>
            ))}
          </div>
        </div>
        <div className="flex w-full flex-col items-center gap-8 lg:rounded-3xl lg:bg-white/60 lg:p-8 lg:shadow-sm">
          <div className="flex w-full max-w-sm flex-col gap-4 lg:max-w-none">
            <Bouton onClick={() => onJouer('famille')}>👨‍👩‍👧 Jouer en famille</Bouton>
            <Bouton variante="secondaire" onClick={() => onJouer('solo')}>🙋 Jouer seul</Bouton>
            <Bouton variante="secondaire" onClick={onDistance}>📱 Jouer à distance</Bouton>
          </div>
          <nav className="flex flex-wrap justify-center gap-2">
            <button onClick={() => onAller('profils')} className={LIEN}>📈 Profils</button>
            {classementActif && <button onClick={() => onAller('classement')} className={LIEN}>🏆 Classement</button>}
            <button onClick={() => onAller('editeur')} className={LIEN}>✏️ Questions</button>
            <button onClick={() => onAller('parents')} className={LIEN}>🔒 Parents</button>
            <button onClick={() => onAller('apropos')} className={LIEN}>ℹ️ À propos</button>
          </nav>
          {chiffres && chiffres.parties + chiffres.visiteurs > 0 && (
            <p className="text-center font-bold text-indigo-900/70">
              🎲 {nombre(chiffres.parties)} {chiffres.parties > 1 ? 'quiz joués' : 'quiz joué'} · 👀 {nombre(chiffres.visiteurs)}{' '}
              {chiffres.visiteurs > 1 ? 'visiteurs' : 'visiteur'}
            </p>
          )}
          <p className="text-center text-sm text-indigo-900/50">
            {nbQuestions} questions · {THEMES.length} thèmes · 5 niveaux · sources Wikipédia ·{' '}
            <button onClick={() => onAller('confidentialite')} className="underline">Confidentialité</button>
          </p>
          <p className="text-center text-xs text-indigo-900/40">Version {VERSION}</p>
        </div>
      </div>
    </Ecran>
  )
}

const nombre = (n: number) => n.toLocaleString('fr-FR')

const LIEN = 'rounded-full bg-white px-4 py-2 font-bold shadow transition hover:bg-indigo-50'
