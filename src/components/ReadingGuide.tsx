'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, CircleHelp, X } from 'lucide-react'
import type { GuideFacts } from '@/lib/data'
import { formatMillions, formatMonth } from '@/components/occupations/display'

// Grille de lecture (mode MVP), « Du signal à l'action en 3 étapes », centrée sur les tâches depuis
// la refonte « Tâches » (choisir une tâche, vérifier le signal et les métiers, lire la proposition
// IA) : ouverte d'elle-même à la première visite (mémorisée dans le navigateur), puis rouvrable avec
// le bouton « Guide ? » de l'en-tête. Elle ne répète pas la page Méthode. Les seuls chiffres (offres, période, métiers)
// viennent de Supabase, et la grille reste utilisable sans eux.

const SEEN_KEY = 'mi-guide-vu'
const TEXT = 'text-[13px] text-[#1A1C1E] leading-relaxed'

function Step({ number, title, children }: { number: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="shrink-0 w-6 h-6 rounded-full bg-[#E6F4EA] text-[#257b57] text-[12px] font-black flex items-center justify-center">
        {number}
      </span>
      <div className="flex flex-col gap-1">
        <h3 className="text-[14px] font-black text-[#1A1C1E]">{title}</h3>
        <p className={TEXT}>{children}</p>
      </div>
    </li>
  )
}

export default function ReadingGuide({ facts }: { facts: GuideFacts | null }) {
  const [open, setOpen] = useState(false)

  // Première visite : on ouvre la grille et on s'en souvient.
  useEffect(() => {
    if (localStorage.getItem(SEEN_KEY)) return
    localStorage.setItem(SEEN_KEY, '1')
    // Lecture du navigateur, impossible au rendu serveur : l'ouverture se fait donc après le montage.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(true)
  }, [])

  // Échap ferme la grille.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const close = () => setOpen(false)

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Ouvrir le guide de lecture" title="Grille de lecture"
        className="h-8 pl-3.5 pr-2 rounded-full flex items-center gap-1.5 text-[13px] font-bold text-[#1A1C1E] hover:bg-[#F4F6F8] transition-colors">
        Guide
        <CircleHelp strokeWidth={2} className="w-[18px] h-[18px]" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          <button onClick={close} aria-label="Fermer" className="absolute inset-0 bg-[#1A1C1E]/20 backdrop-blur-sm cursor-default" />
          <div role="dialog" aria-modal="true" aria-labelledby="guide-title"
            className="relative w-full max-w-[680px] max-h-[85vh] bg-white rounded-[24px] shadow-[0_20px_60px_rgba(0,0,0,0.15)] flex flex-col overflow-hidden">
            <button onClick={close} aria-label="Fermer"
              className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full text-[#707478] hover:bg-[#F4F6F8] hover:text-[#1A1C1E]">
              <X className="w-4 h-4" />
            </button>

            {/* Le contenu défile ; le pied (les 2 liens) reste visible */}
            <div className="overflow-y-auto p-6 pb-5 flex flex-col gap-5">
            <h2 id="guide-title" className="text-[22px] font-black text-[#1A1C1E] tracking-tight pr-10">Du signal à l&apos;action en 3 étapes</h2>

            <p className={TEXT}>
              {facts
                ? <>L&apos;app analyse{' '}{formatMillions(facts.nPostings)}{' '}offres d&apos;emploi du Guichet-Emplois, le site d&apos;emploi du
                  gouvernement du Canada, de{' '}{formatMonth(facts.firstMonth)}{' '}à{' '}{formatMonth(facts.lastMonth)}, et suit{' '}
                  {facts.nShowcase}{' '}métiers de bureau aux tâches répétitives.</>
                : <>L&apos;app analyse les offres d&apos;emploi du Guichet-Emplois, le site d&apos;emploi du gouvernement du Canada, et
                  suit des métiers de bureau aux tâches répétitives.</>}
            </p>

            <ol className="flex flex-col gap-4">
              <Step number={1} title="Choisir une tâche">
                Partez de la page Tâches, ou des 5 tâches du tableau de bord&nbsp;: les tâches répétitives encore demandées,
                classées par les offres des métiers qui les font. Les offres ne décrivent pas les tâches&nbsp;: la demande
                d&apos;une tâche est celle de ses métiers.
              </Step>
              <Step number={2} title="Vérifier le signal et les métiers">
                Le signal (fort, moyen, faible) dit le poids de la tâche dans les offres, et la tendance si cette part monte
                ou recule sur un an. Dépliez la tâche&nbsp;: ses domaines, ses secteurs (connus seulement pour les offres
                publiées directement par les employeurs) et ses métiers, chacun avec sa fiche. Les scores d&apos;un métier le
                comparent aux autres&nbsp;: aucun n&apos;est un pourcentage d&apos;automatisation.
              </Step>
              <Step number={3} title="Lire la proposition IA">
                Pour les métiers qui pèsent le plus dans la tâche, ou dont la part monte, une IA propose une approche, une
                application et ce qui reste humain. C&apos;est un point de départ, pas une recommandation&nbsp;: volumes, coûts,
                outils déjà en place et faisabilité restent à vérifier avec l&apos;employeur.
              </Step>
            </ol>

            <p className={`${TEXT} rounded-2xl bg-[#FAFBFC] border border-[#F0F2F4] px-4 py-3`}>
              <b>Un signal n&apos;est pas une cause.</b>{' '}Une part d&apos;offres qui recule ne prouve pas que l&apos;automatisation
              remplace un métier.
            </p>

            </div>

            <div className="flex items-center justify-between px-6 py-4 border-t border-[#F0F2F4] shrink-0">
              <Link href="/taches" onClick={close}
                className="flex items-center gap-2 px-5 py-2.5 bg-[#1A1C1E] text-white rounded-xl text-[12px] font-bold hover:bg-black transition-all">
                Explorer les tâches <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link href="/methodology" onClick={close}
                className="text-[11px] font-bold text-[#257b57] hover:underline inline-flex items-center gap-1">
                Voir la méthode complète <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
