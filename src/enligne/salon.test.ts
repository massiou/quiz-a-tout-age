import { describe, expect, it } from 'vitest'
import {
  codeValide, creerSalon, deconnecter, lancer, mancheSuivante, mancheTerminee, nouveauCode, rejoindre, rejouer, repondre, vuePour,
  type EtatSalon,
} from './salon'
import { QUESTIONS } from '../data'
import { THEMES } from '../themes'
import type { Joueur, Reponse } from '../types'

const lea: Joueur = { id: 'a', nom: 'Léa', avatar: '🦊', niveau: 1 }
const papa: Joueur = { id: 'b', nom: 'Papa', avatar: '🐼', niveau: 5 }
const tom: Joueur = { id: 'c', nom: 'Tom', avatar: '🐸', niveau: 3 }
const reglages = { manches: 3, themes: THEMES.map((t) => t.id), chrono: false, lectureAuto: false, bonusRapidite: false }

function salonA3(): EtatSalon {
  let e = creerSalon(papa, reglages)
  for (const j of [lea, tom]) e = rejoindre(e, j) as EtatSalon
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
    const retour = rejoindre(e, tom) as EtatSalon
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

  it('fabrique des codes faciles à dicter', () => {
    for (let i = 0; i < 50; i++) expect(codeValide(nouveauCode())).toBe(true)
    expect(codeValide('AB1D')).toBe(false)
    expect(codeValide('ABOD')).toBe(false)
  })
})
