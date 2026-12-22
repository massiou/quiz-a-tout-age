import { revisionsDisponibles, TAILLE_SEANCE } from '../revisions'
import { bilanDuJour, jourLocal, objectifDuJour } from '../quotidien'
import { chargerProgression } from '../storage'
import type { Joueur, Question } from '../types'
import { Bouton, Ecran } from '../ui/Bouton'
import { VERSION } from '../version'
import { THEMES } from '../themes'
import { Logo } from '../ui/Logo'
import { useEffect, useState } from 'react'
import { lireChiffres, type Chiffres } from '../stats'
import { classementActif } from '../classement'

export function Accueil({ banque, joueurs, onReviser, onQuotidien, onJouer, onSurvie, onDistance, onAller }: {
  banque: Question[]
  joueurs: Joueur[]
  onReviser: (joueur: Joueur) => void
  onQuotidien: (joueur: Joueur) => void
  onJouer: (mode: 'famille' | 'solo') => void
  onSurvie: () => void
  onDistance: () => void
  onAller: (ecran: 'profils' | 'classement' | 'editeur' | 'apropos' | 'parents' | 'confidentialite') => void
}) {
  const [jour, setJour] = useState(() => jourLocal(new Date()))
  useEffect(() => {
    let minuterie: number
    function actualiser() {
      const maintenant = new Date()
      setJour(jourLocal(maintenant))
      const minuit = new Date(maintenant).setHours(24, 0, 0, 0)
      window.clearTimeout(minuterie)
      minuterie = window.setTimeout(actualiser, minuit - maintenant.getTime())
    }
    actualiser()
    document.addEventListener('visibilitychange', actualiser)
    return () => {
      window.clearTimeout(minuterie)
      document.removeEventListener('visibilitychange', actualiser)
    }
  }, [])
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
            <Bouton variante="secondaire" onClick={onSurvie}>❤️ Mode Survie · 3 vies</Bouton>
            <Bouton variante="secondaire" onClick={onDistance}>📱 Jouer à distance</Bouton>
          </div>
          <section className="w-full max-w-sm rounded-3xl bg-indigo-50 p-4 text-left lg:max-w-none">
            <h2 className="text-xl font-black">🎯 Défi du jour</h2>
            <p className="text-sm">Une médaille à gagner avant minuit. Aucun jour obligatoire !</p>
            {!joueurs.length && (
              <button className="mt-3 font-bold underline" onClick={() => onJouer('solo')}>Crée ton joueur pour découvrir ton défi</button>
            )}
            {joueurs.map(j => {
              const obj = objectifDuJour(jour, j.niveau, banque)
              if (!obj) return null
              const progression = chargerProgression(j.id)
              const bilan = bilanDuJour(obj, progression.quotidien)
              const revisions = revisionsDisponibles(progression.revisions, banque, j.niveau)
              const nb = Math.min(TAILLE_SEANCE, revisions.filter(r => r.jour <= jour).length)
              return (
                <div key={j.id} className="mt-3 rounded-2xl bg-white p-3">
                  <div className="flex justify-between gap-2 font-bold">
                    <span>{j.avatar} {j.nom} · Niv. {j.niveau}</span>
                    <span>🏅 {bilan.medailles}</span>
                  </div>
                  {bilan.termine ? <p className="font-bold text-green-700">✓ Défi réussi · À demain !</p> : (
                    <>
                      <p className="mt-2">{obj.theme.emoji} {obj.theme.nom} · {obj.consigne}</p>
                      <div className="my-2 flex items-center gap-3">
                        <progress aria-label={obj.consigne} className="h-3 w-full accent-indigo-600" value={bilan.avance} max={obj.cible} />
                        <strong>{bilan.avance}/{obj.cible}</strong>
                      </div>
                      <button className="w-full rounded-xl bg-indigo-700 p-2 font-bold text-white hover:bg-indigo-800"
                        onClick={() => onQuotidien(j)}>
                        {bilan.avance ? 'Continuer' : 'Jouer'} · 10 questions
                      </button>
                    </>
                  )}
                  {nb > 0 ? (
                    <button className="mt-3 w-full rounded-xl bg-teal-100 p-2 font-bold text-teal-900 hover:bg-teal-200" onClick={() => onReviser(j)}>
                      🧠 Réviser {nb} question{nb > 1 ? 's' : ''} · sans chrono
                    </button>
                  ) : revisions.length > 0 && (
                    <p className="mt-3 text-sm text-teal-800">🧠 Prochaine révision le {revisions[0].jour.split('-').reverse().join('/')}</p>
                  )}
                </div>
              )
            })}
          </section>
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
            {banque.length} questions · {THEMES.length} thèmes · 5 niveaux · sources Wikipédia ·{' '}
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
