import { describe, expect, it } from 'vitest'
import { choisir, construirePartie, construirePartieCommune, dureeChrono, estRecente, preparerTour, scores, tirerQuestion, verifierSaisie, type Memoire } from './game'
import { QUESTIONS } from './data'
import { THEMES } from './themes'
import type { Joueur, Question, Reglages } from './types'

const tousThemes = THEMES.map((t) => t.id)
const joueurs: Joueur[] = [
  { id: 'a', nom: 'Léa', avatar: '🦊', niveau: 1 },
  { id: 'b', nom: 'Papa', avatar: '🐼', niveau: 5 },
  { id: 'c', nom: 'Tom', avatar: '🐸', niveau: 3 },
]
const famille: Reglages = { mode: 'famille', manches: 10, themes: tousThemes, chrono: true, lectureAuto: true, bonusRapidite: false }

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
      } else if (q.type === 'vf') expect(typeof q.reponse).toBe('boolean')
      else expect(q.reponse.trim().length).toBeGreaterThan(0)
      expect(q.explication.length).toBeGreaterThan(0)
    }
  })
  it('couvre chaque thème à chaque niveau prévu', () => {
    for (const t of THEMES) for (const n of [1, 2, 3, 4, 5]) {
      expect(QUESTIONS.some((q) => q.theme === t.id && q.niveau === n), `${t.id} niveau ${n}`).toBe(n >= (t.niveauMin ?? 1))
    }
  })
  it('a au moins 80 questions par thème pour chaque niveau d’enfants (1 à 3), hors Actualité', () => {
    for (const t of THEMES.filter((t) => t.id !== 'actualite' && !t.niveauMin)) for (const n of [1, 2, 3]) {
      expect(QUESTIONS.filter((q) => q.theme === t.id && q.niveau === n).length, `${t.id} niveau ${n}`).toBeGreaterThanOrEqual(80)
    }
  })
  it('a au moins 200 questions NBA, toutes de niveau 5', () => {
    const nba = QUESTIONS.filter((q) => q.theme === 'nba')
    expect(nba.length).toBeGreaterThanOrEqual(200)
    expect(nba.every((q) => q.niveau === 5)).toBe(true)
  })
  it('a au moins 100 questions de musique classique, toutes de niveau 5', () => {
    const mus = QUESTIONS.filter((q) => q.theme === 'musique-classique')
    expect(mus.length).toBeGreaterThanOrEqual(100)
    expect(mus.every((q) => q.niveau === 5)).toBe(true)
  })
  it('a au moins 150 questions de cuisine, toutes de niveau 5', () => {
    const cuisine = QUESTIONS.filter((q) => q.theme === 'cuisine')
    expect(cuisine.length).toBeGreaterThanOrEqual(150)
    expect(cuisine.every((q) => q.niveau === 5)).toBe(true)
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
    const n = Math.min(partie.length, tousThemes.length)
    expect(new Set(partie.slice(0, n).map((m) => m.theme)).size).toBe(n)
  })
  it('reste dans les thèmes choisis sans répéter de question', () => {
    const p = construirePartie(QUESTIONS, [joueurs[0]], { ...famille, manches: 15, themes: ['maths', 'nature'] })
    const ids = p.flatMap((m) => m.tours.map((t) => t.question.id))
    expect(ids).toHaveLength(15)
    expect(new Set(ids).size).toBe(15)
    expect(p.every((m) => m.tours.every((t) => ['maths', 'nature'].includes(t.question.theme)))).toBe(true)
  })
})

