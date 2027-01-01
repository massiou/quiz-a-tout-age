import { suivreReponse } from './suivi'
import { aRevoir, planifier, TAILLE_SEANCE } from './revisions'
import { miseAJour } from './miseAJour'
import { avancerDefi, jourLocal, objectifDuJour } from './quotidien'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { detailSurvie } from './survie'
import { Survie } from './screens/Survie'
import { Accueil } from './screens/Accueil'
import { Joueurs } from './screens/Joueurs'
import { Reglages } from './screens/Reglages'
import { Jeu, type Manche } from './screens/Jeu'
import { Fin } from './screens/Fin'
import { Profils } from './screens/Profils'
import { Editeur } from './screens/Editeur'
import { APropos } from './screens/APropos'
import { Parents } from './screens/Parents'
import { Confidentialite } from './screens/Confidentialite'
import { Classement } from './screens/Classement'
import { detailThemes, envoyerPartie, envoyerStats } from './classement'
import { DemandePin } from './ui/Pin'
import { DUREE_DEVERROUILLAGE_MS, pinActif } from './securite/parental'
import { ChoixEnLigne, SalonHote, SalonInvite } from './screens/JeuEnLigne'
import { DefiIntro, DefiResultat } from './screens/Defi'
import { ajouterScore, lireDefi, toursDuDefi, type Defi, type ScoreDefi } from './defi'
import { envoyerRetour } from './retours'
import { codeValide } from './enligne/salon'
import { banqueDeBase, fusionner } from './banque'
import { construirePartie, preparerTour, scores } from './game'
import { chargerGroupes, retenirGroupe, ajouterHistorique, chargerMemoires, retenirQuestions, chargerJoueurs, chargerReglages, sauverReglages, chargerPerso, chargerProgression, enregistrerRecord, lireRecord, sauverJoueurs, sauverPerso, sauverProgression } from './storage'
import { ajouterPartie, attribuerBadges, deblocages, type Gains } from './recompenses'
import { compterPartie } from './stats'
import type { Joueur, PartieJouee, Reglages as R, Reponse } from './types'

type Ecran =
  | 'accueil' | 'joueurs' | 'reglages' | 'jeu' | 'fin' | 'profils' | 'classement' | 'editeur' | 'apropos' | 'parents' | 'confidentialite'
  | 'enligne-choix' | 'enligne' | 'defi' | 'defi-resultat'
/** Ce qui suit le choix des joueurs : partie sur cet appareil, partie à distance, ou défi reçu par lien. */
type Parcours = 'survie' | 'revision' | 'local' | 'enligne' | 'defi'
type EnLigne = { role: 'hote' } | { role: 'invite'; code: string }

/**
 * Lit un lien de défi (#d=…, ou #defi=… pour les anciens) ou de partie à distance (#salon=CODE).
 * Le lien de défi est retiré de l'adresse tout de suite ; celui de la partie reste jusqu'à ce qu'on la quitte,
 * pour pouvoir revenir dans la partie si la page se recharge.
 */
function lireLien(): { defi: Defi | null; salon: string | null } {
  const hash = location.hash
  const defi = lireDefi(hash)
  const code = hash.startsWith('#salon=') ? hash.slice(7).toUpperCase() : null
  const salon = code && codeValide(code) ? code : null
  if (hash && !salon) effacerLien()
  return { defi, salon }
}
function effacerLien() {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
}

