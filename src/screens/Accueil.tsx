import { revisionsDisponibles, TAILLE_SEANCE } from '../revisions'
import { bilanDuJour, jourLocal, objectifDuJour } from '../quotidien'
import { chargerGroupes, chargerProgression } from '../storage'
import type { Joueur, Question } from '../types'
import { Bouton, Ecran } from '../ui/Bouton'
import { VERSION } from '../version'
import { THEMES } from '../themes'
import { Logo } from '../ui/Logo'
import { useEffect, useState } from 'react'
import { lireChiffres, type Chiffres } from '../stats'
import { classementActif } from '../classement'
import { RetoursDefi } from './Defi'

export function Accueil({ banque, joueurs, onReviser, onQuotidien, onJouer, onRejouer, onSurvie, onDistance, onAller }: {
  banque: Question[]
  joueurs: Joueur[]
  onReviser: (joueur: Joueur) => void
  onQuotidien: (joueur: Joueur) => void
  onJouer: (mode: 'famille' | 'solo') => void
  onRejouer: (groupe: Joueur[], mode: 'famille' | 'solo') => void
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
  const groupes = chargerGroupes(joueurs)
  const mode = groupes[groupes.dernier].length ? groupes.dernier : groupes.dernier === 'solo' ? 'famille' : 'solo'
  const groupe = groupes[mode].map((id) => joueurs.find((j) => j.id === id)!)
  return (
    <Ecran large>
      {/* Sur ordinateur : présentation à gauche, boutons de jeu à droite. */}
      <div className="flex flex-1 flex-col items-center justify-center gap-8 text-center lg:grid lg:grid-cols-2 lg:items-center lg:gap-16 lg:text-left">
        <div className="flex flex-col items-center gap-8 lg:items-start">
          <Logo className="h-28 w-28 rounded-3xl shadow-lg" />
          <div>
            <h1 className="text-4xl font-black sm:text-5xl">Quiz à tout âge</h1>
            <p className="mt-3 text-lg text-indigo-900/70 lg:text-xl">Petits et grands jouent ensemble : chacun reçoit des questions de son niveau.</p>
            <p className="mt-2 font-bold text-indigo-700">Gratuit, sans compte, sans pub.</p>
          </div>
        </div>
        <div className="flex w-full flex-col items-center gap-8 lg:rounded-3xl lg:bg-white/60 lg:p-8 lg:shadow-sm">
          <RetoursDefi />
          <div className="flex w-full max-w-sm flex-col gap-4 lg:max-w-none">
            {groupe.length > 0 && (
              <Bouton onClick={() => onRejouer(groupe, mode)}>
                ▶️ Rejouer
                <span className="block text-base font-semibold opacity-90">{mode === 'solo' ? groupe[0].nom : `avec ${new Intl.ListFormat('fr').format(groupe.map((j) => j.nom))}`}</span>
              </Bouton>
            )}
            <Bouton variante={groupe.length ? 'secondaire' : 'principal'} onClick={() => onJouer('famille')}>👨‍👩‍👧 Jouer en famille</Bouton>
            <Bouton variante="secondaire" onClick={() => onJouer('solo')}>🙋 Jouer seul</Bouton>
            <div className="grid grid-cols-2 gap-3">
              <Bouton variante="secondaire" className="px-1! text-lg! whitespace-nowrap" onClick={onDistance}>📱 À distance</Bouton>
              <Bouton variante="secondaire" className="px-1! text-lg! whitespace-nowrap" onClick={onSurvie}>❤️ Survie</Bouton>
            </div>
          </div>
          {joueurs.length > 0 && <section className="w-full max-w-sm rounded-3xl bg-indigo-50 p-4 text-left lg:max-w-none">
            <h2 className="text-xl font-black">🎯 Défi du jour</h2>
            <p className="text-sm">Une médaille à gagner avant minuit. Aucun jour obligatoire !</p>
            {joueurs.map(j => {
              const obj = objectifDuJour(jour, j.niveau, banque)
              if (!obj) return null
              const progression = chargerProgression(j.id)
              const bilan = bilanDuJour(obj, progression.quotidien)
              const revisions = revisionsDisponibles(progression.revisions, banque, j.niveau)
              const nb = Math.min(TAILLE_SEANCE, revisions.filter(r => r.jour <= jour).length)
              return (
                <div key={j.id} className="mt-2 flex items-center gap-2 rounded-2xl bg-white p-2 pl-3">
                  <span className="text-2xl" aria-hidden="true">{j.avatar}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline justify-between gap-2 font-bold">
                      <span className="truncate">{j.nom}</span>
                      <span className="shrink-0 text-sm" aria-label={`${bilan.medailles} médaille${bilan.medailles > 1 ? 's' : ''}`}>🏅 {bilan.medailles}</span>
                    </p>
                    {bilan.termine ? <p className="text-sm font-bold text-green-700">✓ Réussi · À demain !</p> : (
                      <>
                        <p className="text-sm leading-tight">{obj.theme.emoji} {obj.theme.nom} · {obj.consigne}</p>
                        <div className="mt-1 flex items-center gap-2 text-xs font-bold">
                          <div role="progressbar" aria-label={obj.consigne} aria-valuemin={0} aria-valuemax={obj.cible} aria-valuenow={Math.min(bilan.avance, obj.cible)}
                            className="h-2 flex-1 overflow-hidden rounded-full bg-indigo-100">
                            <div className="h-full rounded-full bg-indigo-600" style={{ width: `${Math.min(1, bilan.avance / obj.cible) * 100}%` }} />
                          </div>
                          {bilan.avance}/{obj.cible}
                        </div>
                      </>
                    )}
                    {nb === 0 && revisions.length > 0 && joueurs.length === 1 && (
                      <p className="mt-1 text-xs text-teal-800">🧠 Prochaine révision le {revisions[0].jour.split('-').reverse().join('/')}</p>
                    )}
                  </div>
                  {nb > 0 && (
                    <button aria-label={`Réviser ${nb} question${nb > 1 ? 's' : ''} de ${j.nom}, sans chrono`} title="Réviser ses erreurs, sans chrono"
                      className="min-h-11 shrink-0 rounded-xl bg-teal-100 px-2 text-sm font-bold text-teal-900 hover:bg-teal-200" onClick={() => onReviser(j)}>
                      🧠 {nb}
                    </button>
                  )}
                  {!bilan.termine && (
                    <button aria-label={`${bilan.avance ? 'Continuer' : 'Jouer'} le défi de ${j.nom}, 10 questions`}
                      className="min-h-11 shrink-0 rounded-xl bg-indigo-700 px-3 text-sm font-bold text-white hover:bg-indigo-800" onClick={() => onQuotidien(j)}>
                      {bilan.avance ? 'Suite' : 'Jouer'}
                    </button>
                  )}
                </div>
              )
            })}
          </section>}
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
