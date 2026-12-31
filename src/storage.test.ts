import { beforeEach, describe, expect, it } from 'vitest'
import { chargerProgression, sauverProgression, chargerMemoires, chargerReglages, effacerHistorique, MAX_QUESTIONS_VUES, REGLAGES_PAR_DEFAUT, retenirQuestions, sauverReglages, chargerGroupes, retenirGroupe } from './storage'
import { changerSon, sonActif } from './effets'

// Petit stockage en mémoire pour les tests (Node n'a pas de localStorage).
class Memoire {
  private d = new Map<string, string>()
  getItem(k: string) { return this.d.get(k) ?? null }
  setItem(k: string, v: string) { this.d.set(k, String(v)) }
  removeItem(k: string) { this.d.delete(k) }
  clear() { this.d.clear() }
}

beforeEach(() => {
  Object.assign(globalThis, { localStorage: new Memoire() })
})

describe('réglages gardés', () => {
  it('donne les réglages par défaut la première fois', () => {
    expect(chargerReglages()).toEqual(REGLAGES_PAR_DEFAUT)
  })

  it('retrouve les réglages choisis la dernière fois', () => {
    sauverReglages({ mode: 'famille', manches: 15, themes: ['maths', 'nature'], chrono: false, lectureAuto: false, bonusRapidite: true })
    expect(chargerReglages()).toEqual({ manches: 15, themes: ['maths', 'nature'], chrono: false, lectureAuto: false, bonusRapidite: true })
  })

  it('garde le nombre de manches de la famille quand on règle une partie solo', () => {
    sauverReglages({ mode: 'famille', manches: 5, themes: ['maths'], chrono: true, lectureAuto: true, bonusRapidite: false })
    sauverReglages({ mode: 'solo', manches: 10, themes: ['sciences'], chrono: true, lectureAuto: true, bonusRapidite: false })
    expect(chargerReglages()).toMatchObject({ manches: 5, themes: ['sciences'] })
  })

  it('remplace les valeurs abîmées par celles par défaut', () => {
    localStorage.setItem('quiz.reglages', JSON.stringify({ manches: 999, themes: ['piratage', 'maths', 'maths'], chrono: 'oui' }))
    expect(chargerReglages()).toEqual({ ...REGLAGES_PAR_DEFAUT, themes: ['maths'] })
    localStorage.setItem('quiz.reglages', '{pas du json')
    expect(chargerReglages()).toEqual(REGLAGES_PAR_DEFAUT)
    localStorage.setItem('quiz.reglages', JSON.stringify({ themes: [] }))
    expect(chargerReglages().themes).toEqual(REGLAGES_PAR_DEFAUT.themes)
  })

  it("coche le nouveau thème Actualité pour qui jouait avec tous les thèmes, pas pour les autres", () => {
    const anciens = ['maths', 'francais', 'histoire-geo', 'sciences', 'nature', 'divertissement']
    localStorage.setItem('quiz.reglages', JSON.stringify({ manches: 10, themes: anciens }))
    expect(chargerReglages().themes).toEqual([...anciens, 'sport', 'jeux-video', 'mythologie', 'nba', 'musique-classique', 'cuisine', 'actualite'])
    localStorage.setItem('quiz.reglages', JSON.stringify({ manches: 10, themes: ['maths', 'nature'] }))
    expect(chargerReglages().themes).toEqual(['maths', 'nature'])
    // Une fois le thème connu, le décocher est respecté.
    sauverReglages({ mode: 'famille', manches: 10, themes: anciens as never, chrono: true, lectureAuto: true, bonusRapidite: false })
    expect(chargerReglages().themes).toEqual(anciens)
  })

  it('coche Sport, Jeux vidéo et Mythologie pour qui jouait avec tous les thèmes d’avant', () => {
    const avant = ['maths', 'francais', 'histoire-geo', 'sciences', 'nature', 'divertissement', 'actualite']
    localStorage.setItem('quiz.reglages', JSON.stringify({ manches: 10, themes: avant, themesConnus: avant }))
    expect(chargerReglages().themes).toEqual([...avant, 'sport', 'jeux-video', 'mythologie', 'nba', 'musique-classique', 'cuisine'])
    localStorage.setItem('quiz.reglages', JSON.stringify({ manches: 10, themes: ['maths'], themesConnus: avant }))
    expect(chargerReglages().themes).toEqual(['maths'])
  })

  it('coche NBA pour qui jouait avec tous les thèmes d’avant, pas pour les autres', () => {
    const avant = ['maths', 'francais', 'histoire-geo', 'sciences', 'nature', 'divertissement', 'sport', 'jeux-video', 'mythologie', 'actualite']
    localStorage.setItem('quiz.reglages', JSON.stringify({ manches: 10, themes: avant, themesConnus: avant }))
    expect(chargerReglages().themes).toEqual([...avant, 'nba', 'musique-classique', 'cuisine'])
    localStorage.setItem('quiz.reglages', JSON.stringify({ manches: 10, themes: ['sport'], themesConnus: avant }))
    expect(chargerReglages().themes).toEqual(['sport'])
  })

  it('coche Musique classique pour qui jouait avec tous les thèmes d’avant, pas pour les autres', () => {
    const avant = ['maths', 'francais', 'histoire-geo', 'sciences', 'nature', 'divertissement', 'sport', 'jeux-video', 'mythologie', 'nba', 'actualite']
    localStorage.setItem('quiz.reglages', JSON.stringify({ manches: 10, themes: avant, themesConnus: avant }))
    expect(chargerReglages().themes).toEqual([...avant, 'musique-classique', 'cuisine'])
    localStorage.setItem('quiz.reglages', JSON.stringify({ manches: 10, themes: ['nba'], themesConnus: avant }))
    expect(chargerReglages().themes).toEqual(['nba'])
  })

  it('coche Cuisine pour qui jouait avec tous les thèmes d’avant, pas pour les autres', () => {
    const avant = ['maths', 'francais', 'histoire-geo', 'sciences', 'nature', 'divertissement', 'sport', 'jeux-video', 'mythologie', 'nba', 'musique-classique', 'actualite']
    localStorage.setItem('quiz.reglages', JSON.stringify({ manches: 10, themes: avant, themesConnus: avant }))
    expect(chargerReglages().themes).toEqual([...avant, 'cuisine'])
    localStorage.setItem('quiz.reglages', JSON.stringify({ manches: 10, themes: ['maths'], themesConnus: avant }))
    expect(chargerReglages().themes).toEqual(['maths'])
  })
})