describe('thème réservé aux grands (NBA)', () => {
  it('donne aux plus jeunes une question d’un autre thème choisi', () => {
    const p = construirePartie(QUESTIONS, joueurs, { ...famille, manches: 5, themes: ['nba', 'nature'] })
    for (const m of p) {
      expect(m.tours).toHaveLength(3)
      for (const t of m.tours) {
        const j = joueurs.find((x) => x.id === t.joueurId)!
        expect(t.question.niveau).toBe(j.niveau)
        if (j.niveau < 5) expect(t.question.theme).toBe('nature')
      }
    }
  })
  it('pose des questions NBA aux joueurs de niveau 5', () => {
    const p = construirePartie(QUESTIONS, [joueurs[1]], { ...famille, manches: 10, themes: ['nba'] })
    expect(p.every((m) => m.tours[0].question.theme === 'nba')).toBe(true)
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

describe('V2', () => {
  it('accepte les réponses tapées sans accents, majuscules ni article', async () => {
    const { normaliser } = await import('./game')
    expect(normaliser("  L'Oxygène ")).toBe('oxygene')
    expect(normaliser('Le Mont-Blanc')).toBe('mont blanc')
    expect(normaliser('des yeux')).toBe('yeux')
    expect(normaliser('3,5')).toBe('3.5')
    const q = QUESTIONS.find((x) => x.type === 'saisie' && x.reponse === 'Saint-Exupéry')!
    if (q.type !== 'saisie') throw new Error()
    expect(verifierSaisie(q, 'saint exupery')).toBe(true)
    expect(verifierSaisie(q, 'Antoine de Saint-Exupéry')).toBe(true)
    expect(verifierSaisie(q, 'Hugo')).toBe(false)
    expect(verifierSaisie(q, '   ')).toBe(false)
  })
  it('accepte les espaces de milliers et distingue un nombre de son opposé', () => {
    const q = (reponse: string) => ({ type: 'saisie', reponse }) as Extract<Question, { type: 'saisie' }>
    for (const t of ['6174', '6 174', '6\u00a0174', '6\u202f174']) expect(verifierSaisie(q('6174'), t)).toBe(true)
    expect(verifierSaisie(q('1 000 000'), '1000000')).toBe(true)
    expect(verifierSaisie(q('6174'), '61 74')).toBe(false)
    expect(verifierSaisie(q('5'), '-5')).toBe(false)
    expect(verifierSaisie(q('-5'), '5')).toBe(false)
    expect(verifierSaisie(q('-5'), '− 5')).toBe(true)
  })
  it('a des questions à saisir et en images', () => {
    expect(QUESTIONS.filter((q) => q.type === 'saisie').length).toBeGreaterThanOrEqual(24)
    expect(QUESTIONS.filter((q) => q.image && q.niveau === 1).length).toBeGreaterThanOrEqual(12)
  })
  it('prépare un tour sans choix pour une question à saisir', () => {
    const q = QUESTIONS.find((x) => x.type === 'saisie')!
    expect(preparerTour('a', q)).toMatchObject({ choix: [], bonne: -1 })
  })
  it('propose de changer de niveau selon le taux de réussite', async () => {
    const { suggestionNiveau } = await import('./game')
    expect(suggestionNiveau(3, 8, 10)).toBe(4)
    expect(suggestionNiveau(3, 4, 10)).toBe(2)
    expect(suggestionNiveau(3, 6, 10)).toBeNull()
    expect(suggestionNiveau(5, 10, 10)).toBeNull()
    expect(suggestionNiveau(1, 0, 10)).toBeNull()
    expect(suggestionNiveau(3, 4, 4)).toBeNull() // pas assez de réponses
  })
  it('ajoute le bonus de rapidité aux points', () => {
    const [s] = scores([joueurs[0]], [
      { joueurId: 'a', questionId: 'x', theme: 'maths', correcte: true, bonus: true },
      { joueurId: 'a', questionId: 'y', theme: 'maths', correcte: true },
    ])
    expect(s).toMatchObject({ bonnes: 2, bonus: 1, points: 3 })
  })
})

describe('V3', () => {
  it('compte environ 1 000 questions, toutes sourcées', () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(950)
    for (const q of QUESTIONS) {
      expect(q.source, q.id).toMatch(/^(https:\/\/fr\.wikipedia\.org\/wiki\/.+|calcul|langue|evident)$/)
    }
    // L'Actualité grandit d'une question par niveau et par jour : pas de minimum.
    for (const t of THEMES.filter((t) => t.id !== 'actualite')) for (const n of [1, 2, 3, 4, 5].filter((n) => n >= (t.niveauMin ?? 1))) {
      expect(QUESTIONS.filter((q) => q.theme === t.id && q.niveau === n).length).toBeGreaterThanOrEqual(30)
    }
  })
  it('a des réponses justes aux calculs simples « Combien font a op b ? »', () => {
    const lire = (t: string) => Number(t.replace(/\s/g, '').replace(',', '.').replace('−', '-'))
    let verifiees = 0
    for (const q of QUESTIONS) {
      const m = q.question.match(/^Combien font ([\d,]+) ([+−×÷]) ([\d,]+) \?$/)
      if (!m || q.type === 'vf') continue
      const [a, b] = [lire(m[1]), lire(m[3])]
      const attendu = { '+': a + b, '−': a - b, '×': a * b, '÷': a / b }[m[2] as '+' | '−' | '×' | '÷']
      const donne = q.type === 'qcm' ? lire(q.choix[q.reponse]) : lire(q.reponse)
      expect(donne, q.question).toBeCloseTo(attendu, 6)
      verifiees++
    }
    expect(verifiees).toBeGreaterThan(25)
  })
  it('fusionne les questions de base avec les corrections, ajouts et masquages', async () => {
    const { fusionner } = await import('./banque')
    const [a, b] = QUESTIONS
    const ajout = { ...a, id: 'perso-x', question: 'Nouvelle ?' }
    const corrigee = { ...b, question: 'Corrigée ?' }
    const r = fusionner([a, b], { questions: { [b.id]: corrigee, 'perso-x': ajout }, masquees: [a.id] })
    expect(r.map((q) => q.question)).toEqual(['Corrigée ?', 'Nouvelle ?'])
  })
  it('conseille un niveau selon l’âge', async () => {
    const { niveauPourAge } = await import('./banque')
    expect([5, 7, 10, 13, 40].map(niveauPourAge)).toEqual([1, 2, 3, 4, 5])
  })
  it('refuse une question incomplète dans l’éditeur', async () => {
    const { erreurs } = await import('./screens/Editeur')
    const q = { id: 'x', theme: 'maths' as const, niveau: 1 as const, type: 'qcm' as const, question: 'Q ?', choix: ['a', 'a', ''], reponse: 2, explication: '', valide: true }
    expect(erreurs(q)).toEqual(['Ajoute une courte explication.', 'Deux choix sont identiques.', 'Coche la bonne réponse parmi les choix remplis.'])
    expect(erreurs({ ...q, choix: ['a', 'b'], reponse: 1, explication: 'ok' })).toEqual([])
  })
  it('cumule la réussite par thème dans le profil', async () => {
    const { statistiques } = await import('./screens/Profils')
    const s = statistiques([
      { date: '', joueurId: 'a', mode: 'solo', niveau: 1, bonnes: 3, total: 5, parTheme: { maths: { bonnes: 2, total: 3 }, nature: { bonnes: 1, total: 2 } } },
      { date: '', joueurId: 'a', mode: 'solo', niveau: 1, bonnes: 1, total: 1, parTheme: { maths: { bonnes: 1, total: 1 } } },
    ])
    expect(s).toMatchObject({ parties: 2, bonnes: 4, total: 6, parTheme: { maths: { bonnes: 3, total: 4 } } })
  })
})

describe('actualité', () => {
  const actu = QUESTIONS.filter((q) => q.theme === 'actualite')
  it('chaque question du jour a une date et une source Wikipédia vérifiable', () => {
    for (const q of actu) {
      expect(q.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(q.source).toMatch(/^https:\/\/fr\.wikipedia\.org\/wiki\//)
      expect(q.verif?.length).toBeGreaterThan(0)
    }
  })
  it('sert d’abord les questions récentes', () => {
    const jour = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
    const base = { theme: 'actualite' as const, niveau: 3 as const, type: 'vf' as const, reponse: true, explication: '.', valide: true }
    const banque = [
      { ...base, id: 'vieille', question: 'Vieille ?', date: jour(90) },
      { ...base, id: 'recente', question: 'Récente ?', date: jour(2) },
    ]
    expect(estRecente(banque[1])).toBe(true)
    expect(estRecente(banque[0])).toBe(false)
    for (let i = 0; i < 20; i++) expect(tirerQuestion(banque, 3, 'actualite', ['actualite'], new Set())?.id).toBe('recente')
    expect(tirerQuestion(banque, 3, 'actualite', ['actualite'], new Set(['recente']))?.id).toBe('vieille')
  })
})

describe('partie à distance : mêmes questions pour un même niveau', () => {
  it('donne la même question aux joueurs du même niveau, et une question de son niveau à chacun', () => {
    const j = (id: string, niveau: 1 | 2 | 3 | 4 | 5) => ({ id, nom: id, avatar: '🦊', niveau })
    const joueurs = [j('a', 1), j('b', 5), j('c', 1), j('d', 5), j('e', 3)]
    const p = construirePartieCommune(QUESTIONS, joueurs, { manches: 10, themes: ['maths', 'nature'] })
    expect(p).toHaveLength(10)
    const vues = new Set<string>()
    for (const m of p) {
      const t = Object.fromEntries(m.tours.map((x) => [x.joueurId, x]))
      expect(Object.keys(t).sort()).toEqual(['a', 'b', 'c', 'd', 'e'])
      for (const x of joueurs) expect(t[x.id].question.niveau).toBe(x.niveau)
      expect(t.c.question).toBe(t.a.question)
      expect(t.c.choix).toEqual(t.a.choix)
      expect(t.d.question).toBe(t.b.question)
      expect(t.d.choix).toEqual(t.b.choix)
      expect(['maths', 'nature']).toContain(m.theme)
      for (const id of new Set(m.tours.map((x) => x.question.id))) {
        expect(vues.has(id)).toBe(false)
        vues.add(id)
      }
    }
  })
})

describe('variété d\'une partie à l\'autre', () => {
  const solo: Reglages = { ...famille, mode: 'solo' }
  const ids = (p: ReturnType<typeof construirePartie>) => p.flatMap((m) => m.tours.map((t) => t.question.id))

  it('ne repose pas une question des parties précédentes tant qu\'il en reste de nouvelles', () => {
    const lea = [joueurs[0]]
    const vues: string[] = []
    // 10 parties de 10 questions au niveau 1 : la banque en a bien plus de 100, aucune ne doit revenir.
    for (let i = 0; i < 10; i++) {
      const memoire: Memoire = new Map(vues.map((q, rang) => [q, rang]))
      const posees = ids(construirePartie(QUESTIONS, lea, solo, Math.random, { a: memoire }))
      expect(posees.filter((q) => memoire.has(q))).toEqual([])
      vues.push(...posees)
    }
    expect(new Set(vues).size).toBe(100)
  })
  it('quand tout a été posé, reprend les questions posées il y a le plus longtemps', () => {
    const qs = QUESTIONS.filter((q) => q.niveau === 1 && q.theme === 'maths').slice(0, 10)
    const memoire: Memoire = new Map(qs.map((q, rang) => [q.id, rang]))
    for (let i = 0; i < 50; i++) expect(qs.slice(0, 5)).toContain(choisir(qs, memoire, Math.random))
  })
  it('en ligne, évite les questions déjà vues par les joueurs du même niveau', () => {
    const niveau3 = QUESTIONS.filter((q) => q.niveau === 3 && q.theme === 'maths')
    const memoire: Memoire = new Map(niveau3.slice(1).map((q, rang) => [q.id, rang]))
    const p = construirePartieCommune(QUESTIONS, [joueurs[2]], { manches: 1, themes: ['maths'] }, Math.random, { c: memoire })
    expect(p[0].tours[0].question.id).toBe(niveau3[0].id)
  })
})

it('priorise deux révisions sur dix au niveau et dans le thème choisis', () => {
  const maths = QUESTIONS.filter(q => q.niveau === 1 && q.theme === 'maths' && q.valide)
  const dues = maths.slice(-3)
  const parties = construirePartie(maths, [joueurs[0]], { ...famille, themes: ['maths'] }, () => 0, {}, { a: dues })
  const questions = parties.map(m => m.tours[0].question)
  expect(questions.slice(0, 2)).toEqual(dues.slice(0, 2))
  expect(questions).not.toContain(dues[2])
  expect(new Set(questions).size).toBe(10)
})
