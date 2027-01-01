// Vérifie la version publiée (dist/) avant le déploiement :
// politique de sécurité présente, aucun script ou style venu d'un autre site, aucun pisteur connu.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const dossier = process.argv[2] ?? 'dist'
const erreurs = []
// Chaque page publiée (le jeu et la page admin) doit avoir sa CSP et aucune ressource externe.
for (const page of readdirSync(dossier).filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(join(dossier, page), 'utf8')
  const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1]
  if (!csp) erreurs.push(`${page} : pas de politique de sécurité (CSP).`)
  else {
    if (!/script-src 'self'(;|$)/.test(csp)) erreurs.push(`${page} : script-src doit être limité à 'self' (${csp}).`)
    if (/unsafe-eval/.test(csp)) erreurs.push(`${page} : unsafe-eval est interdit.`)
    if (html.indexOf('Content-Security-Policy') > html.indexOf('<script')) erreurs.push(`${page} : la balise CSP doit venir avant le premier script.`)
  }
  for (const [, attr, url] of html.matchAll(/<(?:script|link|iframe|img)[^>]*\s(src|href)="([^"]+)"/g)) {
    if (/^(https?:)?\/\//.test(url)) erreurs.push(`${page} : ressource externe interdite (${attr}=${url}).`)
  }
  if (/<script(?![^>]*\ssrc=)[^>]*>\s*\S/.test(html)) erreurs.push(`${page} : script en ligne interdit par la CSP.`)
}
if (!readdirSync(dossier).includes('index.html')) erreurs.push('index.html manquant.')
else {
  // Aperçu des liens partagés : adresse complète, image publiée, et assez légère (WhatsApp en accepte 600 ko, on garde de la marge).
  const image = readFileSync(join(dossier, 'index.html'), 'utf8').match(/<meta property="og:image" content="https:\/\/[^/"]+\/([^"]+)"/)?.[1]
  if (!image) erreurs.push('index.html : image d\'aperçu (og:image) absente ou sans adresse complète.')
  else if (!existsSync(join(dossier, image))) erreurs.push(`${image} : image d'aperçu des liens manquante.`)
  else if (statSync(join(dossier, image)).size > 300_000) erreurs.push(`${image} : image d'aperçu trop lourde (300 ko au plus).`)
}

const PISTEURS = [
  'google-analytics.com', 'googletagmanager.com', 'doubleclick.net', 'facebook.net', 'connect.facebook', 'hotjar', 'segment.io', 'mixpanel',
  'amplitude.com', 'sentry.io', 'plausible.io', 'matomo', 'clarity.ms', 'tiktok', 'adservice', 'gtag(',
]
const fichiers = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? fichiers(join(d, f)) : [join(d, f)]))
for (const f of fichiers(dossier).filter((f) => /\.(js|html|css|webmanifest)$/.test(f))) {
  const contenu = readFileSync(f, 'utf8')
  for (const p of PISTEURS) if (contenu.includes(p)) erreurs.push(`${f} : référence à un pisteur (${p}).`)
}

if (erreurs.length) {
  console.error(erreurs.map((e) => `✗ ${e}`).join('\n'))
  process.exit(1)
}
console.log(`✓ ${dossier} : CSP en place, aucune ressource externe, aucun pisteur.`)
