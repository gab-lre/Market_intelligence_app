'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, CircleHelp, X } from 'lucide-react'
import type { GuideFacts } from '@/lib/data'
import { formatMillions, formatMonth } from '@/components/occupations/display'

// Grille de lecture (mode MVP), « Comment lire l'app » (étape 11l) : les 3 questions auxquelles l'app
// répond, où se trouve chaque réponse et comment la lire, sur le ton du constat (aucune consigne).
// Ouverte d'elle-même à la première visite (mémorisée dans le navigateur), puis rouvrable avec le
// bouton « Guide ? » de l'en-tête. Elle ne répète pas la page Méthode. Les seuls chiffres (offres,
// période, métiers) viennent de Supabase, et la grille reste utilisable sans eux.

const SEEN_KEY = 'mi-guide-vu'
const TEXT = 'text-[13px] text-[#1A1C1E] leading-relaxed'

// Une question : sa pastille, la question, où se trouve la réponse (ligne verte) et comment la lire.
function Question({ number, title, where, children }: {
  number: number; title: string; where: string; children: React.ReactNode
}) {
  return (
    <li className="flex gap-3">
      <span className="shrink-0 w-6 h-6 rounded-full bg-[#E6F4EA] text-[#257b57] text-[12px] font-bold flex items-center justify-center">
        {number}
      </span>
      <div className="flex flex-col gap-1">
        <h3 className="text-[14px] font-bold text-[#1A1C1E]">{title}</h3>
        <p className="text-[11px] font-bold text-[#257b57]">{where}</p>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
          <button onClick={close} aria-label="Fermer" className="absolute inset-0 bg-[#1A1C1E]/20 backdrop-blur-sm cursor-default" />
          <div role="dialog" aria-modal="true" aria-labelledby="guide-title"
            className="relative w-full max-w-[680px] max-h-[85vh] bg-white rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.15)] flex flex-col overflow-hidden">
            <button onClick={close} aria-label="Fermer"
              className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full text-[#707478] hover:bg-[#F4F6F8] hover:text-[#1A1C1E]">
              <X className="w-4 h-4" />
            </button>

            {/* Le contenu défile ; le pied (les 2 liens) reste visible */}
            <div className="overflow-y-auto p-5 sm:p-6 pb-5 flex flex-col gap-5">
            <h2 id="guide-title" className="text-[22px] font-bold text-[#1A1C1E] tracking-tight pr-10">{"Comment lire l'app"}</h2>

            <p className={TEXT}>
              {facts
                ? `L'app analyse ${formatMillions(facts.nPostings)} offres d'emploi du Guichet-Emplois (gouvernement du Canada), de ${formatMonth(facts.firstMonth)} à ${formatMonth(facts.lastMonth)}, pour ${facts.nShowcase} métiers de bureau aux tâches faciles à automatiser. Elle répond à 3 questions.`
                : "L'app analyse les offres d'emploi du Guichet-Emplois (gouvernement du Canada) pour des métiers de bureau aux tâches faciles à automatiser. Elle répond à 3 questions."}
            </p>

            <ol className="flex flex-col gap-4">
              <Question number={1} title={"Quels métiers automatisables sont encore demandés au Canada\u00a0?"} where="Tableau de bord et page Métiers">
                {"Chaque métier a 4 scores de 0 à 100 (Demande, Dynamique, Tension, Automatisabilité) qui le comparent aux autres métiers\u00a0: aucun n'est un pourcentage d'automatisation. L'évolution sur 1 an indique si sa part des offres monte ou recule."}
              </Question>
              <Question number={2} title={"En quoi consiste chaque métier\u00a0?"} where="Fiche du métier et page Tâches">
                {"La fiche présente ses tâches automatisables, tirées de sa description officielle (OaSIS). La page Tâches les regroupe en 10 types, classés par les offres des métiers qui les font."}
              </Question>
              <Question number={3} title={"Comment un cabinet peut-il intervenir\u00a0?"} where="Fiche du métier">
                {"Jusqu'à 3 interventions par métier (outil existant, automatisation de processus ou assistant IA), avec ce qui reste humain. Rédigées par IA, ce sont des pistes à valider avec chaque employeur."}
              </Question>
            </ol>

            <p className={`${TEXT} rounded-2xl bg-[#FAFBFC] border border-[#F0F2F4] px-4 py-3`}>
              <b>{"Une association n'est pas une cause."}</b>{" Une part d'offres qui recule ne prouve pas que l'automatisation remplace un métier."}
            </p>

            </div>

            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-t border-[#F0F2F4] shrink-0">
              <Link href="/methodology" onClick={close}
                className="text-[11px] font-bold text-[#257b57] hover:underline inline-flex items-center gap-1">
                Méthode détaillée <ArrowRight className="w-3 h-3" />
              </Link>
              <button onClick={close}
                className="px-5 py-2.5 bg-[#1A1C1E] text-white rounded-xl text-[12px] font-bold hover:bg-black transition-all">
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
