import Peer, { type DataConnection, type PeerOptions } from 'peerjs'
import { nouveauCode } from './salon'

/**
 * Liaison directe entre téléphones (WebRTC) avec PeerJS.
 * Le serveur public et gratuit de PeerJS sert seulement à se trouver grâce au code de partie ;
 * ensuite les messages passent directement d'un téléphone à l'autre (ou par le relais TURN de PeerJS si besoin).
 * Les variables VITE_PEER_* permettent d'utiliser un autre serveur PeerJS (par exemple pour les tests).
 */

const PREFIXE = 'quiz-a-tout-age-'
/** Connexions ouvertes en même temps chez l'hôte (joueurs, demandes en attente et un peu de marge). */
const MAX_CONNEXIONS = 16

function options(): PeerOptions {
  const env = import.meta.env
  const o: PeerOptions = { debug: 0 }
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
  const essayer = () => {
    const code = nouveauCode()
    const p = new Peer(PREFIXE + code, options())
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
        essayer()
      } else if (e.type !== 'peer-unavailable' && e.type !== 'disconnected') h.onErreur(messageErreur(e.type))
    })
  }
  essayer()
  return () => {
    detruit = true
    peer?.destroy()
  }
}

/** Se connecte à la partie d'un autre téléphone. Renvoie une fonction qui ferme tout. */
export function rejoindreSalon<E, S>(code: string, lire: (x: unknown) => E | null, h: {
  onConnecte: (c: Canal<E, S>) => void
  onErreur: (message: string) => void
}): () => void {
  let detruit = false
  let connecte = false
  const peer = new Peer(options())
  const delai = setTimeout(() => !detruit && h.onErreur('La partie ne répond pas. Vérifie le code ou ta connexion.'), 20000)
  peer.on('open', () => {
    const conn = peer.connect(PREFIXE + code, { reliable: true, serialization: 'binary' })
    conn.on('open', () => {
      clearTimeout(delai)
      connecte = true
      if (!detruit) h.onConnecte(canal<E, S>(conn, lire))
    })
  })
  // Une fois relié à l'hôte, le serveur de rencontre ne sert plus : ses erreurs n'arrêtent pas la partie.
  peer.on('error', (e) => {
    if (detruit || connecte) return
    clearTimeout(delai)
    h.onErreur(messageErreur(e.type))
  })
  return () => {
    detruit = true
    clearTimeout(delai)
    peer.destroy()
  }
}
