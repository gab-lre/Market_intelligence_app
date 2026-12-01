import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { getOccupations } from '@/lib/data'
import { getScoreColor } from '@/components/opportunities/display'
import {
  SCORE_KEYS, changeColor, formatChange, formatInt, formatScore,
} from '@/components/occupations/display'

// Liste des métiers de la vitrine, du meilleur score général au moins bon (étape 9).
// Le tri vient de getOccupations : les métiers non classés sont à la fin.
export default async function OccupationsPage() {
  const occupations = await getOccupations()
  const ranked = occupations.filter(o => o.scores.overall_score !== null).length

  return (
    <div className="flex flex-col h-full min-h-0 gap-3">
      <header className="bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)] shrink-0">
        <h1 className="text-2xl font-black text-[#1A1C1E] tracking-tight">Métiers automatisables</h1>
        <p className="text-[12px] text-[#707478] font-medium mt-1">
          {occupations.length} métiers de la vitrine, classés par score général
          ({ranked} classés, {occupations.length - ranked} non classés en fin de liste).
          Offres uniques du Guichet-Emplois, 12 derniers mois.
        </p>
      </header>

      <div className="flex-1 bg-white rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col min-h-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto plugin-noscrollbar">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-white z-10 border-b border-[#F4F6F8]">
              <tr>
                <th className="py-3 px-5 text-[10px] font-black uppercase tracking-widest text-[#A0A4A8] w-12">#</th>
                <th className="py-3 px-5 text-[10px] font-black uppercase tracking-widest text-[#A0A4A8] w-[34%]">Métier</th>
                <th className="py-3 px-5 text-[10px] font-black uppercase tracking-widest text-[#A0A4A8] text-center">Score</th>
                {SCORE_KEYS.map(s => (
                  <th key={s.key} className="py-3 px-3 text-[10px] font-black uppercase tracking-widest text-[#A0A4A8] text-center">{s.label}</th>
                ))}
                <th className="py-3 px-5 text-[10px] font-black uppercase tracking-widest text-[#A0A4A8] text-right whitespace-nowrap">Offres 12 mois</th>
                <th className="py-3 px-5 text-[10px] font-black uppercase tracking-widest text-[#A0A4A8] text-right whitespace-nowrap">Évolution sur 1 an</th>
                <th className="py-3 px-3"></th>
              </tr>
            </thead>
            <tbody>
              {occupations.map((o, i) => {
                const overall = o.scores.overall_score
                const color = overall === null ? null : getScoreColor(overall)
                const href = `/occupations/${o.noc21_code}`
                return (
                  <tr key={o.noc21_code} className="border-b border-[#F4F6F8] hover:bg-[#FAFBFC] transition-colors group">
                    <td className="py-4 px-5 text-[12px] font-black text-[#A0A4A8]">
                      {overall === null ? '—' : i + 1}
                    </td>
                    <td className="py-4 px-5">
                      <Link href={href} className="font-bold text-[13px] text-[#1A1C1E] leading-snug group-hover:text-[#257b57] transition-colors line-clamp-1">
                        {o.noc21_name}
                      </Link>
                      <p className="text-[11px] text-[#A0A4A8] font-medium mt-0.5">
                        CNP {o.noc21_code} · FEER {o.teer}
                        {overall === null && <span className="text-[#F57F17] font-bold"> · Non classé</span>}
                      </p>
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex justify-center">
                        {color ? (
                          <span className={`w-9 h-9 rounded-full flex items-center justify-center text-[12px] font-black ring-1 ${color.bg} ${color.text} ${color.ring}`}>
                            {formatScore(overall)}
                          </span>
                        ) : (
                          <span className="w-9 h-9 rounded-full flex items-center justify-center text-[12px] font-black ring-1 bg-[#FAFBFC] text-[#A0A4A8] ring-[#F0F2F4]">—</span>
                        )}
                      </div>
                    </td>
                    {SCORE_KEYS.map(s => (
                      <td key={s.key} className="py-4 px-3 text-center text-[12px] font-bold text-[#707478]">
                        {formatScore(o.scores[s.key])}
                      </td>
                    ))}
                    <td className="py-4 px-5 text-right font-black text-[13px] text-[#1A1C1E]">
                      {formatInt(o.scores.n_postings_12m)}
                    </td>
                    <td className={`py-4 px-5 text-right text-[12px] font-black ${changeColor(o.dynamic_change_pct)}`}>
                      {formatChange(o.dynamic_change_pct)}
                    </td>
                    <td className="py-4 px-3">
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
