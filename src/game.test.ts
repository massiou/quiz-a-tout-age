import { describe, expect, it } from 'vitest'
import { construirePartie, dureeChrono, preparerTour, scores, tirerQuestion } from './game'
import { QUESTIONS } from './data'
import { THEMES } from './themes'
import type { Joueur, Reglages } from './types'

const tousThemes = THEMES.map((t) => t.id)
const joueurs: Joueur[] = [
  { id: 'a', nom: 'Léa', avatar: '🦊', niveau: 1 },
  { id: 'b', nom: 'Papa', avatar: '🐼', niveau: 5 },
  { id: 'c', nom: 'Tom', avatar: '🐸', niveau: 3 },
]
const famille: Reglages = { mode: 'famille', manches: 10, themes: tousThemes, chrono: true }

describe('banque de questions', () => {
  it('a des identifiants uniques et des réponses valides', () => {
    const ids = new Set(QUESTIONS.map((q) => q.id))
    expect(ids.size).toBe(QUESTIONS.length)
    for (const q of QUESTIONS) {
      if (q.type === 'qcm') {
        expect(q.choix.length).toBeGreaterThanOrEqual(3)
        expect(q.reponse).toBeGreaterThanOrEqual(0)
        expect(q.reponse).toBeLessThan(q.choix.length)
        expect(new Set(q.choix).size).toBe(q.choix.length)
      } else expect(typeof q.reponse).toBe('boolean')
      expect(q.explication.length).toBeGreaterThan(0)
    }
  })
  it('couvre chaque thème à chaque niveau', () => {
    for (const t of tousThemes) for (const n of [1, 2, 3, 4, 5]) {
      expect(QUESTIONS.some((q) => q.theme === t && q.niveau === n)).toBe(true)
    }
  })
})

describe('partie en famille', () => {
  const partie = construirePartie(QUESTIONS, joueurs, famille)

  it('donne à chaque joueur une question de son niveau, dans le thème de la manche', () => {
    expect(partie).toHaveLength(10)
    for (const m of partie) {
      expect(m.tours.map((t) => t.joueurId)).toEqual(['a', 'b', 'c'])
      for (const t of m.tours) {
        const j = joueurs.find((x) => x.id === t.joueurId)!
        expect(t.question.niveau).toBe(j.niveau)
        expect(t.question.theme).toBe(m.theme)
      }
    }
  })
  it('ne repose jamais la même question', () => {
    const ids = partie.flatMap((m) => m.tours.map((t) => t.question.id))
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('fait tourner les thèmes avant d’en répéter un', () => {
    expect(new Set(partie.slice(0, 6).map((m) => m.theme)).size).toBe(6)
  })
  it('se rabat sur un autre thème quand un thème est épuisé', () => {
    const p = construirePartie(QUESTIONS, [joueurs[0]], { ...famille, manches: 15, themes: ['maths', 'nature'] })
    const ids = p.flatMap((m) => m.tours.map((t) => t.question.id))
    expect(ids).toHaveLength(15)
    expect(new Set(ids).size).toBe(10) // 5 + 5 questions disponibles, puis répétitions
  })
})

describe('règles', () => {
  it('pas de chrono aux niveaux 1 et 2', () => {
    expect(dureeChrono(1, true)).toBeNull()
    expect(dureeChrono(2, true)).toBeNull()
    expect(dureeChrono(3, true)).toBe(20)
    expect(dureeChrono(5, false)).toBeNull()
  })
  it('mélange les choix sans perdre la bonne réponse', () => {
    const q = QUESTIONS.find((x) => x.type === 'qcm')!
    if (q.type !== 'qcm') throw new Error()
    for (let i = 0; i < 20; i++) {
      const t = preparerTour('a', q)
      expect(t.choix[t.bonne]).toBe(q.choix[q.reponse])
    }
  })
  it('traite Vrai/Faux', () => {
    const q = QUESTIONS.find((x) => x.type === 'vf' && x.reponse === false)!
    expect(preparerTour('a', q).bonne).toBe(1)
  })
  it('compte 1 point par bonne réponse, quel que soit le niveau', () => {
    const s = scores(joueurs, [
      { joueurId: 'a', questionId: 'x', theme: 'maths', correcte: true },
      { joueurId: 'b', questionId: 'y', theme: 'maths', correcte: false },
      { joueurId: 'a', questionId: 'z', theme: 'nature', correcte: true },
    ])
    expect(s[0].joueur.id).toBe('a')
    expect(s[0].points).toBe(2)
    expect(s[0].parTheme.maths).toEqual({ bonnes: 1, total: 1 })
  })
  it('renvoie null si aucune question ne correspond', () => {
    expect(tirerQuestion([], 1, 'maths', ['maths'], new Set())).toBeNull()
  })
})
