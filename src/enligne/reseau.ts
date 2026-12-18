import Peer, { type DataConnection, type PeerOptions } from 'peerjs'
import { nouveauCode } from './salon'

/**
 * Liaison directe entre appareils (WebRTC) avec PeerJS.
 * Le serveur public et gratuit de PeerJS sert seulement à se trouver grâce au code de partie ;
 * ensuite les messages passent directement d'un appareil à l'autre, ou par un relais TURN quand
 * les box ou réseaux des deux côtés empêchent la liaison directe (4G, réseau d'entreprise ou d'école…).
 * Les variables VITE_PEER_* permettent d'utiliser un autre serveur PeerJS (par exemple pour les tests),
 * les variables VITE_TURN_* de choisir le relais TURN (voir README).
 */

/** Variables de build (lues une seule fois : Vite les recopie à chaque lecture). */
const ENV: Record<string, string | undefined> = import.meta.env

const PREFIXE = 'quiz-a-tout-age-'
/** Connexions ouvertes en même temps chez l'hôte (joueurs, demandes en attente et un peu de marge). */
const MAX_CONNEXIONS = 16

/** Serveurs STUN publics : ils disent à chaque appareil son adresse vue d'internet. */
const STUN: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]

/** Garde un serveur ICE bien formé (la réponse d'un service de relais n'est pas forcément sûre). */
function serveurIce(x: unknown): RTCIceServer | null {
  if (typeof x !== 'object' || x === null) return null
  const o = x as Record<string, unknown>
  const urls = (Array.isArray(o.urls) ? o.urls : [o.urls]).filter(
    (u): u is string => typeof u === 'string' && /^(stun|turns?):[^\s]+$/.test(u),
  )
  if (urls.length === 0) return null
  const s: RTCIceServer = { urls }
  if (typeof o.username === 'string') s.username = o.username
  if (typeof o.credential === 'string') s.credential = o.credential
  return s
}

/**
 * Relais TURN à utiliser, choisis au moment du build :
 * - VITE_TURN_URLS (séparées par des virgules), VITE_TURN_USERNAME, VITE_TURN_CREDENTIAL : identifiants fixes ;
 * - VITE_TURN_CREDENTIALS_URL : adresse qui renvoie une liste de serveurs ICE en JSON (par exemple l'API Metered).
 * Sans relais, deux appareils derrière des réseaux stricts ne peuvent pas se relier.
 */
export function relaisFixes(env: Record<string, string | undefined>): RTCIceServer[] {
  const urls = (env.VITE_TURN_URLS ?? '').split(',').map((u) => u.trim()).filter(Boolean)
  if (urls.length === 0) return []
  const s = serveurIce({ urls, username: env.VITE_TURN_USERNAME, credential: env.VITE_TURN_CREDENTIAL })
  return s ? [s] : []
}

export function relaisConfigure(env: Record<string, string | undefined> = ENV): boolean {
  return relaisFixes(env).length > 0 || Boolean(env.VITE_TURN_CREDENTIALS_URL)
}

async function relaisDemandes(url: string): Promise<RTCIceServer[]> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000), credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (!r.ok) return []
    const liste: unknown = await r.json()
    if (!Array.isArray(liste)) return []
    return liste.slice(0, 10).map(serveurIce).filter((s): s is RTCIceServer => s !== null)
  } catch {
    // Pas de relais cette fois : la liaison directe reste possible sur la plupart des réseaux.
    return []
  }
}

let serveurs: Promise<RTCIceServer[]> | null = null
function serveursIce(): Promise<RTCIceServer[]> {
  const env = ENV
  serveurs ??= (env.VITE_TURN_CREDENTIALS_URL ? relaisDemandes(env.VITE_TURN_CREDENTIALS_URL) : Promise.resolve([])).then(
    (demandes) => [...STUN, ...relaisFixes(env), ...demandes],
  )
  return serveurs
}

async function options(): Promise<PeerOptions> {
  const env = ENV
  // Les relais TURN de PeerJS, utilisés par défaut, ont été arrêtés en 2024 : la liste est donc toujours donnée ici.
  const o: PeerOptions = { debug: 0, config: { iceServers: await serveursIce() } }
  if (env.VITE_PEER_HOST) {
    o.host = env.VITE_PEER_HOST
    o.port = Number(env.VITE_PEER_PORT ?? 443)
    o.path = env.VITE_PEER_PATH ?? '/'
    o.secure = env.VITE_PEER_SECURE !== 'false'
  }
  return o
}

/** Un lien avec un autre téléphone. */
export interface Canal<Entrant, Sortant> {
  envoyer: (m: Sortant) => void
  surMessage: (f: (m: Entrant) => void) => void
  surFermeture: (f: () => void) => void
  fermer: () => void
}

/** Messages par seconde au-delà desquels un téléphone est considéré comme malveillant et déconnecté. */
const DEBIT_MAX = 20
/** Messages mal formés tolérés avant de couper (un ou deux peuvent venir d'une autre version de l'appli). */
const ERREURS_MAX = 5

/**
 * Enveloppe une connexion : chaque message reçu passe par `lire`, qui le vérifie et le nettoie.
 * Les messages invalides sont ignorés ; un téléphone qui en envoie trop, ou trop vite, est déconnecté.
 */
