import { getOverview } from '@/lib/data'
import FamilyCard from '@/components/families/FamilyCard'
import Movers from '@/components/overview/Movers'

// Page Familles (étape 11b) : le détail des familles de tâches, puis les métiers dont la part
// des offres a le plus augmenté et le plus baissé sur un an.
const CARD = 'bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]'

export default async function FamiliesPage() {
  const { families, movers } = await getOverview()
  return (
    <div className="w-full flex-1 flex flex-col pt-2 pb-20 space-y-6">
      <header>
        <h1 className="text-3xl font-black text-[#1A1C1E] tracking-tight">Familles de tâches</h1>
        <p className="text-[13px] text-slate-500 font-medium mt-2">
          Les 50 métiers suivis, regroupés par grande catégorie de la classification canadienne (CNP),
          et décrits par les tâches où ils se distinguent selon OaSIS.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-4">
        {families.map(f => <FamilyCard key={f.family_code} family={f} />)}
      </div>

      <section className={CARD}>
        <h2 className="text-[#1A1C1E] font-bold text-[16px]">Métiers en hausse et en baisse</h2>
        <p className="text-[12px] text-[#707478] font-medium mt-0.5 mb-4">
          Évolution sur 1 an de la part de chaque métier dans les offres (3 derniers mois comparés aux mêmes mois un an plus tôt).
        </p>
        <Movers rising={movers.rising} falling={movers.falling} />
      </section>

      <p className="text-[11px] text-[#A0A4A8] font-medium">
        Une catégorie qui compte moins de 3 métiers suivis est regroupée dans « Autres métiers ». Détails sur la page Méthode.
      </p>
    </div>
  )
}
