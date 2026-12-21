/** Workbox installe la version en arrière-plan. Seul l'accueil peut recharger la page. */
export function creerMiseAJour(recharger: () => void) {
  let accueil = false
  let prete = false
  let rechargement = false

  function appliquer() {
    if (accueil && prete && !rechargement) {
      rechargement = true
      recharger()
    }
  }

  return {
    accueilDisponible(disponible: boolean) {
      accueil = disponible
      appliquer()
    },
    versionPrete() {
      prete = true
      appliquer()
    },
  }
}

export const miseAJour = creerMiseAJour(() => window.location.reload())

export function surveillerVersion(inscription?: ServiceWorkerRegistration) {
  if (!inscription) return
  let enCours = false
  async function verifier() {
    if (enCours || document.hidden || !navigator.onLine || inscription?.installing) return
    enCours = true
    try {
      await inscription?.update()
    } catch {
      // Un réseau annoncé disponible peut encore être inaccessible au réveil.
    } finally {
      enCours = false
    }
  }

  document.addEventListener('visibilitychange', verifier)
  window.addEventListener('online', verifier)
  window.addEventListener('pageshow', verifier)
  window.setInterval(verifier, 5 * 60_000)
  void verifier()
}
