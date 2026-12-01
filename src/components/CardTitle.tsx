// Le titre commun des cartes du MVP : 16 px gras, et un sous-titre facultatif qui dit ce que
// la carte montre. Le même partout (tableau de bord, Métiers, fiche, Familles, Sources, Méthode).
export const CARD_TITLE_CLASS = 'text-[16px] font-bold text-[#1A1C1E] tracking-tight leading-snug'
export const CARD_SUBTITLE_CLASS = 'text-[12px] text-[#707478] font-medium mt-1'

export default function CardTitle({ title, subtitle, className = 'mb-4' }: {
  title: React.ReactNode; subtitle?: React.ReactNode; className?: string
}) {
  return (
    <div className={className}>
      <h2 className={CARD_TITLE_CLASS}>{title}</h2>
      {subtitle && <p className={CARD_SUBTITLE_CLASS}>{subtitle}</p>}
    </div>
  )
}
