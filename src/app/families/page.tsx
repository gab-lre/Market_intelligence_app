import { getOverview } from '@/lib/data'
import FamilyCard from '@/components/families/FamilyCard'
import Movers from '@/components/overview/Movers'
import CardTitle from '@/components/CardTitle'
import PageHeader from '@/components/PageHeader'

// Page Familles (étape 11b) : le détail des familles de tâches, puis les métiers dont la part
// des offres a le plus augmenté et le plus baissé sur un an.
const CARD = 'bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]'

export default async function FamiliesPage() {
  const { families, movers } = await getOverview()
  return (
    <div className="w-full flex-1 flex flex-col gap-2">
      <PageHeader
        title="Familles de tâches"
        subtitle="Les 50 métiers regroupés par grande catégorie de la CNP et décrits par leurs tâches typiques (OaSIS). Moins de 3 métiers par catégorie : « Autres métiers »."
      />

      <div className="grid grid-cols-2 gap-2">
        {families.map(f => <FamilyCard key={f.family_code} family={f} />)}
      </div>

      <section className={CARD}>
        <CardTitle
          title="Métiers en hausse et en baisse"
          subtitle="Évolution sur 1 an de la part de chaque métier dans les offres (3 derniers mois comparés aux mêmes mois un an plus tôt)."
        />
        <Movers rising={movers.rising} falling={movers.falling} />
      </section>

    </div>
  )
}
