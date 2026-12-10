// Formats de texte partagés par la page Tâches et le rapport (tasks.ts, tasks-report.ts). Le fichier
// portait le gabarit des phrases des familles (étape 11b), retiré avec la fenêtre des familles du
// tableau de bord (étape 11l).

const LOCALE = 'fr-CA'

export const int = (n: number) => n.toLocaleString(LOCALE)
export const pct = (share: number, digits = 1) =>
  `${(share * 100).toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits })} %`
export const signed = (value: number) => `${value > 0 ? '+' : '−'}${int(Math.abs(Math.round(value)))} %`
