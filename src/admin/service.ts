/**
 * Accès admin au service du classement (Supabase), sans SDK.
 *
 * Connexion par code à usage unique envoyé par e-mail (Supabase Auth, /auth/v1/otp puis /auth/v1/verify).
 * Seules les adresses ajoutées dans public.admin_comptes (voir supabase/admin.sql) obtiennent des données :
 * la vérification est faite par la base, pas par cette page.
 * La session (jeton d'accès d'une heure et jeton de renouvellement) est gardée dans le navigateur (quiz.admin.session).
 */

import { adresseClassement } from '../compteur'

const SERVICE = adresseClassement(import.meta.env.VITE_SUPABASE_URL)
const CLE = (import.meta.env.VITE_SUPABASE_CLE as string | undefined)?.trim() ?? ''
export const serviceActif = SERVICE !== null && CLE !== ''

const CLE_SESSION = 'quiz.admin.session'

export interface Session {
  acces: string
  renouvellement: string
  /** Fin de validité du jeton d'accès (ms depuis 1970). */
  expire: number
  email: string
}

export class ErreurService extends Error {
  readonly statut: number
  constructor(message: string, statut: number) {
    super(message)
    this.statut = statut
  }
}

/** Lit la réponse de /auth/v1/verify ou /auth/v1/token, null si elle n'a pas la bonne forme. */
export function lireSession(x: unknown, maintenant = Date.now()): Session | null {
  if (typeof x !== 'object' || x === null) return null
  const o = x as Record<string, unknown>
  const user = (typeof o.user === 'object' && o.user !== null ? o.user : {}) as Record<string, unknown>
  if (typeof o.access_token !== 'string' || typeof o.refresh_token !== 'string') return null
  const duree = typeof o.expires_in === 'number' && o.expires_in > 0 ? o.expires_in : 3600
  return {
    acces: o.access_token,
    renouvellement: o.refresh_token,
    expire: maintenant + duree * 1000,
    email: typeof user.email === 'string' ? user.email : '',
  }
}

export function chargerSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(CLE_SESSION) ?? 'null') as Session | null
    return s && typeof s.acces === 'string' && typeof s.renouvellement === 'string' && typeof s.expire === 'number' ? s : null
  } catch {
    return null
  }
}
function sauverSession(s: Session | null) {
  try {
    if (s) localStorage.setItem(CLE_SESSION, JSON.stringify(s))
    else localStorage.removeItem(CLE_SESSION)
  } catch {
    /* stockage indisponible : la session ne survit pas au rechargement */
  }
}

async function auth(chemin: string, corps: Record<string, unknown>): Promise<unknown> {
  if (!SERVICE || !CLE) throw new ErreurService('service non configuré', 0)
  const r = await fetch(`${SERVICE}/auth/v1/${chemin}`, {
    method: 'POST',
    headers: { apikey: CLE, 'Content-Type': 'application/json' },
    body: JSON.stringify(corps),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  })
  const texte = await r.text()
  if (!r.ok) throw new ErreurService(texte || `erreur ${r.status}`, r.status)
  return texte ? (JSON.parse(texte) as unknown) : null
}

/**
 * Envoie l'e-mail de connexion (lien « Sign in », et code si le modèle d'e-mail contient {{ .Token }}).
 * Le lien ramène sur cette page (redirect_to), si son adresse est dans Authentication › URL Configuration › Redirect URLs ;
 * sinon il ramène sur le Site URL, c'est-à-dire l'accueil du jeu, qui renvoie ici (voir src/main.tsx).
 * Le compte doit déjà exister dans Supabase (aucun compte n'est créé ici).
 */
export async function demanderCode(email: string, retour = `${location.origin}${location.pathname}`): Promise<void> {
  await auth(`otp?redirect_to=${encodeURIComponent(retour)}`, { email: email.trim().toLowerCase(), create_user: false })
}

