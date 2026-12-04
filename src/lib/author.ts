// L'auteur du MVP, affiché en bas du menu de gauche (mode MVP). Un lien à null n'est pas affiché :
// pour ajouter LinkedIn ou le portfolio, remplacer null par l'adresse complète (https://…).
export const AUTHOR: { name: string; links: { label: string; href: string | null }[] } = {
  name: 'Gabriel Lorée',
  links: [
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/gabriel-loree/' },
    { label: 'GitHub', href: 'https://github.com/gab-lre' },
    { label: 'Portfolio', href: null },
  ],
}
