// Libellés et couleurs de la page Tâches, et la lecture de son ancre. Aucun calcul : les valeurs
// viennent de src/lib/data/tasks.ts. Testé dans display.test.mjs.

import type { Approach, TaskProposal, TaskSignal } from '@/lib/data'

export const APPROACH_LABEL: Record<Approach, string> = {
  outil: 'Outil existant',
  processus: 'Automatisation de processus',
  assistant: 'Assistant IA',
}

export const AUTOMATABLE_LABEL: Record<TaskProposal['automatable'], string> = {
  grande_partie: 'Automatisable en grande partie',
  partie: 'Automatisable en partie',
}

export const SIGNAL_LABEL: Record<TaskSignal, string> = { fort: 'Fort', moyen: 'Moyen', faible: 'Faible' }

export const SIGNAL_BADGE: Record<TaskSignal, string> = {
  fort: 'bg-[#E6F4EA] text-[#257b57]',
  moyen: 'bg-[#FFF4E0] text-[#9A6B12]',
  faible: 'bg-[#F4F6F8] text-[#707478]',
}

export const BADGE = 'inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap'
export const BLOCK_TITLE = 'text-[11px] font-black uppercase tracking-wide text-[#A0A4A8]'
export const TEXT = 'text-[13px] text-[#1A1C1E] leading-relaxed'
export const NOTE = 'text-[11px] text-[#707478] leading-relaxed'

/** L'identifiant visé par l'ancre de l'adresse (« #saisie » → « saisie »), ou null sans ancre ou si
 *  elle est mal formée : un lien coupé (« #saisie% ») ne doit pas faire tomber la page. */
export function hashTarget(hash: string): string | null {
  try {
    return decodeURIComponent(hash.replace(/^#/, '')) || null
  } catch {
    return null
  }
}
