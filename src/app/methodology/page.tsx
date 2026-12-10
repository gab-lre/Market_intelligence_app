import { getMethodology, getPublication, summarizeRobustness } from '@/lib/data'
import PageHeader from '@/components/PageHeader'
import ComparisonSection from '@/components/methodology/ComparisonSection'
import { List, Note, P, Section, Sub, Terms } from '@/components/methodology/Prose'
import { RobustnessTable, WeightsTable } from '@/components/methodology/ResultTables'
import TasksSection from '@/components/methodology/TasksSection'
import { formatDecimal, formatInt, formatMonth } from '@/components/occupations/display'

// Page Méthode : comment les métiers sont choisis et classés, d'où viennent les tâches et les
// interventions, et ce que les chiffres permettent de conclure. Chaque section s'ouvre sur une phrase
// d'essentiel, puis des sous-parties courtes (briques dans Prose.tsx). Le texte décrit des RÈGLES
// (seuils, formule) ; tous les RÉSULTATS viennent de Supabase.

const STAT = 'flex-1 border-t sm:border-t-0 sm:border-l border-[#F0F2F4] pt-4 sm:pt-0 sm:pl-6 first:border-0 first:pt-0 first:pl-0'

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className={STAT}>
      <p className="text-[20px] font-bold text-[#1A1C1E] leading-none">{value}</p>
      <p className="text-[12px] text-[#707478] font-medium mt-2">{label}</p>
    </div>
  )
}

