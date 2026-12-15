import { useEffect, useMemo, useState } from 'react'
import { Accueil } from './screens/Accueil'
import { Joueurs } from './screens/Joueurs'
import { Reglages } from './screens/Reglages'
import { Jeu, type Manche } from './screens/Jeu'
import { Fin } from './screens/Fin'
import { Profils } from './screens/Profils'
import { Editeur } from './screens/Editeur'
import { APropos } from './screens/APropos'
import { banqueDeBase, fusionner } from './banque'
import { THEMES } from './themes'
import { construirePartie, scores } from './game'
import { ajouterHistorique, chargerJoueurs, chargerPerso, enregistrerRecord, lireRecord, sauverJoueurs, sauverPerso } from './storage'
import type { Joueur, Reglages as R, Reponse } from './types'

type Ecran = 'accueil' | 'joueurs' | 'reglages' | 'jeu' | 'fin' | 'profils' | 'editeur' | 'apropos'

export default function App() {
  const [ecran, setEcran] = useState<Ecran>('accueil')
  const [joueurs, setJoueurs] = useState<Joueur[]>(chargerJoueurs)
  const [selection, setSelection] = useState<string[]>([])
  const [reglages, setReglages] = useState<R>({ mode: 'famille', manches: 10, themes: THEMES.map((t) => t.id), chrono: true, lectureAuto: true, bonusRapidite: false })
  const [manches, setManches] = useState<Manche[]>([])
  const [partieId, setPartieId] = useState(0)
  const [reponses, setReponses] = useState<Reponse[]>([])
  const [record, setRecord] = useState<{ nouveau: boolean; meilleur: number | null } | null>(null)
  const [perso, setPerso] = useState(chargerPerso)
  const banque = useMemo(() => fusionner(banqueDeBase, perso), [perso])

  useEffect(() => { sauverJoueurs(joueurs) }, [joueurs])
  useEffect(() => { sauverPerso(perso) }, [perso])
  useEffect(() => { window.scrollTo(0, 0) }, [ecran])

  const participants = selection.map((id) => joueurs.find((j) => j.id === id)!).filter(Boolean)

  function choisirMode(mode: 'famille' | 'solo') {
    setReglages((r) => ({ ...r, mode, manches: mode === 'solo' ? 10 : r.mode === 'solo' ? 10 : r.manches }))
    setSelection(mode === 'solo' ? selection.slice(0, 1) : selection)
    setEcran('joueurs')
  }
  function lancer() {
    setManches(construirePartie(banque, participants, reglages))
    setPartieId((n) => n + 1)
    setEcran('jeu')
  }
  function terminer(rs: Reponse[]) {
    setReponses(rs)
    const date = new Date().toISOString()
    ajouterHistorique(
      scores(participants, rs).map((s) => ({
        date,
        joueurId: s.joueur.id,
        mode: reglages.mode,
        niveau: s.joueur.niveau,
        bonnes: s.bonnes,
        total: s.total,
        parTheme: s.parTheme,
      })),
    )
    if (reglages.mode === 'solo') {
      const j = participants[0]
      const points = rs.filter((r) => r.correcte).length
      const avant = lireRecord(j.nom, j.niveau)
      const nouveau = enregistrerRecord(j.nom, j.niveau, points)
      setRecord({ nouveau, meilleur: nouveau ? points : avant })
    } else setRecord(null)
    setEcran('fin')
  }

  switch (ecran) {
    case 'accueil':
      return <Accueil nbQuestions={banque.length} onJouer={choisirMode} onAller={setEcran} />
    case 'profils':
      return <Profils joueurs={joueurs} onRetour={() => setEcran('accueil')} />
    case 'editeur':
      return <Editeur base={banqueDeBase} perso={perso} onChange={setPerso} onRetour={() => setEcran('accueil')} />
    case 'apropos':
      return <APropos questions={banque} onRetour={() => setEcran('accueil')} />
    case 'joueurs':
      return (
        <Joueurs
          mode={reglages.mode}
          joueurs={joueurs}
          selection={selection}
          onChange={(j, s) => { setJoueurs(j); setSelection(s) }}
          onSuite={() => setEcran('reglages')}
          onRetour={() => setEcran('accueil')}
        />
      )
    case 'reglages':
      return <Reglages reglages={reglages} onChange={setReglages} onLancer={lancer} onRetour={() => setEcran('joueurs')} />
    case 'jeu':
      return <Jeu key={partieId} manches={manches} joueurs={participants} reglages={reglages} onFin={terminer} onQuitter={() => setEcran('accueil')} />
    case 'fin':
      return <Fin
          joueurs={participants}
          reponses={reponses}
          record={record}
          onChangerNiveau={(id, niveau) => setJoueurs((js) => js.map((j) => (j.id === id ? { ...j, niveau } : j)))}
          onRejouer={lancer}
          onAccueil={() => setEcran('accueil')}
        />
  }
}
