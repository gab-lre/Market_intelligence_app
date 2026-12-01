// L'en-tête commun des pages du MVP : une carte, les mêmes marges partout, le titre mis en
// avant par un liseré vert. `actions` : un contenu facultatif à droite (badges, bouton Retour).
export default function PageHeader({ title, subtitle, actions }: {
  title: string; subtitle: React.ReactNode; actions?: React.ReactNode
}) {
  return (
    <header className="bg-white rounded-[24px] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)] shrink-0 flex items-center gap-4">
      <span className="w-1 self-stretch rounded-full bg-[#257b57]" aria-hidden />
      <div className="flex-1 min-w-0">
        <h1 className="text-[22px] font-black text-[#1A1C1E] tracking-tight leading-tight">{title}</h1>
        <p className="text-[12px] text-[#707478] font-medium mt-1">{subtitle}</p>
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </header>
  )
}
