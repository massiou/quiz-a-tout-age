import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import { Admin } from './Admin'
import { registerSW } from 'virtual:pwa-register'

// Page admin : aucune visite n'est comptée ici (pas d'appel à compterVisite).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Admin />
  </StrictMode>,
)

registerSW({ immediate: true })
