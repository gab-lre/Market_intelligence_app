// La page « au-dessus » d'une page, quand la flèche Retour n'a pas d'historique (lien ouvert
// directement). Une fiche remonte à sa liste (/occupations/21232 → /occupations), une page de
// 1er niveau remonte au tableau de bord (/families → /). Le tableau de bord n'a pas de parent.
// On remonte au 1er segment, jamais à un niveau intermédiaire qui pourrait ne pas exister
// (/reports/full/abc → /reports, car /reports/full n'est pas une page).
export function parentPath(pathname: string): string | null {
  const segments = pathname.split('/').filter(Boolean)
  if (segments.length === 0) return null
  if (segments.length === 1) return '/'
  return `/${segments[0]}`
}
