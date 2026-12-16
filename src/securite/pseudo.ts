/**
 * Pseudos : on nettoie les caractères invisibles ou piégés, et on remplace les mots grossiers.
 * Le filtre vise les insultes courantes en français et en anglais, y compris écrites avec des chiffres
 * (« c0nn4rd ») ou des lettres répétées. Il ne peut pas tout attraper : l'hôte valide aussi chaque joueur.
 */

export const LONGUEUR_PSEUDO = 16

/** Mots courts : bloqués seulement s'ils forment un mot entier (pour ne pas refuser « Constance » ou « Raiponce »). */
const MOTS_ENTIERS = [
  'con', 'cons', 'conne', 'cul', 'pd', 'tg', 'fdp', 'ntm', 'nique', 'pute', 'putes', 'bite', 'zob', 'teub', 'sexe', 'sex',
  'pede', 'gouine', 'merdeux', 'chier', 'caca', 'kk', 'tepu', 'wtf', 'fck', 'fuk', 'dick', 'cock', 'shit', 'cunt', 'fag', 'slut',
  'porn', 'rape', 'viol', 'nazi', 'kkk', 'ss', 'tapette', 'salo', 'batar',
]
/** Mots plus longs : bloqués où qu'ils apparaissent dans le pseudo. */
const MOTS_PARTOUT = [
  'connard', 'connasse', 'salope', 'salaud', 'putain', 'encule', 'enculer', 'merde', 'couille', 'niquer', 'niktamer', 'niquetamere',
  'tamere', 'batard', 'bordel', 'branleur', 'branler', 'foutre', 'chatte', 'pouffiasse', 'pouffi', 'trouduc', 'troudcul', 'emmerde',
  'negre', 'negro', 'bougnoul', 'youpin', 'hitler', 'nazis', 'pedophile', 'porno', 'violer', 'suicide', 'tagueule', 'fuck', 'bitch',
  'whore', 'nigger', 'nigga', 'faggot', 'asshole', 'bastard', 'pussy', 'penis', 'vagin', 'zizi', 'clito', 'sodomi', 'mongol', 'trisomique',
]

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '!': 'i', '3': 'e', '4': 'a', '@': 'a', '5': 's', '$': 's', '7': 't', '8': 'b', '€': 'e', '9': 'g' }

/** Ramène un texte à des lettres simples : minuscules, sans accents, chiffres « leet » remplacés, lettres répétées réduites. */
export function squelette(texte: string): string {
  return texte
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[01!34@5$78€9]/g, (c) => LEET[c] ?? c)
    .replace(/[^a-z ]+/g, ' ')
    .replace(/(.)\1+/g, '$1')
}

const entiers = new Set(MOTS_ENTIERS.map(squelette))
const partout = MOTS_PARTOUT.map(squelette)

/** Retire les caractères de contrôle, invisibles ou d'inversion du sens d'écriture, et coupe à 16 caractères. */
export function nettoyerPseudo(nom: string): string {
  const propre = String(nom)
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Zl}\p{Zp}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  return Array.from(propre).slice(0, LONGUEUR_PSEUDO).join('').trim()
}

/** Le pseudo contient-il un mot grossier ? */
export function pseudoGrossier(nom: string): boolean {
  const s = squelette(nom)
  const mots = s.split(' ').filter(Boolean)
  const colle = mots.join('')
  if (mots.some((m) => entiers.has(m)) || entiers.has(colle)) return true
  return partout.some((m) => colle.includes(m))
}

/** Pseudo prêt à afficher chez les autres : nettoyé, et remplacé s'il est vide ou grossier. */
export function pseudoAffichable(nom: string, remplacement = 'Joueur mystère'): string {
  const n = nettoyerPseudo(nom)
  return !n || pseudoGrossier(n) ? remplacement : n
}
