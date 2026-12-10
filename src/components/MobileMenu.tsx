'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Menu, X } from 'lucide-react'
import { AuthorBlock, Logo, NavSections } from './Navigation'
import SearchForm from './SearchForm'

// Le menu du téléphone et de la tablette (sous 1024 px) : un bouton dans la barre du haut ouvre, en
// plein écran, la recherche, les mêmes liens que le menu de gauche et l'auteur.
export default function MobileMenu() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  // Un lien suivi change la page : le menu se ferme.
  const [openedOn, setOpenedOn] = useState(pathname)
  if (open && openedOn !== pathname) setOpen(false)

  // Menu ouvert : la page dessous ne défile plus, et Échap le ferme.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [open])

  return (
    <>
      <button onClick={() => { setOpenedOn(pathname); setOpen(true) }} aria-label="Ouvrir le menu" aria-expanded={open}
        className="w-10 h-10 -ml-1 flex items-center justify-center rounded-xl text-[#1A1C1E] hover:bg-[#F4F6F8]">
        <Menu strokeWidth={2} className="w-5 h-5" />
      </button>

      {open && (
        <div role="dialog" aria-modal="true" aria-label="Menu"
          className="fixed inset-0 z-50 bg-white flex flex-col px-5 pt-4 pb-6 overflow-y-auto">
          <div className="flex items-center justify-between h-10">
            <Logo />
            <button onClick={() => setOpen(false)} aria-label="Fermer le menu"
              className="w-10 h-10 -mr-1 flex items-center justify-center rounded-xl text-[#707478] hover:bg-[#F4F6F8] hover:text-[#1A1C1E]">
              <X className="w-5 h-5" />
            </button>
          </div>

          <SearchForm className="h-11 mt-6" onDone={() => setOpen(false)} />

          <div className="flex flex-col gap-6 mt-6 flex-1">
            <NavSections large />
          </div>

          <div className="mt-8 pt-5 border-t border-[#F0F2F4] flex flex-col gap-4">
            <AuthorBlock />
            <span className="self-start ml-2 px-3 py-1 rounded-full bg-[#F4F6F8] text-[11px] font-bold text-[#707478]">
              MVP · version de démonstration
            </span>
          </div>
        </div>
      )}
    </>
  )
}
