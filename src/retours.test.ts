import { expect, it } from 'vitest'
import { decoderDefiCourt, encoderDefiCourt, type Defi } from './defi'
import { numeroDefi, trierRetours } from './retours'
import { QUESTIONS } from './data'

const jeton = 'AAAAAAAAAAAAAAAAAAAAAAAA'
const id = numeroDefi(jeton)
const envoye = { jeton, id, avatar: '🦊', points: 7, total: 10, date: new Date().toISOString(), vu: 4 }

it('le numéro du défi voyage dans le lien court', () => {
  expect(id).toMatch(/^[A-Za-z0-9_-]{12}$/)
  const defi: Defi = { v: 1, niveau: 3, ids: [QUESTIONS[0].id, QUESTIONS[1].id], chrono: false, bonus: true, scores: [{ nom: 'Léa', avatar: '🦊', points: 1, total: 2 }], id }
  const d = decoderDefiCourt(encoderDefiCourt(defi)!)!
  expect(d).toMatchObject({ id, niveau: 3, chrono: false, bonus: true, scores: defi.scores })
  expect(d.ids).toHaveLength(2)
})

it('ne garde que les résultats nouveaux, bien formés et de mes défis', () => {
  const ligne = { id: 5, defi: id, avatar: '🐸', points: 8, total: 10 }
  expect(trierRetours([ligne, { ...ligne, id: 4 }, { ...ligne, defi: 'x' }, { ...ligne, points: '8' }, null], [envoye]))
    .toEqual([{ numero: 5, avatar: '🐸', points: 8, total: 10, moi: { avatar: '🦊', points: 7, total: 10 } }])
  expect(trierRetours([{ ...ligne, avatar: '<b>' }], [envoye])[0].avatar).toBe('🙂')
  expect(trierRetours({ message: 'erreur' }, [envoye])).toEqual([])
})
