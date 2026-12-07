import type { OccupationMonth, OccupationSignal } from '@/lib/data'
import CardTitle, { CARD_SUBTITLE_CLASS } from '@/components/CardTitle'
import { BADGE, SIGNAL_BADGE, SIGNAL_LABEL, TEXT } from '@/components/tasks/display'
import { MonthlyShareChart } from './MonthlyShareChart'

// « Signal » de la fiche métier : le niveau de la demande (score Demande) et le sens de sa part des
// offres sur un an, en mots (les chiffres sont dans les cartes de score), puis la courbe mensuelle.
// La phrase vient de occupationSignal (src/lib/data/occupation-profile.ts).

export default function SignalCard({ signal, monthly }: { signal: OccupationSignal | null; monthly: OccupationMonth[] }) {
  return (
    <div className="bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
      <div className="flex items-start justify-between gap-4 mb-3">
        <CardTitle
          title="Signal"
          subtitle="La demande pour ce métier, d'après ses offres sur 12 mois, comparée aux métiers notés (ceux qui ont au moins 200 offres sur 12 mois), et le sens de sa part des offres sur un an."
          className=""
        />
        {signal && <span className={`${BADGE} ${SIGNAL_BADGE[signal.level]}`}>{SIGNAL_LABEL[signal.level]}</span>}
      </div>
      <p className={TEXT}>{signal?.sentence ?? 'Pas de signal : ce métier n\'a pas de score Demande.'}</p>

      <h3 className="text-[13px] font-bold text-[#1A1C1E] mt-6">Part du métier dans les offres, par mois</h3>
      <p className={CARD_SUBTITLE_CLASS}>
        Offres uniques du métier ÷ offres uniques du Canada. On suit une part, pas un volume&nbsp;: le nombre total
        d&apos;offres est divisé par 2 depuis 2025.
      </p>
      <div className="h-72 mt-4">
        <MonthlyShareChart monthly={monthly} />
      </div>
    </div>
  )
}
