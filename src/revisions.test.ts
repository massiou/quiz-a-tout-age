import { expect, it } from 'vitest'
import { aRevoir, planifier } from './revisions'
import { QUESTIONS } from './data'
import type { Reponse } from './types'

const q = QUESTIONS.find(q => q.niveau === 1 && q.valide)!
const erreur: Reponse = { joueurId: 'a', questionId: q.id, theme: q.theme, correcte: false }
const succes = { ...erreur, correcte: true }
const debut = planifier([], [erreur], 'a', '2026-03-28')

it('espace les réussites de 1, 3, 7 et 15 jours civils puis retire la question', () => {
  let suivi = debut
  for (const jour of ['2026-03-29', '2026-04-01', '2026-04-08', '2026-04-23']) {
    expect(suivi[0].jour).toBe(jour)
    suivi = planifier(suivi, [succes], 'a', jour)
  }
  expect(suivi).toEqual([])
})

it('isole les profils et ne compte pas les réussites en avance ou en double', () => {
  expect(planifier(undefined, [erreur], 'b', '2026-03-28')).toEqual([])
  expect(planifier(undefined, [succes], 'a', '2026-03-28')).toEqual([])
  expect(planifier(debut, [succes], 'a', '2026-03-28')).toEqual(debut)
  const suite = planifier(debut, [succes, succes], 'a', '2026-12-30')
  expect(suite).toEqual([{ id: q.id, jour: '2027-01-02', etape: 1 }])
  expect(planifier(suite, [erreur], 'a', '2026-12-31')).toEqual([{ id: q.id, jour: '2027-01-01', etape: 0 }])
})

it('respecte les échéances, le niveau et les modifications locales de la banque', () => {
  expect(aRevoir(debut, [q], 1, '2026-03-28')).toEqual([])
  expect(aRevoir(debut, [q], 1, '2026-04-18')).toEqual([q])
  expect(aRevoir(debut, [q], 2, '2026-04-18')).toEqual([])
  expect(aRevoir(debut, [], 1, '2026-04-18')).toEqual([])
  expect(aRevoir(debut, [{ ...q, valide: false }], 1, '2026-04-18')).toEqual([])
})
