import { progressionVide } from '../recompenses'
import { beforeEach, describe, expect, it } from 'vitest'
import { hmacSha256, sha256 } from './sha256'
import { nettoyerPseudo, pseudoAffichable, pseudoGrossier } from './pseudo'
import { attenteRestante, definirPin, ESSAIS_MAX, pinActif, retirerPin, verifierPin } from './parental'
import { exporter, questionValide, restaurer, verifierSauvegarde } from './sauvegarde'
import { QUESTIONS } from '../data'

// Petit stockage en mémoire pour les tests (Node n'a pas de localStorage).
class Memoire {
  m = new Map<string, string>()
  get length() { return this.m.size }
  key(i: number) { return [...this.m.keys()][i] ?? null }
  getItem(k: string) { return this.m.get(k) ?? null }
  setItem(k: string, v: string) { this.m.set(k, String(v)) }
  removeItem(k: string) { this.m.delete(k) }
  clear() { this.m.clear() }
}
beforeEach(() => {
  Object.assign(globalThis, { localStorage: new Memoire(), sessionStorage: new Memoire() })
})

const hex = (o: Uint8Array | ArrayBuffer) => Array.from(new Uint8Array(o), (b) => b.toString(16).padStart(2, '0')).join('')

describe('SHA-256 et HMAC', () => {
  it('donnent les mêmes résultats que WebCrypto, pour toutes les tailles', async () => {
    expect(hex(sha256(new TextEncoder().encode('abc')))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    for (const n of [0, 1, 55, 56, 63, 64, 65, 200, 1000]) {
      const d = new Uint8Array(n).map((_, i) => (i * 7 + 3) & 255)
      expect(hex(sha256(d))).toBe(hex(await crypto.subtle.digest('SHA-256', d)))
      const cle = new Uint8Array((n % 100) + 1).fill(9)
      const k = await crypto.subtle.importKey('raw', cle, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
      expect(hex(hmacSha256(cle, d))).toBe(hex(await crypto.subtle.sign('HMAC', k, d)))
    }
  })
})

describe('pseudos', () => {
  it('bloque les insultes, même déguisées', () => {
    for (const n of ['connard', 'C0NN4RD', 'Sal0pe', 'p u t e', 'merdeeee', 'f.u.c.k', 'Fdp', 'Encülé', 'nique ta mère'])
      expect(pseudoGrossier(n), n).toBe(true)
  })
  it('laisse passer les prénoms ordinaires', () => {
    for (const n of ['Constance', 'Raiponce', 'Dominique', 'Pascal', 'Lucas', 'Annick', 'Léa', 'Papa', 'Mamie Jo', 'Scott', 'Sébastien', 'Bastien', 'Nicolas'])
      expect(pseudoGrossier(n), n).toBe(false)
  })
  it('retire les caractères invisibles ou qui retournent le texte, et coupe à 16', () => {
    expect(nettoyerPseudo('Lé‮a​  Tom\u0000')).toBe('Léa Tom')
    expect(nettoyerPseudo('a'.repeat(40))).toHaveLength(16)
    expect(pseudoAffichable('   ')).toBe('Joueur mystère')
    expect(pseudoAffichable('salope')).toBe('Joueur mystère')
    expect(pseudoAffichable('Zoé')).toBe('Zoé')
  })
})

describe('code parental', () => {
  it('n’est jamais gardé en clair et se vérifie', async () => {
    expect(pinActif()).toBe(false)
    expect((await verifierPin('0000')).ok).toBe(true)
    await definirPin('2468')
    expect(pinActif()).toBe(true)
    expect(localStorage.getItem('quiz.parental')).not.toContain('2468')
    expect((await verifierPin('2468')).ok).toBe(true)
    expect((await verifierPin('1111')).ok).toBe(false)
    retirerPin()
    expect(pinActif()).toBe(false)
  })
  it('refuse un code trop court', async () => {
    await expect(definirPin('12')).rejects.toThrow()
  })
  it('bloque un moment après trop d’erreurs, même avec le bon code', async () => {
    await definirPin('2468')
    const t = 1_000_000
    for (let i = 1; i < ESSAIS_MAX; i++) expect(await verifierPin('0000', t)).toEqual({ ok: false, restants: ESSAIS_MAX - i, attente: 0 })
    const bloque = await verifierPin('0000', t)
    expect(bloque.ok).toBe(false)
    expect(attenteRestante(t)).toBe(30_000)
    expect((await verifierPin('2468', t + 1000)).ok).toBe(false)
    expect((await verifierPin('2468', t + 31_000)).ok).toBe(true)
  })
})

describe('sauvegarde des profils', () => {
  const joueur = { id: 'abc-123', nom: 'Léa', avatar: '🦊', niveau: 2, age: 7, couleur: 'indigo' }
  const partie = { date: '2026-12-01T10:00:00.000Z', joueurId: 'abc-123', mode: 'solo', niveau: 2, bonnes: 7, total: 10, parTheme: { maths: { bonnes: 3, total: 4 } } }

  it('exporte puis restaure toutes les données à l’identique', () => {
    localStorage.setItem('quiz.joueurs', JSON.stringify([joueur]))
    localStorage.setItem('quiz.historique', JSON.stringify([partie]))
    localStorage.setItem('quiz.records', JSON.stringify({ 'léa|2': 7 }))
    const fichier = JSON.stringify(exporter())
    localStorage.clear()
    const r = verifierSauvegarde(fichier)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.joueurs).toBe(1)
    restaurer(r.donnees)
    expect(JSON.parse(localStorage.getItem('quiz.joueurs')!)[0].nom).toBe('Léa')
    expect(JSON.parse(localStorage.getItem('quiz.historique')!)).toHaveLength(1)
  })

  it('refuse un fichier trafiqué sans rien changer', () => {
    const base = { app: 'quiz-a-tout-age', v: 1, date: '2026-12-01', donnees: { joueurs: [joueur] } }
    const essais = [
      'pas du json',
      JSON.stringify({ ...base, app: 'autre' }),
      JSON.stringify({ ...base, donnees: { joueurs: [{ ...joueur, niveau: 9 }] } }),
      JSON.stringify({ ...base, donnees: { joueurs: [{ ...joueur, avatar: '<img src=x onerror=alert(1)>' }] } }),
      JSON.stringify({ ...base, donnees: { joueurs: [{ ...joueur, id: '../../x' }] } }),
      JSON.stringify({ ...base, donnees: { historique: [{ ...partie, bonnes: 12 }] } }),
      JSON.stringify({ ...base, donnees: { questionsPerso: { questions: { q: { ...QUESTIONS[0], id: 'q', source: 'javascript:alert(1)' } }, masquees: [] } } }),
    ]
    for (const e of essais) expect(verifierSauvegarde(e).ok, e.slice(0, 80)).toBe(false)
  })

  it('accepte toutes les questions de base', () => {
    expect(QUESTIONS.filter((q) => !questionValide(q as unknown)).map((q) => (q as { id: string }).id)).toEqual([])
  })
})

it('accepte les anciennes sauvegardes et vérifie les échéances de révision', () => {
  const data = (revisions?: unknown) => JSON.stringify(exporterAvecRevisions(revisions))
  function exporterAvecRevisions(revisions: unknown) {
    localStorage.setItem('quiz.progression', JSON.stringify({ a: { ...progressionVide(), revisions } }))
    return exporter()
  }
  const r = { id: 'a1', etape: 2, jour: '2027-01-31' }
  expect(verifierSauvegarde(data()).ok).toBe(true)
  expect(verifierSauvegarde(data([r])).ok).toBe(true)
  for (const invalide of [[r, r], [{ ...r, jour: '2027-02-31' }], [{ ...r, etape: 4 }]]) {
    expect(verifierSauvegarde(data(invalide)).ok).toBe(false)
  }
})

it('restaure le record de survie et rejette les compteurs invalides', () => {
  const fichier = (record: unknown) => {
    localStorage.setItem('quiz.progression', JSON.stringify({ a: { ...progressionVide(), survie: { parties: 2, record } } }))
    return JSON.stringify(exporter())
  }
  expect(verifierSauvegarde(fichier(-1)).ok).toBe(false)
  expect(verifierSauvegarde(fichier('10')).ok).toBe(false)
  const resultat = verifierSauvegarde(fichier(12))
  expect(resultat.ok).toBe(true)
  if (!resultat.ok) return
  localStorage.clear()
  restaurer(resultat.donnees)
  expect(JSON.parse(localStorage.getItem('quiz.progression')!).a.survie).toEqual({ parties: 2, record: 12 })
})
