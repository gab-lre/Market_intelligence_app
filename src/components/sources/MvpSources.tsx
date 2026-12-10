import { ExternalLink } from 'lucide-react'
import type { PublicationInfo } from '@/lib/data'
import { formatInt, formatMonth } from '@/components/occupations/display'
import CardTitle from '@/components/CardTitle'
import PageHeader from '@/components/PageHeader'

// Page Sources du MVP Guichet-Emplois (étape 10) : les 2 sources, leur licence,
// la publication et l'historique des chargements. Données : getPublication().

const LICENCE_URL = 'https://ouvert.canada.ca/fr/licence-du-gouvernement-ouvert-canada'

const SOURCES = [
  {
    name: 'Guichet-Emplois : offres d\'emploi',
    publisher: 'Emploi et Développement social Canada (EDSC)',
    desc: 'Les offres publiées chaque mois sur le Guichet-Emplois, directement par les employeurs ou par des sites partenaires. Fichiers mensuels, version anglaise.',
    url: 'https://ouvert.canada.ca/data/fr/dataset/ea639e28-c0fc-48bf-b5dd-b8899bd43072',
  },
  {
    name: 'OaSIS 2025 v1.0',
    publisher: 'Emploi et Développement social Canada (EDSC)',
    desc: 'Les activités et le contexte de travail de chaque profession (CNP 2021), qui servent à calculer l\'indice d\'automatisabilité, et ses fonctions principales, d\'où viennent les tâches de la fiche.',
    url: 'https://ouvert.canada.ca/data/fr/dataset/10ce43bd-fb58-4969-806b-4bffebc87bec',
  },
]

const CARD = 'bg-white rounded-2xl p-5 sm:p-6 border border-[#E6E9EC]'
const TH = 'py-3 px-4 text-[11px] font-semibold text-[#707478]'

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('fr-CA', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function MvpSources({ info }: { info: PublicationInfo }) {
  const { publication: pub, loadRuns } = info
  const kpis = [
    { label: 'Dernière publication', value: pub ? formatDateTime(pub.published_at) : '—' },
    { label: 'Période couverte', value: pub ? `${formatMonth(pub.first_month)} – ${formatMonth(pub.last_month)} (${pub.n_months} mois)` : '—' },
    { label: 'Offres analysées', value: pub ? `${formatInt(pub.n_postings_all)} (dont ${formatInt(pub.n_postings_unique)} uniques)` : '—' },
  ]

  return (
    <div className="w-full flex-1 flex flex-col gap-2">
      <PageHeader title="Sources de données"
        subtitle="D'où viennent les chiffres, et quand ils ont été mis à jour. Contient des informations visées par la Licence du gouvernement ouvert – Canada." />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 shrink-0">
        {kpis.map(k => (
          <div key={k.label} className={CARD}>
            <p className="text-[15px] font-bold text-[#1A1C1E] leading-snug">{k.value}</p>
            <p className="text-[11px] font-bold text-[#707478] mt-1">{k.label}</p>
          </div>
        ))}
      </div>

      <>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {SOURCES.map(s => (
            <div key={s.name} className={CARD}>
              <CardTitle title={s.name} subtitle={s.publisher} className="mb-3" />
              <p className="text-[12px] text-[#1A1C1E] font-medium leading-relaxed">{s.desc}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-4">
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-bold text-[#257b57] hover:underline">
                  Jeu de données <ExternalLink className="w-3 h-3" />
                </a>
                <a href={LICENCE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-bold text-[#257b57] hover:underline">
                  Licence du gouvernement ouvert – Canada <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>

        <div className={CARD}>
          <CardTitle
            title="Historique des chargements"
            subtitle={<>Le dernier chargement de chaque mois ({loadRuns.length} mois), du plus récent au plus ancien. Les offres restent hors ligne : seuls des agrégats sont publiés.</>}
            className="mb-5"
          />
          <div className="overflow-x-auto border-t border-[#F0F2F4]">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-[#FAFBFC] border-b border-[#F0F2F4]">
                  <th className={TH}>Mois</th>
                  <th className={`${TH} hidden sm:table-cell`}>Chargé le</th>
                  <th className={`${TH} hidden sm:table-cell`}>Format du fichier</th>
                  <th className={`${TH} text-right`}>Offres</th>
                </tr>
              </thead>
              <tbody>
                {loadRuns.map(run => (
                  <tr key={run.month} className="border-b border-[#F4F6F8]">
                    <td className="py-3 px-4 text-[12px] font-bold text-[#1A1C1E]">{formatMonth(run.month)}</td>
                    <td className="hidden sm:table-cell py-3 px-4 text-[12px] text-[#707478]">{formatDateTime(run.loaded_at)}</td>
                    <td className="hidden sm:table-cell py-3 px-4 text-[11px] text-[#707478] font-mono">{run.source_format ?? '—'}</td>
                    <td className="py-3 px-4 text-right text-[13px] font-bold text-[#1A1C1E] tabular-nums">{formatInt(run.row_count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </>
    </div>
  )
}
