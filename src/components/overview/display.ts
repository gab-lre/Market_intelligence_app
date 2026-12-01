// Noms courts des familles pour le radar du tableau de bord (il coupe les libellés à 80 px).
// Le libellé complet reste au survol ; une famille inconnue garde son libellé complet.
const SHORT_LABELS: Record<string, string> = {
  '11': 'Finance', '12': 'Admin. spécialisée', '13': 'Adjoints admin.', '14': 'Soutien admin.',
  '21': 'Informatique', '22': 'Techniciens', '41': 'Droit, ens.', autres: 'Autres',
}

export function shortFamilyLabel(code: string, label: string): string {
  return SHORT_LABELS[code] ?? label
}
