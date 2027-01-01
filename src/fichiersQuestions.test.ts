import { expect, it } from 'vitest'
import { nomFichierQuestions } from '../vite.config'

it('donne à chaque thème son propre fichier publié, sous Linux comme sous Windows', () => {
  expect(nomFichierQuestions('/app/src/data/histoire-geo.json')).toBe('questions-histoire-geo')
  expect(nomFichierQuestions('C:\\app\\src\\data\\maths.json')).toBe('questions-maths')
})
