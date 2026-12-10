import { SIGNAL_TEXT, STABLE_PCT, STRONG_DEMAND, WEAK_DEMAND } from '@/lib/data'
import { TaskRulesTable } from '@/components/methodology/ResultTables'
import { List, Note, P, Section, Sub, Terms } from './Prose'

// Section 6 de la page Méthode : des tâches OaSIS aux types (une règle, sans IA), aux fiches (rédigées
// par IA) et à la page Tâches (demande, signal, tendance).
export default function TasksSection() {
  return (
    <Section title="6. Des tâches aux fiches"
      lead="Les tâches et les interventions des fiches partent de la description officielle de chaque métier : ses « Fonctions principales » dans OaSIS.">
      <Sub title="Le type d'une tâche : une règle, sans IA">
        <P>{'Chaque tâche OaSIS reçoit l\'un des 10 types selon les mots qu\'elle contient. La première règle qui correspond l\'emporte.'}</P>
        <P>{'Une tâche qui commence par un verbe de jugement (superviser, conseiller, analyser, négocier…) n\'a pas de type : elle n\'est pas retenue.'}</P>
        <div className="mt-2"><TaskRulesTable /></div>
      </Sub>

      <Sub title="La fiche d'un métier : rédigée par IA">
        <P>{'Claude (dans Claude Code) rédige chaque fiche à partir des seules tâches OaSIS du métier, avec une consigne versionnée.'}</P>
        <List items={[
          'Au plus 5 tâches automatisables, chacune avec un nom d\'action et 1 ou 2 phrases fidèles à OaSIS.',
          'Chaque tâche reprend au moins une tâche OaSIS typée, et affiche le type de la première.',
          'Les tâches surtout humaines ou de jugement sont laissées de côté.',
          'Au plus 3 interventions, chacune sur une tâche différente : l\'approche (outil existant, automatisation de processus ou assistant IA), comment, et ce qui reste humain.',
        ]} />
        <P>{'Un script contrôle ces règles, et la fidélité des phrases se relit. Une fiche n\'est jamais retouchée à la main : elle est supprimée, puis rédigée de nouveau.'}</P>
        <Note title="Un point de départ, pas une recommandation">
          {'Une intervention ne tient compte ni des volumes, ni des coûts, ni des outils déjà en place, ni de la faisabilité.'}
        </Note>
      </Sub>

      <Sub title="Les mesures de la page Tâches et de la fiche">
        <Terms items={[
          { term: 'Demande d\'une tâche', text: 'Les offres des 12 derniers mois des métiers classés qui la font. Les offres ne décrivent pas les tâches : un métier compte dans chacune des siennes.' },
          { term: 'Signal d\'une tâche', text: `Fort quand la tâche pèse ${SIGNAL_TEXT.fort}, moyen ${SIGNAL_TEXT.moyen}, faible en dessous (${SIGNAL_TEXT.faible}).` },
          { term: 'Tendance', text: `L'évolution sur un an de la part des offres de ces métiers : la moyenne de leur Dynamique, pondérée par leurs offres un an plus tôt. Elle est stable entre −${STABLE_PCT}\u00a0% et +${STABLE_PCT}\u00a0%.` },
          { term: 'Signal d\'une fiche', text: `Il vient du score Demande : fort à partir de ${STRONG_DEMAND}, faible jusqu'à ${WEAK_DEMAND}.` },
        ]} />
      </Sub>
    </Section>
  )
}