/** E-mail contenu dans un jeton d'accès (JWT), '' s'il est illisible. */
export function emailDuJeton(jeton: string): string {
  try {
    const charge = jeton.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const o = JSON.parse(atob(charge.padEnd(Math.ceil(charge.length / 4) * 4, '='))) as Record<string, unknown>
    return typeof o.email === 'string' ? o.email : ''
  } catch {
    return ''
  }
}

/**
 * Lit le retour du lien de connexion dans le fragment de l'adresse (#access_token=…&refresh_token=…&expires_in=…),
 * ou l'erreur (#error_description=…). null s'il n'y a ni l'un ni l'autre.
 */
export function lireRetourLien(fragment: string, maintenant = Date.now()): Session | { erreur: string } | null {
  const p = new URLSearchParams(fragment.replace(/^#/, ''))
  const erreur = p.get('error_description') ?? p.get('error')
  if (erreur) return { erreur }
  const acces = p.get('access_token')
  const renouvellement = p.get('refresh_token')
  if (!acces || !renouvellement) return null
  const s = lireSession({ access_token: acces, refresh_token: renouvellement, expires_in: Number(p.get('expires_in')) || 3600 }, maintenant)
  if (s) s.email = emailDuJeton(acces)
  return s
}

/** Ouvre la session à partir du lien de l'e-mail, et retire les jetons de l'adresse. Renvoie l'erreur éventuelle. */
export function accepterLien(): string | null {
  const r = lireRetourLien(location.hash)
  if (!r) return null
  history.replaceState(null, '', location.pathname + location.search)
  if ('erreur' in r) return r.erreur
  sauverSession(r)
  return null
}

/** Vérifie le code reçu et ouvre la session. */
export async function verifierCode(email: string, code: string): Promise<Session> {
  const s = lireSession(await auth('verify', { type: 'email', email: email.trim().toLowerCase(), token: code.replace(/\s/g, '') }))
  if (!s) throw new ErreurService('réponse inattendue du service', 0)
  sauverSession(s)
  return s
}

export function deconnecter() {
  const s = chargerSession()
  sauverSession(null)
  if (s && SERVICE && CLE) {
    void fetch(`${SERVICE}/auth/v1/logout`, {
      method: 'POST',
      headers: { apikey: CLE, Authorization: `Bearer ${s.acces}` },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    }).catch(() => {})
  }
}

/** Jeton d'accès valable, renouvelé s'il expire dans moins d'une minute. Lève une erreur 401 si la session est perdue. */
async function jeton(): Promise<string> {
  const s = chargerSession()
  if (!s) throw new ErreurService('non connecté', 401)
  if (s.expire - Date.now() > 60_000) return s.acces
  try {
    const neuve = lireSession(await auth('token?grant_type=refresh_token', { refresh_token: s.renouvellement }))
    if (!neuve) throw new Error('session')
    if (!neuve.email) neuve.email = s.email
    sauverSession(neuve)
    return neuve.acces
  } catch {
    sauverSession(null)
    throw new ErreurService('session expirée', 401)
  }
}

/** Appelle une fonction admin de la base. */
export async function rpc<T>(fonction: string, corps: Record<string, unknown> = {}): Promise<T> {
  if (!SERVICE || !CLE) throw new ErreurService('service non configuré', 0)
  const r = await fetch(`${SERVICE}/rest/v1/rpc/${fonction}`, {
    method: 'POST',
    headers: { apikey: CLE, Authorization: `Bearer ${await jeton()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(corps),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  })
  const texte = await r.text()
  if (!r.ok) throw new ErreurService(texte || `erreur ${r.status}`, r.status)
  return (texte ? JSON.parse(texte) : null) as T
}

// --- Données renvoyées par supabase/admin.sql ---

export interface Resume {
  joueurs: number
  nouveaux_7j: number
  actifs_semaine: number
  parties_semaine: number
  questions_semaine: number
  bonnes_semaine: number
  parties_8_semaines: number
  bannis: number
  /** Tous les joueurs (statistiques anonymes). Absents si admin.sql n'a pas été relancé. */
  tous_parties_semaine?: number
  tous_questions_semaine?: number
  tous_bonnes_semaine?: number
  tous_depuis?: string | null
  profils?: number
  profils_actifs_semaine?: number
  tous_duree_semaine?: number
  tous_questions_minutees_semaine?: number
}
export interface Profil {
  id: string
  avatar: string
  couleur: string | null
  niveau: number
  cree_le: string
  vu_le: string
  parties_semaine: number
  questions_semaine: number
  bonnes_semaine: number
  parties_mois: number
  questions_mois: number
  bonnes_mois: number
  /** Secondes jouées (0 si inconnues). */
  duree_semaine?: number
  duree_mois?: number
  duree?: number
  parties: number
  questions: number
  bonnes: number
}
/** duree : secondes jouées ; questions_minutees : questions dont la durée est connue (0 avant la mesure du temps). */
export interface Jour { jour: string; parties: number; joueurs: number; questions: number; bonnes: number; duree?: number; questions_minutees?: number }
export interface Reussite { niveau: number; theme: string | null; joueurs: number; parties: number; questions: number; bonnes: number; duree?: number; questions_minutees?: number }
export interface JoueurAdmin {
  id: string
  pseudo: string
  avatar: string
  couleur: string | null
  pseudo_impose: boolean
  cree_le: string
  vu_le: string
  parties_semaine: number
  questions_semaine: number
  bonnes_semaine: number
  parties: number
  questions: number
  bonnes: number
}
export interface Banni { id: string; pseudo: string; banni_le: string }

/** PostgREST renvoie les bigint comme des nombres ; on force quand même la conversion (au cas où ce sont des chaînes). */
export function nombres<T extends object>(ligne: T, champs: (keyof T)[]): T {
  const copie = { ...ligne }
  for (const c of champs) if (copie[c] !== undefined && copie[c] !== null) copie[c] = Number(copie[c]) as T[keyof T]
  return copie
}

export const admin = {
  ok: () => rpc<boolean>('admin_ok'),
  resume: () => rpc<Resume>('admin_resume'),
  parJour: (jours = 28) =>
    rpc<Jour[]>('admin_par_jour', { p_jours: jours }).then((l) =>
      l.map((j) => nombres(j, ['parties', 'joueurs', 'questions', 'bonnes', 'duree', 'questions_minutees'])),
    ),
  reussite: (semaines = 8) =>
    rpc<Reussite[]>('admin_reussite', { p_semaines: semaines }).then((l) =>
      l.map((r) => nombres(r, ['niveau', 'joueurs', 'parties', 'questions', 'bonnes', 'duree', 'questions_minutees'])),
    ),
  joueurs: () =>
    rpc<JoueurAdmin[]>('admin_joueurs').then((l) =>
      l.map((j) => nombres(j, ['parties_semaine', 'questions_semaine', 'bonnes_semaine', 'parties', 'questions', 'bonnes'])),
    ),
  bannis: () => rpc<Banni[]>('admin_bannis'),
  profils: () =>
    rpc<Profil[]>('admin_profils').then((l) =>
      l.map((p) =>
        nombres(p, [
          'niveau', 'parties_semaine', 'questions_semaine', 'bonnes_semaine', 'parties_mois', 'questions_mois', 'bonnes_mois', 'parties', 'questions', 'bonnes',
          'duree_semaine', 'duree_mois', 'duree',
        ]),
      ),
    ),
  supprimerProfil: (id: string) => rpc<boolean>('admin_supprimer_profil', { p_id: id }),
  renommer: (id: string, pseudo: string) => rpc<boolean>('admin_renommer', { p_id: id, p_pseudo: pseudo }),
  effacerSemaine: (id: string) => rpc<number>('admin_effacer_semaine', { p_id: id }),
  bannir: (id: string) => rpc<boolean>('admin_bannir', { p_id: id }),
  debannir: (id: string) => rpc<boolean>('admin_debannir', { p_id: id }),
}
