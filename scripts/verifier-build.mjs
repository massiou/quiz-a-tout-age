// Vérifie la version publiée (dist/) avant le déploiement :
// politique de sécurité présente, aucun script ou style venu d'un autre site, aucun pisteur connu.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const dossier = process.argv[2] ?? 'dist'
const erreurs = []
const html = readFileSync(join(dossier, 'index.html'), 'utf8')

const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1]
if (!csp) erreurs.push('index.html : pas de politique de sécurité (CSP).')
else {
  if (!/script-src 'self'(;|$)/.test(csp)) erreurs.push(`CSP : script-src doit être limité à 'self' (${csp}).`)
  if (/unsafe-eval/.test(csp)) erreurs.push('CSP : unsafe-eval est interdit.')
  if (html.indexOf('Content-Security-Policy') > html.indexOf('<script')) erreurs.push('CSP : la balise doit venir avant le premier script.')
}
for (const [, attr, url] of html.matchAll(/<(?:script|link|iframe|img)[^>]*\s(src|href)="([^"]+)"/g)) {
  if (/^(https?:)?\/\//.test(url)) erreurs.push(`index.html : ressource externe interdite (${attr}=${url}).`)
}
if (/<script(?![^>]*\ssrc=)[^>]*>\s*\S/.test(html)) erreurs.push('index.html : script en ligne interdit par la CSP.')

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
