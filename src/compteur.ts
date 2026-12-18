/**
 * Adresse du compteur GoatCounter à partir de son code (VITE_GOATCOUNTER), ou null s'il n'y en a pas ou s'il est mal écrit.
 * Fichier sans dépendance au navigateur : vite.config.ts s'en sert aussi pour la politique de sécurité (CSP).
 */
export function adresseCompteur(code: string | undefined): string | null {
  const c = code?.trim().toLowerCase()
  return c && /^[a-z0-9][a-z0-9-]{0,49}$/.test(c) ? `https://${c}.goatcounter.com` : null
}

/**
 * Adresse du service du classement (Supabase, VITE_SUPABASE_URL), réduite à son origine https, ou null si elle manque ou est mal écrite.
 * Utilisée aussi par vite.config.ts pour la politique de sécurité (CSP).
 */
export function adresseClassement(url: string | undefined): string | null {
  try {
    const u = new URL(url?.trim() ?? '')
    return u.protocol === 'https:' && !u.username && !u.password ? u.origin : null
  } catch {
    return null
  }
}