export default async function MethodologyPage() {
  const [m, { publication: pub }] = await Promise.all([getMethodology(), getPublication()])
  const period = (name: string) => {
    const p = m.periods.find(x => x.period === name)
    return p ? `${formatMonth(p.start_month)} – ${formatMonth(p.end_month)}` : '—'
  }
  const main = m.weights.find(w => w.is_main)?.label ?? '—'
  const { minSpearman, minTop20Kept } = summarizeRobustness(m.robustness)

  return (
    <div className="w-full flex-1 flex flex-col gap-2">
      <PageHeader title="Méthode"
        subtitle="Comment les métiers sont choisis et classés, d'où viennent les tâches et les interventions, et ce que les chiffres permettent de conclure." />

      <Section title="1. Les données"
        lead="Tout part des offres d'emploi du Guichet-Emplois, le site d'emploi du gouvernement du Canada.">
        <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
          <Stat value={pub ? `${formatMonth(pub.first_month)} – ${formatMonth(pub.last_month)}` : '—'} label="Période couverte" />
          <Stat value={formatInt(pub?.n_postings_all ?? null)} label="Offres publiées" />
          <Stat value={formatInt(pub?.n_postings_unique ?? null)} label="Offres uniques, la base des calculs" />
        </div>
        <Sub title="Chaque offre compte une fois">
          <P>{'Une offre republiée (le même contenu, publié 1 à 60 jours plus tôt) et un doublon exact ne comptent qu\'une fois.'}</P>
        </Sub>
        <Sub title="Des parts, pas des volumes">
          <P>{'Le nombre d\'offres publiées a été divisé par 2 depuis 2025. On compare donc toujours des parts : les offres d\'un métier divisées par les offres du Canada sur la même période.'}</P>
        </Sub>
        <Sub title="Les périodes comparées">
          <Terms items={[
            { term: 'Sur 12 mois', text: `Les 12 derniers mois (${period('recent_12m')}), comparés aux 12 mois précédents (${period('prev_12m')}).` },
            { term: 'Sur 3 mois', text: `Les 3 derniers mois (${period('recent_3m')}), comparés aux mêmes mois un an plus tôt (${period('prev_3m')}). Comparer les mêmes mois écarte les effets de saison.` },
          ]} />
        </Sub>
      </Section>

      <Section title="2. Les métiers suivis"
        lead="L'app suit les métiers de bureau dont le travail peut le plus être confié à un logiciel ou à l'IA, et non à des robots.">
        <Sub title="L'indice d'automatisabilité">
          <P>{'Pour chaque métier (code CNP 2021), les activités et le contexte de travail décrits par OaSIS sont regroupés en 3 dimensions :'}</P>
          <Terms items={[
            { term: 'RC, routinier cognitif', text: 'Traiter et consigner de l\'information, des tâches répétitives, peu de liberté de décision.' },
            { term: 'NR, non routinier', text: 'Créativité, soin, relations, prise de décision.' },
            { term: 'MA, manuel', text: 'Activité physique, manipulation d\'objets.' },
          ]} />
          <p className="my-2 self-start rounded-xl bg-[#FAFBFC] border border-[#F0F2F4] px-4 py-2 text-[14px] font-bold text-[#1A1C1E]">
            {'Indice = RC − 0,5 × NR − 0,5 × MA'}
          </p>
          <P>{'L\'indice est ensuite converti en centile, de 0 à 100. Retirer le manuel est un choix : sans lui, des métiers physiques et répétitifs, que le logiciel ne remplace pas, monteraient fortement.'}</P>
        </Sub>
        <Sub title="Les 3 conditions pour être suivi">
          <List items={[
            'Être au centile 75 ou plus de l\'indice.',
            'Avoir au moins 200 offres uniques sur 12 mois.',
            'Avoir un travail centré sur l\'information : la catégorie « Affaires, finance et administration » de la CNP, ou un traitement et une consignation de l\'information au-dessus de la moyenne.',
          ]} />
        </Sub>
      </Section>

      <Section title="3. Le classement"
        lead="Chaque métier reçoit 4 scores de 0 à 100, chacun répondant à une question, puis un score général.">
        <Sub title="Les 4 scores">
          <Terms items={[
            { term: 'Demande', text: <><b>{'Les employeurs en cherchent-ils beaucoup ?'}</b>{' La part des offres du Canada qui visent ce métier, sur 12 mois.'}</> },
            { term: 'Dynamique', text: <><b>{'Cette demande augmente-t-elle ?'}</b>{' Sa part des 3 derniers mois, comparée aux mêmes mois un an plus tôt (au moins 30 offres sur chaque période).'}</> },
            { term: 'Tension', text: <><b>{'Les employeurs ont-ils du mal à recruter ?'}</b>{' L\'évolution sur un an du salaire proposé, l\'heure avec l\'heure et l\'année avec l\'année (au moins 30 salaires).'}</> },
            { term: 'Automatisabilité', text: <><b>{'Ce travail peut-il être confié à un logiciel ?'}</b>{' L\'indice de la section 2.'}</> },
          ]} />
        </Sub>
        <Sub title="Une même échelle">
          <P>{'Ces 4 mesures n\'ont pas la même unité. Chacune devient donc un rang de 0 à 100 parmi les métiers notés (ceux qui ont au moins 200 offres uniques sur 12 mois). Par exemple, 80 en Demande signifie que le métier est plus demandé que 80 % des métiers notés.'}</P>
        </Sub>
        <Sub title="Le score général">
          <P>{`C'est la moyenne des 4 scores (${main}). En tête, on trouve les métiers à la fois recherchés, en croissance, difficiles à pourvoir et automatisables.`}</P>
          <P>{'S\'il manque un score à un métier (trop peu d\'offres récentes, par exemple), il est « non classé » : une moyenne sur 3 scores pourrait le favoriser.'}</P>
        </Sub>
      </Section>

      <Section title="4. La solidité du classement"
        lead="Le classement dépend de 2 choix qu'aucune donnée ne permet de trancher. On vérifie donc qu'il change peu quand ces choix changent.">
        <Sub title="Les 2 choix">
          <List items={[
            `Le poids de chaque score : ${main}, car aucun n'est plus important qu'un autre a priori.`,
            'Le retrait des republications.',
          ]} />
        </Sub>
        <Sub title="Le test">
          <P>{'On refait le classement avec d\'autres choix raisonnables (2 autres jeux de poids, puis toutes les offres) et on le compare au classement principal.'}</P>
          <div className="flex flex-col gap-4 mt-2">
            <WeightsTable weights={m.weights} />
            <RobustnessTable robustness={m.robustness} weights={m.weights} />
          </div>
        </Sub>
        <Sub title="Lire le tableau">
          <Terms items={[
            { term: 'Spearman', text: 'Mesure si 2 classements rangent les métiers dans le même ordre : 1 pour exactement le même ordre, 0 pour aucun rapport.' },
            { term: 'Restés dans le top 20', text: 'Parmi les 20 premiers du classement principal, combien restent dans les 20 premiers.' },
          ]} />
        </Sub>
        <Note title="Résultat">
          {`L'ordre d'ensemble tient : la plus faible corrélation est de ${formatDecimal(minSpearman)}. Mais jusqu'à ${minTop20Kept === null ? '—' : 20 - minTop20Kept} métiers du top 20 changent selon le choix : le rang d'un métier est un ordre de grandeur, pas une place exacte.`}
        </Note>
      </Section>

      <ComparisonSection m={m} />
      <TasksSection />

      <Section title="7. Limites" lead="Ce que ces données ne permettent pas de dire.">
        <List items={[
          'Aucune période avant ChatGPT : les données commencent en janvier 2023.',
          'Un biais lié aux travailleurs étrangers temporaires, dont les règles ont changé en 2024.',
          'Ni employeur, ni taille d\'entreprise, ni description de poste dans les données.',
          'Le secteur n\'est connu que pour les offres publiées directement : les sites partenaires ne le donnent pas.',
          'Quelques anomalies de flux (des lots d\'offres publiés le même jour par un site partenaire) sont documentées et laissées telles quelles.',
        ]} />
        <Sub title="L'aide de l'IA">
          <P>{'Le code a été écrit avec l\'aide d\'un agent IA (Claude Code). Les choix de méthode (indice, seuils, poids, groupe témoin) et la vérification des résultats sont de l\'auteur. Les tâches et les interventions des fiches sont rédigées par IA (section 6).'}</P>
        </Sub>
      </Section>
    </div>
  )
}
