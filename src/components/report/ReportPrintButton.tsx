'use client'

import { Download } from 'lucide-react'

// Le bouton « Télécharger en PDF » : la boîte d'impression du navigateur (« Enregistrer en PDF »).
// La mise en page d'impression (A4, sans menu) est dans les variantes print: des composants.
export default function ReportPrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="flex items-center gap-2 rounded-full border border-[#E5E7EB] px-4 py-2 text-[12px] font-bold text-[#1A1C1E] hover:border-[#257b57] hover:text-[#257b57] transition print:hidden"
    >
      <Download className="w-4 h-4" strokeWidth={2} />
      Télécharger en PDF
    </button>
  )
}
