import type { Niveau, ThemeId } from './types'

/** `niveauMin` : thème réservé aux joueurs de ce niveau et plus (ses questions ne sont écrites que pour eux). */
export const THEMES: { id: ThemeId; nom: string; emoji: string; bg: string; text: string; ring: string; niveauMin?: Niveau }[] = [
  { id: 'maths', nom: 'Maths', emoji: '🔢', bg: 'bg-blue-500', text: 'text-blue-600', ring: 'ring-blue-500' },
  { id: 'francais', nom: 'Français', emoji: '📚', bg: 'bg-red-500', text: 'text-red-600', ring: 'ring-red-500' },
  { id: 'histoire-geo', nom: 'Histoire-géo', emoji: '🌍', bg: 'bg-orange-500', text: 'text-orange-600', ring: 'ring-orange-500' },
  { id: 'sciences', nom: 'Sciences', emoji: '🔬', bg: 'bg-green-600', text: 'text-green-700', ring: 'ring-green-600' },
  { id: 'nature', nom: 'Nature', emoji: '🌿', bg: 'bg-yellow-500', text: 'text-yellow-700', ring: 'ring-yellow-500' },
  { id: 'divertissement', nom: 'Divertissement', emoji: '🎬', bg: 'bg-violet-500', text: 'text-violet-600', ring: 'ring-violet-500' },
  { id: 'sport', nom: 'Sport', emoji: '⚽', bg: 'bg-teal-500', text: 'text-teal-700', ring: 'ring-teal-500' },
  { id: 'jeux-video', nom: 'Jeux vidéo', emoji: '🎮', bg: 'bg-fuchsia-500', text: 'text-fuchsia-600', ring: 'ring-fuchsia-500' },
  { id: 'mythologie', nom: 'Mythologie', emoji: '🏛️', bg: 'bg-cyan-600', text: 'text-cyan-700', ring: 'ring-cyan-600' },
  { id: 'nba', nom: 'NBA', emoji: '🏀', bg: 'bg-amber-600', text: 'text-amber-700', ring: 'ring-amber-600', niveauMin: 5 },
  { id: 'musique-classique', nom: 'Musique classique', emoji: '🎻', bg: 'bg-rose-700', text: 'text-rose-800', ring: 'ring-rose-700', niveauMin: 5 },
  { id: 'cuisine', nom: 'Cuisine', emoji: '🍳', bg: 'bg-lime-600', text: 'text-lime-700', ring: 'ring-lime-600', niveauMin: 5 },
  { id: 'actualite', nom: 'Actualité', emoji: '📰', bg: 'bg-pink-500', text: 'text-pink-600', ring: 'ring-pink-500' },
]
export const theme = (id: ThemeId) => THEMES.find((t) => t.id === id)!
export const THEME_IDS: ThemeId[] = THEMES.map((t) => t.id)

/** Thèmes choisis en quelques mots : « tous (13) », « Maths et Nature », « 5 sur 13 ». */
export function resumeThemes(ids: readonly ThemeId[]): string {
  const choisis = THEMES.filter((t) => ids.includes(t.id))
  if (choisis.length === 0) return 'aucun'
  if (choisis.length === THEMES.length) return `tous (${THEMES.length})`
  return choisis.length <= 2 ? choisis.map((t) => t.nom).join(' et ') : `${choisis.length} sur ${THEMES.length}`
}

export const NIVEAUX: { niveau: Niveau; nom: string; ages: string; classe: string }[] = [
  { niveau: 1, nom: 'Pousse', ages: '4–6 ans', classe: 'Maternelle, CP' },
  { niveau: 2, nom: 'Explorateur', ages: '7–8 ans', classe: 'CE1, CE2' },
  { niveau: 3, nom: 'Aventurier', ages: '9–11 ans', classe: 'CM1, CM2, 6e' },
  { niveau: 4, nom: 'Expert', ages: '12–15 ans', classe: '5e à 3e' },
  { niveau: 5, nom: 'Maître', ages: '16 ans et +', classe: 'Lycée, adultes' },
]

export const AVATARS = ['🦊', '🐼', '🦁', '🐸', '🐙', '🦄', '🐯', '🐧', '🐨', '🦖', '🐝', '🐬']
