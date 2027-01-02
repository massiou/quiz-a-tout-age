import { describe, expect, it, vi } from 'vitest'
import {
  AVATARS_A_GAGNER, BADGES, COULEURS, ETOILES_MAX, ajouterPartie, attribuerBadges, conditionRemplie, deblocages, depuisHistorique,
  etoilesCase, progressionVide, totalEtoiles,
} from './recompenses'
import { AVATARS } from './themes'
import type { PartieJouee } from './types'

const partie = (o: Partial<PartieJouee> = {}): PartieJouee => ({
  date: '2026-12-16T10:00:00.000Z',
  joueurId: 'a',
  mode: 'solo',
  niveau: 3,
  bonnes: 7,
  total: 10,
  parTheme: { maths: { bonnes: 4, total: 5 }, nature: { bonnes: 3, total: 5 } },
  ...o,
})

describe('progression', () => {
  it('cumule bonnes réponses, thèmes, cases de la carte et jours', () => {
    let p = ajouterPartie(progressionVide(), partie())
    p = ajouterPartie(p, partie({ date: '2026-12-16T18:00:00.000Z', niveau: 4 }))
    p = ajouterPartie(p, partie({ date: '2026-12-17T08:00:00.000Z' }))
    expect(p.parties).toBe(3)
    expect(p.bonnes).toBe(21)
    expect(p.parTheme.maths).toBe(12)
    expect(p.carte['maths|3']).toBe(8)
    expect(p.carte['maths|4']).toBe(4)
    expect(p.jours).toBe(2)
  })
  it('compte les jours à l’heure du joueur, pas à celle de Greenwich', () => {
    vi.stubEnv('TZ', 'Europe/Paris')
    // 0 h 30 puis 10 h à Paris, le même 2 janvier.
    const p = depuisHistorique([partie({ date: '2027-01-01T23:30:00.000Z' }), partie({ date: '2027-01-02T09:00:00.000Z' })])
    vi.unstubAllEnvs()
    expect(p.jours).toBe(1)
    expect(p.dernierJour).toBe('2027-01-02')
  })
  it('compte sans-fautes, victoires et diplômes de niveau', () => {
    let p = ajouterPartie(progressionVide(), partie({ bonnes: 10, total: 10, gagne: true }))
    p = ajouterPartie(p, partie({ bonnes: 3, total: 3 })) // trop courte pour un sans-faute
    expect(p.sansFaute).toBe(1)
    expect(p.victoires).toBe(1)
    expect(p.niveauxReussis).toEqual([3])
  })
  it('se reconstruit depuis l’historique dans l’ordre des dates', () => {
    const p = depuisHistorique([partie({ date: '2026-12-17T08:00:00.000Z' }), partie()])
    expect(p.jours).toBe(2)
    expect(p.dernierJour).toBe('2026-12-17')
  })
})

describe('carte et badges', () => {
  it('donne jusqu’à 3 étoiles par case', () => {
    expect([0, 2, 3, 9, 10, 25, 100].map(etoilesCase)).toEqual([0, 0, 1, 1, 2, 3, 3])
    expect(ETOILES_MAX).toBe(159) // 10 thèmes × 5 niveaux + NBA, Musique classique et Cuisine au niveau 5 seulement, 3 étoiles par case
    expect(totalEtoiles({ ...progressionVide(), carte: { 'maths|1': 30, 'nature|2': 4 } })).toBe(4)
  })
  it('a des identifiants uniques', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length)
  })
  it('attribue les badges une seule fois et les garde', () => {
    const p1 = ajouterPartie(progressionVide(), partie({ bonnes: 10, total: 10, gagne: true }))
    const r1 = attribuerBadges(p1, 'd1')
    const ids = r1.nouveaux.map((b) => b.id)
    expect(ids).toEqual(expect.arrayContaining(['premiere', 'sans-faute', 'victoire', 'niveau-3']))
    expect(ids).not.toContain('habitue')
    expect(attribuerBadges(r1.progression, 'd2').nouveaux).toEqual([])
    expect(r1.progression.badges.premiere).toBe('d1')
  })
  it('débloque avatars et couleurs entre deux états', () => {
    const avant = progressionVide()
    const { progression: apres } = attribuerBadges(ajouterPartie(avant, partie()), 'd')
    const d = deblocages(avant, apres)
    expect(d.avatars).toContain('🐢')
    expect(conditionRemplie({ badge: 'premiere' }, apres)).toBe(true)
  })
  it('ne propose pas à débloquer un avatar déjà libre, et toutes les conditions visent un badge existant', () => {
    const ids = new Set(BADGES.map((b) => b.id))
    for (const a of AVATARS_A_GAGNER) {
      expect(AVATARS).not.toContain(a.avatar)
      if ('badge' in a.condition) expect(ids.has(a.condition.badge)).toBe(true)
    }
    expect(new Set(AVATARS_A_GAGNER.map((a) => a.avatar)).size).toBe(AVATARS_A_GAGNER.length)
    expect(COULEURS.filter((c) => !c.condition).length).toBeGreaterThan(0)
  })
})
