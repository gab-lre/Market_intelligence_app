'use client'

import HistoryArrows from './HistoryArrows'
import MobileMenu from './MobileMenu'
import { Logo } from './Navigation'
import ReadingGuide from './ReadingGuide'
import SearchForm from './SearchForm'
import type { GuideFacts } from '@/lib/data'

// L'en-tête du mode MVP : les flèches, la recherche d'un métier, le badge de démonstration et le
// guide de lecture. Sous 1024 px, il devient la barre du téléphone, collée en haut de l'écran : le
// menu (avec la recherche), le logo et le guide. L'en-tête de l'app SaaS (profil, Today/Week/Month,
// notifications) reste dans TopHeader, sans le flag, et dans le tag Git saas-v1.
export default function MvpHeader({ guide }: { guide: GuideFacts | null }) {
  return (
    <header className="sticky top-0 z-30 -mx-2 px-2 pt-2 -mt-2 bg-[#F4F6F8] lg:static lg:mx-0 lg:mt-0 lg:p-0 lg:bg-transparent flex justify-between items-center mb-2 shrink-0 h-14 lg:h-12 print:hidden">
      <div className="bg-white rounded-2xl px-2 py-2 flex items-center w-full border border-[#E6E9EC] h-full">
        <div className="flex lg:hidden items-center gap-2 flex-1 min-w-0 pl-1">
          <MobileMenu />
          <Logo />
        </div>

        <div className="hidden lg:flex flex-1 items-center gap-4 pl-2 pr-2">
          <HistoryArrows />
          <SearchForm className="flex-1 py-1.5" />
        </div>

        <div className="hidden lg:block w-[1px] h-6 bg-[#E0E0E0] mx-4 shrink-0"></div>

        <div className="shrink-0 flex items-center gap-3 pr-1">
          <span className="hidden lg:inline px-3 py-1 rounded-full bg-[#F4F6F8] text-[11px] font-bold text-[#707478] whitespace-nowrap">
            MVP · version de démonstration
          </span>
          <ReadingGuide facts={guide} />
        </div>
      </div>
    </header>
  )
}
