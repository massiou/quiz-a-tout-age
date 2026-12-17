// Aide pour les questions du jour : liste les faits des derniers jours tirés des pages Wikipédia
// « Décembre 2026 », « Novembre 2026 »… et les sources déjà utilisées dans src/data/actualite.json.
//
//   NODE_USE_ENV_PROXY=1 node scripts/actualite-evenements.mjs [jours=30]
import { readFileSync } from 'node:fs'

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const UA = 'QuizVerifier/1.0 (verification de faits pour un quiz educatif; Node.js fetch)'
const jours = Number(process.argv[2] ?? 30)
const maintenant = new Date()

const pages = new Set()
for (let k = 0; k <= jours; k += 1) {
  const d = new Date(maintenant.getTime() - k * 86_400_000)
  const m = MOIS[d.getUTCMonth()]
  pages.add(m[0].toUpperCase() + m.slice(1) + ' ' + d.getUTCFullYear())
}

const simplifier = (t) => t
  .replace(/<ref[^>]*\/>/g, '')
  .replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '')
  .replace(/\{\{(?:date|nobr|nombre|pourcentage|période)\|([^{}]*)\}\}/gi, (_, a) => a.replace(/\|/g, ' ').replace(/-(?=\s|$)/g, ''))
  .replace(/\{\{lien\|[^{}]*texte=([^{}|]*)[^{}]*\}\}/gi, '$1')
  .replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2 ⟨$1⟩')
  .replace(/\[\[([^\]]*)\]\]/g, '$1')
  .replace(/'{2,}/g, '')

for (const titre of pages) {
  const url = 'https://fr.wikipedia.org/w/api.php?' + new URLSearchParams({
    action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: titre, format: 'json', formatversion: '2',
  })
  let data
  for (let essai = 0; essai < 6 && !data; essai++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } })
    if (r.ok) data = await r.json()
    else await new Promise((ok) => setTimeout(ok, 1000 * Number(r.headers.get('retry-after') ?? 10 * (essai + 1))))
  }
  if (!data) throw new Error('Wikipédia injoignable (trop de requêtes ?)')
  const page = data.query.pages[0]
  const texte = page.revisions?.[0]?.slots?.main?.content
  if (!texte) { console.log(`(page « ${titre} » introuvable)`); continue }
  console.log(`\n### ${titre} — https://fr.wikipedia.org/wiki/${encodeURIComponent(titre.replace(/ /g, '_'))}`)
  let section = ''
  for (const ligne of texte.split('\n')) {
    const s = ligne.match(/^==\s*([^=]+?)\s*==\s*$/)
    if (s) { section = s[1]; continue }
    if (/^\*/.test(ligne) && !/Décès|Références|Voir aussi/.test(section)) console.log(`[${section}] ${simplifier(ligne)}`)
  }
  await new Promise((ok) => setTimeout(ok, 1500))
}

const deja = JSON.parse(readFileSync(new URL('../src/data/actualite.json', import.meta.url), 'utf8'))
console.log('\n### Déjà utilisé (ne pas reprendre le même fait)')
for (const q of deja.slice(-400)) console.log(`${q.date} n${q.niveau} ${q.source} — ${q.question}`)
