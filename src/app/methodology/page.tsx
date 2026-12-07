import {
  RISING_PCT, SIGNAL_TEXT, STABLE_PCT, STRONG_DEMAND, TOP_PER_TASK, WEAK_DEMAND, getMethodology, getPublication,
  summarizeRobustness,
} from '@/lib/data'
import CardTitle from '@/components/CardTitle'
import PageHeader from '@/components/PageHeader'
import { GroupComparisonChart } from '@/components/methodology/GroupComparisonChart'
import { RobustnessTable, TaskRulesTable, WeightsTable } from '@/components/methodology/ResultTables'
import { formatChange, formatDecimal, formatInt, formatMonth, formatShare } from '@/components/occupations/display'

// Page Méthode (étape 10) : comment les métiers sont classés, et ce qu'on peut en conclure.
// Le texte décrit des RÈGLES (seuils, formule) ; tous les RÉSULTATS viennent de Supabase.

const CARD = 'bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]'
const TEXT = 'text-[13px] text-[#1A1C1E] leading-relaxed'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={CARD}>
      <CardTitle title={title} />
      <div className="space-y-3">{children}</div>
    </section>
  )
}

export default async function MethodologyPage() {
  const [m, { publication: pub }] = await Promise.all([getMethodology(), getPublication()])
  const period = (name: string) => {
    const p = m.periods.find(x => x.period === name)
    return p ? `${formatMonth(p.start_month)} – ${formatMonth(p.end_month)}` : '—'
  }
  const dose = (sample: string) => m.doseEffect.find(d => d.version === 'unique' && d.sample_name === sample)
  const doseAll = dose('Tous les métiers notés')
  const doseNoCat1 = dose('Sans la grande catégorie 1')
  const { comparison: c } = m
  const firstYear = c.series[0]?.year
  const lastYear = c.series[c.series.length - 1]?.year
  const mainWeights = m.weights.find(w => w.is_main)
  const { minSpearman, minTop20Kept } = summarizeRobustness(m.robustness)
  // Règle usuelle : au-delà de 2 en valeur absolue, un effet se distingue du hasard.
  const isClear = (t: number | null) => t !== null && Math.abs(t) >= 2

  return (
    <div className="w-full flex-1 flex flex-col gap-2">
      <PageHeader title="Méthode" subtitle="Comment les métiers sont classés, ce que les chiffres permettent de conclure, et leurs limites." />

      <Section title="1. Les données">
        <p className={TEXT}>
          Les offres d&apos;emploi du Guichet-Emplois, de {pub ? formatMonth(pub.first_month) : '—'} à {pub ? formatMonth(pub.last_month) : '—'} :
          {' '}{formatInt(pub?.n_postings_all ?? null)}{' '}offres. Une offre republiée (même contenu publié 1 à 60 jours plus tôt)
          et un doublon exact ne comptent qu&apos;une fois : il reste {formatInt(pub?.n_postings_unique ?? null)} offres uniques,
          la base de tous les calculs.
        </p>
        <p className={TEXT}>
          Le nombre d&apos;offres publiées a été divisé par 2 depuis 2025 : on compare donc toujours des <b>parts</b>{' '}(les offres
          d&apos;un métier ÷ les offres du Canada sur la même période), jamais des volumes. Fenêtres : 12 derniers mois
          ({period('recent_12m')}) et 12 mois précédents ({period('prev_12m')}) ; 3 derniers mois ({period('recent_3m')})
          et mêmes 3 mois un an plus tôt ({period('prev_3m')}), ce qui neutralise la saisonnalité.
        </p>
      </Section>

      <Section title="2. L'indice d'automatisabilité">
        <p className={TEXT}>
          Il vise l&apos;automatisation par le logiciel et l&apos;IA, pas par les robots. Pour chaque métier (code CNP 2021),
          on part des activités et du contexte de travail décrits par OaSIS, regroupés en 3 dimensions :
        </p>
        <ul className={`${TEXT} list-disc pl-5 space-y-1`}>
          <li><b>RC, routinier cognitif</b> : traiter et consigner de l&apos;information, tâches répétitives, peu de liberté de décision.</li>
          <li><b>NR, non routinier</b> : créativité, soin, relations, prise de décision.</li>
          <li><b>MA, manuel</b> : activité physique, manipulation d&apos;objets.</li>
        </ul>
        <p className={TEXT}>
          Indice = RC − 0,5 × NR − 0,5 × MA, puis classé en centile de 0 à 100. Soustraire le manuel est un choix : sans lui,
          des métiers physiques et répétitifs, que le logiciel ne remplace pas, monteraient fortement.
        </p>
        <p className={TEXT}>
          <b>La vitrine</b>{' '}retient les métiers au centile 75 ou plus, avec au moins 200 offres uniques sur 12 mois, et dont le
          travail porte sur l&apos;information (catégorie « Affaires, finance et administration » de la CNP, ou traitement et
          consignation de l&apos;information au-dessus de la moyenne).
        </p>
      </Section>

      <Section title="3. Les 4 scores et le score général">
        <p className={TEXT}>Chaque métier reçoit 4 notes, qui répondent chacune à une question simple :</p>
        <ul className={`${TEXT} list-disc pl-5 space-y-1`}>
          <li><b>Demande</b>{' '}: les employeurs en cherchent-ils beaucoup ? C&apos;est la part des offres du Canada qui visent ce métier, sur les 12 derniers mois.</li>
          <li><b>Dynamique</b>{' '}: cette demande augmente-t-elle ? On compare sa part des 3 derniers mois à celle des mêmes mois un an plus tôt, pour ne pas confondre une tendance avec un effet de saison (au moins 30 offres sur chaque période).</li>
          <li><b>Tension</b>{' '}: les employeurs ont-ils du mal à recruter ? Un salaire proposé qui monte sur un an en est le signe. On compare l&apos;heure avec l&apos;heure, l&apos;année avec l&apos;année (au moins 30 salaires).</li>
          <li><b>Automatisabilité</b>{' '}: ce travail peut-il être confié à un logiciel ? C&apos;est l&apos;indice de la section 2.</li>
        </ul>
        <p className={TEXT}>
          <b>Une même échelle.</b>{' '}Ces 4 mesures n&apos;ont pas la même unité (une part, un rapport, un % de salaire). On remplace
          donc chacune par un rang de 0 à 100 parmi les métiers notés (au moins 200 offres uniques sur 12 mois). Par exemple,
          80 en Demande signifie que le métier est plus demandé que 80 % des métiers notés.
        </p>
        <p className={TEXT}>
          <b>Le score général</b>{' '}est la moyenne des 4 notes ({mainWeights?.label ?? '—'}). En tête, on trouve donc les métiers à
          la fois recherchés, en croissance, difficiles à pourvoir et automatisables : là où un outil d&apos;automatisation a le
          plus de valeur. S&apos;il manque une note (trop peu d&apos;offres récentes, par exemple), le métier est « non classé » :
          une moyenne sur 3 notes pourrait le favoriser.
        </p>
      </Section>

      <Section title="4. Robustesse du classement">
        <p className={TEXT}>
          Le classement repose sur 2 choix qu&apos;aucune donnée ne permet de trancher : le poids de chaque note
          ({mainWeights?.label ?? '—'}, car aucune n&apos;est plus importante qu&apos;une autre a priori) et le retrait des
          republications. Il n&apos;existe pas de « vrai » classement auquel se comparer : on ne cherche donc pas le meilleur
          choix, on vérifie que <b>le résultat ne dépend pas trop du choix</b>.
        </p>
        <p className={TEXT}>
          Pour cela, on refait le classement avec d&apos;autres choix raisonnables (2 autres jeux de poids, puis toutes les
          offres) et on le compare au <b>classement principal</b>, la référence. S&apos;ils se ressemblent, on peut se fier au
          résultat ; s&apos;ils divergent, c&apos;est le choix, et non les données, qui fait le classement.
        </p>
        <WeightsTable weights={m.weights} />
        <RobustnessTable robustness={m.robustness} weights={m.weights} />
        <ul className={`${TEXT} list-disc pl-5 space-y-1`}>
          <li><b>Spearman</b>{' '}: mesure si 2 classements rangent les métiers dans le même ordre. 1 = exactement le même ordre, 0 = aucun rapport.</li>
          <li><b>Restés dans le top 20</b>{' '}: parmi les 20 premiers du classement principal, combien restent dans les 20 premiers.</li>
        </ul>
        <p className={TEXT}>
          <b>Ce qu&apos;on a décidé</b>{' '}: la plus faible corrélation est de {formatDecimal(minSpearman)}, donc l&apos;ordre
          d&apos;ensemble tient : on garde le classement principal ({mainWeights?.label ?? '—'}). Mais jusqu&apos;à
          {' '}{minTop20Kept === null ? '—' : 20 - minTop20Kept}{' '}métiers du top 20 changent selon le choix : lisez le rang
          d&apos;un métier comme un ordre de grandeur, pas au rang près.
        </p>
      </Section>

      <Section title="5. Comparaison avec un groupe témoin">
        <p className={TEXT}>
          La part d&apos;un métier peut baisser pour bien des raisons : conjoncture, règles d&apos;immigration, changement de source.
          Pour isoler ce qui tient à l&apos;automatisation, on compare 2 groupes de métiers qui diffèrent surtout par là, comme un
          essai médical compare des patients traités à un groupe qui ne l&apos;est pas :
        </p>
        <ul className={`${TEXT} list-disc pl-5 space-y-1`}>
          <li><b>Groupe automatisable</b>{' '}: les métiers d&apos;information au centile 75 ou plus de l&apos;indice.</li>
          <li><b>Groupe témoin</b>{' '}: des métiers peu automatisables (sous le centile 50), de mêmes niveaux de formation (FEER).</li>
        </ul>
        <p className={TEXT}>
          Si les 2 groupes reculent ensemble, c&apos;est le marché qui ralentit. Si seul le groupe automatisable recule, le signal
          est propre à ces métiers. Part de chaque groupe dans les offres uniques du Canada, de janvier à octobre de chaque
          année (les mêmes mois, car {lastYear}{' '}s&apos;arrête en octobre) :
        </p>
        <div className="h-64">
          <GroupComparisonChart series={c.series} />
        </div>
        <p className={TEXT}>
          <b>Test 1, les 2 groupes</b>{' '}: de {firstYear} à {lastYear}, la part du groupe automatisable évolue de
          {' '}<b>{formatChange(c.automatableChangePct, 1)}</b>, celle du groupe témoin de <b>{formatChange(c.controlChangePct, 1)}</b>.
        </p>
        {doseAll && doseNoCat1 && (
          <p className={TEXT}>
            <b>Test 2, métier par métier</b>{' '}: si l&apos;automatisation jouait, les métiers les plus automatisables devraient
            reculer le plus. Ici, 10 points de plus sur l&apos;indice vont avec une variation de la Dynamique de {formatChange(doseAll.change_per_10_points, 1)}
            {' '}(t = {formatDecimal(doseAll.t_stat)} ; au-delà de 2 en valeur absolue, un effet se distingue du hasard).
            {' '}{isClear(doseAll.t_stat) ? "L'effet existe, mais il est faible" : "L'effet ne se distingue pas du hasard"}{' '}: l&apos;indice
            n&apos;explique que {formatShare(doseAll.r2)}{' '}des écarts de Dynamique entre métiers. Sans la catégorie « Affaires, finance
            et administration », il passe à {formatChange(doseNoCat1.change_per_10_points, 1)}{' '}(t = {formatDecimal(doseNoCat1.t_stat)})
            {isClear(doseNoCat1.t_stat) ? '.' : ', ce qui ne se distingue plus du hasard : il tient surtout aux métiers de bureau.'}
          </p>
        )}
        <p className={TEXT}>
          <b>Conclusion prudente</b>{' '}: la baisse de la part des métiers automatisables est <b>associée</b>{' '}à leur automatisabilité,
          sans prouver qu&apos;elle en soit la cause. Elle peut aussi venir d&apos;un ralentissement propre à ces secteurs.
        </p>
      </Section>

      <Section title="6. Des tâches aux propositions">
        <p className={TEXT}>
          <b>Le type d&apos;une tâche</b>&nbsp;: chaque tâche de la description officielle du métier (OaSIS, «&nbsp;Fonctions
          principales&nbsp;») reçoit un des 10 types selon les mots qu&apos;elle contient, par une règle écrite à la main
          (sans IA)&nbsp;; la première règle qui correspond l&apos;emporte. Une tâche qui commence par un verbe de jugement
          (superviser, conseiller, analyser, négocier…) n&apos;a pas de type&nbsp;: elle n&apos;est pas retenue.
        </p>
        <TaskRulesTable />
        <p className={`${TEXT} pt-2`}>
          <b>La demande d&apos;une tâche</b>&nbsp;: les offres des 12 derniers mois des métiers classés qui la font. Les offres ne
          décrivent pas les tâches&nbsp;: un métier compte dans chacune de ses tâches. <b>Le signal</b>{' '}est fort quand la
          tâche pèse{' '}{SIGNAL_TEXT.fort}, moyen{' '}{SIGNAL_TEXT.moyen}, faible en dessous ({SIGNAL_TEXT.faible}).
          {' '}<b>La tendance</b>{' '}est l&apos;évolution sur un an de la part des offres de ces métiers&nbsp;: la moyenne de
          leur Dynamique, pondérée par leurs offres un an plus tôt, ce qui revient exactement à l&apos;évolution de la part de
          leur somme. Entre −{STABLE_PCT}&nbsp;% et +{STABLE_PCT}&nbsp;%, elle est stable.
        </p>
        <p className={TEXT}>
          <b>Les propositions</b>&nbsp;: dans chaque tâche, les{' '}{TOP_PER_TASK}{' '}métiers qui pèsent le plus, et ceux dont
          la part des offres monte d&apos;au moins{' '}{RISING_PCT}&nbsp;% sur un an, reçoivent une proposition rédigée par
          IA (Claude, dans Claude Code) avec une consigne versionnée&nbsp;: l&apos;approche (un outil existant,
          l&apos;automatisation d&apos;un processus ou un assistant IA), l&apos;application visée (une catégorie d&apos;outil,
          jamais une marque), ce qu&apos;on propose, une estimation de la part automatisable (en grande partie ou en partie)
          et ce qui reste humain. Un script vérifie leur forme (longueurs, mots interdits, marques) et liste, à chaque
          publication, les métiers qui ressortent sans proposition ou dont les tâches ont changé. Une proposition
          n&apos;est jamais retouchée à la main&nbsp;: on la supprime, puis l&apos;IA la rédige à nouveau.
        </p>
        <p className={TEXT}>
          Une proposition est un point de départ, pas une recommandation&nbsp;: elle ne tient compte ni des volumes, ni des
          coûts, ni des outils déjà en place, ni de la faisabilité, et sa part automatisable est une estimation de l&apos;IA,
          pas une mesure.
        </p>
        <p className={TEXT}>
          <b>La fiche d&apos;un métier</b>&nbsp;: ses tâches principales (de 2 à 6) sont rédigées par IA à partir de toutes ses
          tâches OaSIS, avec une autre consigne versionnée&nbsp;: un nom court et une phrase claire, qui s&apos;en tient aux
          tâches OaSIS. Un script vérifie que chaque tâche OaSIS est citée comme source d&apos;au moins une tâche principale,
          sauf les intertitres&nbsp;; la fidélité des phrases, elle, se relit. Le badge «&nbsp;Automatisable&nbsp;»
          n&apos;est permis que si l&apos;une des tâches OaSIS reprises a un type selon la règle ci-dessus&nbsp;; l&apos;IA peut
          le retirer quand la tâche est surtout humaine. Les interventions, au plus 3, visent chacune une tâche
          automatisable différente&nbsp;: comme les propositions, ce sont des points de départ. Le signal de la fiche vient du
          score Demande&nbsp;: fort à partir de{' '}{STRONG_DEMAND}, faible jusqu&apos;à{' '}{WEAK_DEMAND}.
        </p>
      </Section>

      <Section title="7. Limites">
        <ul className={`${TEXT} list-disc pl-5 space-y-1`}>
          <li>Aucune période avant ChatGPT : les données commencent en janvier 2023.</li>
          <li>Un biais lié aux travailleurs étrangers temporaires, dont les règles ont changé en 2024.</li>
          <li>Ni employeur, ni taille d&apos;entreprise, ni description de poste dans les données.</li>
          <li>Le secteur n&apos;est connu que pour les offres publiées directement : les sites partenaires ne le donnent pas.</li>
          <li>Quelques anomalies de flux (des lots d&apos;offres publiés le même jour par un site partenaire) sont documentées et laissées telles quelles.</li>
        </ul>
        <p className={`${TEXT} pt-2`}>
          <b>Aide de l&apos;IA</b>{' '}: le code de ce projet a été écrit avec l&apos;aide d&apos;un agent IA (Claude Code). Les choix de
          méthode (indice, seuils, poids, groupe témoin) et la vérification des résultats sont de l&apos;auteur. Les
          propositions de la page Tâches et les tâches et interventions des fiches métier sont rédigées par IA (section 6).
        </p>
      </Section>
    </div>
  )
}
