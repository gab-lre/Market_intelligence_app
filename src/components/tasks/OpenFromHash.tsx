'use client'

import { useEffect } from 'react'

// Ouvre la tâche visée par l'adresse (/taches#saisie) : un <details> fermé ne s'ouvre pas tout
// seul quand on y arrive par un lien. Rien d'autre ne dépend de JavaScript sur la page.
export default function OpenFromHash() {
  useEffect(() => {
    const open = () => {
      const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)))
      if (target instanceof HTMLDetailsElement) {
        target.open = true
        target.scrollIntoView({ block: 'start' })
      }
    }
    open()
    window.addEventListener('hashchange', open)
    return () => window.removeEventListener('hashchange', open)
  }, [])
  return null
}
