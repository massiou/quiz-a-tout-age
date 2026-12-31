import { afterEach, expect, it, vi } from 'vitest'
import { decoderDefiCourt, encoderDefiCourt, type Defi } from './defi'
import { donnerAccord, numeroDefi, prenomAutorise, trierRetours } from './retours'
import { definirPin, retirerPin } from './securite/parental'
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
    .toEqual([{ numero: 5, nom: null, avatar: '🐸', points: 8, total: 10, moi: { avatar: '🦊', points: 7, total: 10 } }])
  expect(trierRetours([{ ...ligne, nom: 'Tom' }, { ...ligne, nom: 'connard' }], [envoye]).map((r) => r.nom)).toEqual(['Tom', 'Joueur mystère'])
  expect(trierRetours([{ ...ligne, avatar: '<b>' }], [envoye])[0].avatar).toBe('🙂')
  expect(trierRetours({ message: 'erreur' }, [envoye])).toEqual([])
})

afterEach(() => vi.unstubAllGlobals())

it('envoie le prénom dès 16 ans, et avant seulement avec l’accord d’un parent protégé par le code', async () => {
  const m = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) })
  expect(prenomAutorise({ id: 'a', age: 16, niveau: 4 })).toBe(true)
  expect(prenomAutorise({ id: 'a', niveau: 5 })).toBe(true)
  const enfant = { id: 'e', age: 9, niveau: 5 as const }
  expect(prenomAutorise(enfant)).toBe(false)
  donnerAccord('e', true)
  expect(prenomAutorise(enfant)).toBe(false) // pas de code parental
  await definirPin('2468')
  expect(prenomAutorise(enfant)).toBe(true)
  expect(prenomAutorise({ ...enfant, id: 'autre' })).toBe(false)
  donnerAccord('e', false)
  expect(prenomAutorise(enfant)).toBe(false)
  donnerAccord('e', true)
  retirerPin()
  expect(prenomAutorise(enfant)).toBe(false)
})
