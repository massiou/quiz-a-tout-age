import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { execFileSync } from 'node:child_process'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { adresseClassement, adresseCompteur } from './src/compteur.ts'

/**
 * Politique de sécurité du contenu (CSP), ajoutée dans une balise <meta> car GitHub Pages ne permet pas d'envoyer d'en-têtes.
 * Seuls les scripts du site lui-même peuvent s'exécuter, et la page ne peut se connecter qu'au service PeerJS du jeu à distance
 * (et au compteur de visites GoatCounter et au service du classement, s'ils sont configurés).
 * Elle n'est ajoutée qu'à la version publiée : le serveur de développement de Vite a besoin de scripts en ligne.
 */
export function politiqueSecurite(env: Record<string, string>): string {
  const hote = env.VITE_PEER_HOST || '0.peerjs.com'
  const securise = env.VITE_PEER_HOST ? env.VITE_PEER_SECURE !== 'false' : true
  const port = env.VITE_PEER_HOST && env.VITE_PEER_PORT ? `:${env.VITE_PEER_PORT}` : ''
  const peer = securise ? `https://${hote}${port} wss://${hote}${port}` : `http://${hote}${port} ws://${hote}${port}`
  // Service qui fournit les identifiants du relais TURN, s'il y en a un (les relais eux-mêmes passent par WebRTC, hors CSP).
  const relais = env.VITE_TURN_CREDENTIALS_URL ? ` ${new URL(env.VITE_TURN_CREDENTIALS_URL).origin}` : ''
  // Compteur de visites GoatCounter, s'il y en a un (voir src/stats.ts) : sans cookie, l'adresse IP n'est pas gardée.
  const compteur = adresseCompteur(env.VITE_GOATCOUNTER)
  const stats = compteur ? ` ${compteur}` : ''
  // Service du classement de la semaine (Supabase, voir src/classement.ts), s'il y en a un.
  const service = env.VITE_SUPABASE_CLE ? adresseClassement(env.VITE_SUPABASE_URL) : null
  const classement = service ? ` ${service}` : ''
  return [
    "default-src 'self'",
    "script-src 'self'",
    // Les largeurs des barres de progression et les couleurs d'avatar sont des styles en ligne posés par React.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self' ${peer}${relais}${stats}${classement}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "media-src 'none'",
    "object-src 'none'",
    "frame-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    ...(securise ? ['upgrade-insecure-requests'] : []),
  ].join('; ')
}

/**
 * Numéro de version affiché sur l'accueil : date du dernier commit et son identifiant court (ex. 2026.12.19 · 88279bd).
 * Le site est publié à chaque commit sur main, donc ce numéro dit exactement quelle version tourne.
 */
export function numeroVersion(): string {
  try {
    const [date, hash] = execFileSync('git', ['log', '-1', '--format=%cs|%h'], { encoding: 'utf8' }).trim().split('|')
    return `${date.replaceAll('-', '.')} · ${hash}`
  } catch {
    return 'dev'
  }
}

/** Nom du fichier publié pour les questions d'un thème : src/data/maths.json → questions-maths. */
export function nomFichierQuestions(module: string): string {
  return `questions-${module.split(/[\\/]/).pop()!.replace('.json', '')}`
}

function securite(env: Record<string, string>): Plugin {
  return {
    name: 'quiz-securite',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      // Juste après <meta charset>, avant tout script, pour que la politique s'applique à toute la page.
      handler: (html) =>
        html.replace(
          /(<meta charset="UTF-8" \/>)/,
          `$1\n    <meta http-equiv="Content-Security-Policy" content="${politiqueSecurite(env)}" />` +
            // Ne transmet pas l'adresse du jeu (qui peut contenir un défi) aux sites ouverts depuis l'appli, comme Wikipédia.
            `\n    <meta name="referrer" content="no-referrer" />`,
        ),
    },
  }
}

export default defineConfig(({ mode }) => ({
  base: './',
  define: { __VERSION__: JSON.stringify(numeroVersion()) },
  // Deux pages : le jeu, et la page admin (admin.html, réservée à l'admin par la base, voir supabase/admin.sql).
  build: {
    rolldownOptions: {
      input: { main: 'index.html', admin: 'admin.html' },
      output: {
        // Un fichier par thème : une publication ne fait retélécharger que les thèmes modifiés, et aucun fichier
        // n'approche la limite de taille du cache hors ligne (voir maximumFileSizeToCacheInBytes).
        codeSplitting: { groups: [{ test: /src[\\/]data[\\/][\w-]+\.json$/, name: nomFichierQuestions, debugName: 'questions' }] },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    securite(loadEnv(mode, process.cwd(), 'VITE_')),
    VitePWA({
      registerType: 'autoUpdate',
      // La page admin n'est jamais remplacée par le jeu hors ligne.
      workbox: {
        navigateFallbackDenylist: [/admin\.html$/],
        // Au-delà de cette taille pour un seul fichier (2 Mio par défaut), le build échoue et le site n'est plus publié.
        // Chaque thème a son fichier, qui grossit d'environ 10 ko par jour.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Quiz à tout âge',
        short_name: 'Quiz',
        description: 'Questions-réponses de culture générale pour jouer en famille, chacun à son niveau.',
        lang: 'fr',
        theme_color: '#4f46e5',
        background_color: '#eef2ff',
        display: 'standalone',
        start_url: '.',
        icons: [
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'node' },
}))