describe('sons', () => {
  it('sont actifs par défaut et le choix de les couper est gardé', () => {
    expect(sonActif()).toBe(true)
    changerSon(false)
    expect(sonActif()).toBe(false)
    changerSon(true)
    expect(sonActif()).toBe(true)
  })
})

describe('questions déjà posées', () => {
  it('retient les questions de chaque joueur, la plus récente en dernier', () => {
    retenirQuestions({ a: ['q1', 'q2'], b: ['q3'] })
    retenirQuestions({ a: ['q3', 'q1'] })
    const m = chargerMemoires(['a', 'b', 'z'])
    expect([...m.a.keys()]).toEqual(['q2', 'q3', 'q1'])
    expect([...m.b.keys()]).toEqual(['q3'])
    expect(m.z.size).toBe(0)
  })
  it('oublie les plus anciennes au-delà de la limite', () => {
    retenirQuestions({ a: Array.from({ length: MAX_QUESTIONS_VUES + 5 }, (_, i) => `q${i}`) })
    const m = chargerMemoires(['a']).a
    expect(m.size).toBe(MAX_QUESTIONS_VUES)
    expect(m.has('q0')).toBe(false)
  })
  it('est effacée avec l\'historique du joueur', () => {
    retenirQuestions({ a: ['q1'], b: ['q2'] })
    effacerHistorique('a')
    expect(chargerMemoires(['a']).a.size).toBe(0)
    expect(chargerMemoires(['b']).b.size).toBe(1)
  })
})

it('conserve le défi dans la progression locale de son seul joueur', () => {
  const p = chargerProgression('a')
  p.quotidien = { jour: '2026-12-21', theme: 'maths', niveau: 2, avance: 1, medailles: 3, termine: false }
  sauverProgression('a', p)
  expect(chargerProgression('a').quotidien).toEqual(p.quotidien)
  expect(chargerProgression('b').quotidien).toBeUndefined()
})

it('efface les révisions avec l’historique sans perdre les badges', () => {
  const p = chargerProgression('a')
  p.revisions = [{ id: 'm1', etape: 0, jour: '2027-01-02' }]
  p.badges.premiere = '2027-01-01'
  sauverProgression('a', p)
  effacerHistorique('a')
  expect(chargerProgression('a')).toMatchObject({ revisions: [], badges: p.badges })
})

it('retient le dernier groupe de chaque mode et oublie les joueurs supprimés', () => {
  localStorage.clear()
  const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ id, nom: id, avatar: '🦊', niveau: 2 as const }))
  expect(chargerGroupes([a])).toEqual({ famille: [], solo: [], dernier: 'famille' })
  retenirGroupe([a, b, c], 'famille', ['a', 'b', 'c'])
  retenirGroupe([a, b, c], 'solo', ['b'])
  expect(chargerGroupes([a, b, c])).toEqual({ famille: ['a', 'b', 'c'], solo: ['b'], dernier: 'solo' })
  expect(chargerGroupes([a, c])).toEqual({ famille: ['a', 'c'], solo: [], dernier: 'solo' })
  expect(chargerGroupes([a])).toEqual({ famille: [], solo: [], dernier: 'solo' })
  localStorage.setItem('quiz.groupes', '{"famille":"x","solo":3}')
  expect(chargerGroupes([a])).toEqual({ famille: [], solo: [], dernier: 'famille' })
})