export default function App() {
  const [lien] = useState(lireLien)
  const [ecran, setEcran] = useState<Ecran>(lien.defi ? 'defi' : lien.salon ? 'joueurs' : 'accueil')
  const [parcours, setParcours] = useState<Parcours>(lien.defi ? 'defi' : lien.salon ? 'enligne' : 'local')
  const [enLigne, setEnLigne] = useState<EnLigne | null>(lien.salon ? { role: 'invite', code: lien.salon } : null)
  const [defi, setDefi] = useState<Defi | null>(lien.defi)
  const [monScoreDefi, setMonScoreDefi] = useState<ScoreDefi | null>(null)
  const [joueurs, setJoueurs] = useState<Joueur[]>(chargerJoueurs)
  const [selection, setSelection] = useState<string[]>([])
  const [reglages, setReglages] = useState<R>(() => ({ mode: 'famille', ...chargerReglages() }))
  const [manches, setManches] = useState<Manche[]>([])
  const [partieId, setPartieId] = useState(0)
  const [reponses, setReponses] = useState<Reponse[]>([])
  const [record, setRecord] = useState<{ nouveau: boolean; meilleur: number | null } | null>(null)
  const [perso, setPerso] = useState(chargerPerso)
  const [gains, setGains] = useState<Record<string, Gains>>({})
  const banque = useMemo(() => fusionner(banqueDeBase, perso), [perso])
  /** Action protégée qui attend le code parental. */
  const [demandePin, setDemandePin] = useState<{ raison: string; action: () => void } | null>(null)
  const deverrouilleJusqua = useRef(0)
  useLayoutEffect(() => {
    miseAJour.accueilDisponible(ecran === 'accueil' && !demandePin)
    return () => miseAJour.accueilDisponible(false)
  }, [ecran, demandePin])

  /** Lance l'action tout de suite s'il n'y a pas de code parental (ou s'il vient d'être tapé), sinon demande le code. */
  function proteger(raison: string, action: () => void) {
    if (!pinActif() || Date.now() < deverrouilleJusqua.current) action()
    else setDemandePin({ raison, action })
  }
  /** Relit les données après une restauration ou une remise à zéro. */
  function relireDonnees() {
    setJoueurs(chargerJoueurs())
    setPerso(chargerPerso())
    setSelection([])
  }

  useEffect(() => { sauverJoueurs(joueurs) }, [joueurs])
  useEffect(() => { sauverPerso(perso) }, [perso])
  useEffect(() => { window.scrollTo(0, 0) }, [ecran])

  const participants = selection.map((id) => joueurs.find((j) => j.id === id)!).filter(Boolean)

  /** Joueur proposé d'office quand on joue seul : celui qui vient de jouer, le dernier à l'avoir fait, ou le seul de l'appareil. */
  function joueurSeul(): string[] {
    if (selection.length === 1) return selection
    const { solo } = chargerGroupes(joueurs)
    return solo.length ? solo : joueurs.length === 1 ? [joueurs[0].id] : []
  }
  /** En famille : le dernier groupe, sinon tous les joueurs de l'appareil (6 au plus). */
  function groupeFamille(): string[] {
    const { famille } = chargerGroupes(joueurs)
    return famille.length ? famille : joueurs.length <= 6 ? joueurs.map((j) => j.id) : []
  }
  function choisirMode(mode: 'famille' | 'solo') {
    setReglages((r) => ({ ...r, mode, manches: mode === 'solo' ? 10 : r.mode === 'solo' ? chargerReglages().manches : r.manches }))
    // Le dernier groupe de ce mode est déjà choisi.
    setSelection(mode === 'solo' ? joueurSeul() : groupeFamille())
    setParcours('local')
    setEcran('joueurs')
  }
  function jouerADistance() {
    setSelection(joueurSeul())
    setParcours('enligne')
    setEnLigne(null)
    setEcran('joueurs')
  }
  function apresJoueurs(groupe: Joueur[]) {
    if (parcours === 'survie') lancerSurvie()
    else if (parcours === 'local') {
      // Les réglages sont facultatifs, sauf s'il ne reste aucun thème.
      if (reglages.themes.length) lancer(groupe)
      else setEcran('reglages')
    }
    else if (parcours === 'defi') lancerDefi(groupe)
    else setEcran(enLigne?.role === 'invite' ? 'enligne' : 'enligne-choix')
  }
  const avantQuotidien = useRef<R | null>(null)
  /** Médailles de chaque joueur au début de la partie : le défi du jour avance à chaque réponse, le gain s'annonce à la fin. */
  const medaillesDebut = useRef<Record<string, number>>({})
  /** Début de la partie sur cet appareil, pour le temps passé (statistiques de jeu). null pour une partie à distance. */
  const debutPartie = useRef<number | null>(null)
  function noterMedailles(groupe: Joueur[]) {
    debutPartie.current = Date.now()
    medaillesDebut.current = Object.fromEntries(groupe.map(j => [j.id, chargerProgression(j.id).quotidien?.medailles ?? 0]))
  }
  function retourAccueil() {
    if (avantQuotidien.current) {
      setReglages(avantQuotidien.current)
      avantQuotidien.current = null
    }
    effacerLien()
    setParcours('local')
    setEnLigne(null)
    setEcran('accueil')
  }
  /** Réglages modifiés par le joueur : gardés pour la prochaine fois. */
  function changerReglages(r: R) {
    setReglages(r)
    sauverReglages(r)
  }
  function lancerSurvie() {
    setPartieId(n => n + 1)
    debutPartie.current = Date.now()
    setEcran('jeu')
    compterPartie('partie/survie')
  }
  /** Secondes écoulées depuis le début de la partie sur cet appareil (null : inconnues). Une partie ne se compte qu'une fois. */
  function arreterChrono() {
    const debut = debutPartie.current
    debutPartie.current = null
    return debut ? (Date.now() - debut) / 1000 : null
  }
  function lancerRevision(j: Joueur) {
    const questions = aRevoir(chargerProgression(j.id).revisions, banque, j.niveau, jourLocal(new Date())).slice(0, TAILLE_SEANCE)
    if (!questions.length) return
    setManches(questions.map((q, i) => ({ manche: i + 1, theme: q.theme, tours: [preparerTour(j.id, q)] })))
    setSelection([j.id])
    setParcours('revision')
    setPartieId(n => n + 1)
    debutPartie.current = Date.now()
    setEcran('jeu')
    compterPartie('partie/revision')
  }
  function lancerQuotidien(joueur: Joueur) {
    // La date ou le niveau peuvent avoir changé depuis l’écran des résultats.
    const objectif = objectifDuJour(jourLocal(new Date()), joueur.niveau, banque)
    if (!objectif) return retourAccueil()
    avantQuotidien.current ??= reglages
    const options: R = { ...reglages, mode: 'solo', manches: 10, themes: [objectif.theme.id] }
    setSelection([joueur.id])
    setReglages(options)
    setParcours('local')
    demarrer([joueur], options)
  }
  function lancer(groupe = participants, options = reglages) {
    retenirGroupe([...joueurs, ...groupe], options.mode, groupe.map((j) => j.id))
    demarrer(groupe, options)
  }
  /** Depuis l'accueil : mêmes joueurs et mêmes réglages que la dernière partie. */
  function rejouerAvec(groupe: Joueur[], mode: R['mode']) {
    const gardes = chargerReglages()
    const options: R = { ...gardes, mode, manches: mode === 'solo' ? 10 : gardes.manches }
    setReglages(options)
    setSelection(groupe.map((j) => j.id))
    setParcours('local')
    lancer(groupe, options)
  }
  function demarrer(groupe: Joueur[], options: R) {
    const jour = jourLocal(new Date())
    const revisions = Object.fromEntries(groupe.map(j => [j.id, aRevoir(chargerProgression(j.id).revisions, banque, j.niveau, jour)]))
    setManches(construirePartie(banque, groupe, options, Math.random, chargerMemoires(groupe.map(j => j.id)), revisions))
    noterMedailles(groupe)
    setPartieId((n) => n + 1)
    setEcran('jeu')
    compterPartie(options.mode === 'solo' ? 'partie/solo' : 'partie/famille')
  }
  function lancerDefi(groupe: Joueur[]) {
    if (!defi || !groupe[0]) return
    setReglages((r) => ({ ...r, mode: 'solo', chrono: defi.chrono, bonusRapidite: defi.bonus }))
    setManches(toursDuDefi(defi, banque, groupe[0]))
    noterMedailles(groupe.slice(0, 1))
    setPartieId((n) => n + 1)
    setEcran('jeu')
    compterPartie('partie/defi')
  }
  /** Sur cet appareil, chaque réponse est enregistrée tout de suite : quitter ne perd ni les révisions ni le défi du jour. */
  function suivre(r: Reponse) {
    const j = participants.find((x) => x.id === r.joueurId)
    if (!j) return
    const niveau = parcours === 'defi' && defi ? defi.niveau : j.niveau
    sauverProgression(j.id, suivreReponse(chargerProgression(j.id), r, j, niveau, banque, new Date(), parcours !== 'revision'))
    retenirQuestions({ [j.id]: [r.questionId] })
  }
  /** Garde les résultats de la partie dans l'historique de chaque joueur. */
  function enregistrer(
    js: Joueur[],
    rs: Reponse[],
    mode: 'famille' | 'solo',
    niveaux?: Record<string, Joueur['niveau']>,
    /** Partie à distance : le vainqueur se calcule avec les scores de tous les joueurs. */
    gagne?: (joueurId: string) => boolean,
  ) {
    const date = new Date().toISOString()
    const classement = scores(js, rs)
    const meilleur = classement[0]?.points ?? 0
    const parties: PartieJouee[] = classement.map((s) => ({
      date,
      joueurId: s.joueur.id,
      mode,
      niveau: niveaux?.[s.joueur.id] ?? s.joueur.niveau,
      bonnes: s.bonnes,
      total: s.total,
      parTheme: s.parTheme,
      ...(gagne ? { gagne: gagne(s.joueur.id) } : mode === 'famille' && js.length > 1 ? { gagne: meilleur > 0 && s.points === meilleur } : {}),
    }))
    // Badges, avatars et couleurs : calculés avant d'ajouter la partie à l'historique.
    const gagnes: Record<string, Gains> = {}
    for (const partie of parties) {
      const avant = chargerProgression(partie.joueurId)
      const apres = ajouterPartie(avant, partie)
      const joueur = js.find(j => j.id === partie.joueurId)!
      // À distance, tout est enregistré à la fin. Sur cet appareil, `suivre` l'a déjà fait à chaque réponse.
      const aDistance = parcours === 'enligne'
      if (aDistance) {
        apres.revisions = planifier(avant.revisions, rs, joueur.id, jourLocal(new Date(date)))
        apres.quotidien = avancerDefi(avant.quotidien, partie, joueur.niveau, banque)
      }
      const medailles = aDistance ? avant.quotidien?.medailles : medaillesDebut.current[joueur.id]
      const medaille = (apres.quotidien?.medailles ?? 0) > (medailles ?? 0)
      const { progression, nouveaux } = attribuerBadges(apres, date)
      sauverProgression(partie.joueurId, progression)
      gagnes[partie.joueurId] = { medaille, badges: nouveaux, ...deblocages(avant, progression) }
    }
    setGains(gagnes)
    ajouterHistorique(parties)
    // Questions posées : retenues pour ne pas revenir trop vite dans les parties suivantes.
    const posees: Record<string, string[]> = {}
    for (const r of rs) (posees[r.joueurId] ??= []).push(r.questionId)
    retenirQuestions(posees)
    // Toutes les parties comptent au classement de la semaine, défis compris.
    // Statistiques de jeu : chaque joueur, tous âges, sous un numéro de profil (jamais le prénom).
    const sorte = parcours === 'defi' ? 'defi' : parcours === 'enligne' ? 'distance' : mode
    // Temps passé : la durée de la partie, partagée entre les joueurs selon leur nombre de questions (on se passe l'appareil).
    const ecoule = arreterChrono()
    const duree = parcours !== 'enligne' ? ecoule : null
    const questions = parties.reduce((n, p) => n + p.total, 0)
    for (const p of parties) {
      const j = js.find((x) => x.id === p.joueurId)
      if (j) void envoyerPartie(j, p.niveau, p.bonnes, p.total, p.parTheme)
      const part = duree && questions ? Math.round((duree * p.total) / questions) : null
      void envoyerStats(j ?? { id: p.joueurId, avatar: '❓' }, p.niveau, sorte, detailThemes(p.parTheme), part)
    }
  }
  function terminer(rs: Reponse[]) {
    setReponses(rs)
    if (parcours === 'revision') {
      // Comptée dans les statistiques de jeu, mais ni au classement ni dans l'historique du joueur.
      const [s] = scores(participants, rs)
      if (s) void envoyerStats(s.joueur, s.joueur.niveau, 'revision', detailThemes(s.parTheme), arreterChrono())
      setRecord(null)
      setGains({})
      setEcran('fin')
      return
    }
    if (parcours === 'defi' && defi) {
      const j = participants[0]
      enregistrer(participants, rs, 'solo', { [j.id]: defi.niveau })
      const s = scores(participants, rs)[0]
      const moi = { nom: j.nom, avatar: j.avatar, points: s.points, total: s.total }
      setDefi(ajouterScore(defi, moi))
      setMonScoreDefi(moi)
      void envoyerRetour(defi.id, j, moi)
      setEcran('defi-resultat')
      return
    }
    enregistrer(participants, rs, reglages.mode)
    if (reglages.mode === 'solo') {
      const j = participants[0]
      const points = rs.filter((r) => r.correcte).length
      const avant = lireRecord(j.nom, j.niveau)
      const nouveau = enregistrerRecord(j.nom, j.niveau, points)
      setRecord({ nouveau, meilleur: nouveau ? points : avant })
    } else setRecord(null)
    setEcran('fin')
  }

  return (
    <>
      {ecranCourant()}
      {demandePin && (
        <DemandePin
          raison={demandePin.raison}
          onAnnuler={() => setDemandePin(null)}
          onOk={() => {
            deverrouilleJusqua.current = Date.now() + DUREE_DEVERROUILLAGE_MS
            const { action } = demandePin
            setDemandePin(null)
            action()
          }}
        />
      )}
    </>
  )

  function ecranCourant() {
  switch (ecran) {
    case 'accueil':
      return (
        <Accueil
          joueurs={joueurs}
          banque={banque}
          onReviser={lancerRevision}
          onQuotidien={lancerQuotidien}
          onJouer={choisirMode}
          onRejouer={rejouerAvec}
          onSurvie={() => {
            setSelection(joueurSeul())
            setParcours('survie')
            setEcran('joueurs')
          }}
          onDistance={jouerADistance}
          onAller={(e) => {
            if (e === 'editeur') proteger('L’éditeur de questions est réservé aux parents.', () => setEcran('editeur'))
            else if (e === 'parents') proteger('Tape le code pour ouvrir l’espace parents.', () => setEcran('parents'))
            else setEcran(e)
          }}
        />
      )
    case 'parents':
      return <Parents joueurs={joueurs} onDonneesChangees={relireDonnees} onConfidentialite={() => setEcran('confidentialite')} onRetour={() => setEcran('accueil')} />
    case 'classement':
      return <Classement joueurs={joueurs} onRetour={() => setEcran('accueil')} />
    case 'confidentialite':
      return <Confidentialite onRetour={() => setEcran('accueil')} />
    case 'profils':
      return <Profils joueurs={joueurs} proteger={proteger} onChangerJoueur={(j) => setJoueurs((js) => js.map((x) => (x.id === j.id ? j : x)))} onRetour={() => setEcran('accueil')} />
    case 'editeur':
      return <Editeur base={banqueDeBase} perso={perso} onChange={setPerso} onRetour={() => setEcran('accueil')} />
    case 'apropos':
      return <APropos questions={banque} onRetour={() => setEcran('accueil')} />
    case 'joueurs':
      return (
        <Joueurs
          survie={parcours === 'survie'}
          mode={parcours === 'local' ? reglages.mode : 'solo'}
          joueurs={joueurs}
          selection={selection}
          proteger={proteger}
          onChange={(j, s) => { setJoueurs(j); setSelection(s) }}
          onSuite={apresJoueurs}
          libelleSuite={parcours === 'survie' ? 'Commencer la survie' : parcours === 'local' ? 'C’est parti !' : parcours === 'defi' ? 'Relever le défi' : undefined}
          themes={parcours === 'local' ? { choisis: reglages.themes, onChoisir: () => setEcran('reglages') } : undefined}
          onRetour={() => (parcours === 'defi' ? setEcran('defi') : retourAccueil())}
        />
      )
    case 'reglages':
      return parcours === 'enligne' ? (
        <Reglages
          reglages={{ ...reglages, mode: 'famille' }}
          onChange={changerReglages}
          onLancer={() => { setEnLigne({ role: 'hote' }); setEcran('enligne') }}
          onRetour={() => setEcran('enligne-choix')}
          libelleLancer="Créer la partie"
        />
      ) : (
        // Ouverts avant d'avoir assez de joueurs, les réglages ramènent au choix des joueurs.
        <Reglages reglages={reglages} onChange={changerReglages} onRetour={() => setEcran('joueurs')}
          {...(participants.length >= (reglages.mode === 'solo' ? 1 : 2)
            ? { onLancer: () => lancer() }
            : { onLancer: () => setEcran('joueurs'), libelleLancer: 'Valider' })} />
      )
    case 'jeu':
      if (parcours === 'survie') return (
        <Survie key={partieId} joueur={participants[0]} banque={banque} lectureAuto={reglages.lectureAuto}
          onFin={(rs) => void envoyerStats(participants[0], participants[0].niveau, 'survie', detailSurvie(rs, banque, participants[0].niveau), arreterChrono())}
          onAccueil={retourAccueil} onRejouer={lancerSurvie} />
      )
      return <Jeu key={partieId} manches={manches} joueurs={participants} reglages={parcours === 'revision' ? { ...reglages, mode: 'solo', chrono: false, bonusRapidite: false } : reglages}
        messageQuitter={parcours === 'revision' ? 'Tes réponses sont déjà enregistrées.' : 'Les points de cette partie seront perdus. Les erreurs à revoir et le défi du jour sont gardés.'}
        onReponse={suivre} onFin={terminer} onQuitter={retourAccueil} />
    case 'enligne-choix':
      return (
        <ChoixEnLigne
          joueur={participants[0]}
          onCreer={() => setEcran('reglages')}
          onRejoindre={(code) => {
            history.replaceState(null, '', `#salon=${code}`)
            setEnLigne({ role: 'invite', code })
            setEcran('enligne')
          }}
          onRetour={() => setEcran('joueurs')}
        />
      )
    case 'enligne': {
      const moi = participants[0]
      // Seul mon résultat est gardé sur ce téléphone ; la victoire se compte avec les scores de tous.
      const finEnLigne = (rs: Reponse[], tous: Joueur[]) => {
        const classement = scores(tous, rs)
        const meilleur = classement[0]?.points ?? 0
        const gagne = (id: string) => tous.length > 1 && meilleur > 0 && classement.find((s) => s.joueur.id === id)?.points === meilleur
        enregistrer([moi], rs.filter((r) => r.joueurId === moi.id), 'famille', undefined, gagne)
      }
      return enLigne?.role === 'invite' ? (
        <SalonInvite joueur={moi} code={enLigne.code} onFin={finEnLigne} onQuitter={retourAccueil} />
      ) : (
        <SalonHote joueur={moi} reglages={reglages} banque={banque} onFin={finEnLigne} onQuitter={retourAccueil} />
      )
    }
    case 'defi':
      return (
        <DefiIntro
          defi={defi!}
          jouables={toursDuDefi(defi!, banque, { id: '', nom: '', avatar: '', niveau: defi!.niveau }).length}
          onRelever={() => { setParcours('defi'); setSelection(joueurSeul()); setEcran('joueurs') }}
          onAccueil={retourAccueil}
        />
      )
    case 'defi-resultat':
      return <DefiResultat defi={defi!} moi={monScoreDefi!} onAccueil={retourAccueil} />
    case 'fin':
      return <Fin
          joueurs={participants}
          reponses={reponses}
          tours={manches.flatMap((m) => m.tours)}
          record={record}
          revision={parcours === 'revision'}
          defi={parcours !== 'revision' && reglages.mode === 'solo' && participants[0] ? defiAEnvoyer(participants[0]) : undefined}
          gains={gains}
          onChangerNiveau={(id, niveau) => setJoueurs((js) => js.map((j) => (j.id === id ? { ...j, niveau } : j)))}
          onRejouer={() => avantQuotidien.current ? lancerQuotidien(participants[0]) : lancer()}
          onAccueil={retourAccueil}
        />
  }
  }

  /** Défi construit à partir de la partie solo qu'on vient de jouer. */
  function defiAEnvoyer(j: Joueur): Defi {
    const s = scores([j], reponses)[0]
    return {
      v: 1,
      niveau: j.niveau,
      ids: manches.flatMap((m) => m.tours.map((t) => t.question.id)),
      chrono: reglages.chrono,
      bonus: reglages.bonusRapidite,
      scores: [{ nom: j.nom, avatar: j.avatar, points: s.points, total: s.total }],
    }
  }
}
