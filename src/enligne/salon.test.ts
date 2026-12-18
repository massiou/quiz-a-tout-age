import { describe, expect, it } from 'vitest'
import {
  accepter, codeValide, creerSalon, deconnecter, exclure, lancer, mancheSuivante, mancheTerminee, MAX_DEMANDES, nouveauCode, rejoindre, rejouer,
  repondre, vuePour, type EtatSalon,
} from './salon'
import { lireMessageHote, lireMessageInvite } from './messages'
import { QUESTIONS } from '../data'
import { THEMES } from '../themes'
import type { Joueur, Reponse } from '../types'

const lea: Joueur = { id: 'a', nom: 'Léa', avatar: '🦊', niveau: 1 }
const papa: Joueur = { id: 'b', nom: 'Papa', avatar: '🐼', niveau: 5 }
const tom: Joueur = { id: 'c', nom: 'Tom', avatar: '🐸', niveau: 3 }
const reglages = { manches: 3, themes: THEMES.map((t) => t.id), chrono: false, lectureAuto: false, bonusRapidite: false }

/** Chaque joueur demande à entrer, puis l'hôte l'accepte avec un jeton. */
function salonA3(): EtatSalon {
  let e = creerSalon(papa, reglages)
  for (const j of [lea, tom]) e = accepter(rejoindre(e, j) as EtatSalon, j.id, `jeton-${j.id}`)
  return e
}
function reponseDe(e: EtatSalon, joueurId: string, correcte = true): Reponse {
  const t = vuePour(e, joueurId).tour!
  return { joueurId, questionId: t.question.id, theme: t.question.theme, correcte }
}

describe('partie à distance', () => {
  it('donne à chaque joueur une question de son niveau, tous en même temps', () => {
    const e = lancer(salonA3(), QUESTIONS)
    expect(e.phase).toBe('question')
    expect(e.manches).toHaveLength(3)
    for (const j of [lea, papa, tom]) expect(vuePour(e, j.id).tour?.question.niveau).toBe(j.niveau)
    const themes = new Set([lea, papa, tom].map((j) => vuePour(e, j.id).theme))
    expect(themes.size).toBe(1)
  })

  it('donne la même question, choix dans le même ordre, aux joueurs du même niveau', () => {
    const zoe: Joueur = { id: 'd', nom: 'Zoé', avatar: '🐧', niveau: 1 }
    let s = salonA3()
    s = accepter(rejoindre(s, zoe) as EtatSalon, zoe.id, 'jeton-d')
    const e = lancer(s, QUESTIONS)
    const [a, d] = [vuePour(e, 'a').tour!, vuePour(e, 'd').tour!]
    expect(d.question.id).toBe(a.question.id)
    expect(d.choix).toEqual(a.choix)
    expect(d.bonne).toBe(a.bonne)
    expect(vuePour(e, 'c').tour!.question.id).not.toBe(a.question.id)
    // Chacun répond pour lui : la réponse de Léa ne compte pas pour Zoé.
    const e2 = repondre(e, reponseDe(e, 'a'))
    expect(vuePour(e2, 'd').ontRepondu).toEqual(['a'])
  })

  it('attend que tout le monde ait répondu, une seule réponse par question', () => {
    let e = lancer(salonA3(), QUESTIONS)
    e = repondre(e, reponseDe(e, 'a'))
    e = repondre(e, reponseDe(e, 'a', false))
    e = repondre(e, reponseDe(e, 'b'))
    expect(e.reponses).toHaveLength(2)
    expect(mancheTerminee(e)).toBe(false)
    expect(vuePour(e, 'c').ontRepondu.sort()).toEqual(['a', 'b'])
    e = repondre(e, reponseDe(e, 'c', false))
    expect(mancheTerminee(e)).toBe(true)
  })

  it('ignore une réponse à une autre question que celle posée', () => {
    const e = lancer(salonA3(), QUESTIONS)
    const fausse = { ...reponseDe(e, 'a'), questionId: 'pas-la-bonne' }
    expect(repondre(e, fausse)).toBe(e)
  })

  it('n’attend plus un joueur déconnecté, qui garde ses points et peut revenir', () => {
    let e = lancer(salonA3(), QUESTIONS)
    e = repondre(e, reponseDe(e, 'a'))
    e = repondre(e, reponseDe(e, 'b'))
    e = deconnecter(e, 'c')
    expect(mancheTerminee(e)).toBe(true)
    e = mancheSuivante(e)
    // Sans le bon jeton, impossible de prendre la place de Tom.
    expect(typeof rejoindre(e, tom)).toBe('string')
    expect(typeof rejoindre(e, tom, 'faux')).toBe('string')
    const retour = rejoindre(e, tom, 'jeton-c') as EtatSalon
    expect(retour.joueurs.find((j) => j.id === 'c')?.connecte).toBe(true)
    expect(vuePour(retour, 'c').tour).not.toBeNull()
  })

  it('refuse un nouveau joueur une fois la partie lancée', () => {
    const e = lancer(salonA3(), QUESTIONS)
    expect(typeof rejoindre(e, { id: 'z', nom: 'Zoé', avatar: '🐧', niveau: 2 })).toBe('string')
  })

  it('va jusqu’à la fin puis repart pour une nouvelle partie avec les mêmes joueurs', () => {
    let e = lancer(salonA3(), QUESTIONS)
    for (let i = 0; i < 3; i++) {
      for (const id of ['a', 'b', 'c']) e = repondre(e, reponseDe(e, id))
      e = mancheSuivante(e)
    }
    expect(e.phase).toBe('fin')
    expect(e.reponses).toHaveLength(9)
    e = rejouer(e)
    expect(e.phase).toBe('attente')
    expect(e.joueurs).toHaveLength(3)
    expect(lancer(e, QUESTIONS).partie).toBe(2)
  })

  it('fabrique des codes de 6 lettres, faciles à dicter et tous différents', () => {
    const codes = new Set(Array.from({ length: 200 }, () => nouveauCode()))
    for (const c of codes) expect(codeValide(c)).toBe(true)
    expect(codes.size).toBe(200)
    expect(codeValide('ABCD')).toBe(false)
    expect(codeValide('AB1DEF')).toBe(false)
    expect(codeValide('ABODEF')).toBe(false)
  })
})

