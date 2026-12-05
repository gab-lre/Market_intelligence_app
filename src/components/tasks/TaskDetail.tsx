import Link from 'next/link'
import { formatDuty, type TaskSummary } from '@/lib/data'
import { formatInt, formatShare } from '@/components/occupations/display'
import ProposalBlock from './ProposalBlock'
import { BLOCK_TITLE, NOTE, TEXT } from './display'

// Le détail d'une tâche dépliée : ce qu'elle recouvre, où elle est demandée, puis les métiers
// retenus et leurs propositions IA, et la liste des autres métiers qui la font.

const shareList = (items: { label: string; share: number }[]) =>
  items.map(i => `${i.label} (${formatShare(i.share, 0)})`).join(', ')

export default function TaskDetail({ task }: { task: TaskSummary }) {
  const selected = task.occupations.filter(o => o.selected)
  const others = task.occupations.filter(o => !o.selected)
  // 2 tâches citées : la 1re de chacun des 2 métiers les plus demandés
  const quotes = task.occupations.slice(0, 2).map(o => ({ code: o.code, name: o.name, duty: formatDuty(o.duties[0]) }))

  return (
    <div className="px-4 pb-5 pt-1 flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-8">
        <section className="flex flex-col gap-2">
          <h3 className={BLOCK_TITLE}>Ce que ça recouvre</h3>
          {quotes.map(q => (
            <p key={q.code} className={TEXT}>
              «&nbsp;{q.duty}&nbsp;» <span className="text-[#707478]">({q.name})</span>
            </p>
          ))}
          <p className={NOTE}>Tâches citées telles quelles de la description officielle (OaSIS 2025).</p>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className={BLOCK_TITLE}>Où</h3>
          <p className={TEXT}><span className="font-bold">Domaines&nbsp;:</span> {shareList(task.domains)}.</p>
          <p className={TEXT}>
            <span className="font-bold">Secteurs&nbsp;:</span>{' '}
            {task.sectors.length > 0 ? `${shareList(task.sectors)}.` : 'non indiqués.'}
          </p>
          <p className={NOTE}>
            Le secteur n&apos;est connu que pour les offres directes, soit {formatShare(task.sectorKnownShare, 0)}{' '}des
            offres de ces métiers&nbsp;: les sites partenaires ne le donnent pas.
          </p>
        </section>
      </div>

      <section className="flex flex-col gap-2">
        <h3 className={BLOCK_TITLE}>Métiers et propositions</h3>
        <p className={NOTE}>
          Les métiers qui pèsent le plus dans la tâche, et ceux dont la part des offres monte. Les propositions
          sont rédigées par IA (Claude) à partir des tâches OaSIS&nbsp;: des pistes à valider avec l&apos;employeur
          (volumes, coûts, outils en place), pas des recommandations.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {selected.map(o => <ProposalBlock key={o.code} occupation={o} />)}
        </div>
        {others.length > 0 && (
          <p className={NOTE}>
            <span className="font-bold">Aussi dans cette tâche&nbsp;:</span>{' '}
            {others.map((o, i) => (
              <span key={o.code}>
                {i > 0 && ', '}
                <Link href={`/occupations/${o.code}`} className="hover:underline">{o.name}</Link>
                {' '}({formatInt(o.n12m)})
              </span>
            ))}
            .
          </p>
        )}
      </section>
    </div>
  )
}
