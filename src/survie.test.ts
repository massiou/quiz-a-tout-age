import { expect, it } from 'vitest'
import { progressionVide } from './recompenses'
import { bilanSurvie, terminerSurvie, tourSurvie } from './survie'
import type { Joueur, Question, Reponse } from './types'

const joueur: Joueur = { id: 'alice', nom: 'Alice', avatar: '🐯', niveau: 2 }
const juste: Reponse = { joueurId: joueur.id, questionId: 'q1', theme: 'maths', correcte: true }
const erreur = { ...juste, correcte: false }
const bonnes = (n: number): Reponse[] => Array(n).fill(juste)
const fin = [erreur, erreur, erreur]
const q: Question = { id: 'q1', niveau: 2, theme: 'maths', valide: true, type: 'vf', reponse: true, question: '1 + 1 = 2 ?', explication: 'Oui.' }

it('retire exactement une vie par erreur et arrête le tirage à zéro', () => {
  expect(bilanSurvie(2, [])).toEqual({ vies: 3, score: 0, niveau: 2 })
  expect(bilanSurvie(2, [erreur, juste, erreur])).toEqual({ vies: 1, score: 1, niveau: 2 })
  expect(tourSurvie([q], joueur, fin)).toBeNull()
})

it('augmente la difficulté toutes les cinq réussites sans changer le profil', () => {
  const banque: Question[] = [q, { ...q, id: 'q2', niveau: 3 }]
  expect(tourSurvie(banque, joueur, bonnes(4))?.question.niveau).toBe(2)
  expect(tourSurvie(banque, joueur, [...bonnes(5), erreur])?.question.niveau).toBe(3)
  expect(bilanSurvie(2, bonnes(40)).niveau).toBe(5)
  expect(joueur.niveau).toBe(2)
})

it('respecte les thèmes réservés et les masquages quand le joueur monte de niveau', () => {
  const nba: Question = { ...q, id: 'nba1', niveau: 5, theme: 'nba' }
  expect(tourSurvie([q, nba], joueur, bonnes(15))?.question).toBe(q)
  expect(tourSurvie([nba], { ...joueur, niveau: 5 }, [])?.question).toBe(nba)
  expect(tourSurvie([{ ...q, valide: false }], joueur, [])).toBeNull()
})

it('varie les thèmes et épuise les questions disponibles avant de répéter', () => {
  const autre: Question = { ...q, id: 'q2', theme: 'nature' }
  const banque = [q, autre, { ...q, id: 'q3' }]
  expect(tourSurvie(banque, joueur, [juste])?.question).toBe(autre)
  expect(tourSurvie(banque, joueur, [juste, { ...juste, questionId: 'q2', theme: 'nature' }])?.question.id).toBe('q3')
})

it('conserve le record et les badges sans affecter les statistiques classiques', () => {
  const date = new Date(2026, 11, 22)
  const premier = terminerSurvie(progressionVide(), joueur, [...bonnes(10), ...fin], date)
  expect(premier.recordBattu).toBe(true)
  expect(premier.gains.badges.map(b => b.id)).toEqual(['survie-debut', 'survie-dix'])
  expect(premier.progression.revisions).toHaveLength(1)
  const second = terminerSurvie(premier.progression, joueur, fin, date)
  expect(second.recordBattu).toBe(false)
  expect(second.progression.survie).toEqual({ parties: 2, record: 10 })
  expect(second.progression.parties).toBe(0)
  expect(second.gains.badges).toEqual([])
  const dernier = terminerSurvie(second.progression, joueur, [...bonnes(20), ...fin], date)
  expect(dernier.gains.badges.map(b => b.id)).toEqual(['survie-vingt'])
})
