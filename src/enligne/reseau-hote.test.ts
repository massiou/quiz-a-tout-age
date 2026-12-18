import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** Faux PeerJS : on pilote à la main les événements du serveur de rencontre. */
const pairs: FauxPeer[] = []
class FauxPeer {
  handlers = new Map<string, ((x?: unknown) => void)[]>()
  destroyed = false
  disconnected = false
  reconnexions = 0
  id: string
  constructor(id: string) {
    this.id = id
    pairs.push(this)
  }
  on(ev: string, f: (x?: unknown) => void) {
    this.handlers.set(ev, [...(this.handlers.get(ev) ?? []), f])
  }
  emit(ev: string, x?: unknown) {
    this.handlers.get(ev)?.forEach((f) => f(x))
  }
  reconnect() {
    this.disconnected = false
    this.reconnexions++
  }
  /** Comme PeerJS : une erreur après la première inscription coupe la liaison au serveur sans détruire le pair. */
  couper(type: string) {
    this.emit('error', { type })
    this.disconnected = true
    this.emit('disconnected')
  }
  destroy() {
    this.destroyed = true
  }
}
vi.mock('peerjs', () => ({ default: FauxPeer }))

const { ouvrirSalon, delaiReinscription } = await import('./reseau')

describe("partie ouverte puis hôte parti envoyer le lien (WhatsApp…)", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    pairs.length = 0
    vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: vi.fn(), removeEventListener: vi.fn() })
    vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('garde le même code et ne coupe pas les joueurs quand le serveur refuse encore la réinscription', async () => {
    const codes: string[] = []
    const erreurs: string[] = []
    const fermer = ouvrirSalon(() => null, { onPret: (c) => codes.push(c), onArrivee: () => {}, onErreur: (m) => erreurs.push(m) })
    await vi.waitFor(() => expect(pairs).toHaveLength(1))
    const p = pairs[0]
    p.emit('open')
    expect(codes).toHaveLength(1)

    // L'appli passe en arrière-plan : liaison perdue, puis le serveur garde l'ancienne inscription un moment.
    p.couper('network')
    await vi.advanceTimersByTimeAsync(1000)
    expect(p.reconnexions).toBe(1)
    p.couper('unavailable-id')
    await vi.advanceTimersByTimeAsync(2000)
    expect(p.reconnexions).toBe(2)
    p.emit('open')

    expect(pairs).toHaveLength(1)
    expect(p.destroyed).toBe(false)
    expect(codes).toEqual([codes[0], codes[0]])
    expect(erreurs).toEqual([])
    fermer()
    expect(p.destroyed).toBe(true)
  })

  it('prévient l’hôte seulement après une minute de coupure', async () => {
    const erreurs: string[] = []
    ouvrirSalon(() => null, { onPret: () => {}, onArrivee: () => {}, onErreur: (m) => erreurs.push(m) })
    await vi.waitFor(() => expect(pairs).toHaveLength(1))
    const p = pairs[0]
    p.emit('open')
    for (let i = 0; i < 9; i++) {
      p.couper('network')
      await vi.advanceTimersByTimeAsync(10000)
    }
    expect(erreurs.length).toBeGreaterThan(0)
  })

  it('espace les tentatives jusqu’à 10 secondes', () => {
    expect([0, 1, 2, 3, 4, 10].map(delaiReinscription)).toEqual([1000, 2000, 4000, 8000, 10000, 10000])
  })
})
