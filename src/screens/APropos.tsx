import { Ecran } from '../ui/Bouton'
import type { Question } from '../types'

export function APropos({ questions, onRetour }: { questions: Question[]; onRetour: () => void }) {
  const wiki = questions.filter((q) => q.source?.startsWith('https://fr.wikipedia.org/')).length
  const calcul = questions.filter((q) => q.source === 'calcul').length
  const langue = questions.filter((q) => q.source === 'langue').length
  return (
    <Ecran titre="À propos" retour={onRetour}>
      <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow">
        <h2 className="text-lg font-bold">D'où viennent les questions ?</h2>
        <p>
          Les {questions.length} questions sont rédigées pour le jeu et adaptées à chaque âge. {wiki} d'entre elles sont vérifiées à partir d'un article
          de <a className="text-indigo-600 underline" href="https://fr.wikipedia.org/">Wikipédia en français</a>, indiqué sous l'explication de chaque
          réponse. Les autres sont des calculs ({calcul}), des règles de langue française ({langue}) ou des observations courantes.
        </p>
        <p>
          Les faits vérifiés proviennent des articles de Wikipédia, publiés sous licence{' '}
          <a className="text-indigo-600 underline" href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr">Creative Commons Attribution – Partage dans les mêmes conditions 4.0</a>.
          Merci aux contributeurs et contributrices de Wikipédia.
        </p>
        <p className="text-sm text-indigo-900/60">
          Les questions et explications, rédigées pour le jeu, sont partagées sous la même licence CC BY-SA 4.0.
        </p>
      </section>
      <section className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow">
        <h2 className="text-lg font-bold">Une erreur ?</h2>
        <p>Tu peux corriger ou masquer une question depuis l'écran « Questions ». La correction reste sur cet appareil et peut être exportée.</p>
      </section>
    </Ecran>
  )
}
