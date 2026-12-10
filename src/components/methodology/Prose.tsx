import CardTitle from '@/components/CardTitle'

// Les briques de mise en page de la page Méthode : une section (titre et phrase d'essentiel), des
// sous-parties, des paragraphes courts, des listes, des définitions alignées et un encadré.
// Le texte est limité en largeur (environ 80 caractères par ligne) pour rester lisible.

export const TEXT = 'text-[13px] text-[#1A1C1E] leading-relaxed'
const CARD = 'bg-white rounded-2xl p-5 sm:p-6 border border-[#E6E9EC]'

export function Section({ title, lead, children }: { title: string; lead: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={CARD}>
      <CardTitle title={title} className="mb-2" />
      <div className="max-w-[780px] flex flex-col gap-6">
        <p className="text-[14px] text-[#707478] font-medium leading-relaxed">{lead}</p>
        {children}
      </div>
    </section>
  )
}

export function Sub({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-[13px] font-bold text-[#1A1C1E]">{title}</h3>
      {children}
    </div>
  )
}

export function P({ children }: { children: React.ReactNode }) {
  return <p className={TEXT}>{children}</p>
}

export function List({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className={`${TEXT} list-disc pl-5 space-y-1.5`}>
      {items.map((item, i) => <li key={i}>{item}</li>)}
    </ul>
  )
}

/** Des définitions alignées : le terme à gauche, son explication à droite. */
export function Terms({ items }: { items: { term: string; text: React.ReactNode }[] }) {
  return (
    <dl className="flex flex-col divide-y divide-[#F0F2F4]">
      {items.map(({ term, text }) => (
        <div key={term} className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-1 sm:gap-4 py-2.5 first:pt-0 last:pb-0">
          <dt className="text-[13px] font-bold text-[#1A1C1E]">{term}</dt>
          <dd className={TEXT}>{text}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Un encadré : une conclusion ou une mise en garde. */
export function Note({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-[#FAFBFC] border border-[#F0F2F4] px-4 py-3">
      <p className="text-[13px] font-bold text-[#1A1C1E]">{title}</p>
      <p className={`${TEXT} mt-1`}>{children}</p>
    </div>
  )
}
