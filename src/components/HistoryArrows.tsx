'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { parentPath } from './parent-path'

// Les flèches de la barre du haut. ← : la page précédente ; sans historique (lien ouvert
// directement), la page au-dessus (parentPath). → : la page suivante, après un retour.
// L'API Navigation du navigateur (Chrome, Edge) dit s'il y a une page avant ou après ;
// sans elle, on suppose qu'il y en a une.
type NavigationApi = { canGoBack: boolean; canGoForward: boolean; addEventListener: (e: string, f: () => void) => void; removeEventListener: (e: string, f: () => void) => void }

function navigationApi(): NavigationApi | undefined {
  return (window as unknown as { navigation?: NavigationApi }).navigation
}

export default function HistoryArrows() {
  const router = useRouter()
  const pathname = usePathname()
  const [state, setState] = useState({ back: false, forward: false })

  useEffect(() => {
    const update = () => {
      const nav = navigationApi()
      setState({ back: nav ? nav.canGoBack : window.history.length > 1, forward: nav ? nav.canGoForward : true })
    }
    update()
    // Next.js change l'historique pendant un moment du rendu où React interdit toute mise à
    // jour (« useInsertionEffect must not schedule updates »), et Chrome prévient aussitôt :
    // on décale donc la mise à jour des flèches juste après (micro-tâche, invisible à l'œil).
    const onChange = () => queueMicrotask(update)
    const nav = navigationApi()
    nav?.addEventListener('currententrychange', onChange)
    return () => nav?.removeEventListener('currententrychange', onChange)
  }, [pathname])

  const parent = parentPath(pathname)
  const canGoBack = state.back || parent !== null
  const goBack = () => (state.back ? router.back() : parent && router.push(parent))

  const button = 'w-6 h-6 flex items-center justify-center rounded-full transition-colors'
  const enabled = 'text-[#1A1C1E] hover:bg-white'
  const disabled = 'text-[#C4C8CC] cursor-default'
  return (
    <div className="flex items-center bg-[#F4F6F8] rounded-[20px] p-0.5 shrink-0">
      <button type="button" onClick={goBack} disabled={!canGoBack} title="Page précédente" aria-label="Page précédente"
        className={`${button} ${canGoBack ? enabled : disabled}`}>
        <ChevronLeft strokeWidth={2} className="w-4 h-4" />
      </button>
      <button type="button" onClick={() => router.forward()} disabled={!state.forward} title="Page suivante" aria-label="Page suivante"
        className={`${button} ${state.forward ? enabled : disabled}`}>
        <ChevronRight strokeWidth={2} className="w-4 h-4" />
      </button>
    </div>
  )
}
