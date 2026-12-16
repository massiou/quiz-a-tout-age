/**
 * SHA-256 et HMAC-SHA256 synchrones, en pur TypeScript.
 * WebCrypto ne propose que des fonctions asynchrones ; ici on a besoin de vérifier un lien
 * au moment où la page s'ouvre, sans attendre.
 */

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n))

export function sha256(donnees: Uint8Array): Uint8Array {
  const longueur = donnees.length
  const total = Math.ceil((longueur + 9) / 64) * 64
  const m = new Uint8Array(total)
  m.set(donnees)
  m[longueur] = 0x80
  const vue = new DataView(m.buffer)
  vue.setUint32(total - 8, Math.floor(longueur / 0x20000000))
  vue.setUint32(total - 4, (longueur * 8) >>> 0)

  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19])
  const w = new Uint32Array(64)
  for (let bloc = 0; bloc < total; bloc += 64) {
    for (let i = 0; i < 16; i++) w[i] = vue.getUint32(bloc + i * 4)
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }
    let [a, b, c, d, e, f, g, hh] = h
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0
      hh = g
      g = f
      f = e
      e = (d + t1) >>> 0
      d = c
      c = b
      b = a
      a = (t1 + t2) >>> 0
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh
  }
  const sortie = new Uint8Array(32)
  const vs = new DataView(sortie.buffer)
  h.forEach((v, i) => vs.setUint32(i * 4, v))
  return sortie
}

export function hmacSha256(cle: Uint8Array, message: Uint8Array): Uint8Array {
  const k = new Uint8Array(64)
  k.set(cle.length > 64 ? sha256(cle) : cle)
  const interne = new Uint8Array(64 + message.length)
  const externe = new Uint8Array(64 + 32)
  for (let i = 0; i < 64; i++) {
    interne[i] = k[i] ^ 0x36
    externe[i] = k[i] ^ 0x5c
  }
  interne.set(message, 64)
  externe.set(sha256(interne), 64)
  return sha256(externe)
}

export function versBase64Url(octets: Uint8Array): string {
  let binaire = ''
  for (const o of octets) binaire += String.fromCharCode(o)
  return btoa(binaire).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function depuisBase64Url(code: string): Uint8Array {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/')
  const binaire = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(binaire, (c) => c.charCodeAt(0))
}

/** Compare deux textes en temps constant (évite de deviner une signature caractère par caractère). */
export function egaux(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** Nombre aléatoire sûr, pour les codes de partie et les jetons. */
export function aleatoire(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n))
}
