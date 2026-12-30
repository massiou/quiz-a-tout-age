// Vérifie chaque question auprès de l'article Wikipédia cité dans son champ `source`.
// Pour chaque question, les mots attendus (`verif`, ou à défaut la bonne réponse) doivent apparaître
// dans le texte de l'article (wikitexte, téléchargé par lots de 50). Les articles sont mis en cache dans .cache/wikipedia/.
//
//   NODE_USE_ENV_PROXY=1 derrière un proxy (Node ≥ 22.21)
//   node scripts/verifier-sources.mjs            rapport complet
//   node scripts/verifier-sources.mjs --strict   code de sortie 1 s'il reste des échecs
//   node scripts/verifier-sources.mjs --fichier actualite.json   un seul fichier de src/data/
//   node scripts/verifier-sources.mjs --nouvelles   seulement les questions ajoutées ou modifiées depuis le dernier commit
//   node scripts/verifier-sources.mjs --nouvelles --depuis origin/main   depuis une autre référence git
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const DATA = new URL('../src/data/', import.meta.url).pathname
const CACHE = new URL('../.cache/wikipedia/', import.meta.url).pathname
const PREFIXE = 'https://fr.wikipedia.org/wiki/'
const UA = 'QuizVerifier/1.0 (verification de faits pour un quiz educatif; Node.js fetch)'
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms))
mkdirSync(CACHE, { recursive: true })

export function normaliser(t) {
  return t
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/(\d)[\s  ](?=\d{3}\b)/g, '$1') // 1 000 → 1000
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/[^a-z0-9.]+/g, ' ')
    .trim()
}
const ARTICLE = /^(le|la|les|l|un|une|des|du|de|d|au|aux|a|en)\s+/
const sansArticle = (t) => { let s = normaliser(t); while (ARTICLE.test(s)) s = s.replace(ARTICLE, ''); return s }

function attendus(q) {
  if (q.verif?.length) return [q.verif.map(sansArticle)]
  if (q.type === 'qcm') return [[sansArticle(q.choix[q.reponse])]]
  if (q.type === 'saisie') return [q.reponse, ...(q.variantes ?? [])].map((r) => [sansArticle(r)])
  return null // vrai/faux sans `verif` : à relire à la main
}

const cheminCache = (titre) => join(CACHE, encodeURIComponent(titre) + '.txt')

/** Télécharge en une requête jusqu'à 50 articles (wikitexte) absents du cache. */
async function precharger(titres) {
  const manquants = [...new Set(titres)].filter((t) => !existsSync(cheminCache(t)))
  for (let i = 0; i < manquants.length; i += 50) {
    const lot = manquants.slice(i, i + 50)
    const url = 'https://fr.wikipedia.org/w/api.php?' + new URLSearchParams({
      action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1',
      titles: lot.join('|'), format: 'json', formatversion: '2', maxlag: '5',
    })
    let data
    for (let essai = 0; essai < 6 && !data; essai++) {
      await pause(1500)
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } })
      if (r.ok) data = await r.json()
      else await pause(1000 * Number(r.headers.get('retry-after') ?? 10 * (essai + 1)))
    }
    if (!data) throw new Error('Wikipédia injoignable (trop de requêtes ?)')
    // Suit les titres normalisés et les redirections jusqu'à la page finale.
    const vers = new Map()
    for (const n of data.query.normalized ?? []) vers.set(n.from, n.to)
    for (const r of data.query.redirects ?? []) vers.set(r.from, r.to)
    const pages = new Map(data.query.pages.map((p) => [p.title, p]))
    for (const t of lot) {
      let fin = t
      for (let k = 0; k < 4 && vers.has(fin); k++) fin = vers.get(fin)
      const page = pages.get(fin)
      writeFileSync(cheminCache(t), page && !page.missing ? page.revisions?.[0]?.slots?.main?.content ?? '' : '')
    }
    process.stdout.write(`  ${Math.min(i + 50, manquants.length)}/${manquants.length} articles téléchargés\n`)
  }
}
/** Simplifie le wikitexte : liens, modèles d'unités et de nombres, gras et italique. */
export function nettoyerWikitexte(t) {
  return t
    .replace(/<ref[^>]*\/>/g, ' ')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, ' ')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\{\{(?:unité|nobr|nombre|formatnum|date|nb|s-|siècle|lang\|[a-z]+)\|([^{}]*)\}\}/gi, (_, args) => args.replace(/\|/g, ' '))
    .replace(/'{2,}/g, '')
}
// Texte brut et texte nettoyé : un mot attendu peut se trouver dans l'un ou l'autre.
const article = (titre) => {
  const brut = readFileSync(cheminCache(titre), 'utf8')
  return brut && brut + '\n' + nettoyerWikitexte(brut)
}
const titreDe = (q) => decodeURIComponent(q.source.slice(PREFIXE.length)).replace(/_/g, ' ')

