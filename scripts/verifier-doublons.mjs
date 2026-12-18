// Signale les questions ajoutées depuis un commit (par défaut HEAD) qui doublonnent une question existante :
// même texte de question (aux accents et à la ponctuation près), ou même article source et même bonne réponse.
// Les questions d'Actualité, les calculs et les règles de langue ne sont comparés que sur le texte.
//
//   node scripts/verifier-doublons.mjs                 compare au dernier commit
//   node scripts/verifier-doublons.mjs --depuis main   compare à une autre référence git
//   --strict : code de sortie 1 s'il y a des doublons
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const DATA = new URL('../src/data/', import.meta.url).pathname
const i = process.argv.indexOf('--depuis')
const ref = i > 0 ? process.argv[i + 1] : 'HEAD'
const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim()
const bonne = (q) => norm(q.type === 'qcm' ? q.choix[q.reponse] : q.reponse)
const SANS_SOURCE = ['calcul', 'langue', 'evident']

const toutes = []
const anciennes = new Set()
for (const f of readdirSync(DATA).filter((x) => x.endsWith('.json'))) {
  toutes.push(...JSON.parse(readFileSync(join(DATA, f), 'utf8')))
  try {
    for (const q of JSON.parse(execFileSync('git', ['show', `${ref}:src/data/${f}`], { encoding: 'utf8', maxBuffer: 1 << 28 }))) anciennes.add(q.id)
  } catch { /* fichier nouveau */ }
}

const parTexte = new Map()
const parFait = new Map()
const doublons = []
for (const q of toutes) {
  const nouvelle = !anciennes.has(q.id)
  const t = norm(q.question)
  if (parTexte.has(t) && nouvelle) doublons.push([q, parTexte.get(t), 'même question'])
  else if (!parTexte.has(t)) parTexte.set(t, q)
  if (q.type === 'vf' || q.theme === 'actualite' || SANS_SOURCE.includes(q.source)) continue
  const k = q.source + '|' + bonne(q)
  if (parFait.has(k) && nouvelle) doublons.push([q, parFait.get(k), 'même source et même réponse'])
  else if (!parFait.has(k)) parFait.set(k, q)
}
for (const [q, autre, raison] of doublons) console.log(`✗ ${q.id} (${raison} que ${autre.id})\n    ${q.question}\n    ${autre.question}`)
const n = toutes.filter((q) => !anciennes.has(q.id)).length
console.log(`\n${n} questions ajoutées depuis ${ref} : ${doublons.length} doublon(s)`)
if (process.argv.includes('--strict') && doublons.length) process.exit(1)
