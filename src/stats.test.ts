import { describe, expect, it, vi } from 'vitest'
import { adresseCompteur } from './compteur'
import { lireChiffres, lireNombre, periode, urlComptage } from './stats'
import { politiqueSecurite } from '../vite.config'

describe('statistiques', () => {
  it('rien sans code GoatCounter, ou avec un code bizarre', () => {
    expect(adresseCompteur(undefined)).toBeNull()
    expect(adresseCompteur('')).toBeNull()
    expect(adresseCompteur('evil.com/x')).toBeNull()
    expect(adresseCompteur(' Quiz-A-Tout-Age ')).toBe('https://quiz-a-tout-age.goatcounter.com')
  })
  it('envoie seulement la page, son titre et la largeur d\u2019écran', () => {
    const url = new URL(urlComptage('https://quiz.goatcounter.com', 'partie/solo', 'Partie solo', true, 390))
    expect(url.origin + url.pathname).toBe('https://quiz.goatcounter.com/count')
    expect(Object.fromEntries(url.searchParams)).toEqual({ p: 'partie/solo', t: 'Partie solo', e: 'true', ns: 'true', s: '390' })
  })
  it('la CSP autorise le compteur seulement s\u2019il est configuré', () => {
    expect(politiqueSecurite({ VITE_GOATCOUNTER: 'quiz' })).toContain("connect-src 'self' https://0.peerjs.com wss://0.peerjs.com https://quiz.goatcounter.com;")
    expect(politiqueSecurite({})).not.toContain('goatcounter')
  })
  it('lit les compteurs publics', () => {
    expect(lireNombre({ count_unique: '1\u202f234', count: '1\u202f234' })).toBe(1234)
    expect(lireNombre({ count: '0' })).toBe(0)
    expect(lireNombre(null)).toBe(0)
    expect(lireNombre({ count: 'abc' })).toBe(0)
  })
  it('additionne les parties et lit les visiteurs sur la page d\u2019accueil', async () => {
    const urls: string[] = []
    vi.stubGlobal('fetch', async (u: string) => {
      urls.push(u)
      if (u.includes('/counter/%2F.json?')) return new Response('{"count":"40"}')
      if (u.includes('/counter/partie/solo.json?')) return new Response('{"count":"7"}')
      if (u.includes('/counter/partie/survie.json?')) return new Response('{"count":"5"}')
      if (u.includes('/counter/partie/revision.json?')) return new Response('{"count":"2"}')
      if (u.includes('/counter/partie/famille.json?')) return new Response('{"count":"1\u202f003"}')
      return new Response('{"count":"0"}', { status: 404 })
    })
    expect(await lireChiffres('https://quiz.goatcounter.com')).toEqual({ visiteurs: 40, parties: 1017 })
    expect(urls).toHaveLength(8)
    vi.stubGlobal('fetch', async () => new Response('', { status: 403 }))
    expect(await lireChiffres('https://quiz.goatcounter.com')).toBeNull()
    vi.unstubAllGlobals()
  })
  it('rien sans compteur', async () => {
    expect(await lireChiffres(null)).toBeNull()
  })
  it('change de période toutes les 10 minutes pour contourner le cache, sans rien manquer', () => {
    const midi = Date.UTC(2026, 11, 18, 12, 0)
    expect(periode(midi)).toEqual({ start: '2026-10-06', end: '2026-12-19' })
    expect(periode(midi + 5 * 60_000)).toEqual(periode(midi))
    expect(periode(midi + 10 * 60_000).start).not.toBe(periode(midi).start)
    // Toujours avant le lancement, toujours après aujourd'hui.
    for (let m = 0; m < 1440; m += 10) {
      const p = periode(Date.UTC(2027, 0, 1) + m * 60_000)
      expect(p.start < '2026-12-18').toBe(true)
      expect(p.end).toBe('2027-01-02')
    }
  })
})
