import { useState } from 'react'
import { Bouton, Ecran } from '../ui/Bouton'
import { ClavierPin } from '../ui/Pin'
import { definirPin, pinActif, pinValide, retirerPin } from '../securite/parental'
import { AGE_MIN, ageAutorise, classementActif, oublierProfils } from '../classement'
import type { Joueur } from '../types'
import { ParentsClassement } from './Classement'
import { chargerAccords, donnerAccord } from '../retours'
import { effacerTout, exporter, nomFichier, restaurer, verifierSauvegarde } from '../securite/sauvegarde'

type Etape = { kind: 'menu' } | { kind: 'pin'; premier?: string } | { kind: 'restaurer'; donnees: Parameters<typeof restaurer>[0]; resume: string } | { kind: 'effacer' }

/**
 * Espace parents : code parental, sauvegarde et restauration des profils, remise à zéro.
 * L'écran lui-même est protégé par le code quand il y en a un (voir App).
 */
export function Parents({ joueurs, onDonneesChangees, onConfidentialite, onRetour }: {
  joueurs: Joueur[]
  /** Les données ont été restaurées ou effacées : l'appli doit les relire. */
  onDonneesChangees: () => void
  onConfidentialite: () => void
  onRetour: () => void
}) {
  const [actif, setActif] = useState(pinActif)
  const [etape, setEtape] = useState<Etape>({ kind: 'menu' })
  const [pin, setPin] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [accords, setAccords] = useState(chargerAccords)
  const jeunes = joueurs.filter((j) => !ageAutorise(j))

  if (etape.kind === 'pin') {
    const confirmer = etape.premier !== undefined
    return (
      <Ecran titre={actif ? 'Changer le code' : 'Choisir un code'} retour={() => { setPin(''); setEtape({ kind: 'menu' }) }}>
        <p className="text-center text-lg">{confirmer ? 'Tape le code une deuxième fois pour confirmer.' : 'Choisis un code de 4 à 8 chiffres, que les enfants ne connaissent pas.'}</p>
        <form
          className="flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!pinValide(pin)) return
            if (!confirmer) {
              setEtape({ kind: 'pin', premier: pin })
              setPin('')
              return
            }
            if (pin !== etape.premier) {
              setMessage('Les deux codes ne sont pas les mêmes. Recommence.')
            } else {
              await definirPin(pin)
              setActif(true)
              setMessage('✓ Code parental enregistré.')
            }
            setPin('')
            setEtape({ kind: 'menu' })
          }}
        >
          <ClavierPin valeur={pin} onChange={setPin} />
          <Bouton type="submit" disabled={!pinValide(pin)}>{confirmer ? 'Confirmer' : 'Continuer'}</Bouton>
        </form>
      </Ecran>
    )
  }

  if (etape.kind === 'restaurer' || etape.kind === 'effacer') {
    const restauration = etape.kind === 'restaurer'
    return (
      <Ecran titre={restauration ? 'Restaurer la sauvegarde ?' : 'Tout effacer ?'} retour={() => setEtape({ kind: 'menu' })}>
        <p className="rounded-2xl bg-orange-100 p-4 font-bold">
          {restauration
            ? `${etape.resume} Les profils, badges, historiques et questions actuels de cet appareil seront remplacés.`
            : 'Tous les profils, badges, records, historiques et questions ajoutées seront effacés de cet appareil. Pense à faire une sauvegarde avant.'}
        </p>
        <div className="mt-auto flex flex-col gap-3">
          <Bouton
            onClick={() => {
              if (etape.kind === 'restaurer') restaurer(etape.donnees)
              else {
                oublierProfils() // profils des statistiques de jeu, effacés chez le service
                effacerTout()
              }
              setAccords(chargerAccords())
              onDonneesChangees()
              setMessage(restauration ? '✓ Sauvegarde restaurée.' : '✓ Toutes les données du jeu ont été effacées.')
              setEtape({ kind: 'menu' })
            }}
          >
            {restauration ? 'Oui, restaurer' : 'Oui, tout effacer'}
          </Bouton>
          <Bouton variante="secondaire" onClick={() => setEtape({ kind: 'menu' })}>Annuler</Bouton>
        </div>
      </Ecran>
    )
  }

  const telecharger = () => {
    const json = JSON.stringify(exporter(), null, 2)
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    Object.assign(document.createElement('a'), { href: url, download: nomFichier() }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage('✓ Sauvegarde téléchargée. Garde ce fichier en lieu sûr : il contient les prénoms et les résultats.')
  }
  const lireFichier = async (f: File) => {
    const r = verifierSauvegarde(await f.text())
    if (!r.ok) return setMessage(r.erreur)
    setEtape({ kind: 'restaurer', donnees: r.donnees, resume: `Sauvegarde valide : ${r.joueurs} joueur${r.joueurs > 1 ? 's' : ''}, ${r.parties} partie${r.parties > 1 ? 's' : ''}.` })
  }

  return (
    <Ecran titre="Espace parents" retour={onRetour}>
      {message && <p className="rounded-2xl bg-indigo-100 p-4 font-bold">{message}</p>}

      <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow">
        <h2 className="text-lg font-bold">🔒 Code parental</h2>
        <p className="text-sm text-indigo-900/70">
          {actif
            ? 'Le code est demandé pour ouvrir cet espace, l’éditeur de questions, et pour supprimer un joueur ou son historique.'
            : 'Sans code, un enfant peut supprimer un profil ou modifier les questions. Choisis un code pour protéger ces actions.'}
        </p>
        <Bouton variante={actif ? 'secondaire' : 'principal'} onClick={() => { setMessage(null); setEtape({ kind: 'pin' }) }}>
          {actif ? 'Changer le code' : 'Choisir un code'}
        </Bouton>
        {actif && (
          <Bouton variante="discret" onClick={() => { retirerPin(); setActif(false); setMessage('Code parental retiré.') }}>Retirer le code</Bouton>
        )}
      </section>

      {classementActif && <ParentsClassement joueurs={joueurs} />}

      {classementActif && jeunes.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow">
          <h2 className="text-lg font-bold">⚔️ Prénom dans les défis</h2>
          <p className="text-sm text-indigo-900/70">
            Quand un joueur termine un défi reçu par lien, la personne qui l'a envoyé voit son avatar et son score. Avant {AGE_MIN} ans, son
            prénom n'est envoyé que si un parent l'accepte ici. Il est gardé 7 jours chez Supabase.
          </p>
          {!actif && <p className="rounded-xl bg-orange-100 p-3 text-sm font-bold">Choisis d'abord un code parental, pour qu'un enfant ne puisse pas donner cet accord lui-même.</p>}
          {jeunes.map((j) => (
            <label key={j.id} className="flex min-h-11 items-center gap-3 font-bold">
              <input
                type="checkbox"
                className="h-6 w-6"
                disabled={!actif}
                checked={actif && accords.includes(j.id)}
                onChange={(e) => setAccords(donnerAccord(j.id, e.target.checked))}
              />
              <span>{j.avatar} J'accepte que le prénom de {j.nom} soit envoyé</span>
            </label>
          ))}
        </section>
      )}

      <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow">
        <h2 className="text-lg font-bold">💾 Sauvegarde</h2>
        <p className="text-sm text-indigo-900/70">
          Tout est gardé dans ce navigateur : vider ses données efface aussi les profils et les badges. Télécharge une sauvegarde pour les garder,
          ou pour les retrouver sur un autre appareil.
        </p>
        <Bouton variante="secondaire" onClick={telecharger}>⬇️ Télécharger une sauvegarde</Bouton>
        <label className="cursor-pointer rounded-2xl bg-white px-6 py-4 text-center text-xl font-bold text-indigo-700 shadow-[0_5px_0_#c7d2fe]">
          ⬆️ Restaurer une sauvegarde
          <input
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) lireFichier(f)
            }}
          />
        </label>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow">
        <h2 className="text-lg font-bold">🗑️ Remise à zéro</h2>
        <p className="text-sm text-indigo-900/70">Efface tous les profils, badges et questions ajoutées de cet appareil.</p>
        <Bouton variante="secondaire" onClick={() => setEtape({ kind: 'effacer' })}>Tout effacer</Bouton>
      </section>

      <button onClick={onConfidentialite} className="self-start font-bold text-indigo-600 underline">Confidentialité : ce qui est gardé, et où</button>
    </Ecran>
  )
}
