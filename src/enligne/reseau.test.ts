import { describe, expect, it } from 'vitest'
import { messageLiaisonImpossible, relaisConfigure, relaisFixes } from './reseau'
import { politiqueSecurite } from '../../vite.config'

describe('relais TURN', () => {
  it('aucun relais sans variables', () => {
    expect(relaisFixes({})).toEqual([])
    expect(relaisConfigure({})).toBe(false)
    expect(relaisConfigure({ VITE_TURN_URLS: '', VITE_TURN_CREDENTIALS_URL: '' })).toBe(false)
  })

  it('lit les identifiants fixes', () => {
    const env = {
      VITE_TURN_URLS: 'turn:relais.exemple:80, turns:relais.exemple:443?transport=tcp',
      VITE_TURN_USERNAME: 'u',
      VITE_TURN_CREDENTIAL: 'p',
    }
    expect(relaisFixes(env)).toEqual([
      { urls: ['turn:relais.exemple:80', 'turns:relais.exemple:443?transport=tcp'], username: 'u', credential: 'p' },
    ])
    expect(relaisConfigure(env)).toBe(true)
  })

  it('ignore les adresses qui ne sont pas des relais', () => {
    expect(relaisFixes({ VITE_TURN_URLS: 'https://exemple.fr,javascript:alert(1)' })).toEqual([])
  })

  it('une adresse de service suffit', () => {
    expect(relaisConfigure({ VITE_TURN_CREDENTIALS_URL: 'https://app.metered.live/api/v1/turn/credentials?apiKey=x' })).toBe(true)
  })

  it('explique l\u2019échec de liaison selon la présence d\u2019un relais', () => {
    expect(messageLiaisonImpossible(false)).toMatch(/même wifi/)
    expect(messageLiaisonImpossible(true)).toMatch(/Réessaie/)
  })
})

describe('CSP et relais', () => {
  it('autorise le service d\u2019identifiants TURN', () => {
    const csp = politiqueSecurite({ VITE_TURN_CREDENTIALS_URL: 'https://quiz.metered.live/api/v1/turn/credentials?apiKey=x' })
    expect(csp).toContain("connect-src 'self' https://0.peerjs.com wss://0.peerjs.com https://quiz.metered.live;")
  })
  it('rien de plus sans service', () => {
    expect(politiqueSecurite({})).toContain("connect-src 'self' https://0.peerjs.com wss://0.peerjs.com;")
  })
})
