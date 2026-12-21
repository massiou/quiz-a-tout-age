import { afterEach, expect, it, vi } from 'vitest'
import { creerMiseAJour, surveillerVersion } from './miseAJour'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('attend le retour à l’accueil avant de recharger une seule fois', () => {
  const recharger = vi.fn()
  const maj = creerMiseAJour(recharger)
  maj.accueilDisponible(true)
  maj.accueilDisponible(false)
  maj.versionPrete()
  expect(recharger).not.toHaveBeenCalled()
  maj.accueilDisponible(true)
  maj.versionPrete()
  expect(recharger).toHaveBeenCalledTimes(1)
})

it('recharge immédiatement une version prête sur l’accueil', () => {
  const recharger = vi.fn()
  const maj = creerMiseAJour(recharger)
  maj.accueilDisponible(true)
  maj.versionPrete()
  expect(recharger).toHaveBeenCalledTimes(1)
})

it('vérifie à l’ouverture, après cinq minutes visibles et au retour du réseau ou du joueur', async () => {
  vi.useFakeTimers()
  const page = Object.assign(new EventTarget(), { hidden: false })
  const fenetre = Object.assign(new EventTarget(), { setInterval })
  const reseau = { onLine: true }
  vi.stubGlobal('document', page)
  vi.stubGlobal('window', fenetre)
  vi.stubGlobal('navigator', reseau)
  const update = vi.fn().mockRejectedValueOnce(new Error('réseau indisponible')).mockResolvedValue(undefined)
  surveillerVersion({ update } as unknown as ServiceWorkerRegistration)
  fenetre.dispatchEvent(new Event('pageshow'))
  await vi.advanceTimersByTimeAsync(299999)
  expect(update).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1)
  expect(update).toHaveBeenCalledTimes(2)
  page.hidden = true
  await vi.advanceTimersByTimeAsync(300000)
  expect(update).toHaveBeenCalledTimes(2)
  page.hidden = false
  page.dispatchEvent(new Event('visibilitychange'))
  expect(update).toHaveBeenCalledTimes(3)
  reseau.onLine = false
  await vi.advanceTimersByTimeAsync(300000)
  expect(update).toHaveBeenCalledTimes(3)
  reseau.onLine = true
  fenetre.dispatchEvent(new Event('online'))
  expect(update).toHaveBeenCalledTimes(4)
})
