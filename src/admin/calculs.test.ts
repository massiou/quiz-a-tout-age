import { describe, expect, it } from 'vitest'
import type { Question } from '../types'
import { actualiteParJour, banque, decaler, jourParis, parNiveau, parTheme, plusDifficiles } from './calculs'
import { lireSession, nombres } from './service'

const r = (niveau: number, theme: string | null, questions: number, bonnes: number) => ({ niveau, theme, joueurs: 1, parties: 1, questions, bonnes })

describe('page admin', () => {
  it('jour de Paris et décalage', () => {
    expect(jourParis(new Date('2026-12-19T23:30:00Z'))).toBe('2026-12-20')
    expect(decaler('2026-12-31', 1)).toBe('2027-01-01')
    expect(decaler('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('classe les thèmes du plus raté au plus réussi, sans les petits échantillons ni les parties sans thème', () => {
    const l = plusDifficiles([r(5, 'nba', 40, 10), r(3, 'maths', 30, 27), r(2, 'nature', 5, 0), r(5, null, 100, 10)], 20)
    expect(l.map((d) => d.theme)).toEqual(['nba', 'maths'])
    expect(l[0].taux).toBe(0.25)
  })

  it('regroupe par niveau et par thème', () => {
    const l = [r(5, 'nba', 10, 5), r(5, 'maths', 20, 10), r(3, 'maths', 10, 10), r(1, null, 4, 4)]
    expect(parNiveau(l).map(({ niveau, questions, bonnes }) => ({ niveau, questions, bonnes }))).toEqual([{ niveau: 1, questions: 4, bonnes: 4 }, { niveau: 3, questions: 10, bonnes: 10 }, { niveau: 5, questions: 30, bonnes: 15 }])
    expect(parTheme(l)).toEqual([{ theme: 'maths', questions: 30, bonnes: 20 }, { theme: 'nba', questions: 10, bonnes: 5 }])
  })

  it('liste les questions du jour et compte la banque', () => {
    const q = (id: string, theme: string, niveau: number, date?: string, valide = true) =>
      ({ id, theme, niveau, date, valide, type: 'vf', reponse: true, question: id, explication: '' }) as Question
    const qs = [q('a', 'actualite', 2, '2026-12-19'), q('b', 'actualite', 1, '2026-12-19'), q('c', 'actualite', 1, '2026-12-01'), q('d', 'maths', 5), q('e', 'maths', 5, undefined, false)]
    const jours = actualiteParJour(qs, '2026-12-13', '9999-12-31')
    expect(jours).toHaveLength(1)
    expect(jours[0].questions.map((x) => x.id)).toEqual(['b', 'a'])
    expect(banque(qs).get('maths')).toEqual([0, 0, 0, 0, 1])
    expect(banque(qs).get('actualite')).toEqual([2, 1, 0, 0, 0])
  })

  it('lit une session Supabase Auth', () => {
    expect(lireSession({ access_token: 'a', refresh_token: 'b', expires_in: 3600, user: { email: 'x@y.fr' } }, 1000)).toEqual({
      acces: 'a', renouvellement: 'b', expire: 3_601_000, email: 'x@y.fr',
    })
    expect(lireSession({ access_token: 'a' })).toBeNull()
    expect(lireSession(null)).toBeNull()
  })

  it('convertit les nombres renvoyés en chaînes', () => {
    expect(nombres({ a: '12', b: 'x' }, ['a'])).toEqual({ a: 12, b: 'x' })
  })
})

describe('lien de connexion', async () => {
  const { lireRetourLien, emailDuJeton } = await import('./service')
  const charge = btoa(JSON.stringify({ email: 'moi@x.fr', sub: 'u' })).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
  const jwt = `e30.${charge}.sig`
  it('lit les jetons du fragment', () => {
    expect(emailDuJeton(jwt)).toBe('moi@x.fr')
    expect(lireRetourLien(`#access_token=${jwt}&expires_in=3600&refresh_token=r&token_type=bearer&type=magiclink`, 0)).toEqual({
      acces: jwt, renouvellement: 'r', expire: 3_600_000, email: 'moi@x.fr',
    })
  })
  it('lit une erreur ou rien', () => {
    expect(lireRetourLien('#error=access_denied&error_description=Email+link+is+invalid+or+has+expired')).toEqual({ erreur: 'Email link is invalid or has expired' })
    expect(lireRetourLien('')).toBeNull()
    expect(emailDuJeton('pas un jeton')).toBe('')
  })
})

describe('top questions', async () => {
  const { classementQuestions } = await import('./calculs')
  const p = (id: string, qs: number, bs: number, qm: number, bm: number, q: number, b: number) => ({
    id, parties_semaine: 1, questions_semaine: qs, bonnes_semaine: bs, parties_mois: 1, questions_mois: qm, bonnes_mois: bm, parties: 1, questions: q, bonnes: b,
  })
  const tous = [p('a', 10, 5, 30, 20, 100, 50), p('b', 20, 10, 20, 10, 20, 10), p('c', 10, 5, 0, 0, 200, 100), p('d', 0, 0, 0, 0, 5, 5)]
  it('classe par questions sur chaque période, avec les ex aequo', () => {
    expect(classementQuestions(tous, 'semaine').map((l) => [l.profil.id, l.rang])).toEqual([['b', 1], ['a', 2], ['c', 2]])
    expect(classementQuestions(tous, 'mois').map((l) => l.profil.id)).toEqual(['a', 'b'])
    expect(classementQuestions(tous, 'total').map((l) => [l.profil.id, l.questions])).toEqual([['c', 200], ['a', 100], ['b', 20], ['d', 5]])
  })
})

describe('temps passé', async () => {
  const { duree, parQuestion, parNiveau } = await import('./calculs')
  it('écrit les durées', () => {
    expect([duree(0), duree(45), duree(720), duree(3900), duree(undefined)]).toEqual(['–', '45 s', '12 min', '1 h 05', '–'])
    expect(parQuestion(100, 10)).toBe('10 s/question')
    expect(parQuestion(0, 10)).toBe('–')
  })
  it('additionne le temps par niveau', () => {
    const l = [{ niveau: 2, theme: 'maths', joueurs: 1, parties: 1, questions: 6, bonnes: 3, duree: 60, questions_minutees: 6 }, { niveau: 2, theme: 'nature', joueurs: 1, parties: 1, questions: 4, bonnes: 2 }]
    expect(parNiveau(l)).toEqual([{ niveau: 2, questions: 10, bonnes: 5, duree: 60, minutees: 6 }])
  })
})
