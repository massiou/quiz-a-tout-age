import { describe, expect, it } from 'vitest'
import { adresseCompteur } from './compteur'
import { urlComptage } from './stats'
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
    expect(Object.fromEntries(url.searchParams)).toEqual({ p: 'partie/solo', t: 'Partie solo', e: 'true', s: '390' })
  })
  it('la CSP autorise le compteur seulement s\u2019il est configuré', () => {
    expect(politiqueSecurite({ VITE_GOATCOUNTER: 'quiz' })).toContain("connect-src 'self' https://0.peerjs.com wss://0.peerjs.com https://quiz.goatcounter.com;")
    expect(politiqueSecurite({})).not.toContain('goatcounter')
  })
})
