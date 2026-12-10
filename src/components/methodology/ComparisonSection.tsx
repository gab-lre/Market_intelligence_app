import type { Methodology } from '@/lib/data'
import { GroupComparisonChart } from '@/components/methodology/GroupComparisonChart'
import { formatChange, formatDecimal, formatShare } from '@/components/occupations/display'
import { List, Note, P, Section, Sub } from './Prose'

// Section 5 de la page Méthode : le constat, comparé à un groupe témoin (test 1) puis métier par
// métier (test 2, l'effet de dose). Les résultats viennent de Supabase.

// Règle usuelle : au-delà de 2 en valeur absolue, un effet se distingue du hasard.
const isClear = (t: number | null) => t !== null && Math.abs(t) >= 2

export default function ComparisonSection({ m }: { m: Methodology }) {
  const c = m.comparison
  const firstYear = c.series[0]?.year
  const lastYear = c.series[c.series.length - 1]?.year
  const dose = (sample: string) => m.doseEffect.find(d => d.version === 'unique' && d.sample_name === sample)
  const all = dose('Tous les métiers notés')
  const noCat1 = dose('Sans la grande catégorie 1')

  return (
    <Section title="5. Le constat, comparé à un groupe témoin"
      lead="La part d'un métier peut baisser pour bien des raisons. Pour isoler ce qui tient à l'automatisation, on compare des métiers qui diffèrent surtout par là, comme un essai médical compare des patients traités à des patients qui ne le sont pas.">
      <Sub title="Les 2 groupes">
        <List items={[
          <><b>Groupe automatisable</b>{' : les métiers d\'information au centile 75 ou plus de l\'indice.'}</>,
          <><b>Groupe témoin</b>{' : des métiers peu automatisables (sous le centile 50), de mêmes niveaux de formation (FEER).'}</>,
        ]} />
        <P>{'Si les 2 groupes reculent ensemble, c\'est le marché qui ralentit. Si seul le groupe automatisable recule, le signal est propre à ces métiers.'}</P>
      </Sub>

      <Sub title="Test 1 : la part de chaque groupe">
        <P>{`Part de chaque groupe dans les offres uniques du Canada, de janvier à octobre de chaque année (les mêmes mois, car ${lastYear ?? '—'} s'arrête en octobre).`}</P>
        <div className="h-64 my-2">
          <GroupComparisonChart series={c.series} />
        </div>
        <P>
          {`De ${firstYear ?? '—'} à ${lastYear ?? '—'}, la part du groupe automatisable évolue de `}
          <b>{formatChange(c.automatableChangePct, 1)}</b>
          {', celle du groupe témoin de '}
          <b>{formatChange(c.controlChangePct, 1)}</b>.
        </P>
      </Sub>

      {all && noCat1 && (
        <Sub title="Test 2 : métier par métier">
          <P>{'Si l\'automatisation jouait, les métiers les plus automatisables devraient reculer le plus.'}</P>
          <List items={[
            `10 points de plus sur l'indice vont avec une Dynamique de ${formatChange(all.change_per_10_points, 1)} (t = ${formatDecimal(all.t_stat)}).`,
            `L'indice n'explique que ${formatShare(all.r2)} des écarts de Dynamique entre métiers.`,
            `Sans la catégorie « Affaires, finance et administration », l'effet passe à ${formatChange(noCat1.change_per_10_points, 1)} (t = ${formatDecimal(noCat1.t_stat)})${isClear(noCat1.t_stat) ? '.' : ' : il ne se distingue plus du hasard, et tient donc surtout aux métiers de bureau.'}`,
          ]} />
          <P>
            {isClear(all.t_stat) ? 'L\'effet existe, mais il est faible.' : 'L\'effet ne se distingue pas du hasard.'}
            <span className="text-[#707478]">{' Le t mesure la netteté d\'un effet : au-delà de 2 en valeur absolue, il se distingue du hasard.'}</span>
          </P>
        </Sub>
      )}

      <Note title="Conclusion prudente">
        {'La baisse de la part des métiers automatisables est associée à leur automatisabilité, sans prouver qu\'elle en soit la cause. Elle peut aussi venir d\'un ralentissement propre à ces secteurs.'}
      </Note>
    </Section>
  )
}
