import { expect, it } from 'vitest'
import { objectifDuJour } from './quotidien'
import { progressionVide } from './recompenses'
import { planifier } from './revisions'
import { suivreReponse } from './suivi'
import type { Joueur, Question, Reponse } from './types'

const joueur: Joueur = { id: 'lea', nom: 'Léa', avatar: '🦊', niveau: 2 }
const q: Question = { id: 'q', niveau: 2, theme: 'maths', valide: true, type: 'vf', reponse: true, question: '1 + 1 = 2 ?', explication: 'Oui.' }
const banque = [q]
const date = new Date(2026, 11, 22, 12)
const objectif = objectifDuJour('2026-12-22', 2, banque)!
const reponses: Reponse[] = Array.from({ length: objectif.cible }, (_, i) => ({ joueurId: 'lea', questionId: `q${i}`, theme: 'maths', correcte: true }))

it('avance le défi à chaque réponse et ne donne qu’une médaille', () => {
  let p = progressionVide()
  p = suivreReponse(p, reponses[0], joueur, 2, banque, date)
  expect(p.quotidien).toMatchObject({ avance: 1, termine: false, medailles: 0 })
  for (const r of [...reponses.slice(1), ...reponses]) p = suivreReponse(p, r, joueur, 2, banque, date)
  expect(p.quotidien).toMatchObject({ avance: objectif.cible, termine: true, medailles: 1 })
})

it('planifie les mêmes révisions que toute la partie d’un coup', () => {
  const mixtes = reponses.map((r, i) => ({ ...r, correcte: i % 2 === 0 }))
  const avant = [{ id: 'q0', etape: 1, jour: '2026-12-20' }, { id: 'q1', etape: 2, jour: '2026-12-30' }]
  let p = { ...progressionVide(), revisions: avant }
  for (const r of mixtes) p = { ...p, revisions: suivreReponse(p, r, joueur, 2, banque, date).revisions! }
  expect(p.revisions).toEqual(planifier(avant, mixtes, 'lea', '2026-12-22'))
})

it('une révision ou un défi reçu d’un autre niveau n’avance pas le défi du jour', () => {
  const erreur = { ...reponses[0], correcte: false }
  expect(suivreReponse(progressionVide(), erreur, joueur, 2, banque, date, false)).toMatchObject({ revisions: [{ id: 'q0' }] })
  expect(suivreReponse(progressionVide(), erreur, joueur, 2, banque, date, false).quotidien).toBeUndefined()
  expect(suivreReponse(progressionVide(), erreur, joueur, 4, banque, date).quotidien).toBeUndefined()
})
