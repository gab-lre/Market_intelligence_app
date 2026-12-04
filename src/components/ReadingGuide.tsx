'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, ChevronRight, CircleHelp, X } from 'lucide-react'
import type { GuideFacts } from '@/lib/data'
import { formatMillions, formatMonth } from '@/components/occupations/display'

// Grille de lecture (mode MVP) : ouverte d'elle-même à la première visite (mémorisée dans le
// navigateur), puis rouvrable avec le bouton « Guide ? » de l'en-tête. Le texte décrit des règles ;
// les seuls chiffres (offres, période, métiers) viennent de Supabase, et la grille reste
// utilisable sans eux.

const SEEN_KEY = 'mi-guide-vu'
const LABEL = 'text-[10px] font-black uppercase tracking-widest text-[#A0A4A8] mb-1.5'
const TEXT = 'text-[13px] text-[#1A1C1E] leading-relaxed'

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className={LABEL}>{title}</h3>
      {children}
    </section>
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
  const occupations = facts ? `${facts.nShowcase} métiers` : 'les métiers'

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
            <h2 id="guide-title" className="text-[22px] font-black text-[#1A1C1E] tracking-tight pr-10">Grille de lecture</h2>

            <Part title="Les données">
              <p className={TEXT}>
                L&apos;app analyse{' '}
                {facts
                  ? <>{formatMillions(facts.nPostings)} offres d&apos;emploi publiées sur le Guichet-Emplois, le site d&apos;emploi du gouvernement du Canada, de {formatMonth(facts.firstMonth)} à {formatMonth(facts.lastMonth)}.</>
                  : <>les offres d&apos;emploi publiées sur le Guichet-Emplois, le site d&apos;emploi du gouvernement du Canada.</>}
                {' '}Une offre est une intention d&apos;embaucher, pas un emploi pourvu. Chaque métier reçoit une note
                d&apos;automatisabilité, tirée de la description officielle de ses tâches (OaSIS). L&apos;app retient{' '}
                {occupations}{' '}de bureau aux tâches répétitives et mesure pour chacun la part des offres qui le visent, son
                évolution et celle des salaires proposés.
              </p>
            </Part>

            <Part title="Les pages">
              <ul className={`${TEXT} space-y-1`}>
                <li><b>Tableau de bord</b>{' '}: la tendance d&apos;ensemble.</li>
                <li><b>Métiers</b>{' '}: {facts ? `les ${occupations}` : occupations} classés, avec une fiche pour chacun.</li>
                <li><b>Familles</b>{' '}: les grands types de tâches concernées.</li>
                <li><b>Méthode et Sources</b>{' '}: d&apos;où viennent les chiffres et comment ils sont calculés.</li>
              </ul>
            </Part>

            <Part title="Lire un score">
              <p className={TEXT}>
                Un score compare un métier aux autres : 80 signifie « plus marqué que 80 % des métiers notés », pas
                « automatisable à 80 % ». Un score élevé est une piste à explorer, pas une recommandation. Un métier avec
                moins de 200 offres sur 12 mois n&apos;est pas noté.
              </p>
            </Part>

            <Part title="Les limites">
              <p className={TEXT}>
                L&apos;app ne prédit pas quels emplois vont disparaître et ne tient compte ni des coûts ni de la faisabilité
                technique. Une évolution est un constat, pas la preuve que l&apos;automatisation en est la cause. Le
                Guichet-Emplois ne couvre pas tout le marché et ses volumes varient d&apos;une année à l&apos;autre : l&apos;app
                compare donc des proportions, pas des totaux.
              </p>
            </Part>

            <details className="group rounded-2xl bg-[#FAFBFC] border border-[#F0F2F4] px-4 py-3">
              <summary className="flex items-center gap-1.5 cursor-pointer list-none text-[12px] font-bold text-[#1A1C1E] [&::-webkit-details-marker]:hidden">
                <ChevronRight className="w-3.5 h-3.5 text-[#A0A4A8] transition-transform group-open:rotate-90" />
                Pour aller plus loin
              </summary>
              <ul className={`${TEXT} list-disc pl-5 space-y-1 mt-2 text-[#707478]`}>
                <li>Ce métier recrute-t-il parce qu&apos;il grandit, ou parce que les gens le quittent ?</li>
                <li>Ses tâches demandent-elles surtout de la répétition, ou du jugement ?</li>
                <li>Qui gagnerait à les automatiser : l&apos;employeur, l&apos;employé, ou les deux ?</li>
              </ul>
            </details>

            </div>

            <div className="flex items-center justify-between px-6 py-4 border-t border-[#F0F2F4] shrink-0">
              <Link href="/occupations" onClick={close}
                className="flex items-center gap-2 px-5 py-2.5 bg-[#1A1C1E] text-white rounded-xl text-[12px] font-bold hover:bg-black transition-all">
                Explorer les métiers <ArrowRight className="w-3.5 h-3.5" />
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
