import { describe, expect, it } from 'vitest'
import { adresseClassement } from './compteur'
import { erreurPseudo, joursRestants, lireLigne, pointsClassement } from './classement'
import { politiqueSecurite } from '../vite.config'

describe('classement', () => {
  it('ne garde que l’origine https du service', () => {
    expect(adresseClassement(undefined)).toBeNull()
    expect(adresseClassement('http://abc.supabase.co')).toBeNull()
    expect(adresseClassement('https://user:mdp@abc.supabase.co')).toBeNull()
    expect(adresseClassement(' https://abc.supabase.co/rest/v1 ')).toBe('https://abc.supabase.co')
  })

  it('ouvre la CSP au service seulement s’il est configuré avec sa clé', () => {
    expect(politiqueSecurite({ VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_CLE: 'cle' })).toContain(
      "connect-src 'self' https://0.peerjs.com wss://0.peerjs.com https://abc.supabase.co;",
    )
    expect(politiqueSecurite({ VITE_SUPABASE_URL: 'https://abc.supabase.co' })).not.toContain('supabase')
  })

  it('refuse les pseudos trop courts ou grossiers', () => {
    expect(erreurPseudo(' a ')).not.toBeNull()
    expect(erreurPseudo('c0nn4rd')).not.toBeNull()
    expect(erreurPseudo('Renard Futé')).toBeNull()
  })

  it('n’envoie que des parties plausibles', () => {
    expect(pointsClassement(7, 10)).toEqual({ bonnes: 7, total: 10 })
    expect(pointsClassement(11, 10)).toBeNull()
    expect(pointsClassement(3, 0)).toBeNull()
    expect(pointsClassement(3, 20)).toBeNull()
    expect(pointsClassement(2.5, 10)).toBeNull()
  })

  it('lit les lignes du service et rejette celles mal formées', () => {
    const l = lireLigne({ rang: 1, joueur: 'a', pseudo: 'Renard\u202e', avatar: '🦊', couleur: 'soleil', points: '42', parties: 5 })
    expect(l).toEqual({ rang: 1, joueur: 'a', pseudo: 'Renard', avatar: '🦊', couleur: 'soleil', points: 42, parties: 5 })
    expect(lireLigne({ rang: 'x', joueur: 'a', pseudo: 'b', avatar: 'c', points: 1, parties: 1 })).toBeNull()
    expect(lireLigne(null)).toBeNull()
  })

  it('compte les jours jusqu’au lundi suivant, heure de Paris', () => {
    expect(joursRestants(new Date('2026-12-21T10:00:00Z'))).toBe(7) // lundi
    expect(joursRestants(new Date('2026-12-20T23:30:00Z'))).toBe(7) // dimanche 23 h 30 UTC = lundi 0 h 30 à Paris
    expect(joursRestants(new Date('2026-12-20T10:00:00Z'))).toBe(1) // dimanche
  })
})

describe('inscription automatique', () => {
  it('prend le nom du joueur, ou un remplaçant s’il est trop court ou grossier', async () => {
    const { pseudoAuto } = await import('./classement')
    expect(pseudoAuto(' Léa ')).toBe('Léa')
    expect(pseudoAuto('A')).toBe('Joueur mystère')
    expect(pseudoAuto('c0nn4rd')).toBe('Joueur mystère')
  })
})

describe('16 ans et plus', () => {
  it('se fie à l’âge, ou au niveau 5 si l’âge manque', async () => {
    const { ageAutorise } = await import('./classement')
    expect(ageAutorise({ age: 16, niveau: 3 })).toBe(true)
    expect(ageAutorise({ age: 15, niveau: 5 })).toBe(false)
    expect(ageAutorise({ niveau: 5 })).toBe(true)
    expect(ageAutorise({ niveau: 4 })).toBe(false)
  })
})
