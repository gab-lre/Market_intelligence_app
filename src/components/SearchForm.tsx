'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import { occupationsUrl } from '@/lib/data'

// La recherche d'un métier, partagée par la barre du haut (ordinateur) et le menu du téléphone.
// Entrée : la liste des métiers, filtrée (le filtre est dans src/lib/data : filterOccupations).
// La barre se vide : la page Métiers rappelle la recherche au-dessus du tableau.
// `onDone` : appelé après l'envoi (le menu du téléphone se ferme).
export default function SearchForm({ className = '', onDone }: { className?: string; onDone?: () => void }) {
  const router = useRouter()
  const [query, setQuery] = useState('')

  const search = (e: React.FormEvent) => {
    e.preventDefault()
    router.push(occupationsUrl({ q: query }))
    setQuery('')
    onDone?.()
  }

  return (
    <form role="search" onSubmit={search}
      className={`flex items-center gap-2 border border-gray-100 bg-transparent px-3 rounded-full ${className}`}>
      <Search strokeWidth={2} className="w-4 h-4 text-[#707478] shrink-0" />
      <input
        type="search"
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="Chercher un métier : nom ou code CNP, puis Entrée"
        aria-label="Chercher un métier par son nom ou son code CNP"
        className="bg-transparent border-none text-[13px] text-[#1A1C1E] font-medium focus:outline-none w-full placeholder:text-[#707478]"
      />
    </form>
  )
}
