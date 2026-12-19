import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { compterVisite } from './stats'
import { registerSW } from 'virtual:pwa-register'

// Lien de connexion de la page admin arrivé sur l'accueil (le Site URL de Supabase) : on le renvoie à la page admin.
if (/(^|[#&])(access_token|error_description)=/.test(location.hash)) location.replace(`admin.html${location.hash}`)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

compterVisite()

// Nouvelle version publiée : la page se recharge dès que la nouvelle version est prête, au lieu d'attendre la visite suivante.
registerSW({ immediate: true })
