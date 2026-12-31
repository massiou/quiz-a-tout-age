import { describe, expect, it } from 'vitest'
import { ajouterScore, classementDefi, decoderDefi, decoderDefiCourt, empreinte, encoderDefi, encoderDefiCourt, lienDefi, lireDefi, toursDuDefi, type Defi } from './defi'
import { QUESTIONS } from './data'

const ids = QUESTIONS.filter((q) => q.niveau === 3).slice(0, 10).map((q) => q.id)
const defi: Defi = { v: 1, niveau: 3, ids, chrono: true, bonus: false, scores: [{ nom: 'Léa', avatar: '🦊', points: 7, total: 10 }] }

describe('défi par lien', () => {
  it('passe dans une adresse et revient à l’identique, accents et émojis compris', () => {
    const code = encoderDefi(defi)
    expect(code).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{22}$/)
    expect(decoderDefi(code)).toEqual(defi)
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

  describe('lien court', () => {
    const base = 'https://exemple.fr/quiz/'
    const tom = { id: 'x', nom: 'Tom', avatar: '🐸', niveau: 1 as const }
    const questions = (d: Defi) => toursDuDefi(d, QUESTIONS, tom).map((m) => m.tours[0].question.id)
    const recu = (lien: string) => lireDefi(new URL(lien).hash)!

    it('est court et redonne les mêmes questions, réglages et scores', () => {
      const lien = lienDefi(defi, base)
      expect(lien.startsWith(`${base}#d=`)).toBe(true)
      expect(lien.length).toBeLessThan(base.length + 75)
      const d = recu(lien)
      expect({ ...d, ids }).toEqual(defi)
      expect(questions(d)).toEqual(ids)
    })

    it('peut être renvoyé avec un score de plus', () => {
      const d = recu(lienDefi(ajouterScore(recu(lienDefi(defi, base)), { nom: 'Tom', avatar: '🐸', points: 8, total: 10 }), base))
      expect(questions(d)).toEqual(ids)
      expect(d.scores.map((s) => [s.nom, s.points])).toEqual([['Léa', 7], ['Tom', 8]])
    })

    it('garde les anciens liens valides', () => {
      expect(lireDefi(`#defi=${encoderDefi(defi)}`)).toEqual(defi)
      expect(lireDefi('#salon=ABCDEF')).toBeNull()
    })

    it('ne change pas de format : un lien déjà envoyé reste lisible', () => {
      expect(empreinte('act-20261217-1')).toBe('~bc2948')
      expect(decoderDefiCourt('CwpIXpNIWmdIW_tIY99IZWtIYCdIYbNIaY9IayNKpQAE8J-migRMw6lhBwoUA0Kz4cQ')).toMatchObject({ niveau: 3, chrono: true, bonus: false, scores: defi.scores })
    })

    it('perd ses scores s’il est modifié, et est refusé s’il est abîmé', () => {
      const octets = Uint8Array.from(atob(encoderDefiCourt(defi)!.replace(/-/g, '+').replace(/_/g, '/').padEnd(68, '=')), (c) => c.charCodeAt(0))
      octets[octets.length - 8] = 10 // points de Léa
      const d = decoderDefiCourt(btoa(String.fromCharCode(...octets)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''))!
      expect(questions(d)).toEqual(ids)
      expect(d.scores).toEqual([])
      expect(d.scoresRetires).toBe(true)
      for (const code of ['', 'abc', 'nimporte quoi', 'A'.repeat(5000), encoderDefiCourt(defi)!.slice(0, 30)]) expect(decoderDefiCourt(code)).toBeNull()
      expect(decoderDefiCourt(encoderDefiCourt({ ...defi, ids: [] })!)).toBeNull()
    })

    it('repasse au lien long si deux questions ont la même empreinte', () => {
      const vues = new Map<string, string>()
      let paire: string[] = []
      for (let i = 0; paire.length === 0; i++) {
        const e = empreinte(`q-${i}`)
        if (vues.has(e)) paire = [vues.get(e)!, `q-${i}`]
        vues.set(e, `q-${i}`)
      }
      expect(encoderDefiCourt({ ...defi, ids: [paire[0]] }, [{ ...QUESTIONS[0], id: paire[1] }])).toBeNull()
      expect(lienDefi({ ...defi, ids: paire }, base)).toContain('#defi=')
    })
  })
})
