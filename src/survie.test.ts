import { expect, it } from 'vitest'
import { progressionVide, type Progression } from './recompenses'
import { bilanSurvie, detailSurvie, enregistrerSurvie, resultatSurvie, tourSurvie } from './survie'
import type { Joueur, Question, Reponse } from './types'

const joueur: Joueur = { id: 'alice', nom: 'Alice', avatar: '🐯', niveau: 2 }
const juste: Reponse = { joueurId: joueur.id, questionId: 'q1', theme: 'maths', correcte: true }
const erreur = { ...juste, correcte: false }
const bonnes = (n: number): Reponse[] => Array(n).fill(juste)
const fin = [erreur, erreur, erreur]
const date = new Date(2026, 11, 22)
/** Joue les réponses une par une, comme l'écran de survie. */
function jouer(debut: Progression, reponses: Reponse[]) {
  let progression = debut
  reponses.forEach((_, i) => { progression = enregistrerSurvie(progression, joueur, reponses.slice(0, i + 1), date) })
  return { progression, ...resultatSurvie(debut, progression) }
}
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
  const premier = jouer(progressionVide(), [...bonnes(10), ...fin])
  expect(premier.recordBattu).toBe(true)
  expect(premier.gains.badges.map(b => b.id)).toEqual(['survie-dix', 'survie-debut'])
  expect(premier.progression.revisions).toHaveLength(1)
  const second = jouer(premier.progression, fin)
  expect(second.recordBattu).toBe(false)
  expect(second.progression.survie).toEqual({ parties: 2, record: 10 })
  expect(second.progression.parties).toBe(0)
  expect(second.gains.badges).toEqual([])
  const dernier = jouer(second.progression, [...bonnes(20), ...fin])
  expect(dernier.gains.badges.map(b => b.id)).toEqual(['survie-vingt'])
})

it('garde le record, ses badges et les révisions d’une partie quittée, sans la compter comme terminée', () => {
  const { progression } = jouer(progressionVide(), [erreur, ...bonnes(12)])
  expect(progression.survie).toEqual({ parties: 0, record: 12 })
  expect(Object.keys(progression.badges)).toEqual(['survie-dix'])
  expect(progression.revisions).toHaveLength(1)
  expect(jouer(progression, bonnes(3)).progression.survie).toEqual({ parties: 0, record: 12 })
})

it('détaille les résultats par thème et par niveau réel des questions', () => {
  const banque: Question[] = [q, { ...q, id: 'q3', niveau: 3 }]
  expect(detailSurvie([juste, erreur, { ...juste, questionId: 'q3' }, { ...juste, questionId: 'disparue', theme: 'nature' }], banque, 2)).toEqual([
    { theme: 'maths', niveau: 2, bonnes: 1, total: 2 },
    { theme: 'maths', niveau: 3, bonnes: 1, total: 1 },
    { theme: 'nature', niveau: 2, bonnes: 1, total: 1 },
  ])
})
