// Notes de lecture pour les métiers dont les chiffres ont une explication connue.
// Chaque note reprend un cas documenté dans docs/projet.md (« Cas notés ») : on n'en écrit
// jamais sans l'avoir vérifié dans les données, et on ne retouche jamais les chiffres.

export const OCCUPATION_NOTES: Record<string, string> = {
  '14110':
    "L'embauche du Recensement de 2026 (de 147 à 225 offres par mois de janvier à mai 2026, " +
    'contre moins de 10 avant) gonfle la Demande et la Tension. Statistique Canada publie une ' +
    'offre par localité, d\'où le poids de la Saskatchewan. Moins de 30 offres de août à ' +
    "octobre 2026 : pas de Dynamique, donc pas de score général.",
  '11102':
    "Pic d'octobre 2025 venu des sites partenaires (240 offres, contre environ 95 les autres " +
    'mois). Il réduit le ratio de Dynamique (0,37), qui compare août à octobre 2026 à la même ' +
    'période un an plus tôt.',
  '32124':
    "Pic d'octobre 2025 venu des sites partenaires (178 offres, contre environ 33 les autres " +
    'mois). Il réduit le ratio de Dynamique (0,47), qui compare août à octobre 2026 à la même ' +
    'période un an plus tôt.',
  '11201':
    '1 912 de ses 3 241 offres des 12 derniers mois (59 %) sont des « Testing, adjusting and ' +
    'balancing (TAB) technician for heating, ventilating and air conditioning (HVAC) », publiées ' +
    'chaque mois par des sites partenaires : un métier technique du bâtiment, très probablement ' +
    'mal classé à la source. Elles gonflent sa Demande : il est écarté du classement général et ' +
    'de celui des tâches.',
}

// Les métiers écartés du classement des tâches et du rapport (V2, décision de Gabriel
// du 4 décembre 2026), puis du classement général (« Non classé », décision du 6 décembre 2026) :
// une règle d'affichage, leurs 4 scores ne changent pas. Chacun a sa note.
export const EXCLUDED_OPPORTUNITIES: Record<string, string> = {
  '11201': 'code à vérifier : 59 % de ses offres visent des techniciens en ventilation (HVAC)',
}