const iFichier = process.argv.indexOf('--fichier')
const fichiers = iFichier > 0 ? [process.argv[iFichier + 1]] : readdirSync(DATA).filter((f) => f.endsWith('.json'))
const lire = (f) => JSON.parse(readFileSync(join(DATA, f), 'utf8'))
const nouvellesSeulement = process.argv.includes('--nouvelles')
const iDepuis = process.argv.indexOf('--depuis')
const ref = iDepuis > 0 ? process.argv[iDepuis + 1] : 'HEAD'
const git = (...args) => execFileSync('git', args, { cwd: DATA, encoding: 'utf8', maxBuffer: 1 << 28 })

/** Questions d'un fichier absentes de la référence git, ou différentes de leur version d'alors. */
function nouvelles(f) {
  // Un fichier absent de la référence est entièrement nouveau ; toute autre erreur de git arrête le script.
  const existait = git('ls-tree', '--name-only', ref, '--', f).trim() !== ''
  const anciennes = new Map((existait ? JSON.parse(git('show', `${ref}:./${f}`)) : []).map((q) => [q.id, JSON.stringify(q)]))
  return lire(f).filter((q) => anciennes.get(q.id) !== JSON.stringify(q))
}
const questions = fichiers.flatMap(nouvellesSeulement ? nouvelles : lire)
if (nouvellesSeulement) {
  console.log(`${questions.length} questions ajoutées ou modifiées depuis ${ref}`)
  if (!questions.length && process.argv.includes('--strict')) {
    console.error('Rien à vérifier : lancer ce contrôle avant le commit, ou indiquer --depuis <référence>.')
    process.exit(1)
  }
}
const res = { ok: [], ko: [], calcul: [], sansSource: [], aRelire: [] }
await precharger(questions.filter((q) => q.source?.startsWith(PREFIXE)).map(titreDe))
const file = [...questions]
async function travailleur() {
  while (file.length) {
    const q = file.shift()
    if (['calcul', 'langue', 'evident'].includes(q.source)) { res.calcul.push(q); continue }
    if (!q.source?.startsWith(PREFIXE)) { res.sansSource.push(q); continue }
    const titre = titreDe(q)
    const texte = ' ' + normaliser(article(titre)) + ' '
    const groupes = attendus(q)
    if (!groupes) { res.aRelire.push(q); continue }
    if (!texte.trim()) { res.ko.push({ q, titre, raison: 'article introuvable' }); continue }
    const trouve = groupes.some((mots) => mots.every((m) => texte.includes(' ' + m + ' ') || texte.includes(' ' + m)))
    if (trouve) res.ok.push(q)
    else res.ko.push({ q, titre, raison: `absent : ${groupes.map((g) => g.join(' + ')).join(' | ')}` })
  }
}
await travailleur()

for (const { q, titre, raison } of res.ko) console.log(`✗ ${q.id} [${titre}] ${raison}\n    ${q.question}`)
for (const q of res.sansSource) console.log(`? ${q.id} sans source : ${q.question}`)
for (const q of res.aRelire) console.log(`~ ${q.id} vrai/faux sans mot-clé : ${q.question}`)
console.log(`\n${questions.length} questions : ${res.ok.length} vérifiées, ${res.calcul.length} calculs, règles de langue ou évidences, ${res.ko.length} échecs, ${res.sansSource.length} sans source, ${res.aRelire.length} à relire`)
if (process.argv.includes('--strict') && res.ko.length + res.sansSource.length + res.aRelire.length > 0) process.exit(1)
