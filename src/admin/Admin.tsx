import { useCallback, useEffect, useMemo, useState } from 'react'
import { Avatar } from '../ui/Avatar'
import { Bouton } from '../ui/Bouton'
import { NIVEAUX, THEMES } from '../themes'
import { QUESTIONS } from '../data'
import { lireChiffres, tableauStatistiques, type Chiffres } from '../stats'
import { erreurPseudo } from '../classement'
import { LONGUEUR_PSEUDO, nettoyerPseudo } from '../securite/pseudo'
import type { Question } from '../types'
import {
  accepterLien, admin, chargerSession, deconnecter, demanderCode, ErreurService, serviceActif, verifierCode,
  type Banni, type Jour, type JoueurAdmin, type Profil, type Resume, type Reussite,
} from './service'
import { actualiteParJour, banque, classementQuestions, decaler, duree, parQuestion, jourParis, parNiveau, parTheme, plusDifficiles, pourcent, type Periode } from './calculs'

const nomTheme = (id: string | null) => {
  const t = THEMES.find((x) => x.id === id)
  return t ? `${t.emoji} ${t.nom}` : id ?? 'Sans détail'
}
const dateCourte = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
const jourCourt = (jour: string) =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${jour}T12:00:00Z`))

function message(e: unknown): string {
  if (e instanceof ErreurService) {
    if (e.statut === 401) return 'Session expirée : reconnectez-vous.'
    if (e.statut === 403 || /42501|réservé/.test(e.message)) return 'Ce compte n’est pas admin.'
    if (e.statut === 404) return 'Fonction introuvable : lancez supabase/admin.sql dans Supabase.'
    return e.message.slice(0, 300)
  }
  return 'Le service ne répond pas.'
}

function Carte({ titre, children }: { titre?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-4 shadow sm:p-6">
      {titre && <h2 className="mb-3 text-xl font-extrabold">{titre}</h2>}
      {children}
    </section>
  )
}

function Chiffre({ valeur, legende }: { valeur: React.ReactNode; legende: string }) {
  return (
    <div className="rounded-2xl bg-indigo-50 p-3 text-center">
      <div className="text-3xl font-extrabold text-indigo-700">{valeur}</div>
      <div className="text-sm text-indigo-900/70">{legende}</div>
    </div>
  )
}

/** Barre horizontale proportionnelle (largeur posée en style, autorisé par la CSP). */
function Barre({ part, couleur = 'bg-indigo-500' }: { part: number; couleur?: string }) {
  return (
    <div className="h-3 w-full rounded-full bg-indigo-100">
      <div className={`h-3 rounded-full ${couleur}`} style={{ width: `${Math.max(0, Math.min(1, part)) * 100}%` }} />
    </div>
  )
}

// ---------------------------------------------------------------- Connexion

function Connexion({ onConnecte, erreurLien }: { onConnecte: () => void; erreurLien: string | null }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [etape, setEtape] = useState<'email' | 'code'>('email')
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<string | null>(erreurLien ? `Lien refusé : ${erreurLien.slice(0, 200)}` : null)

  async function envoyer(e: React.FormEvent) {
    e.preventDefault()
    setOccupe(true)
    setErreur(null)
    try {
      await demanderCode(email)
      setEtape('code')
    } catch (err) {
      // Pas de compte à cette adresse, ou trop de demandes : même message, pour ne rien révéler.
      setErreur(err instanceof ErreurService && err.statut === 429 ? 'Trop de demandes : réessayez dans une minute.' : 'Impossible d’envoyer le code à cette adresse.')
    } finally {
      setOccupe(false)
    }
  }
  async function verifier(e: React.FormEvent) {
    e.preventDefault()
    setOccupe(true)
    setErreur(null)
    try {
      await verifierCode(email, code)
      onConnecte()
    } catch {
      setErreur('Code incorrect ou expiré.')
    } finally {
      setOccupe(false)
    }
  }

  return (
    <Carte titre="🔐 Connexion admin">
      {etape === 'email' ? (
        <form onSubmit={envoyer} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 font-bold">
            Adresse e-mail
            <input
              type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
              className="rounded-xl border-2 border-indigo-200 px-3 py-2 font-normal"
            />
          </label>
          <Bouton disabled={occupe || !email}>Recevoir le lien de connexion</Bouton>
        </form>
      ) : (
        <form onSubmit={verifier} className="flex flex-col gap-3">
          <p>
            Un e-mail a été envoyé à <b>{email}</b>. Touchez « Sign in » dans l’e-mail, sur cet appareil : vous reviendrez ici connecté.
            Si l’e-mail contient un code, vous pouvez aussi le taper ici.
          </p>
          <label className="flex flex-col gap-1 font-bold">
            Code reçu (facultatif)
            <input
              inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)}
              className="rounded-xl border-2 border-indigo-200 px-3 py-2 text-2xl tracking-widest"
            />
          </label>
          <Bouton disabled={occupe || code.replace(/\D/g, '').length < 6}>Se connecter</Bouton>
          <Bouton type="button" variante="discret" onClick={() => { setEtape('email'); setCode('') }}>Changer d’adresse</Bouton>
        </form>
      )}
      {erreur && <p className="mt-3 font-bold text-red-600">{erreur}</p>}
    </Carte>
  )
}

// ---------------------------------------------------------------- Tableau de bord

function TableauDeBord() {
  const [resume, setResume] = useState<Resume | null>(null)
  const [jours, setJours] = useState<Jour[] | null>(null)
  const [reussite, setReussite] = useState<Reussite[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([admin.resume(), admin.parJour(28), admin.reussite(1)])
      .then(([r, j, s]) => { setResume(r); setJours(j); setReussite(s) })
      .catch((e: unknown) => setErreur(message(e)))
  }, [])

  if (erreur) return <p className="font-bold text-red-600">{erreur}</p>
  if (!resume || !jours || !reussite) return <p>Chargement…</p>

  // 28 derniers jours, jours vides compris.
  const aujourdhui = jourParis()
  const index = new Map(jours.map((j) => [j.jour, j]))
  const serie = Array.from({ length: 28 }, (_, i) => {
    const jour = decaler(aujourdhui, i - 27)
    return index.get(jour) ?? { jour, parties: 0, joueurs: 0, questions: 0, bonnes: 0 }
  })
  const max = Math.max(1, ...serie.map((j) => j.parties))
  const niveaux = parNiveau(reussite)
  const themes = parTheme(reussite)
  const maxTheme = Math.max(1, ...themes.map((t) => t.questions))
  const maxNiveau = Math.max(1, ...niveaux.map((n) => n.questions))

  return (
    <>
      <Carte titre="Cette semaine, tous les joueurs">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Chiffre valeur={resume.profils_actifs_semaine ?? '–'} legende="profils actifs" />
          <Chiffre valeur={resume.profils ?? '–'} legende="profils en tout" />
          <Chiffre valeur={resume.tous_parties_semaine ?? '–'} legende="parties (une par joueur)" />
          <Chiffre valeur={resume.tous_questions_semaine ?? '–'} legende="questions" />
          <Chiffre valeur={resume.tous_questions_semaine ? pourcent(resume.tous_bonnes_semaine ?? 0, resume.tous_questions_semaine) : '–'} legende="de bonnes réponses" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Chiffre valeur={duree(resume.tous_duree_semaine)} legende="de jeu cette semaine" />
          <Chiffre valeur={parQuestion(resume.tous_duree_semaine, resume.tous_questions_minutees_semaine)} legende="en moyenne par question" />
        </div>
        <p className="mt-3 text-sm text-indigo-900/60">
          Statistiques anonymes de tous les âges{resume.tous_depuis ? `, comptées depuis le ${dateCourte(resume.tous_depuis)}` : ' : rien de reçu pour l’instant'}.
          Une partie en famille à trois compte pour trois.
        </p>
      </Carte>

      <Carte titre="Classement (16 ans et plus)">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Chiffre valeur={resume.actifs_semaine} legende="joueurs actifs cette semaine" />
          <Chiffre valeur={resume.parties_semaine} legende="parties cette semaine" />
          <Chiffre valeur={resume.joueurs} legende="inscrits" />
          <Chiffre valeur={resume.nouveaux_7j} legende="nouveaux en 7 jours" />
        </div>
      </Carte>

      <Carte titre="Parties par jour, tous les joueurs (28 jours)">
        <div className="flex h-40 items-end gap-0.5" role="img" aria-label="Parties jouées chaque jour sur les 28 derniers jours">
          {serie.map((j) => (
            <div key={j.jour} className="group relative flex h-full flex-1 flex-col justify-end">
              <div
                className={`rounded-t ${j.jour === aujourdhui ? 'bg-indigo-700' : 'bg-indigo-400'}`}
                style={{ height: `${(j.parties / max) * 100}%`, minHeight: j.parties ? 2 : 0 }}
                title={`${jourCourt(j.jour)} : ${j.parties} parties (tous âges), ${pourcent(j.bonnes, j.questions)}, ${duree(j.duree)} de jeu, ${j.joueurs} joueurs du classement`}
              />
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-indigo-900/60">
          <span>{jourCourt(serie[0].jour)}</span>
          <span>max {max} parties</span>
          <span>aujourd’hui</span>
        </div>
      </Carte>

      <div className="grid gap-5 lg:grid-cols-2">
        <Carte titre="Niveaux joués, tous les joueurs (semaine)">
          {niveaux.length === 0 && <p>Aucune partie cette semaine.</p>}
          <ul className="flex flex-col gap-2">
            {niveaux.map((n) => (
              <li key={n.niveau}>
                <div className="flex justify-between text-sm"><b>Niveau {n.niveau}</b><span>{n.questions} questions · {pourcent(n.bonnes, n.questions)} · {parQuestion(n.duree, n.minutees)}</span></div>
                <Barre part={n.questions / maxNiveau} />
              </li>
            ))}
          </ul>
        </Carte>
        <Carte titre="Thèmes joués, tous les joueurs (semaine)">
          {themes.length === 0 && <p>Aucune partie cette semaine.</p>}
          <ul className="flex flex-col gap-2">
            {themes.map((t) => (
              <li key={t.theme}>
                <div className="flex justify-between text-sm"><b>{nomTheme(t.theme)}</b><span>{t.questions} questions · {pourcent(t.bonnes, t.questions)}</span></div>
                <Barre part={t.questions / maxTheme} />
              </li>
            ))}
          </ul>
        </Carte>
      </div>
    </>
  )
}

// ---------------------------------------------------------------- Réussite (thèmes difficiles)

function Difficultes() {
  const [lignes, setLignes] = useState<Reussite[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [min, setMin] = useState(20)

  useEffect(() => {
    admin.reussite(8).then(setLignes).catch((e: unknown) => setErreur(message(e)))
  }, [])

  if (erreur) return <p className="font-bold text-red-600">{erreur}</p>
  if (!lignes) return <p>Chargement…</p>
  const liste = plusDifficiles(lignes, min)
  const couleur = (t: number) => (t < 0.4 ? 'bg-red-500' : t < 0.6 ? 'bg-orange-400' : t < 0.8 ? 'bg-yellow-400' : 'bg-green-500')

  return (
    <Carte titre="Réussite par niveau et par thème, tous les joueurs (8 semaines)">
      <p className="mb-3 text-sm text-indigo-900/70">
        Du plus raté au plus réussi. Un taux très bas à un niveau signale des questions trop dures pour cet âge.
        Le service ne connaît que le nombre de bonnes réponses par thème, pas les questions elles-mêmes (rien n’est envoyé à leur sujet).
      </p>
      <label className="mb-3 flex items-center gap-2 text-sm">
        Au moins
        <select value={min} onChange={(e) => setMin(Number(e.target.value))} className="rounded-lg border border-indigo-200 px-2 py-1">
          {[5, 10, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        questions jouées
      </label>
      {liste.length === 0 && <p>Pas encore assez de parties.</p>}
      <ul className="flex flex-col gap-2">
        {liste.map((d) => (
          <li key={`${d.niveau}-${d.theme}`}>
            <div className="flex flex-wrap justify-between gap-x-3 text-sm">
              <b>Niv. {d.niveau} · {nomTheme(d.theme)}</b>
              <span>{pourcent(d.bonnes, d.questions)} de {d.questions} questions · {d.joueurs} partie{d.joueurs > 1 ? 's' : ''}</span>
            </div>
            <Barre part={d.taux} couleur={couleur(d.taux)} />
          </li>
        ))}
      </ul>
    </Carte>
  )
}

// ---------------------------------------------------------------- Joueurs (modération)

function LigneJoueur({ j, onChange }: { j: JoueurAdmin; onChange: () => void }) {
  const [edition, setEdition] = useState(false)
  const [pseudo, setPseudo] = useState(j.pseudo)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function agir(action: () => Promise<unknown>) {
    setOccupe(true)
    setErreur(null)
    try {
      await action()
      onChange()
    } catch (e) {
      setErreur(message(e))
    } finally {
      setOccupe(false)
    }
  }
  function renommer(e: React.FormEvent) {
    e.preventDefault()
    const err = erreurPseudo(pseudo)
    if (err) return setErreur(err)
    void agir(() => admin.renommer(j.id, nettoyerPseudo(pseudo))).then(() => setEdition(false))
  }

  return (
    <li className="flex flex-col gap-2 border-b border-indigo-100 py-3 last:border-0">
      <div className="flex items-center gap-3">
        <Avatar joueur={{ avatar: j.avatar, couleur: j.couleur ?? undefined }} taille="sm" />
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold">
            {j.pseudo} {j.pseudo_impose && <span className="rounded bg-amber-100 px-1.5 text-xs text-amber-800" title="Pseudo imposé par l’admin">imposé</span>}
          </div>
          <div className="text-xs text-indigo-900/60">
            Semaine : {j.parties_semaine} parties, {pourcent(j.bonnes_semaine, j.questions_semaine)} de {j.questions_semaine} · 8 sem. : {j.parties} parties ·
            vu le {dateCourte(j.vu_le)} · inscrit le {dateCourte(j.cree_le)}
          </div>
        </div>
      </div>
      {edition ? (
        <form onSubmit={renommer} className="flex flex-wrap gap-2">
          <input
            value={pseudo} maxLength={LONGUEUR_PSEUDO} onChange={(e) => setPseudo(e.target.value)} aria-label="Nouveau pseudo"
            className="min-w-0 flex-1 rounded-lg border-2 border-indigo-200 px-2 py-1"
          />
          <button disabled={occupe} className="rounded-lg bg-indigo-600 px-3 py-1 font-bold text-white">Imposer</button>
          {j.pseudo_impose && (
            <button type="button" disabled={occupe} onClick={() => void agir(() => admin.renommer(j.id, '')).then(() => setEdition(false))} className="rounded-lg bg-white px-3 py-1 font-bold text-indigo-700 shadow">
              Rendre la main au joueur
            </button>
          )}
          <button type="button" onClick={() => { setEdition(false); setPseudo(j.pseudo) }} className="px-2 text-indigo-600 underline">Annuler</button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2 text-sm">
          <button disabled={occupe} onClick={() => setEdition(true)} className="rounded-lg bg-indigo-50 px-3 py-1 font-bold text-indigo-700">✏️ Renommer</button>
          <button
            disabled={occupe || j.parties_semaine === 0}
            onClick={() => confirm(`Effacer les ${j.parties_semaine} parties de la semaine de ${j.pseudo} ?`) && void agir(() => admin.effacerSemaine(j.id))}
            className="rounded-lg bg-orange-50 px-3 py-1 font-bold text-orange-700 disabled:opacity-40"
          >
            🧹 Effacer sa semaine
          </button>
          <button
            disabled={occupe}
            onClick={() => confirm(`Bannir ${j.pseudo} ? Il est retiré du classement avec tous ses scores et ne pourra plus se réinscrire depuis cet appareil.`) && void agir(() => admin.bannir(j.id))}
            className="rounded-lg bg-red-50 px-3 py-1 font-bold text-red-700"
          >
            🚫 Bannir
          </button>
        </div>
      )}
      {erreur && <p className="text-sm font-bold text-red-600">{erreur}</p>}
    </li>
  )
}

function Joueurs() {
  const [joueurs, setJoueurs] = useState<JoueurAdmin[] | null>(null)
  const [bannis, setBannis] = useState<Banni[]>([])
  const [erreur, setErreur] = useState<string | null>(null)
  const [filtre, setFiltre] = useState('')
  const [tri, setTri] = useState<'recents' | 'semaine' | 'taux'>('recents')

  const charger = useCallback(() => {
    Promise.all([admin.joueurs(), admin.bannis()])
      .then(([j, b]) => { setJoueurs(j); setBannis(b) })
      .catch((e: unknown) => setErreur(message(e)))
  }, [])
  useEffect(charger, [charger])

  const liste = useMemo(() => {
    const f = filtre.trim().toLowerCase()
    const l = (joueurs ?? []).filter((j) => !f || j.pseudo.toLowerCase().includes(f))
    if (tri === 'semaine') return [...l].sort((a, b) => b.questions_semaine - a.questions_semaine)
    // Taux de la semaine le plus haut d'abord, pour repérer un score trop beau (à partir de 20 questions).
    if (tri === 'taux') {
      const taux = (j: JoueurAdmin) => (j.questions_semaine >= 20 ? j.bonnes_semaine / j.questions_semaine : -1)
      return [...l].sort((a, b) => taux(b) - taux(a))
    }
    return l
  }, [joueurs, filtre, tri])

  if (erreur) return <p className="font-bold text-red-600">{erreur}</p>
  if (!joueurs) return <p>Chargement…</p>

  return (
    <>
      <Carte titre={`Inscrits au classement, 16 ans et plus (${joueurs.length})`}>
        <div className="mb-2 flex flex-wrap gap-2">
          <input
            placeholder="Chercher un pseudo" value={filtre} onChange={(e) => setFiltre(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border-2 border-indigo-200 px-2 py-1"
          />
          <select value={tri} onChange={(e) => setTri(e.target.value as typeof tri)} className="rounded-lg border-2 border-indigo-200 px-2 py-1" aria-label="Trier">
            <option value="recents">Vus récemment</option>
            <option value="semaine">Plus actifs cette semaine</option>
            <option value="taux">Meilleur taux cette semaine</option>
          </select>
        </div>
        <p className="mb-1 text-sm text-indigo-900/60">
          Un pseudo imposé ne peut plus être changé depuis l’appareil du joueur. Un joueur banni peut revenir en effaçant les données de son navigateur :
          c’est une limite du classement sans compte.
        </p>
        <ul>
          {liste.map((j) => <LigneJoueur key={j.id} j={j} onChange={charger} />)}
        </ul>
      </Carte>
      {bannis.length > 0 && (
        <Carte titre={`Bannis (${bannis.length})`}>
          <ul className="flex flex-col gap-2">
            {bannis.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-2">
                <span><b>{b.pseudo}</b> <span className="text-xs text-indigo-900/60">banni le {dateCourte(b.banni_le)}</span></span>
                <button
                  onClick={() => void admin.debannir(b.id).then(charger).catch((e: unknown) => setErreur(message(e)))}
                  className="rounded-lg bg-indigo-50 px-3 py-1 text-sm font-bold text-indigo-700"
                >
                  Lever le bannissement
                </button>
              </li>
            ))}
          </ul>
        </Carte>
      )}
    </>
  )
}

// ---------------------------------------------------------------- Profils (tous niveaux, sans prénom)

/** Nom court d'un profil : les 4 premiers caractères de son numéro tiré au hasard. */
const nomProfil = (id: string) => `Profil ${id.slice(0, 4).toUpperCase()}`

function Profils() {
  const [profils, setProfils] = useState<Profil[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [niveau, setNiveau] = useState<number | null>(null)
  const [tri, setTri] = useState<'recents' | 'semaine' | 'total' | 'taux'>('recents')

  const charger = useCallback(() => {
    admin.profils().then(setProfils).catch((e: unknown) => setErreur(message(e)))
  }, [])
  useEffect(charger, [charger])

  const liste = useMemo(() => {
    const l = (profils ?? []).filter((p) => niveau === null || p.niveau === niveau)
    if (tri === 'semaine') return [...l].sort((a, b) => b.questions_semaine - a.questions_semaine)
    if (tri === 'total') return [...l].sort((a, b) => b.questions - a.questions)
    if (tri === 'taux') {
      const taux = (p: Profil) => (p.questions >= 20 ? p.bonnes / p.questions : -1)
      return [...l].sort((a, b) => taux(b) - taux(a))
    }
    return l
  }, [profils, niveau, tri])

  if (erreur) return <p className="font-bold text-red-600">{erreur}</p>
  if (!profils) return <p>Chargement…</p>
  const parNiveau = (n: number) => profils.filter((p) => p.niveau === n).length

  return (
    <Carte titre={`Tous les profils (${profils.length})`}>
      <p className="mb-3 text-sm text-indigo-900/70">
        Chaque profil de jeu, tous niveaux, sous un numéro tiré au hasard sur son appareil : ni prénom ni âge.
        Un profil apparaît à sa première partie terminée depuis la mise à jour du site.
      </p>
      <div role="tablist" aria-label="Niveau" className="mb-2 flex flex-wrap gap-1.5">
        <button role="tab" aria-selected={niveau === null} onClick={() => setNiveau(null)}
          className={`rounded-full px-3 py-1 text-sm font-bold ${niveau === null ? 'bg-indigo-600 text-white' : 'bg-indigo-50'}`}>
          Tous
        </button>
        {NIVEAUX.map((n) => (
          <button key={n.niveau} role="tab" aria-selected={niveau === n.niveau} onClick={() => setNiveau(n.niveau)}
            className={`rounded-full px-3 py-1 text-sm font-bold ${niveau === n.niveau ? 'bg-indigo-600 text-white' : 'bg-indigo-50'}`}>
            Niv. {n.niveau} ({parNiveau(n.niveau)})
          </button>
        ))}
      </div>
      <select value={tri} onChange={(e) => setTri(e.target.value as typeof tri)} className="mb-2 rounded-lg border-2 border-indigo-200 px-2 py-1" aria-label="Trier">
        <option value="recents">Vus récemment</option>
        <option value="semaine">Plus actifs cette semaine</option>
        <option value="total">Plus de questions jouées</option>
        <option value="taux">Meilleur taux (20 questions et plus)</option>
      </select>
      {liste.length === 0 && <p>Aucun profil pour l’instant.</p>}
      <ul>
        {liste.map((p) => (
          <li key={p.id} className="flex items-center gap-3 border-b border-indigo-100 py-2 last:border-0">
            <Avatar joueur={{ avatar: p.avatar, couleur: p.couleur ?? undefined }} taille="sm" />
            <div className="min-w-0 flex-1">
              <div className="font-bold">{nomProfil(p.id)} <span className="rounded bg-indigo-100 px-1.5 text-xs">Niv. {p.niveau}</span></div>
              <div className="text-xs text-indigo-900/60">
                Semaine : {p.parties_semaine} parties, {pourcent(p.bonnes_semaine, p.questions_semaine)}, {duree(p.duree_semaine)} · Total : {p.parties} parties,{' '}
                {pourcent(p.bonnes, p.questions)} de {p.questions} questions, {duree(p.duree)} de jeu · vu le {dateCourte(p.vu_le)}
              </div>
            </div>
            <button
              onClick={() => confirm(`Supprimer ${nomProfil(p.id)} et ses parties des statistiques ?`) &&
                void admin.supprimerProfil(p.id).then(charger).catch((e: unknown) => setErreur(message(e)))}
              className="rounded-lg bg-red-50 px-2 py-1 text-sm font-bold text-red-700" aria-label={`Supprimer ${nomProfil(p.id)}`}
            >
              🗑️
            </button>
          </li>
        ))}
      </ul>
    </Carte>
  )
}

// ---------------------------------------------------------------- Top questions (semaine, mois, tous les temps)

const PERIODES: { id: Periode; nom: string }[] = [
  { id: 'semaine', nom: 'Semaine' },
  { id: 'mois', nom: 'Mois' },
  { id: 'total', nom: 'Tous les temps' },
]
const MEDAILLES = ['🥇', '🥈', '🥉']

function TopQuestions() {
  const [profils, setProfils] = useState<Profil[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [periode, setPeriode] = useState<Periode>('semaine')
  const [niveau, setNiveau] = useState<number | null>(null)

  useEffect(() => {
    admin.profils().then(setProfils).catch((e: unknown) => setErreur(message(e)))
  }, [])

  if (erreur) return <p className="font-bold text-red-600">{erreur}</p>
  if (!profils) return <p>Chargement…</p>
  const lignes = classementQuestions(profils.filter((p) => niveau === null || p.niveau === niveau), periode)

  return (
    <Carte titre="🏅 Qui répond au plus de questions">
      <p className="mb-3 text-sm text-indigo-900/70">
        Tous les profils, tous niveaux, classés au nombre de questions répondues. Semaine depuis lundi, mois depuis le 1er (heure de Paris),
        tous les temps depuis la mise en place des profils (les parties sont gardées un an).
      </p>
      <div role="tablist" aria-label="Période" className="mb-2 flex flex-wrap gap-2">
        {PERIODES.map((p) => (
          <button key={p.id} role="tab" aria-selected={periode === p.id} onClick={() => setPeriode(p.id)}
            className={`rounded-full px-4 py-2 font-bold shadow ${periode === p.id ? 'bg-indigo-600 text-white' : 'bg-white'}`}>
            {p.nom}
          </button>
        ))}
      </div>
      <div role="tablist" aria-label="Niveau" className="mb-3 flex flex-wrap gap-1.5">
        <button role="tab" aria-selected={niveau === null} onClick={() => setNiveau(null)}
          className={`rounded-full px-3 py-1 text-sm font-bold ${niveau === null ? 'bg-indigo-600 text-white' : 'bg-indigo-50'}`}>
          Tous niveaux
        </button>
        {NIVEAUX.map((n) => (
          <button key={n.niveau} role="tab" aria-selected={niveau === n.niveau} onClick={() => setNiveau(n.niveau)}
            className={`rounded-full px-3 py-1 text-sm font-bold ${niveau === n.niveau ? 'bg-indigo-600 text-white' : 'bg-indigo-50'}`}>
            Niv. {n.niveau}
          </button>
        ))}
      </div>
      {lignes.length === 0 && <p>Personne n’a encore joué sur cette période.</p>}
      <ol>
        {lignes.map((l) => (
          <li key={l.profil.id} className="flex items-center gap-3 border-b border-indigo-100 py-2 last:border-0">
            <span className="w-9 text-center text-lg font-extrabold">{MEDAILLES[l.rang - 1] ?? l.rang}</span>
            <Avatar joueur={{ avatar: l.profil.avatar, couleur: l.profil.couleur ?? undefined }} taille="sm" />
            <div className="min-w-0 flex-1">
              <div className="font-bold">{nomProfil(l.profil.id)} <span className="rounded bg-indigo-100 px-1.5 text-xs">Niv. {l.profil.niveau}</span></div>
              <div className="text-xs text-indigo-900/60">
                {l.parties} parties · {pourcent(l.bonnes, l.questions)} de bonnes réponses · {duree(periode === 'semaine' ? l.profil.duree_semaine : periode === 'mois' ? l.profil.duree_mois : l.profil.duree)} de jeu
              </div>
            </div>
            <div className="text-right"><div className="text-xl font-extrabold text-indigo-700">{l.questions}</div><div className="text-xs">questions</div></div>
          </li>
        ))}
      </ol>
    </Carte>
  )
}

// ---------------------------------------------------------------- Visites (GoatCounter)

function Visites() {
  const [chiffres, setChiffres] = useState<Chiffres | null | 'chargement'>('chargement')
  useEffect(() => {
    void lireChiffres().then(setChiffres)
  }, [])

  if (!tableauStatistiques) return <Carte titre="Visites"><p>Les statistiques GoatCounter ne sont pas configurées (variable VITE_GOATCOUNTER).</p></Carte>
  return (
    <Carte titre="Visites (GoatCounter)">
      {chiffres === 'chargement' ? (
        <p>Chargement…</p>
      ) : chiffres === null ? (
        <p>Compteur injoignable.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Chiffre valeur={chiffres.visiteurs.toLocaleString('fr-FR')} legende="visiteurs depuis le lancement" />
          <Chiffre valeur={chiffres.parties.toLocaleString('fr-FR')} legende="parties lancées (tous âges)" />
        </div>
      )}
      <p className="mt-3 text-sm text-indigo-900/70">
        Le détail (par jour, par page, par écran, sortes de parties) est sur le tableau de bord GoatCounter, avec votre compte GoatCounter.
      </p>
      <a href={`${tableauStatistiques}/`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white">
        Ouvrir GoatCounter ↗
      </a>
    </Carte>
  )
}

// ---------------------------------------------------------------- Questions du jour et banque

function Reponse({ q }: { q: Question }) {
  if (q.type === 'qcm') return <>{q.choix[q.reponse]}</>
  if (q.type === 'vf') return <>{q.reponse ? 'Vrai' : 'Faux'}</>
  return <>{q.reponse}</>
}

function Questions() {
  const aujourdhui = jourParis()
  const [ouvert, setOuvert] = useState<string | null>(aujourdhui)
  const jours = useMemo(() => actualiteParJour(QUESTIONS, decaler(aujourdhui, -6), '9999-12-31'), [aujourdhui])
  const compte = useMemo(() => banque(QUESTIONS), [])
  const total = [...compte.values()].reduce((s, t) => s + t.reduce((a, b) => a + b, 0), 0)

  return (
    <>
      <Carte titre="📰 Questions du jour">
        <p className="mb-3 text-sm text-indigo-900/70">
          Questions d’actualité de cette version du site, des 7 derniers jours et à venir. Celles de demain apparaissent après la publication du matin.
        </p>
        {jours.length === 0 && <p>Aucune question d’actualité récente : la tâche du matin a peut-être échoué.</p>}
        {!jours.some((j) => j.jour === aujourdhui) && jours.length > 0 && (
          <p className="mb-3 font-bold text-orange-700">Pas encore de questions pour aujourd’hui.</p>
        )}
        <ul className="flex flex-col gap-2">
          {jours.map(({ jour, questions }) => (
            <li key={jour} className="rounded-2xl bg-indigo-50">
              <button onClick={() => setOuvert(ouvert === jour ? null : jour)} className="flex w-full justify-between px-3 py-2 text-left font-bold" aria-expanded={ouvert === jour}>
                <span>{jour === aujourdhui ? 'Aujourd’hui' : jour > aujourdhui ? `À venir : ${jourCourt(jour)}` : jourCourt(jour)}</span>
                <span className="font-normal">{questions.length} questions {ouvert === jour ? '▲' : '▼'}</span>
              </button>
              {ouvert === jour && (
                <ol className="flex flex-col gap-2 px-3 pb-3">
                  {questions.map((q) => (
                    <li key={q.id} className="rounded-xl bg-white p-2 text-sm">
                      <span className="mr-2 rounded bg-indigo-100 px-1.5 font-bold">Niv. {q.niveau}</span>
                      {q.question}
                      <div className="mt-1 text-green-700">✓ <Reponse q={q} />
                        {q.source?.startsWith('https://') && (
                          <a href={q.source} target="_blank" rel="noopener noreferrer" className="ml-2 text-indigo-600 underline">source</a>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          ))}
        </ul>
      </Carte>

      <Carte titre={`Banque de questions (${total.toLocaleString('fr-FR')})`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th className="py-1">Thème</th>
                {NIVEAUX.map((n) => <th key={n.niveau} className="px-1 text-right">Niv. {n.niveau}</th>)}
                <th className="pl-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {THEMES.map((t) => {
                const c = compte.get(t.id) ?? [0, 0, 0, 0, 0]
                return (
                  <tr key={t.id} className="border-t border-indigo-100">
                    <td className="py-1">{t.emoji} {t.nom}</td>
                    {c.map((n, i) => <td key={i} className={`px-1 text-right ${n === 0 ? 'text-indigo-900/30' : ''}`}>{n}</td>)}
                    <td className="pl-2 text-right font-bold">{c.reduce((a, b) => a + b, 0)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Carte>
    </>
  )
}

// ---------------------------------------------------------------- Page

const ONGLETS = [
  { id: 'bord', nom: '📊 Tableau de bord' },
  { id: 'difficiles', nom: '🎯 Réussite' },
  { id: 'top', nom: '🏅 Top questions' },
  { id: 'profils', nom: '👥 Profils' },
  { id: 'joueurs', nom: '🛡️ Classement' },
  { id: 'visites', nom: '👀 Visites' },
  { id: 'questions', nom: '📰 Questions' },
] as const
type Onglet = (typeof ONGLETS)[number]['id']

// Retour du lien de l'e-mail : la session est ouverte avant le premier affichage.
const erreurLien = accepterLien()

export function Admin() {
  const [connecte, setConnecte] = useState(() => chargerSession() !== null)
  const [statut, setStatut] = useState<'verif' | 'ok' | 'refuse' | string>('verif')
  const [onglet, setOnglet] = useState<Onglet>('bord')

  useEffect(() => {
    if (!connecte) return
    admin.ok()
      .then((ok) => setStatut(ok ? 'ok' : 'refuse'))
      .catch((e: unknown) => {
        if (e instanceof ErreurService && e.statut === 401) setConnecte(false)
        else setStatut(message(e))
      })
  }, [connecte])

  function sortir() {
    deconnecter()
    setConnecte(false)
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-5 p-4 pb-8 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold sm:text-3xl">🛠️ Admin · Quiz à tout âge</h1>
        {connecte && (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-indigo-900/60">{chargerSession()?.email}</span>
            <button onClick={sortir} className="rounded-lg bg-white px-3 py-1 font-bold text-indigo-700 shadow">Se déconnecter</button>
          </div>
        )}
      </header>

      {!serviceActif ? (
        <Carte><p>Le service Supabase n’est pas configuré dans cette version du site (VITE_SUPABASE_URL et VITE_SUPABASE_CLE).</p></Carte>
      ) : !connecte ? (
        <Connexion erreurLien={erreurLien} onConnecte={() => { setStatut('verif'); setConnecte(true) }} />
      ) : statut === 'verif' ? (
        <p>Vérification…</p>
      ) : statut === 'refuse' ? (
        <Carte><p className="font-bold">Ce compte n’est pas admin.</p></Carte>
      ) : statut !== 'ok' ? (
        <Carte><p className="font-bold text-red-600">{statut}</p></Carte>
      ) : (
        <>
          <nav role="tablist" aria-label="Sections" className="flex flex-wrap gap-2">
            {ONGLETS.map((o) => (
              <button
                key={o.id} role="tab" aria-selected={o.id === onglet} onClick={() => setOnglet(o.id)}
                className={`rounded-full px-4 py-2 font-bold shadow ${o.id === onglet ? 'bg-indigo-600 text-white' : 'bg-white'}`}
              >
                {o.nom}
              </button>
            ))}
          </nav>
          {onglet === 'bord' && <TableauDeBord />}
          {onglet === 'difficiles' && <Difficultes />}
          {onglet === 'top' && <TopQuestions />}
          {onglet === 'profils' && <Profils />}
          {onglet === 'joueurs' && <Joueurs />}
          {onglet === 'visites' && <Visites />}
          {onglet === 'questions' && <Questions />}
        </>
      )}
    </div>
  )
}
