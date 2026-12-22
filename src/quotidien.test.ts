import { expect, it } from 'vitest'
import { QUESTIONS } from './data'
import { avancerDefi, bilanDuJour, jourLocal, objectifDuJour } from './quotidien'
import { attribuerBadges, progressionVide } from './recompenses'
import type { PartieJouee } from './types'

const date = new Date(2026, 11, 21, 12).toISOString()
const jour = jourLocal(new Date(date))
const obj = objectifDuJour(jour, 3, QUESTIONS)!
const partie: PartieJouee = {
  joueurId: 'a', mode: 'famille', niveau: 3, date, bonnes: 1, total: 2,
  parTheme: { [obj.theme.id]: { bonnes: 1, total: 2 } },
}

it('change de thème et de consigne à minuit local, même le week-end du changement d’heure', () => {
  const avant = jourLocal(new Date(2026, 2, 28, 23, 59, 59))
  const apres = jourLocal(new Date(2026, 2, 29))
  expect([avant, apres]).toEqual(['2026-03-28', '2026-03-29'])
  const a = objectifDuJour(avant, 1, QUESTIONS)!
  const b = objectifDuJour(apres, 1, QUESTIONS)!
  expect(a.theme.id).not.toBe(b.theme.id)
  expect(a.participation).not.toBe(b.participation)
  expect(a.cible).toBeLessThan(objectifDuJour(avant, 5, QUESTIONS)!.cible)
})

it('respecte la banque locale et les niveaux réservés', () => {
  const nba = QUESTIONS.filter(q => q.theme === 'nba')
  expect(objectifDuJour(jour, 1, nba)).toBeNull()
  expect(objectifDuJour(jour, 5, nba)?.theme.id).toBe('nba')
  expect(avancerDefi(undefined, partie, 2, QUESTIONS)).toBeUndefined()
  expect(avancerDefi(undefined, { ...partie, parTheme: {} }, 3, QUESTIONS)).toBeUndefined()
})

it('cumule les parties et crédite une seule médaille même après un changement de niveau', () => {
  let bilan = avancerDefi(undefined, partie, 3, QUESTIONS)!
  expect(bilan.avance).toBe(obj.participation ? 2 : 1)
  for (let i = 0; i < 10; i++) bilan = avancerDefi(bilan, partie, 3, QUESTIONS)!
  expect(bilan).toMatchObject({ avance: obj.cible, termine: true, medailles: 1 })
  expect(bilanDuJour(objectifDuJour(jour, 4, QUESTIONS)!, bilan)).toEqual(bilan)
  const p = attribuerBadges({ ...progressionVide(), quotidien: bilan }, date)
  expect(p.progression.badges.quotidien).toBe(date)
  expect(bilanDuJour(objectifDuJour('2027-01-03', 3, QUESTIONS)!, bilan))
    .toMatchObject({ avance: 0, termine: false, medailles: 1 })
})

it('ne compte les erreurs que pour les objectifs de participation', () => {
  for (const n of [21, 22]) {
    const instant = new Date(2026, 11, n, 12)
    const cible = objectifDuJour(jourLocal(instant), 3, QUESTIONS)!
    const resultat = avancerDefi(undefined, {
      ...partie, date: instant.toISOString(), bonnes: 0,
      parTheme: { [cible.theme.id]: { bonnes: 0, total: 2 } },
    }, 3, QUESTIONS)
    expect(resultat?.avance).toBe(cible.participation ? 2 : 0)
  }
})

it('donne les deux consignes à chaque thème au fil des semaines', () => {
  for (const niveau of [1, 5] as const) {
    const vues = new Map<string, Set<boolean>>()
    for (let i = 0; i < 30; i++) {
      const o = objectifDuJour(new Date(Date.UTC(2026, 11, 22 + i)).toISOString().slice(0, 10), niveau, QUESTIONS)!
      vues.set(o.theme.id, (vues.get(o.theme.id) ?? new Set()).add(o.participation))
    }
    expect([...vues.values()].every(v => v.size === 2)).toBe(true)
  }
})
