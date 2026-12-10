// L'en-tête commun des pages du MVP : une carte, les mêmes marges partout, le titre en gras,
// sans ornement. `actions` : un contenu facultatif à droite (badges, bouton Retour) ;
// `tag` : une petite ligne verte sous le titre (le domaine d'un métier, sur la fiche).
export default function PageHeader({ title, subtitle, actions, tag }: {
  title: string; subtitle: React.ReactNode; actions?: React.ReactNode; tag?: React.ReactNode
}) {
  return (
    <header className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E6E9EC] shrink-0 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
      <div className="flex-1 min-w-0">
        <h1 className="text-[22px] font-bold text-[#1A1C1E] tracking-tight leading-tight">{title}</h1>
        {tag && <p className="text-[12px] font-bold text-[#257b57] mt-1">{tag}</p>}
        <p className="text-[12px] text-[#707478] font-medium mt-1">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </header>
  )
}
