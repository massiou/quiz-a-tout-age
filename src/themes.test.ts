import { expect, it } from 'vitest'
import { resumeThemes, THEME_IDS } from './themes'

it('résume les thèmes choisis', () => {
  expect(resumeThemes([])).toBe('aucun')
  expect(resumeThemes(['nature', 'maths'])).toBe('Maths et Nature')
  expect(resumeThemes(['nature', 'maths', 'sport'])).toBe(`3 sur ${THEME_IDS.length}`)
  expect(resumeThemes(THEME_IDS)).toBe(`tous (${THEME_IDS.length})`)
})
