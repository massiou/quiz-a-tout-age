import { useMemo, useState } from 'react'
import { Bouton, Ecran } from '../ui/Bouton'
import { NIVEAUX, THEMES, theme } from '../themes'
import { libelleSource } from '../banque'
import type { QuestionsPerso } from '../storage'
import { questionValide } from '../securite/sauvegarde'
import type { Niveau, Question, ThemeId } from '../types'

const PAGE = 30
const champ = 'w-full rounded-xl border-2 border-indigo-200 bg-white px-3 py-2 text-base outline-none focus:border-indigo-500'

function reponseLisible(q: Question) {
  if (q.type === 'qcm') return q.choix[q.reponse]
  if (q.type === 'vf') return q.reponse ? 'Vrai' : 'Faux'
  return q.reponse
}

export function Editeur({ base, perso, onChange, onRetour }: {
  base: Question[]
  perso: QuestionsPerso
  onChange: (p: QuestionsPerso) => void
  onRetour: () => void
}) {
  const [filtreTheme, setFiltreTheme] = useState<ThemeId | ''>('')
  const [filtreNiveau, setFiltreNiveau] = useState<Niveau | 0>(0)
  const [recherche, setRecherche] = useState('')
  const [seulementPerso, setSeulementPerso] = useState(false)
  const [limite, setLimite] = useState(PAGE)
  const [edition, setEdition] = useState<Question | null>(null)
  const [echange, setEchange] = useState(false)

  const idsBase = useMemo(() => new Set(base.map((q) => q.id)), [base])
  const masquees = new Set(perso.masquees)
  const toutes = useMemo(() => {
    const corrigees = base.map((q) => perso.questions[q.id] ?? q)
    const ajouts = Object.values(perso.questions).filter((q) => !idsBase.has(q.id))
    return [...ajouts, ...corrigees]
  }, [base, perso, idsBase])

  const terme = recherche.trim().toLowerCase()
  const filtrees = toutes.filter(
    (q) =>
      (!filtreTheme || q.theme === filtreTheme) &&
      (!filtreNiveau || q.niveau === filtreNiveau) &&
      (!seulementPerso || perso.questions[q.id] || masquees.has(q.id)) &&
      (!terme || q.question.toLowerCase().includes(terme) || String(reponseLisible(q)).toLowerCase().includes(terme)),
  )

  const enregistrer = (q: Question) => {
    onChange({ ...perso, questions: { ...perso.questions, [q.id]: q } })
    setEdition(null)
  }
  const annulerModif = (id: string) => {
    const { [id]: _, ...reste } = perso.questions
    onChange({ ...perso, questions: reste, masquees: perso.masquees.filter((m) => m !== id) })
  }
  const basculerMasque = (id: string) =>
    onChange({ ...perso, masquees: masquees.has(id) ? perso.masquees.filter((m) => m !== id) : [...perso.masquees, id] })

  if (edition) return <Formulaire initiale={edition} onAnnuler={() => setEdition(null)} onEnregistrer={enregistrer} />
  if (echange) return <Echange perso={perso} onChange={onChange} onRetour={() => setEchange(false)} />

  const nbPerso = Object.keys(perso.questions).length + perso.masquees.length
  return (
    <Ecran titre="Questions" retour={onRetour}>
      <div className="flex flex-wrap gap-2">
        <Bouton className="flex-1 !py-3 !text-lg" onClick={() => setEdition(nouvelle(filtreTheme || 'maths', filtreNiveau || 1))}>+ Nouvelle</Bouton>
        <Bouton variante="secondaire" className="!py-3 !text-lg" onClick={() => setEchange(true)}>Exporter / importer</Bouton>
      </div>

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <select aria-label="Thème" className={champ} value={filtreTheme} onChange={(e) => { setFiltreTheme(e.target.value as ThemeId | ''); setLimite(PAGE) }}>
          <option value="">Tous les thèmes</option>
          {THEMES.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}
        </select>
        <select aria-label="Niveau" className={champ} value={filtreNiveau} onChange={(e) => { setFiltreNiveau(Number(e.target.value) as Niveau | 0); setLimite(PAGE) }}>
          <option value={0}>Tous les niveaux</option>
          {NIVEAUX.map((n) => <option key={n.niveau} value={n.niveau}>Niveau {n.niveau} ({n.ages})</option>)}
        </select>
        <input aria-label="Rechercher" placeholder="Rechercher…" className={`${champ} col-span-2`} value={recherche} onChange={(e) => { setRecherche(e.target.value); setLimite(PAGE) }} />
      </section>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={seulementPerso} onChange={(e) => setSeulementPerso(e.target.checked)} className="h-5 w-5 accent-indigo-600" />
        Seulement mes ajouts et corrections ({nbPerso})
      </label>
      <p className="text-sm text-indigo-900/60">{filtrees.length} question{filtrees.length > 1 ? 's' : ''}</p>

      <ul className="flex flex-col gap-2">
        {filtrees.slice(0, limite).map((q) => {
          const th = theme(q.theme)
          const ajout = !idsBase.has(q.id)
          const modifiee = !ajout && !!perso.questions[q.id]
          const cachee = masquees.has(q.id)
          const src = libelleSource(q.source)
          return (
            <li key={q.id} className={`rounded-2xl bg-white p-3 shadow ${cachee ? 'opacity-50' : ''}`}>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className={`${th.bg} rounded-full px-2 py-0.5 text-white`}>{th.emoji} {th.nom}</span>
                <span className="rounded-full bg-indigo-100 px-2 py-0.5">Niveau {q.niveau}</span>
                {ajout && <span className="rounded-full bg-green-100 px-2 py-0.5 text-green-800">Ajoutée</span>}
                {modifiee && <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-yellow-800">Corrigée</span>}
                {cachee && <span className="rounded-full bg-gray-200 px-2 py-0.5">Masquée</span>}
              </div>
              <p className="mt-2 font-bold">{q.image ? `${q.image} ` : ''}{q.question}</p>
              <p className="text-sm">Réponse : <b>{reponseLisible(q)}</b></p>
              {src && (
                <p className="text-xs text-indigo-900/60">
                  Source : {src.url ? <a className="underline" href={src.url} target="_blank" rel="noreferrer">{src.texte}</a> : src.texte}
                </p>
              )}
              <div className="mt-2 flex flex-wrap gap-3 text-sm font-bold text-indigo-600">
                <button onClick={() => setEdition(q)}>Modifier</button>
                <button onClick={() => basculerMasque(q.id)}>{cachee ? 'Réafficher' : 'Masquer'}</button>
                {(modifiee || ajout) && <button onClick={() => annulerModif(q.id)}>{ajout ? 'Supprimer' : 'Annuler ma correction'}</button>}
              </div>
            </li>
          )
        })}
      </ul>
      {limite < filtrees.length && (
        <Bouton variante="secondaire" onClick={() => setLimite((l) => l + PAGE)}>Voir plus</Bouton>
      )}
    </Ecran>
  )
}

function nouvelle(t: ThemeId, niveau: Niveau): Question {
  return { id: `perso-${t}-${Date.now().toString(36)}`, theme: t, niveau, type: 'qcm', question: '', choix: ['', '', ''], reponse: 0, explication: '', source: '', valide: true }
}

/** Erreurs qui empêchent d'enregistrer une question. */
export function erreurs(q: Question): string[] {
  const e: string[] = []
  if (!q.question.trim()) e.push('Écris la question.')
  if (!q.explication.trim()) e.push("Ajoute une courte explication.")
  if (q.type === 'qcm') {
    const remplis = q.choix.map((c) => c.trim()).filter(Boolean)
    if (remplis.length < 2) e.push('Il faut au moins 2 choix.')
    if (new Set(remplis).size !== remplis.length) e.push('Deux choix sont identiques.')
    if (!q.choix[q.reponse]?.trim()) e.push('Coche la bonne réponse parmi les choix remplis.')
  }
  if (q.type === 'saisie' && !q.reponse.trim()) e.push('Écris la réponse attendue.')
  return e
}

function Formulaire({ initiale, onAnnuler, onEnregistrer }: { initiale: Question; onAnnuler: () => void; onEnregistrer: (q: Question) => void }) {
  const [q, setQ] = useState<Question>(initiale)
  const [tente, setTente] = useState(false)
  const errs = erreurs(q)
  const maj = (p: Partial<Question>) => setQ((x) => ({ ...x, ...p }) as Question)

  const changerType = (type: Question['type']) => {
    const commun = { id: q.id, theme: q.theme, niveau: q.niveau, question: q.question, explication: q.explication, image: q.image, source: q.source, valide: true }
    if (type === 'qcm') setQ({ ...commun, type, choix: q.type === 'qcm' ? q.choix : ['', '', ''], reponse: 0 })
    if (type === 'vf') setQ({ ...commun, type, reponse: true })
    if (type === 'saisie') setQ({ ...commun, type, reponse: '' })
  }
  const valider = () => {
    setTente(true)
    if (errs.length) return
    const propre: Question =
      q.type === 'qcm'
        ? (() => {
            const gardes = q.choix.map((c, i) => [c.trim(), i] as const).filter(([c]) => c)
            return { ...q, choix: gardes.map(([c]) => c), reponse: gardes.findIndex(([, i]) => i === q.reponse) }
          })()
        : q.type === 'saisie'
          ? { ...q, reponse: q.reponse.trim(), variantes: (q.variantes ?? []).map((v) => v.trim()).filter(Boolean) }
          : q
    onEnregistrer({ ...propre, question: q.question.trim(), explication: q.explication.trim(), source: q.source?.trim() || undefined, image: q.image?.trim() || undefined })
  }

  return (
    <Ecran titre={initiale.question ? 'Modifier la question' : 'Nouvelle question'} retour={onAnnuler}>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm font-bold">Thème
          <select className={champ} value={q.theme} onChange={(e) => maj({ theme: e.target.value as ThemeId })}>
            {THEMES.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}
          </select>
        </label>
        <label className="text-sm font-bold">Niveau
          <select className={champ} value={q.niveau} onChange={(e) => maj({ niveau: Number(e.target.value) as Niveau })}>
            {NIVEAUX.map((n) => <option key={n.niveau} value={n.niveau}>{n.niveau} · {n.ages}</option>)}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Type de question">
        {([['qcm', 'Choix multiples'], ['vf', 'Vrai / Faux'], ['saisie', 'Réponse à taper']] as const).map(([t, l]) => (
          <button key={t} role="radio" aria-checked={q.type === t} onClick={() => changerType(t)} className={`rounded-xl px-2 py-2 text-sm font-bold ${q.type === t ? 'bg-indigo-600 text-white' : 'bg-white'}`}>{l}</button>
        ))}
      </div>

      <label className="text-sm font-bold">Question
        <textarea className={champ} rows={2} value={q.question} onChange={(e) => maj({ question: e.target.value })} />
      </label>
      <label className="text-sm font-bold">Image (un ou plusieurs emojis, facultatif)
        <input className={champ} value={q.image ?? ''} onChange={(e) => maj({ image: e.target.value })} placeholder="🦒" />
      </label>

      {q.type === 'qcm' && (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-bold">Choix (coche la bonne réponse)</legend>
          {q.choix.map((c, i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="radio" name="bonne" aria-label={`Bonne réponse : choix ${i + 1}`} checked={q.reponse === i} onChange={() => maj({ reponse: i })} className="h-6 w-6 accent-green-600" />
              <input className={champ} value={c} placeholder={`Choix ${i + 1}`} onChange={(e) => maj({ choix: q.choix.map((x, k) => (k === i ? e.target.value : x)) })} />
            </div>
          ))}
          {q.choix.length < 4 && <button className="self-start text-sm font-bold text-indigo-600" onClick={() => maj({ choix: [...q.choix, ''] })}>+ Ajouter un choix</button>}
        </fieldset>
      )}
      {q.type === 'vf' && (
        <div className="grid grid-cols-2 gap-2">
          {[true, false].map((v) => (
            <button key={String(v)} onClick={() => maj({ reponse: v })} className={`rounded-xl py-3 font-bold ${q.reponse === v ? 'bg-green-600 text-white' : 'bg-white'}`}>{v ? 'Vrai' : 'Faux'}</button>
          ))}
        </div>
      )}
      {q.type === 'saisie' && (
        <>
          <label className="text-sm font-bold">Réponse attendue
            <input className={champ} value={q.reponse} onChange={(e) => maj({ reponse: e.target.value })} />
          </label>
          <label className="text-sm font-bold">Autres écritures acceptées (séparées par des virgules)
            <input className={champ} value={(q.variantes ?? []).join(', ')} onChange={(e) => maj({ variantes: e.target.value.split(',') })} />
          </label>
          <p className="text-xs text-indigo-900/60">Les accents, majuscules et articles (le, la, l', un…) sont ignorés automatiquement.</p>
        </>
      )}

      <label className="text-sm font-bold">Explication affichée après la réponse
        <textarea className={champ} rows={2} value={q.explication} onChange={(e) => maj({ explication: e.target.value })} />
      </label>
      <label className="text-sm font-bold">Source (lien Wikipédia, ou « calcul », « langue »)
        <input className={champ} value={q.source ?? ''} onChange={(e) => maj({ source: e.target.value })} placeholder="https://fr.wikipedia.org/wiki/…" />
      </label>

      {tente && errs.length > 0 && (
        <ul className="rounded-xl bg-red-100 p-3 text-sm font-bold text-red-800">{errs.map((e) => <li key={e}>{e}</li>)}</ul>
      )}
      <div className="mt-auto flex gap-2">
        <Bouton variante="secondaire" className="flex-1" onClick={onAnnuler}>Annuler</Bouton>
        <Bouton className="flex-1" onClick={valider}>Enregistrer</Bouton>
      </div>
    </Ecran>
  )
}

function Echange({ perso, onChange, onRetour }: { perso: QuestionsPerso; onChange: (p: QuestionsPerso) => void; onRetour: () => void }) {
  const json = JSON.stringify(perso, null, 2)
  const [message, setMessage] = useState('')
  const [texte, setTexte] = useState('')

  const copier = async () => {
    try {
      await navigator.clipboard.writeText(json)
      setMessage('Copié ✓')
    } catch {
      setMessage('Copie impossible ici : sélectionne le texte et copie-le à la main.')
    }
  }
  const telecharger = () => {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'mes-questions.json' })
    a.click()
    URL.revokeObjectURL(url)
  }
  const importer = (brut: string) => {
    try {
      if (brut.length > 2_000_000) throw new Error()
      const p = JSON.parse(brut) as QuestionsPerso
      if (typeof p !== 'object' || !p || typeof p.questions !== 'object' || !p.questions || !Array.isArray(p.masquees)) throw new Error()
      // Seules les questions bien formées sont gardées (champs attendus, tailles raisonnables, liens https).
      const questions = Object.fromEntries(Object.entries(p.questions).filter(([id, q]) => questionValide(q) && q.id === id)) as QuestionsPerso['questions']
      const masquees = p.masquees.filter((m): m is string => typeof m === 'string' && m.length <= 80)
      const ignorees = Object.keys(p.questions).length - Object.keys(questions).length
      const invalides = Object.values(questions).filter((q) => erreurs(q).length > 0).length
      onChange({ questions: { ...perso.questions, ...questions }, masquees: [...new Set([...perso.masquees, ...masquees])] })
      setMessage(`Importé ✓ ${Object.keys(questions).length} question(s)${invalides ? `, dont ${invalides} incomplète(s) à revoir` : ''}${ignorees ? `. ${ignorees} ignorée(s) car mal formée(s)` : ''}.`)
      setTexte('')
    } catch {
      setMessage("Ce texte n'est pas un export valide.")
    }
  }

  return (
    <Ecran titre="Exporter / importer" retour={onRetour}>
      <p>Tes ajouts et corrections restent sur cet appareil. Exporte-les pour les garder, les envoyer à quelqu'un ou les ajouter au jeu pour tout le monde.</p>
      <div className="flex flex-wrap gap-2">
        <Bouton onClick={copier}>Copier</Bouton>
        <Bouton variante="secondaire" onClick={telecharger}>Télécharger le fichier</Bouton>
      </div>
      <textarea readOnly aria-label="Export" className={`${champ} font-mono text-xs`} rows={8} value={json} />
      <h2 className="text-lg font-bold">Importer</h2>
      <textarea aria-label="Texte à importer" className={`${champ} font-mono text-xs`} rows={5} placeholder="Colle ici un export…" value={texte} onChange={(e) => setTexte(e.target.value)} />
      <div className="flex flex-wrap items-center gap-2">
        <Bouton variante="secondaire" disabled={!texte.trim()} onClick={() => importer(texte)}>Importer le texte</Bouton>
        <label className="cursor-pointer font-bold text-indigo-600 underline">
          ou choisir un fichier
          <input type="file" accept="application/json,.json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) importer(await f.text()) }} />
        </label>
      </div>
      {message && <p className="rounded-xl bg-indigo-50 p-3 font-bold">{message}</p>}
    </Ecran>
  )
}
