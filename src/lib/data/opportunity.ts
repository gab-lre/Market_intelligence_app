// La règle des tâches répétitives (refonte « Tâches ») : TASK_RULES donne un des 10 types à une
// tâche OaSIS par mots-clés, écrits à la main et testés (opportunity.test.mjs). La page Tâches
// classe ces types (tasks.ts) ; la fiche métier n'autorise le badge « Automatisable » d'une tâche
// rédigée par IA que si l'une de ses sources a un type (profiles-check.ts).

export type TaskType = 'saisie' | 'facturation' | 'verification' | 'planification' | 'demandes' |
  'documents' | 'classement' | 'commandes' | 'donnees' | 'programmation'

export interface TaskRule {
  type: TaskType
  label: string
  /** Débuts de mots cherchés dans la tâche (sans tenir compte des majuscules). */
  keywords: string[]
  /** Les mots-clés en clair, pour la page Méthode. */
  examples: string
  /** Ce que recouvre la tâche, en une phrase courte (le sous-titre de la page Tâches et du rapport). */
  summary: string
}

// L'ordre compte : une tâche prend le type de la 1re règle qui lui correspond.
export const TASK_RULES: TaskRule[] = [
  {
    type: 'saisie', label: 'Saisie et enregistrement',
    // « appareils d'enregistrement », « déclencheurs enregistrés » : des objets, pas une saisie
    keywords: ['saisi', "(?<!d['’])enregistr(?!ée?s(?!\\p{L}))", 'consign', 'transcri', 'codifi',
      'entrer (des|les) (données|renseignements)', 'introduire des données'],
    examples: 'saisir, enregistrer, consigner, transcrire',
    summary: 'Saisir et enregistrer des informations dans un système.',
  },
  {
    type: 'facturation', label: 'Facturation, paie et paiements',
    keywords: ['factur', 'paye(?!\\p{L})', 'paie(?!\\p{L})', 'paiements', 'chèques', 'encaiss', 'recouvrement',
      'écritures', 'balance de', 'comptes (fournisseurs|clients|débiteurs|créditeurs)'],
    examples: 'factures, paye, paiements, chèques, comptes fournisseurs',
    summary: 'Préparer les factures et la paie, suivre les paiements.',
  },
  {
    type: 'verification', label: 'Vérification et contrôle',
    // « missions de vérification », « rapport de vérification » : un audit, pas un contrôle répétitif
    keywords: ['(?<!de )vérifi', 'rapproch', 'concord', 'relire', 'exactitude'],
    examples: 'vérifier, rapprocher, faire concorder, relire',
    summary: 'Contrôler et rapprocher des chiffres ou des documents.',
  },
  {
    type: 'planification', label: 'Rendez-vous et horaires',
    keywords: ['rendez-vous', 'horaires', 'calendrier', 'ordre du jour', 'réservations', 'réunions',
      'fixer une date'],
    examples: 'rendez-vous, horaires, calendrier, réservations, réunions',
    summary: 'Fixer les rendez-vous et organiser les horaires.',
  },
  {
    type: 'demandes', label: 'Demandes et courrier',
    keywords: ['répondre aux (demandes|appels|questions|courriels|plaintes)', 'demandes de renseignements',
      "demandes d'information", 'appels téléphoniques', 'courrier', 'messages'],
    examples: 'répondre aux demandes, appels téléphoniques, courrier, messages',
    summary: 'Répondre aux demandes et traiter le courrier.',
  },
  {
    type: 'documents', label: 'Documents et rapports',
    // « par rapport à » n'est pas un rapport
    keywords: ['rédiger', '(?<!par )rapports?(?!\\p{L})', 'relevés', 'formulaires', 'procès-verbaux',
      'correspondance', 'états financiers', 'rapporter les résultats', 'soumissions'],
    examples: 'rédiger, rapports, relevés, formulaires, correspondance',
    summary: 'Rédiger des rapports, des formulaires et des lettres.',
  },
  {
    type: 'classement', label: 'Classement et dossiers',
    keywords: ['classement', 'classer', 'dossiers', 'archiv', 'fichiers', 'registres'],
    examples: 'classement, dossiers, archives, registres',
    summary: 'Classer les documents et tenir les dossiers à jour.',
  },
  {
    type: 'commandes', label: 'Commandes et stocks',
    keywords: ['commander (des|les|du)', 'bons de commande', 'inventaire', 'stocks?(?!\\p{L})', 'fournitures'],
    examples: 'commander, inventaire, stocks, fournitures',
    summary: 'Passer les commandes et suivre les stocks.',
  },
  {
    type: 'donnees', label: 'Données et calculs',
    // « modèles de données du bâtiment » : de la conception, pas des données à compiler
    keywords: ['compiler', '(?<!modèles de )données', 'statistiques', 'tableurs', 'calcul', 'estimations? des coûts',
      'évaluations de coûts'],
    examples: 'compiler, données, statistiques, calculs',
    summary: 'Compiler des données et faire des calculs courants.',
  },
  {
    type: 'programmation', label: 'Programmation et tests',
    // « à l'aide d'un logiciel » : un outil utilisé, pas un logiciel à programmer
    keywords: ['(le|les) codes?(?!\\p{L})', 'programmer', "(?<!aide d['’]un )logiciels?(?!\\p{L})"],
    examples: 'code, programmer, logiciels',
    summary: 'Écrire, tester et corriger du code.',
  },
]

// Une tâche qui commence par un verbe de jugement (superviser, conseiller, analyser…) n'est pas
// répétitive, même si elle cite une saisie ou une facture (« superviser les commis qui saisissent… »).
const JUDGMENT = new RegExp(
  "^((peu(t|vent)|doivent)( aussi| également)? |au besoin, |s'il y a lieu, )?(supervis|dirig|gérer|gèrent|" +
  'coordonn|conseill|négoci|recrut|embauch|élabor|évalu|analys|form(er|ent) |représent|enseign|rencontr|' +
  'aid(er|ent)|présider|célébrer|entendre|assermenter|signifier|agir |donner des conseils|fournir des ' +
  'conseils|participer|identifier|tirer parti|établir et (entretenir|coordonner)|détermin|planifi|' +
  'examiner et analyser|étudi|noter|' +
  'effectuer des (recherches|évaluations)|mener|consulter|(peut )?être responsable)', 'iu')
// Un intertitre d'OaSIS (« Les agents aux achats ») : pas une tâche.
const HEADING = /^Les [^,;]{0,80}$/u
// Un mot-clé ne compte qu'au début d'un mot : « recommander » ne contient pas « commander ».
const RULE_PATTERNS = TASK_RULES.map(rule => ({
  type: rule.type,
  pattern: new RegExp(`(?<!\\p{L})(${rule.keywords.join('|')})`, 'iu'),
}))

/** Un intertitre d'OaSIS (« Les agents aux achats ») : il sépare des sous-profils, ce n'est pas une tâche. */
export const isHeading = (duty: string) => HEADING.test(duty.trim())

/** Le type d'une tâche OaSIS, ou null pour une tâche de jugement (ou un intertitre). */
export function classifyDuty(duty: string): TaskType | null {
  const text = duty.trim()
  if (isHeading(text) || JUDGMENT.test(text)) return null
  return RULE_PATTERNS.find(r => r.pattern.test(text))?.type ?? null
}

/** Le texte d'OaSIS mis en forme pour l'affichage (majuscule, sans point final), jamais réécrit. */
export function formatDuty(duty: string): string {
  const text = duty.replace(/\s+/g, ' ').trim().replace(/\.$/, '')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