function canal<E, S>(conn: DataConnection, lire: (x: unknown) => E | null): Canal<E, S> {
  let ferme = false
  const fermetures: (() => void)[] = []
  const fin = () => {
    if (ferme) return
    ferme = true
    fermetures.forEach((f) => f())
  }
  conn.on('close', fin)
  conn.on('error', fin)
  let fenetre = 0
  let recus = 0
  let erreurs = 0
  const couper = () => {
    conn.close()
    fin()
  }
  return {
    envoyer: (m) => {
      if (conn.open) conn.send(m)
    },
    surMessage: (f) =>
      conn.on('data', (d) => {
        if (ferme) return
        const maintenant = Date.now()
        if (maintenant - fenetre > 1000) {
          fenetre = maintenant
          recus = 0
        }
        if (++recus > DEBIT_MAX) return couper()
        const m = lire(d)
        if (m === null) {
          if (++erreurs > ERREURS_MAX) couper()
          return
        }
        f(m)
      }),
    surFermeture: (f) => fermetures.push(f),
    fermer: () => {
      conn.close()
      fin()
    },
  }
}

function messageErreur(type: string): string {
  if (type === 'peer-unavailable') return 'Aucune partie avec ce code. Vérifie le code ou demande un nouveau lien.'
  if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed')
    return 'Pas de connexion au service de jeu à distance. Vérifie la connexion internet.'
  if (type === 'browser-incompatible') return 'Ce navigateur ne permet pas de jouer à distance.'
  return 'La connexion a échoué. Réessaie dans un instant.'
}

/** Ouvre une partie : réserve un code puis accepte les joueurs. Renvoie une fonction qui ferme tout. */
export function ouvrirSalon<E, S>(lire: (x: unknown) => E | null, h: {
  onPret: (code: string) => void
  onArrivee: (c: Canal<E, S>) => void
  onErreur: (message: string) => void
}): () => void {
  let peer: Peer | null = null
  const ouvertes = new Set<DataConnection>()
  let essais = 0
  let detruit = false
  const essayer = async () => {
    const o = await options()
    if (detruit) return
    const code = nouveauCode()
    const p = new Peer(PREFIXE + code, o)
    peer = p
    p.on('open', () => h.onPret(code))
    p.on('connection', (conn) => {
      // Seul le format d'échange de l'appli est accepté (chaque message est ensuite vérifié par `lire`).
      if (conn.serialization !== 'binary' || ouvertes.size >= MAX_CONNEXIONS) {
        conn.close()
        return
      }
      ouvertes.add(conn)
      conn.on('close', () => ouvertes.delete(conn))
      conn.on('error', () => ouvertes.delete(conn))
      conn.on('open', () => h.onArrivee(canal<E, S>(conn, lire)))
    })
    // Coupure avec le serveur de rencontre : les joueurs déjà là restent connectés, on se réinscrit pour les suivants.
    p.on('disconnected', () => {
      if (!detruit && !p.destroyed) setTimeout(() => !detruit && !p.destroyed && p.reconnect(), 1000)
    })
    p.on('error', (e) => {
      if (detruit) return
      if (e.type === 'unavailable-id' && ++essais < 5) {
        p.destroy()
        void essayer()
      } else if (e.type !== 'peer-unavailable' && e.type !== 'disconnected') h.onErreur(messageErreur(e.type))
    })
  }
  void essayer()
  return () => {
    detruit = true
    peer?.destroy()
  }
}

/** Message quand les deux appareils se trouvent mais ne parviennent pas à se relier. */
export function messageLiaisonImpossible(relais: boolean): string {
  return relais
    ? "La partie est trouvée mais les deux appareils n'arrivent pas à se relier. Réessaie, ou change de réseau (wifi ou 4G)."
    : "La partie est trouvée mais le réseau empêche les deux appareils de se relier directement. Essayez tous les deux sur le même wifi, ou demandez à l'administrateur du site d'activer un relais (TURN)."
}

/** Se connecte à la partie d'un autre appareil. Renvoie une fonction qui ferme tout. */
export function rejoindreSalon<E, S>(code: string, lire: (x: unknown) => E | null, h: {
  onConnecte: (c: Canal<E, S>) => void
  onErreur: (message: string) => void
}): () => void {
  let detruit = false
  let connecte = false
  let fini = false
  let peer: Peer | null = null
  const echec = (message: string) => {
    if (detruit || connecte || fini) return
    fini = true
    clearTimeout(delai)
    h.onErreur(message)
  }
  let inscrit = false
  // Assez long pour qu'un relais TURN ait le temps d'être essayé. Si le serveur de rencontre répondait et n'a pas
  // signalé de code inconnu, la partie existe : c'est la liaison entre les deux appareils qui n'aboutit pas.
  const delai = setTimeout(
    () => echec(inscrit ? messageLiaisonImpossible(relaisConfigure()) : 'La partie ne répond pas. Vérifie le code ou ta connexion.'),
    30000,
  )
  void options().then((o) => {
    if (detruit) return
    const p = new Peer(o)
    peer = p
    p.on('open', () => {
      inscrit = true
      const conn = p.connect(PREFIXE + code, { reliable: true, serialization: 'binary' })
      // L'hôte a été trouvé mais la liaison entre les deux appareils a échoué (pare-feu, box, 4G…).
      conn.on('error', () => echec(messageLiaisonImpossible(relaisConfigure())))
      conn.on('close', () => echec(messageLiaisonImpossible(relaisConfigure())))
      conn.on('open', () => {
        if (fini) return
        clearTimeout(delai)
        connecte = true
        if (!detruit) h.onConnecte(canal<E, S>(conn, lire))
      })
    })
    // Une fois relié à l'hôte, le serveur de rencontre ne sert plus : ses erreurs n'arrêtent pas la partie.
    p.on('error', (e) => echec(messageErreur(e.type)))
  })
  return () => {
    detruit = true
    clearTimeout(delai)
    peer?.destroy()
  }
}
