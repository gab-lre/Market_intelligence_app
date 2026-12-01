// L'en-tête commun des pages du MVP : une carte, les mêmes marges partout, le titre mis en
// avant par un liseré vert. Utilisé par le tableau de bord, Métiers, Familles, Sources et Méthode.
export default function PageHeader({ title, subtitle }: { title: string; subtitle: React.ReactNode }) {
  return (
    <header className="bg-white rounded-[24px] px-6 py-5 shadow-[0_4px_20px_rgba(0,0,0,0.02)] shrink-0 flex items-center gap-4">
      <span className="w-1 self-stretch rounded-full bg-[#257b57]" aria-hidden />
      <div>
        <h1 className="text-[22px] font-black text-[#1A1C1E] tracking-tight leading-tight">{title}</h1>
        <p className="text-[12px] text-[#707478] font-medium mt-1">{subtitle}</p>
      </div>
    </header>
  )
}