describe('accueil des joueurs par l’hôte', () => {
  it('met chaque nouveau joueur en attente jusqu’à ce que l’hôte l’accepte', () => {
    let e = rejoindre(creerSalon(papa, reglages), lea) as EtatSalon
    expect(e.joueurs.map((j) => j.id)).toEqual(['b'])
    expect(e.demandes.map((j) => j.id)).toEqual(['a'])
    expect(vuePour(e, 'b')).not.toHaveProperty('demandes')
    e = accepter(e, 'a', 'j1')
    expect(e.joueurs.map((j) => j.id)).toEqual(['b', 'a'])
    expect(e.demandes).toEqual([])
    expect(JSON.stringify(vuePour(e, 'a'))).not.toContain('j1')
  })

  it('ne laisse plus revenir un joueur refusé, ni se faire passer pour l’hôte', () => {
    let e = rejoindre(creerSalon(papa, reglages), lea) as EtatSalon
    e = exclure(e, 'a')
    expect(e.demandes).toEqual([])
    expect(typeof rejoindre(e, lea)).toBe('string')
    expect(typeof rejoindre(e, { ...papa, nom: 'Faux papa' })).toBe('string')
  })

  it('limite le nombre de demandes en attente', () => {
    let e = creerSalon(papa, reglages)
    for (let i = 0; i < MAX_DEMANDES; i++) e = rejoindre(e, { ...lea, id: `x${i}` }) as EtatSalon
    expect(typeof rejoindre(e, { ...lea, id: 'trop' })).toBe('string')
  })

  it('remplace un pseudo grossier avant même que l’hôte le voie', () => {
    const e = rejoindre(creerSalon(papa, reglages), { ...lea, nom: 'C0nnard' }) as EtatSalon
    expect(e.demandes[0].nom).toBe('Joueur mystère')
  })
})

describe('messages reçus d’un autre téléphone', () => {
  it('accepte les messages normaux', () => {
    expect(lireMessageInvite({ t: 'rejoindre', joueur: lea })).toEqual({ t: 'rejoindre', joueur: lea })
    const e = lancer(salonA3(), QUESTIONS)
    const vue = vuePour(e, 'a')
    expect(lireMessageHote({ t: 'vue', vue })).toEqual({ t: 'vue', vue: { ...vue, reponses: [] } })
    expect(lireMessageHote({ t: 'attente' })).toEqual({ t: 'attente' })
  })

  it('ignore les messages mal formés ou piégés', () => {
    const piegés = [
      null, 'texte', 42, [], { t: 'inconnu' },
      { t: 'rejoindre', joueur: { ...lea, niveau: 7 } },
      { t: 'rejoindre', joueur: { ...lea, avatar: '<script>' } },
      { t: 'rejoindre', joueur: { ...lea, id: { toString: 1 } } },
      { t: 'rejoindre', joueur: { ...lea, nom: 'x'.repeat(5000) } },
      { t: 'reponse', reponse: { joueurId: 'a', questionId: 'q', theme: 'maths', correcte: 'oui' } },
      { t: 'reponse', reponse: { joueurId: 'a', questionId: 'q', theme: '__proto__', correcte: true } },
    ]
    for (const m of piegés) expect(lireMessageInvite(m), JSON.stringify(m)).toBeNull()
    const vue = vuePour(lancer(salonA3(), QUESTIONS), 'a')
    const vuesPiegees = [
      { ...vue, phase: 'piratage' },
      { ...vue, joueurs: Array.from({ length: 50 }, () => vue.joueurs[0]) },
      { ...vue, tour: { ...vue.tour, question: { ...vue.tour!.question, source: 'javascript:alert(1)' } } },
      { ...vue, tour: { ...vue.tour, bonne: 99 } },
      { ...vue, reglages: { ...vue.reglages, manches: 1e9 } },
    ]
    for (const v of vuesPiegees) expect(lireMessageHote({ t: 'vue', vue: v })).toBeNull()
  })

  it('nettoie les pseudos envoyés par l’hôte', () => {
    const vue = vuePour(salonA3(), 'a')
    const v = { ...vue, joueurs: vue.joueurs.map((j) => ({ ...j, nom: 'salope\u202E' })) }
    const m = lireMessageHote({ t: 'vue', vue: v })
    expect(m?.t === 'vue' && m.vue.joueurs.every((j) => j.nom === 'Joueur mystère')).toBe(true)
  })
})
