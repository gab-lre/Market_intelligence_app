'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import HistoryArrows from './HistoryArrows'
import ReadingGuide from './ReadingGuide'
import { occupationsUrl, type GuideFacts } from '@/lib/data'

// L'en-tête du mode MVP : les flèches, la recherche d'un métier, le badge de démonstration et le
// guide de lecture. L'en-tête de l'app SaaS (profil, Today/Week/Month, notifications) reste
// dans TopHeader, sans le flag, et dans le tag Git saas-v1.
export default function MvpHeader({ guide }: { guide: GuideFacts | null }) {
  const router = useRouter()
  const [query, setQuery] = useState('')

  // Entrée : la liste des métiers, filtrée (le filtre est dans src/lib/data : filterOccupations).
  // La barre se vide : la page Métiers rappelle la recherche au-dessus du tableau.
  const search = (e: React.FormEvent) => {
    e.preventDefault()
    router.push(occupationsUrl({ q: query }))
    setQuery('')
  }

  return (
    <header className="flex justify-between items-center mb-2 shrink-0 z-30 h-12 print:hidden">
      <div className="bg-white rounded-[40px] px-2 py-2 flex items-center w-full shadow-[0_4px_20px_rgba(0,0,0,0.02)] h-full">
        <div className="flex-1 flex items-center gap-4 pl-2 pr-2">
          <HistoryArrows />
          <form role="search" onSubmit={search}
            className="flex-1 flex items-center gap-2 border border-gray-100 bg-transparent px-3 py-1.5 rounded-full">
            <Search strokeWidth={2} className="w-4 h-4 text-[#707478]" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Chercher un métier : nom ou code CNP, puis Entrée"
              aria-label="Chercher un métier par son nom ou son code CNP"
              className="bg-transparent border-none text-[13px] text-[#1A1C1E] font-medium focus:outline-none w-full placeholder:text-[#A0A4A8]"
            />
          </form>
        </div>

        <div className="w-[1px] h-6 bg-[#E0E0E0] mx-4 shrink-0"></div>

        <div className="shrink-0 flex items-center gap-3 pr-1">
          <span className="px-3 py-1 rounded-full bg-[#F4F6F8] text-[11px] font-bold text-[#707478] whitespace-nowrap">
            MVP · version de démonstration
          </span>
          <ReadingGuide facts={guide} />
        </div>
      </div>
    </header>
  )
}
