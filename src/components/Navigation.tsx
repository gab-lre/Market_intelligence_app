'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Lightbulb,
  FolderOpen,
  BarChart2,
  Database,
  UserCircle,
  HelpCircle,
  LogOut,
  Sprout,
  Briefcase,
  BookOpen,
  FileText,
  ListChecks,
} from 'lucide-react';
import { isMvpMode } from '@/lib/flags';
import { AUTHOR } from '@/lib/author';

// hiddenInMvp : entrée masquée en mode MVP ; onlyInMvp : entrée visible seulement en mode MVP
// (voir src/lib/flags.ts).
const NAV_ITEMS: {
  section: string;
  links: {
    href: string; label: string; icon: typeof Sprout; match: (p: string) => boolean;
    hiddenInMvp?: boolean; onlyInMvp?: boolean;
  }[];
}[] = [
  {
    section: 'Menu',
    links: [
      { href: '/',              label: 'Dashboard',     icon: LayoutDashboard, match: (p: string) => p === '/' },
      // Les tâches automatisables encore demandées : l'index des fiches métier.
      { href: '/taches',        label: 'Tâches',        icon: ListChecks,      match: (p: string) => p.startsWith('/taches'), onlyInMvp: true },
      { href: '/opportunities', label: 'Opportunités',  icon: Lightbulb,       match: (p: string) => p.startsWith('/opportunities'), hiddenInMvp: true },
      // En mode MVP, les métiers du Guichet-Emplois remplacent les opportunités (étape 9).
      { href: '/occupations',   label: 'Métiers',       icon: Briefcase,       match: (p: string) => p.startsWith('/occupations'), onlyInMvp: true },
      // Rapport « insights » du MVP (étape 11d) : les conclusions des données, imprimables en PDF.
      { href: '/rapport',       label: 'Rapport',       icon: FileText,        match: (p: string) => p.startsWith('/rapport'), onlyInMvp: true },
      // Page Documents supprimée : l'entrée mène à la liste des rapports.
      { href: '/reports',       label: 'Mes Documents', icon: FolderOpen,      match: (p: string) => p.startsWith('/documents'), hiddenInMvp: true },
      { href: '/reports',       label: 'Rapports',      icon: BarChart2,       match: (p: string) => p.startsWith('/reports'), hiddenInMvp: true },
      { href: '/sources',       label: 'Sources',       icon: Database,        match: (p: string) => p.startsWith('/sources') },
      // Page Méthode du MVP (étape 10) : comment les métiers sont classés, et les limites.
      { href: '/methodology',   label: 'Méthode',       icon: BookOpen,        match: (p: string) => p.startsWith('/methodology'), onlyInMvp: true },
    ],
  },
  {
    section: 'Compte',
    links: [
      { href: '/settings',      label: 'Mon Profil',    icon: UserCircle,      match: (p: string) => p.startsWith('/settings'), hiddenInMvp: true },
      { href: '/help',          label: 'Aide',          icon: HelpCircle,      match: (p: string) => p.startsWith('/help'), hiddenInMvp: true },
    ],
  },
];

// Les liens visibles de chaque rubrique ; une rubrique sans lien visible n'est pas affichée
// (en mode MVP, « Compte » n'a plus aucun lien).
const visible = (links: (typeof NAV_ITEMS)[number]['links']) =>
  links.filter(link => (isMvpMode ? !link.hiddenInMvp : !link.onlyInMvp));
const SECTIONS = NAV_ITEMS.map(section => ({ ...section, links: visible(section.links) }))
  .filter(section => section.links.length > 0);

// Le logo, partagé par le menu de gauche (ordinateur) et la barre du haut (téléphone).
export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-9 h-9 bg-[#257b57] text-white rounded-xl flex items-center justify-center shrink-0">
        <Sprout strokeWidth={2} className="w-4.5 h-4.5" />
      </div>
      <div>
        <p className="text-[13px] font-bold text-[#1A1C1E] leading-none">Market</p>
        <p className="text-[11px] font-bold text-[#707478] leading-none mt-0.5">Intelligence</p>
      </div>
    </div>
  );
}

// Les rubriques et leurs liens ; `large` : des liens plus hauts pour le doigt (menu du téléphone).
export function NavSections({ large = false }: { large?: boolean }) {
  const pathname = usePathname();
  return (
    <>
      {SECTIONS.map((section) => (
        <div key={section.section}>
          <h4 className="text-[11px] font-semibold text-[#707478] mb-2 pl-2">
            {section.section}
          </h4>
          <nav className="flex flex-col gap-0.5">
            {section.links.map(({ href, label, icon: Icon, match }) => {
              const active = match(pathname);
              return (
                <Link
                  key={label}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3 rounded-xl transition-all ${large ? 'py-3.5 text-[15px]' : 'py-2.5 text-sm'} ${
                    active
                      ? 'bg-[#E6F4EA] text-[#257b57] font-semibold'
                      : 'text-[#707478] hover:text-[#1A1C1E] hover:bg-[#F4F6F8]'
                  }`}
                >
                  <Icon
                    strokeWidth={active ? 2.2 : 1.8}
                    className="w-[18px] h-[18px] shrink-0"
                  />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      ))}
    </>
  );
}

// L'auteur et ses liens (mode MVP).
export function AuthorBlock() {
  return (
    <div className="px-2">
      <p className="text-[11px] text-[#707478]">Réalisé par</p>
      <p className="text-[13px] font-bold text-[#1A1C1E] mt-0.5">{AUTHOR.name}</p>
      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
        {AUTHOR.links.filter(link => link.href !== null).map(link => (
          <a key={link.label} href={link.href as string} target="_blank" rel="noopener noreferrer"
            className="text-[12px] font-bold text-[#257b57] hover:underline">
            {link.label}
          </a>
        ))}
      </div>
    </div>
  );
}

// Le menu de gauche. En mode MVP, il est masqué sous 1024 px : la barre du haut (MvpHeader) ouvre
// alors le même menu en plein écran (MobileMenu).
export default function Navigation() {
  return (
    <aside className={`${isMvpMode ? 'hidden lg:flex' : 'flex'} w-[220px] h-full bg-white rounded-2xl border border-[#E6E9EC] flex-col py-7 px-5 shrink-0 z-20 print:hidden`}>
      <div className="mb-8">
        <Logo />
      </div>

      <div className="flex flex-col gap-6 flex-1 overflow-y-auto plugin-noscrollbar">
        <NavSections />
      </div>

      {/* Pied du menu : l'auteur et ses liens en mode MVP ; la déconnexion dans l'app SaaS */}
      <div className="mt-4 pt-4 border-t border-[#F4F6F8]">
        {isMvpMode ? (
          <AuthorBlock />
        ) : (
          <button className="flex items-center gap-3 px-3 py-2.5 rounded-xl w-full text-[#707478] hover:text-rose-500 hover:bg-rose-50 transition-all text-sm">
            <LogOut strokeWidth={1.8} className="w-[18px] h-[18px] shrink-0" />
            <span>Déconnexion</span>
          </button>
        )}
      </div>
    </aside>
  );
}
