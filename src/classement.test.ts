import { describe, expect, it } from 'vitest'
import { adresseClassement } from './compteur'
import { detailThemes, erreurPseudo, joursRestants, lireLigne, pointsClassement, scoreLisse } from './classement'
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
    expect(l).toEqual({ rang: 1, joueur: 'a', pseudo: 'Renard', avatar: '🦊', couleur: 'soleil', points: 42, total: null, parties: 5 })
    // Service à jour : nombre de questions, et rang vide pour un joueur de l'appareil pas encore classé.
    expect(lireLigne({ rang: null, joueur: 'a', pseudo: 'b', avatar: 'c', points: '9', total: '12', parties: 2 })).toMatchObject({ rang: null, points: 9, total: 12 })
    expect(lireLigne({ rang: 1, joueur: 'a', pseudo: 'b', avatar: 'c', points: 1, total: 'x', parties: 1 })).toBeNull()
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

describe('classement au taux de réussite', () => {
  it('ne laisse pas un petit nombre de questions passer devant un gros', () => {
    expect(scoreLisse(3, 3)).toBeLessThan(scoreLisse(92, 100))
    expect(scoreLisse(18, 20)).toBeLessThan(scoreLisse(88, 100))
    // Jouer plus avec un mauvais taux ne fait pas monter.
    expect(scoreLisse(150, 300)).toBeLessThan(scoreLisse(40, 50))
  })
  it('envoie le détail par thème, sans les thèmes vides', () => {
    expect(detailThemes({ maths: { bonnes: 3, total: 4 }, sport: { bonnes: 0, total: 0 }, nature: { bonnes: 1, total: 1 } })).toEqual([
      { theme: 'maths', bonnes: 3, total: 4 },
      { theme: 'nature', bonnes: 1, total: 1 },
    ])
  })
})
