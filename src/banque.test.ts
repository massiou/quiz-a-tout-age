import { expect, it } from 'vitest'
import { libelleSource } from './banque'

it('affiche le titre lisible d’un article Wikipédia', () => {
  const url = 'https://fr.wikipedia.org/wiki/Tour_Eiffel_(%C3%A9difice)'
  expect(libelleSource(url)).toEqual({ texte: 'Wikipédia : Tour Eiffel (édifice)', url })
})

it('ne plante pas sur une adresse Wikipédia mal écrite dans l’éditeur', () => {
  const url = 'https://fr.wikipedia.org/wiki/100%_coton'
  expect(libelleSource(url)).toEqual({ texte: 'Wikipédia : 100% coton', url })
})

it('ne rend cliquables que les liens https', () => {
  expect(libelleSource('https://exemple.fr/page')?.url).toBe('https://exemple.fr/page')
  expect(libelleSource('javascript:alert(1)')).toEqual({ texte: 'javascript:alert(1)', url: undefined })
  expect(libelleSource(undefined)).toBeNull()
})
