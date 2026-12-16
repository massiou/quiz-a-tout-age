import { describe, expect, it } from 'vitest'
import { ajouterScore, classementDefi, decoderDefi, encoderDefi, lienDefi, toursDuDefi, type Defi } from './defi'
import { QUESTIONS } from './data'

const ids = QUESTIONS.filter((q) => q.niveau === 3).slice(0, 10).map((q) => q.id)
const defi: Defi = { v: 1, niveau: 3, ids, chrono: true, bonus: false, scores: [{ nom: 'Léa', avatar: '🦊', points: 7, total: 10 }] }

describe('défi par lien', () => {
  it('passe dans une adresse et revient à l’identique, accents et émojis compris', () => {
    const code = encoderDefi(defi)
    expect(code).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{22}$/)
    expect(decoderDefi(code)).toEqual(defi)
    const lien = lienDefi(defi, 'https://exemple.fr/quiz/')
    expect(lien.startsWith('https://exemple.fr/quiz/#defi=')).toBe(true)
    expect(lien.length).toBeLessThan(600)
  })

  it('retire les scores d’un lien modifié à la main, mais garde les questions', () => {
    const [contenu] = encoderDefi(defi).split('.')
    const triche = encoderDefi({ ...defi, scores: [{ nom: 'Léa', avatar: '🦊', points: 10, total: 10 }] }).split('.')[0]
    const sig = encoderDefi(defi).split('.')[1]
    for (const code of [`${triche}.${sig}`, triche, `${contenu}.${'A'.repeat(22)}`]) {
      const d = decoderDefi(code)!
      expect(d.ids).toEqual(ids)
      expect(d.scores).toEqual([])
      expect(d.scoresRetires).toBe(true)
    }
  })

  it('refuse les scores impossibles et nettoie les pseudos', () => {
    const d = decoderDefi(encoderDefi({ ...defi, scores: [
      { nom: 'Tom', avatar: '🐸', points: 99, total: 10 },
      { nom: 'connard', avatar: '<b>', points: 3, total: 10 },
    ] }))!
    expect(d.scores).toEqual([{ nom: 'Joueur mystère', avatar: '🙂', points: 3, total: 10 }])
  })

  it('refuse un code abîmé ou inventé', () => {
    expect(decoderDefi('nimporte quoi')).toBeNull()
    expect(decoderDefi(encoderDefi({ ...defi, niveau: 9 as never }))).toBeNull()
    expect(decoderDefi(encoderDefi({ ...defi, ids: [] }))).toBeNull()
    expect(decoderDefi(btoa('{"v":1}'))).toBeNull()
    expect(decoderDefi('a.b.c')).toBeNull()
    expect(decoderDefi('A'.repeat(5000))).toBeNull()
  })

  it('retrouve les mêmes questions dans le même ordre', () => {
    const manches = toursDuDefi(defi, QUESTIONS, { id: 'x', nom: 'Tom', avatar: '🐸', niveau: 1 })
    expect(manches.map((m) => m.tours[0].question.id)).toEqual(ids)
    expect(manches.every((m) => m.tours[0].joueurId === 'x')).toBe(true)
    // Une question qui n'existe plus est simplement sautée.
    expect(toursDuDefi({ ...defi, ids: ['inconnue', ids[0]] }, QUESTIONS, { id: 'x', nom: 'Tom', avatar: '🐸', niveau: 1 })).toHaveLength(1)
  })

  it('ajoute les scores, en remplaçant celui d’un joueur qui rejoue', () => {
    let d = ajouterScore(defi, { nom: 'Tom', avatar: '🐸', points: 8, total: 10 })
    d = ajouterScore(d, { nom: 'léa ', avatar: '🦊', points: 9, total: 10 })
    expect(d.scores.map((s) => s.nom)).toEqual(['Tom', 'léa '])
    expect(classementDefi(d.scores).map((s) => s.points)).toEqual([9, 8])
  })
})
