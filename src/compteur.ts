/**
 * Adresse du compteur GoatCounter à partir de son code (VITE_GOATCOUNTER), ou null s'il n'y en a pas ou s'il est mal écrit.
 * Fichier sans dépendance au navigateur : vite.config.ts s'en sert aussi pour la politique de sécurité (CSP).
 */
export function adresseCompteur(code: string | undefined): string | null {
  const c = code?.trim().toLowerCase()
  return c && /^[a-z0-9][a-z0-9-]{0,49}$/.test(c) ? `https://${c}.goatcounter.com` : null
}
