import { ExternalLink } from 'lucide-react'
import type { PublicationInfo } from '@/lib/data'
import { formatInt, formatMonth } from '@/components/occupations/display'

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
    desc: 'Les activités et le contexte de travail de chaque profession (CNP 2021). Ils servent à calculer l\'indice d\'automatisabilité.',
    url: 'https://ouvert.canada.ca/data/fr/dataset/10ce43bd-fb58-4969-806b-4bffebc87bec',
  },
]

const CARD = 'bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)]'
const TH = 'py-3 px-4 text-[10px] font-black uppercase tracking-widest text-[#A0A4A8]'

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
    <div className="flex flex-col gap-4 h-full min-h-0 pb-4 w-full">
      <div className="shrink-0 mb-2">
        <h1 className="text-[22px] font-black text-[#1A1C1E] tracking-tight">Sources de données</h1>
        <p className="text-[13px] text-[#707478] font-medium mt-0.5">D&apos;où viennent les chiffres, et quand ils ont été mis à jour.</p>
      </div>

      <div className="grid grid-cols-3 gap-3 shrink-0">
        {kpis.map(k => (
          <div key={k.label} className={CARD}>
            <p className="text-[15px] font-black text-[#1A1C1E] leading-snug">{k.value}</p>
            <p className="text-[10px] font-bold text-[#707478] mt-1">{k.label}</p>
          </div>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto plugin-noscrollbar space-y-3 min-h-0">
        <div className="grid grid-cols-2 gap-3">
          {SOURCES.map(s => (
            <div key={s.name} className={CARD}>
              <h3 className="font-black text-[#1A1C1E] text-[15px]">{s.name}</h3>
              <p className="text-[11px] text-[#707478] font-bold mt-0.5">{s.publisher}</p>
              <p className="text-[12px] text-[#707478] font-medium mt-3 leading-relaxed">{s.desc}</p>
              <div className="flex items-center gap-4 mt-4">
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

        <p className="text-[11px] text-[#707478] font-medium px-2">
          Contient des informations visées par la Licence du gouvernement ouvert – Canada.
          Les offres restent hors ligne : seuls des agrégats (par métier et par mois) sont publiés.
        </p>

        <div className={CARD}>
          <h3 className="font-black text-[#1A1C1E] text-[15px]">Historique des chargements</h3>
          <p className="text-[11px] text-[#707478] font-medium mt-0.5 mb-5">
            Le dernier chargement de chaque mois ({loadRuns.length} mois), du plus récent au plus ancien.
          </p>
          <div className="overflow-hidden rounded-2xl border border-[#F0F2F4]">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-[#FAFBFC] border-b border-[#F0F2F4]">
                  <th className={TH}>Mois</th>
                  <th className={TH}>Chargé le</th>
                  <th className={TH}>Format du fichier</th>
                  <th className={`${TH} text-right`}>Offres</th>
                </tr>
              </thead>
              <tbody>
                {loadRuns.map(run => (
                  <tr key={run.month} className="border-b border-[#F4F6F8]">
                    <td className="py-3 px-4 text-[12px] font-bold text-[#1A1C1E]">{formatMonth(run.month)}</td>
                    <td className="py-3 px-4 text-[12px] text-[#707478]">{formatDateTime(run.loaded_at)}</td>
                    <td className="py-3 px-4 text-[11px] text-[#707478] font-mono">{run.source_format ?? '—'}</td>
                    <td className="py-3 px-4 text-right text-[13px] font-black text-[#1A1C1E]">{formatInt(run.row_count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
