import { getMethodology, getPublication } from '@/lib/data'
import { GroupComparisonChart } from '@/components/methodology/GroupComparisonChart'
import { RobustnessTable, WeightsTable } from '@/components/methodology/ResultTables'
import { formatChange, formatDecimal, formatInt, formatMonth, formatShare } from '@/components/occupations/display'

// Page Méthode (étape 10) : comment les métiers sont classés, et ce qu'on peut en conclure.
// Le texte décrit des RÈGLES (seuils, formule) ; tous les RÉSULTATS viennent de Supabase.

const CARD = 'bg-white rounded-[24px] p-8 shadow-[0_4px_20px_rgba(0,0,0,0.02)]'
const TITLE = 'text-[11px] uppercase font-black tracking-widest text-slate-500 border-b-[3px] border-[#257b57] pb-2 inline-block mb-5'
const TEXT = 'text-[13px] text-[#1A1C1E] leading-relaxed'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={CARD}>
      <h2 className={TITLE}>{title}</h2>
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

  return (
    <div className="w-full flex-1 flex flex-col pt-2 pb-20 space-y-8">
      <header>
        <h1 className="text-3xl font-black text-[#1A1C1E] tracking-tight">Méthode</h1>
        <p className="text-[13px] text-slate-500 font-medium mt-2">
          Comment les métiers sont classés, ce que les chiffres permettent de conclure, et leurs limites.
        </p>
      </header>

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
        <ul className={`${TEXT} list-disc pl-5 space-y-1`}>
          <li><b>Demande</b> : la part des offres du Canada sur les 12 derniers mois.</li>
          <li><b>Dynamique</b> : la part des 3 derniers mois ÷ la part des mêmes mois un an plus tôt (au moins 30 offres sur chaque période).</li>
          <li><b>Tension</b> : la variation du salaire horaire médian sur un an, calculée par unité de salaire (l&apos;heure avec l&apos;heure, l&apos;année avec l&apos;année), au moins 30 salaires par unité.</li>
          <li><b>Automatisabilité</b> : l&apos;indice ci-dessus.</li>
        </ul>
        <p className={TEXT}>
          Chaque mesure est convertie en rang centile de 0 à 100 parmi les métiers notés (au moins 200 offres uniques sur
          12 mois), ce qui met des unités différentes sur la même échelle. Le score général est leur moyenne pondérée. Il
          n&apos;est calculé que si les 4 scores existent : sinon, le métier est « non classé ». Un score absent ne fait jamais
          monter un métier.
        </p>
        <WeightsTable weights={m.weights} />
      </Section>

      <Section title="4. Robustesse du classement">
        <p className={TEXT}>
          On recalcule le classement en changeant les poids ou en gardant toutes les offres (republications comprises), puis
          on le compare au classement principal avec la corrélation de Spearman : 1 = même ordre, 0 = aucun lien.
        </p>
        <RobustnessTable robustness={m.robustness} weights={m.weights} />
      </Section>

      <Section title="5. Comparaison avec un groupe témoin">
        <p className={TEXT}>
          Le <b>groupe automatisable</b> réunit les métiers d&apos;information au centile 75 ou plus ; le <b>groupe témoin</b>,
          les métiers sous le centile 50 de mêmes niveaux de formation (FEER). Part de chaque groupe dans les offres uniques du
          Canada, de janvier à octobre de chaque année :
        </p>
        <div className="h-64">
          <GroupComparisonChart series={c.series} />
        </div>
        <p className={TEXT}>
          De {firstYear} à {lastYear}, la part du groupe automatisable évolue de <b>{formatChange(c.automatableChangePct, 1)}</b>,
          celle du groupe témoin de <b>{formatChange(c.controlChangePct, 1)}</b>.
          {doseAll && doseNoCat1 && (
            <> Métier par métier, 10 points de centile de plus sont associés à une variation de {formatChange(doseAll.change_per_10_points, 1)} du
            ratio de Dynamique (t = {formatDecimal(doseAll.t_stat)}, R² = {formatShare(doseAll.r2)}). Sans la catégorie « Affaires,
            finance et administration », elle n&apos;est plus que de {formatChange(doseNoCat1.change_per_10_points, 1)}
            {' '}(t = {formatDecimal(doseNoCat1.t_stat)}) : l&apos;effet tient surtout aux métiers de bureau.</>
          )}
        </p>
        <p className={TEXT}>
          <b>Conclusion prudente</b> : la baisse de la part des métiers automatisables est <b>associée</b>{' '}à leur automatisabilité,
          ce qui ne prouve pas qu&apos;elle en soit la cause. Elle peut aussi refléter un ralentissement propre à ces secteurs.
        </p>
      </Section>

      <Section title="6. Limites">
        <ul className={`${TEXT} list-disc pl-5 space-y-1`}>
          <li>Aucune période avant ChatGPT : les données commencent en janvier 2023.</li>
          <li>Un biais lié aux travailleurs étrangers temporaires, dont les règles ont changé en 2024.</li>
          <li>Ni employeur, ni taille d&apos;entreprise, ni description de poste dans les données.</li>
          <li>Le secteur n&apos;est connu que pour les offres publiées directement : les sites partenaires ne le donnent pas.</li>
          <li>Quelques anomalies de flux (des lots d&apos;offres publiés le même jour par un site partenaire) sont documentées et laissées telles quelles.</li>
        </ul>
        <p className={`${TEXT} pt-2`}>
          <b>Aide de l&apos;IA</b>{' '}: le code de ce projet a été écrit avec l&apos;aide d&apos;un agent IA (Claude Code). Les choix de
          méthode (indice, seuils, poids, groupe témoin) et la vérification des résultats sont de l&apos;auteur.
        </p>
      </Section>
    </div>
  )
}
