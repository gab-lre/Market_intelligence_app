import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import {
  familyChips, filterByFamily, filterOccupations, getOccupationFamilies, getOccupations, occupationsUrl, sortOccupations,
} from '@/lib/data'
import PageHeader from '@/components/PageHeader'
import FamilyFilter from '@/components/occupations/FamilyFilter'
import SortHeader from '@/components/occupations/SortHeader'
import { getScoreColor } from '@/components/opportunities/display'
import {
  SCORE_KEYS, changeColor, formatChange, formatInt, formatScore,
} from '@/components/occupations/display'

// Liste des métiers de la vitrine (étape 9). Par défaut, du meilleur score général au moins
// bon ; un clic sur un en-tête de colonne trie par cette colonne (?tri=…&ordre=…, voir
// sortOccupations). Le rang (#) reste celui du score général. Les boutons de famille (?famille=14,
// étape 11k) et la recherche de l'en-tête du MVP (?q=…, le nom contient le texte ou le code commence
// par lui) se combinent avec le tri.
export default async function OccupationsPage({ searchParams }: {
  searchParams: Promise<{ tri?: string; ordre?: string; famille?: string; q?: string }>
}) {
  const { tri, ordre, famille: asked, q } = await searchParams
  const [occupations, families] = await Promise.all([getOccupations(), getOccupationFamilies()])
  const chips = familyChips(families)
  const famille = chips.some(c => c.code === asked) ? asked : undefined  // une famille inconnue est ignorée
  const sorted = sortOccupations(occupations, tri, ordre)
  const { key, order } = sorted
  // On filtre après le tri : le rang (#) reste celui de toute la vitrine.
  const rows = filterOccupations(filterByFamily(sorted.rows, families, famille), q)
  const query = q?.trim() ?? ''
  const ranked = sorted.rows.filter(o => o.rank !== null).length

  return (
    <div className="flex flex-col h-full min-h-0 gap-2">
      <PageHeader
        title="Métiers automatisables"
        subtitle={`${sorted.rows.length} métiers de la vitrine (${ranked} classés par score général). Cliquez sur une colonne pour trier. Offres uniques du Guichet-Emplois, 12 derniers mois.`}
      />

      <FamilyFilter chips={chips} total={sorted.rows.length} famille={famille} tri={tri} ordre={ordre} q={query} />

      {query !== '' && (
        <div className="bg-white rounded-2xl px-5 sm:px-6 py-3 border border-[#E6E9EC] flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px]">
          <p className="text-[#1A1C1E]">
            <span className="font-bold">{rows.length} {rows.length > 1 ? 'métiers' : 'métier'}</span> pour « {query} »
            {rows.length === 0 && <span className="text-[#707478]"> : essayez une partie du nom anglais ou le code CNP.</span>}
          </p>
          <Link href={occupationsUrl({ tri, ordre, famille })} className="font-bold text-[#257b57] hover:underline">Effacer la recherche</Link>
        </div>
      )}

      <div className="flex-1 bg-white rounded-2xl border border-[#E6E9EC] flex flex-col min-h-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto plugin-noscrollbar">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-white z-10 border-b border-[#F4F6F8]">
              <tr>
                <th className="hidden sm:table-cell py-3 px-6 text-[11px] font-semibold text-[#707478] w-12">#</th>
                <th className="py-3 pl-4 pr-2 sm:px-6 text-[11px] font-semibold text-[#707478] sm:w-[34%]">Métier</th>
                <SortHeader label="Score" sortKey="score" current={key} order={order} famille={famille} query={query} className="px-2 sm:px-6 text-center" />
                {SCORE_KEYS.map(s => (
                  <SortHeader key={s.key} label={s.label} sortKey={s.sort} current={key} order={order} famille={famille} query={query} className="hidden lg:table-cell px-3 text-center" />
                ))}
                <SortHeader label="Offres 12 mois" sortKey="offres" current={key} order={order} famille={famille} query={query} className="px-2 sm:px-6 text-right" />
                <SortHeader label="Évolution sur 1 an" sortKey="evolution" current={key} order={order} famille={famille} query={query} className="pl-2 pr-4 sm:px-6 text-right" />
                <th className="hidden sm:table-cell py-3 px-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(o => {
                const overall = o.scores.overall_score
                const color = overall === null ? null : getScoreColor(overall)
                const href = `/occupations/${o.noc21_code}`
                return (
                  <tr key={o.noc21_code} className="border-b border-[#F4F6F8] hover:bg-[#FAFBFC] transition-colors group">
                    <td className="hidden sm:table-cell py-4 px-6 text-[12px] font-bold text-[#707478]">
                      {o.rank ?? '—'}
                    </td>
                    <td className="py-4 pl-4 pr-2 sm:px-6">
                      <Link href={href} className="font-bold text-[13px] text-[#1A1C1E] leading-snug group-hover:text-[#257b57] transition-colors line-clamp-2 sm:line-clamp-1">
                        {o.noc21_name}
                      </Link>
                      <p className="text-[11px] text-[#707478] font-medium mt-0.5">
                        CNP {o.noc21_code} · FEER {o.teer}
                        {overall === null && <span className="text-[#9A6B12] font-bold"> · Non classé</span>}
                      </p>
                    </td>
                    <td className="py-4 px-2 sm:px-6">
                      <div className="flex justify-center">
                        {color ? (
                          <span className={`w-9 h-9 rounded-full flex items-center justify-center text-[12px] font-bold ring-1 ${color.bg} ${color.text} ${color.ring}`}>
                            {formatScore(overall)}
                          </span>
                        ) : (
                          <span className="w-9 h-9 rounded-full flex items-center justify-center text-[12px] font-bold ring-1 bg-[#FAFBFC] text-[#707478] ring-[#F0F2F4]">—</span>
                        )}
                      </div>
                    </td>
                    {SCORE_KEYS.map(s => (
                      <td key={s.key} className="hidden lg:table-cell py-4 px-3 text-center text-[12px] font-bold text-[#707478]">
                        {formatScore(o.scores[s.key])}
                      </td>
                    ))}
                    <td className="py-4 px-2 sm:px-6 text-right font-bold text-[13px] text-[#1A1C1E] tabular-nums">
                      {formatInt(o.scores.n_postings_12m)}
                    </td>
                    <td className={`py-4 pl-2 pr-4 sm:px-6 text-right text-[12px] font-bold tabular-nums ${changeColor(o.dynamic_change_pct)}`}>
                      {formatChange(o.dynamic_change_pct)}
                    </td>
                    <td className="hidden sm:table-cell py-4 px-3">
                      <Link
                        href={href}
                        aria-label={`Fiche ${o.noc21_name}`}
                        className="w-8 h-8 flex items-center justify-center rounded-full text-[#707478] hover:text-[#1A1C1E] hover:bg-[#F4F6F8] transition-all opacity-0 group-hover:opacity-100"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
