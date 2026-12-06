// La fiche opportunité d'un métier classé (V2 « du signal à l'action ») : 4 réponses.
// 1. Pourquoi ce signal ? Les 4 sous-scores en une phrase.  2. Où ? La famille et les secteurs.
// 3. Quelles tâches ? Les tâches répétitives de la description officielle (OaSIS).
// 4. Qu'en faire ? Une piste de solution, tirée du type de tâche le plus fréquent.
// Tout est écrit à la main et testé (opportunity.test.mjs) : pas d'IA générative, pas d'API.
// Un signal n'est pas une cause, et une piste n'est pas une recommandation.

import type { BreakdownItem, OccupationScores } from './types-occupations.ts'

export type TaskType = 'saisie' | 'facturation' | 'verification' | 'planification' | 'demandes' |
  'documents' | 'classement' | 'commandes' | 'donnees' | 'programmation'

export interface TaskRule {
  type: TaskType
  label: string
  /** Débuts de mots cherchés dans la tâche (sans tenir compte des majuscules). */
  keywords: string[]
  /** Les mots-clés en clair, pour la page Méthode. */
  examples: string
  /** La piste, à la suite de « Piste à explorer : ». */
  solution: string
}

// L'ordre compte : une tâche prend le type de la 1re règle qui lui correspond.
export const TASK_RULES: TaskRule[] = [
  {
    type: 'saisie', label: 'Saisie et enregistrement',
    // « appareils d'enregistrement », « déclencheurs enregistrés » : des objets, pas une saisie
    keywords: ['saisi', "(?<!d['’])enregistr(?!ée?s(?!\\p{L}))", 'consign', 'transcri', 'codifi',
      'entrer (des|les) (données|renseignements)', 'introduire des données'],
    examples: 'saisir, enregistrer, consigner, transcrire',
    solution: 'la saisie automatique, qui lit les documents (factures, formulaires) ou les relevés et ' +
      'entre les données directement dans le logiciel',
  },
  {
    type: 'facturation', label: 'Facturation, paie et paiements',
    keywords: ['factur', 'paye(?!\\p{L})', 'paie(?!\\p{L})', 'paiements', 'chèques', 'encaiss', 'recouvrement',
      'écritures', 'balance de', 'comptes (fournisseurs|clients|débiteurs|créditeurs)'],
    examples: 'factures, paye, paiements, chèques, comptes fournisseurs',
    solution: "l'automatisation des factures, de la paie et des paiements dans le logiciel comptable",
  },
  {
    type: 'verification', label: 'Vérification et contrôle',
    // « missions de vérification », « rapport de vérification » : un audit, pas un contrôle répétitif
    keywords: ['(?<!de )vérifi', 'rapproch', 'concord', 'relire', 'exactitude'],
    examples: 'vérifier, rapprocher, faire concorder, relire',
    solution: 'des contrôles automatiques, qui comparent les données entre documents ou logiciels et ' +
      'signalent les écarts',
  },
  {
    type: 'planification', label: 'Rendez-vous et horaires',
    keywords: ['rendez-vous', 'horaires', 'calendrier', 'ordre du jour', 'réservations', 'réunions',
      'fixer une date'],
    examples: 'rendez-vous, horaires, calendrier, réservations, réunions',
    solution: "un outil d'agenda automatisé : prise de rendez-vous en ligne, confirmations et rappels",
  },
  {
    type: 'demandes', label: 'Demandes et courrier',
    keywords: ['répondre aux (demandes|appels|questions|courriels|plaintes)', 'demandes de renseignements',
      "demandes d'information", 'appels téléphoniques', 'courrier', 'messages'],
    examples: 'répondre aux demandes, appels téléphoniques, courrier, messages',
    solution: 'des réponses types et un tri automatique des demandes (courriels, appels, formulaires en ligne)',
  },
  {
    type: 'documents', label: 'Documents et rapports',
    // « par rapport à » n'est pas un rapport
    keywords: ['rédiger', '(?<!par )rapports?(?!\\p{L})', 'relevés', 'formulaires', 'procès-verbaux',
      'correspondance', 'états financiers', 'rapporter les résultats', 'soumissions'],
    examples: 'rédiger, rapports, relevés, formulaires, correspondance',
    solution: 'des documents et des rapports produits automatiquement à partir de modèles et des données ' +
      'déjà saisies',
  },
  {
    type: 'classement', label: 'Classement et dossiers',
    keywords: ['classement', 'classer', 'dossiers', 'archiv', 'fichiers', 'registres'],
    examples: 'classement, dossiers, archives, registres',
    solution: 'une gestion électronique des documents : classement, indexation et recherche automatiques',
  },
  {
    type: 'commandes', label: 'Commandes et stocks',
    keywords: ['commander (des|les|du)', 'bons de commande', 'inventaire', 'stocks?(?!\\p{L})', 'fournitures'],
    examples: 'commander, inventaire, stocks, fournitures',
    solution: 'un réapprovisionnement automatique : suivi des stocks et commandes déclenchées par des seuils',
  },
  {
    type: 'donnees', label: 'Données et calculs',
    // « modèles de données du bâtiment » : de la conception, pas des données à compiler
    keywords: ['compiler', '(?<!modèles de )données', 'statistiques', 'tableurs', 'calcul', 'estimations? des coûts',
      'évaluations de coûts'],
    examples: 'compiler, données, statistiques, calculs',
    solution: 'des flux de données automatisés : collecte, calculs et mise à jour des tableaux sans copier-coller',
  },
  {
    type: 'programmation', label: 'Programmation et tests',
    // « à l'aide d'un logiciel » : un outil utilisé, pas un logiciel à programmer
    keywords: ['(le|les) codes?(?!\\p{L})', 'programmer', "(?<!aide d['’]un )logiciels?(?!\\p{L})"],
    examples: 'code, programmer, logiciels',
    solution: "des tests automatisés et des outils d'aide à la programmation",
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
const HEADING = /^Les [^,;]{0,60}$/u
// Un mot-clé ne compte qu'au début d'un mot : « recommander » ne contient pas « commander ».
const RULE_PATTERNS = TASK_RULES.map(rule => ({
  type: rule.type,
  pattern: new RegExp(`(?<!\\p{L})(${rule.keywords.join('|')})`, 'iu'),
}))

export const MAX_TASKS = 5
export const MAX_PER_TYPE = 2
// Une espace insécable avant « : » et « % » : la ligne ne commence jamais par la ponctuation.
const NBSP = '\u00a0'
export const NO_SOLUTION = `Pas de piste${NBSP}: la règle ne repère aucune tâche répétitive pour ce métier.`
export const SOLUTION_CAVEAT = `Une piste, pas une recommandation${NBSP}: volumes, coûts et outils déjà en place ` +
  "restent à vérifier avec l'employeur."

/** Le type d'une tâche OaSIS, ou null pour une tâche de jugement (ou un intertitre). */
export function classifyDuty(duty: string): TaskType | null {
  const text = duty.trim()
  if (HEADING.test(text) || JUDGMENT.test(text)) return null
  return RULE_PATTERNS.find(r => r.pattern.test(text))?.type ?? null
}

/** Le texte d'OaSIS mis en forme pour l'affichage (majuscule, sans point final), jamais réécrit. */
export function formatDuty(duty: string): string {
  const text = duty.replace(/\s+/g, ' ').trim().replace(/\.$/, '')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export interface PickedTask { text: string; type: TaskType; label: string }

/** Les tâches répétitives, dans l'ordre d'OaSIS : au plus `max`, et au plus 2 du même type. */
export function pickTasks(duties: string[], max = MAX_TASKS): PickedTask[] {
  const picked: PickedTask[] = []
  const perType = new Map<TaskType, number>()
  for (const duty of duties) {
    const type = classifyDuty(duty)
    if (!type || (perType.get(type) ?? 0) >= MAX_PER_TYPE) continue
    perType.set(type, (perType.get(type) ?? 0) + 1)
    picked.push({ text: formatDuty(duty), type, label: TASK_RULES.find(r => r.type === type)!.label })
    if (picked.length >= max) break
  }
  return picked
}

export interface Solution { type: TaskType; label: string; text: string }

/** La piste d'une règle, prête à afficher : une espace insécable avant « : ». */
export const ruleSolution = (rule: Pick<TaskRule, 'solution'>) => rule.solution.replace(/ :/g, `${NBSP}:`)

/** La piste du type le plus fréquent parmi les tâches retenues ; à égalité, le 1er dans la liste. */
export function suggestSolution(tasks: Pick<PickedTask, 'type'>[]): Solution | null {
  if (tasks.length === 0) return null
  const counts = new Map<TaskType, number>()
  for (const t of tasks) counts.set(t.type, (counts.get(t.type) ?? 0) + 1)
  const best = Math.max(...counts.values())
  const rule = TASK_RULES.find(r => r.type === tasks.find(t => counts.get(t.type) === best)!.type)!
  return { type: rule.type, label: rule.label, text: `Piste à explorer${NBSP}: ${ruleSolution(rule)}.` }
}

export interface SignalInput {
  demand_score: number | null
  dynamic_score: number | null
  tension_score: number | null
  automation_score: number | null
  /** Évolution de la part sur un an, en % (le sens de la Dynamique). */
  dynamic_change_pct: number | null
  /** Variation du salaire médian proposé, en % (le sens de la Tension). */
  wage_change_pct: number | null
}

type Band = 'high' | 'mid' | 'low'
// Un score est un rang centile parmi les métiers notés : à partir de 67, le métier dépasse
// les 2 tiers des autres (« plus que la plupart ») ; jusqu'à 33, il est dépassé par 2 tiers.
export const HIGH_SCORE = 67
const band = (score: number | null): Band | null =>
  score === null ? null : score >= HIGH_SCORE ? 'high' : score <= 33 ? 'low' : 'mid'
const MOST = ' plus que pour la plupart des métiers'

/** « Pourquoi ce signal ? » : les 4 sous-scores en une phrase, sans chiffre et sans cause. */
export function explainSignal(s: SignalInput): string {
  const parts: string[] = []
  const demand = band(s.demand_score)
  if (demand) parts.push({
    high: 'ce métier est plus demandé que la plupart des métiers',
    mid: 'ce métier est demandé dans la moyenne',
    low: 'ce métier est moins demandé que la plupart des métiers',
  }[demand])
  const change = s.dynamic_change_pct
  const dynamic = band(s.dynamic_score)
  if (change !== null) parts.push(change > 0
    ? `sa part dans les offres progresse sur un an${dynamic === 'high' ? MOST : ''}`
    : change < 0 ? `sa part dans les offres recule sur un an${dynamic === 'low' ? MOST : ''}`
    : 'sa part dans les offres est stable sur un an')
  const wage = s.wage_change_pct
  const tension = band(s.tension_score)
  if (wage !== null) parts.push(wage > 0
    ? `les salaires proposés montent${tension === 'high' ? MOST : tension === 'low' ? ' moins que pour la plupart des métiers' : ''}`
    : wage < 0 ? 'les salaires proposés baissent' : 'les salaires proposés ne bougent pas')
  const automation = band(s.automation_score)
  if (automation) parts.push({
    high: 'ses tâches comptent parmi les plus faciles à automatiser',
    mid: 'ses tâches sont assez faciles à automatiser',
    low: 'ses tâches sont moins faciles à automatiser que celles de la plupart des métiers',
  }[automation])
  if (parts.length === 0) return ''
  const sentence = parts.length === 1 ? parts[0]
    : `${parts.slice(0, -1).join(', ')}, et ${parts[parts.length - 1]}`
  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`
}

export interface WhereInput {
  familyLabel: string | null
  /** Les secteurs, du plus grand au plus petit ; share = part des offres DIRECTES (0 à 1). */
  sectors: { label: string; share: number }[]
  nDirect: number
  n12m: number
}

// Même seuil que pour une répartition sur la fiche : sous 30 offres, pas de %.
const MIN_DIRECT = 30
const percent = (share: number) => `${Math.round(share * 100)}${NBSP}%`

/** « Où ? » : la famille, puis les 3 premiers secteurs et la part des offres dont le secteur est connu. */
export function describeWhere(w: WhereInput): { family: string; sectors: string } {
  const family = w.familyLabel ?? 'Hors des familles de la vitrine'
  if (w.nDirect < MIN_DIRECT) {
    const offers = w.nDirect === 1 ? '1 offre directe' : `${w.nDirect} offres directes`
    return { family, sectors: `Secteur inconnu${NBSP}: ${offers} sur 12 mois, et les sites partenaires ne donnent pas le secteur.` }
  }
  if (w.sectors.length === 0) return { family, sectors: 'Secteur non indiqué dans les offres directes.' }
  const list = w.sectors.slice(0, 3).map(s => `${s.label} (${percent(s.share)})`).join(', ')
  const known = w.n12m > 0 ? w.nDirect / w.n12m : 1
  const missing = known < 0.995 ? `${NBSP}: les sites partenaires ne donnent pas le secteur` : ''
  return { family, sectors: `${list}, d'après les offres directes, soit ${percent(known)} des offres de ce métier${missing}.` }
}

export interface OpportunityInput extends SignalInput, WhereInput {
  /** Les tâches OaSIS du métier (oasis-duties.json), ou null s'il n'y figure pas. */
  duties: string[] | null
}

export interface Opportunity {
  why: string
  family: string
  sectors: string
  tasks: PickedTask[]
  /** Une phrase quand il y a moins de 3 tâches répétitives, sinon null. */
  tasksNote: string | null
  solution: Solution | null
}

/** La fiche opportunité d'un métier : les 4 réponses, prêtes à afficher. */
export function buildOpportunity(input: OpportunityInput, maxTasks = MAX_TASKS): Opportunity {
  const tasks = input.duties ? pickTasks(input.duties, maxTasks) : []
  const tasksNote = input.duties === null
    ? "Les tâches de ce métier ne sont pas encore dans le fichier d'OaSIS de l'app."
    : tasks.length === 0
      ? `La règle ne repère aucune tâche répétitive${NBSP}: OaSIS décrit surtout des tâches de jugement pour ce métier.`
      : tasks.length < 3
        ? `Seulement ${tasks.length === 1 ? '1 tâche répétitive repérée' : `${tasks.length} tâches répétitives repérées`}${NBSP}: ` +
          'OaSIS décrit surtout des tâches de jugement pour ce métier.'
        : null
  return { why: explainSignal(input), ...describeWhere(input), tasks, tasksNote, solution: suggestSolution(tasks) }
}

/** Ce que la fiche d'un métier fournit pour sa fiche opportunité. */
export interface OccupationForOpportunity {
  is_showcase: boolean
  dynamic_change_pct: number | null
  sectors: BreakdownItem[]
  n_direct_postings: number
  scores: Pick<OccupationScores, 'overall_score' | 'demand_score' | 'dynamic_score' | 'tension_score' |
    'automation_score' | 'wage_change' | 'n_postings_12m'>
}

/** La fiche opportunité d'une fiche métier ; null si le métier n'est pas classé dans la vitrine. */
export function occupationOpportunity(
  o: OccupationForOpportunity, familyLabel: string | null, duties: string[] | null,
): Opportunity | null {
  if (!o.is_showcase || o.scores.overall_score === null) return null
  return buildOpportunity({
    ...o.scores, dynamic_change_pct: o.dynamic_change_pct, wage_change_pct: o.scores.wage_change,
    familyLabel, sectors: o.sectors, nDirect: o.n_direct_postings, n12m: o.scores.n_postings_12m ?? 0, duties,
  })
}
