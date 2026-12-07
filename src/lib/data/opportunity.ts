// Les tâches répétitives d'un métier et les phrases de sa carte Opportunité (refonte « Tâches »).
// TASK_RULES donne un des 10 types à une tâche OaSIS par mots-clés ; pickTasks retient les tâches
// répétitives ; explainSignal et describeWhere rédigent le « signal » et le « où ». Tout est écrit à
// la main et testé (opportunity.test.mjs). Les propositions, elles, sont rédigées par IA
// (task-proposals.json) : voir tasks.ts et fiche-opportunity.ts. Un signal n'est pas une cause.

export type TaskType = 'saisie' | 'facturation' | 'verification' | 'planification' | 'demandes' |
  'documents' | 'classement' | 'commandes' | 'donnees' | 'programmation'

export interface TaskRule {
  type: TaskType
  label: string
  /** Débuts de mots cherchés dans la tâche (sans tenir compte des majuscules). */
  keywords: string[]
  /** Les mots-clés en clair, pour la page Méthode. */
  examples: string
}

// L'ordre compte : une tâche prend le type de la 1re règle qui lui correspond.
export const TASK_RULES: TaskRule[] = [
  {
    type: 'saisie', label: 'Saisie et enregistrement',
    // « appareils d'enregistrement », « déclencheurs enregistrés » : des objets, pas une saisie
    keywords: ['saisi', "(?<!d['’])enregistr(?!ée?s(?!\\p{L}))", 'consign', 'transcri', 'codifi',
      'entrer (des|les) (données|renseignements)', 'introduire des données'],
    examples: 'saisir, enregistrer, consigner, transcrire',
  },
  {
    type: 'facturation', label: 'Facturation, paie et paiements',
    keywords: ['factur', 'paye(?!\\p{L})', 'paie(?!\\p{L})', 'paiements', 'chèques', 'encaiss', 'recouvrement',
      'écritures', 'balance de', 'comptes (fournisseurs|clients|débiteurs|créditeurs)'],
    examples: 'factures, paye, paiements, chèques, comptes fournisseurs',
  },
  {
    type: 'verification', label: 'Vérification et contrôle',
    // « missions de vérification », « rapport de vérification » : un audit, pas un contrôle répétitif
    keywords: ['(?<!de )vérifi', 'rapproch', 'concord', 'relire', 'exactitude'],
    examples: 'vérifier, rapprocher, faire concorder, relire',
  },
  {
    type: 'planification', label: 'Rendez-vous et horaires',
    keywords: ['rendez-vous', 'horaires', 'calendrier', 'ordre du jour', 'réservations', 'réunions',
      'fixer une date'],
    examples: 'rendez-vous, horaires, calendrier, réservations, réunions',
  },
  {
    type: 'demandes', label: 'Demandes et courrier',
    keywords: ['répondre aux (demandes|appels|questions|courriels|plaintes)', 'demandes de renseignements',
      "demandes d'information", 'appels téléphoniques', 'courrier', 'messages'],
    examples: 'répondre aux demandes, appels téléphoniques, courrier, messages',
  },
  {
    type: 'documents', label: 'Documents et rapports',
    // « par rapport à » n'est pas un rapport
    keywords: ['rédiger', '(?<!par )rapports?(?!\\p{L})', 'relevés', 'formulaires', 'procès-verbaux',
      'correspondance', 'états financiers', 'rapporter les résultats', 'soumissions'],
    examples: 'rédiger, rapports, relevés, formulaires, correspondance',
  },
  {
    type: 'classement', label: 'Classement et dossiers',
    keywords: ['classement', 'classer', 'dossiers', 'archiv', 'fichiers', 'registres'],
    examples: 'classement, dossiers, archives, registres',
  },
  {
    type: 'commandes', label: 'Commandes et stocks',
    keywords: ['commander (des|les|du)', 'bons de commande', 'inventaire', 'stocks?(?!\\p{L})', 'fournitures'],
    examples: 'commander, inventaire, stocks, fournitures',
  },
  {
    type: 'donnees', label: 'Données et calculs',
    // « modèles de données du bâtiment » : de la conception, pas des données à compiler
    keywords: ['compiler', '(?<!modèles de )données', 'statistiques', 'tableurs', 'calcul', 'estimations? des coûts',
      'évaluations de coûts'],
    examples: 'compiler, données, statistiques, calculs',
  },
  {
    type: 'programmation', label: 'Programmation et tests',
    // « à l'aide d'un logiciel » : un outil utilisé, pas un logiciel à programmer
    keywords: ['(le|les) codes?(?!\\p{L})', 'programmer', "(?<!aide d['’]un )logiciels?(?!\\p{L})"],
    examples: 'code, programmer, logiciels',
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

export const MAX_TASKS = 5
export const MAX_PER_TYPE = 2
// Une espace insécable avant « : » et « % » : la ligne ne commence jamais par la ponctuation.
const NBSP = '\u00a0'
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

export interface PickedTask { text: string; type: TaskType; label: string }

/** Les tâches répétitives, dans l'ordre d'OaSIS : la 1re de chaque type (la fiche nomme ainsi tous
 *  les types du métier, donc toutes ses propositions), puis d'autres jusqu'à `max` en tout, au plus
 *  MAX_PER_TYPE du même type. Un métier qui a plus de `max` types en montre une par type. */
export function pickTasks(duties: string[], max = MAX_TASKS): PickedTask[] {
  const repetitive = duties.flatMap((duty, index) => {
    const type = classifyDuty(duty)
    return type ? [{ index, duty, type }] : []
  })
  const kept = new Set<number>()
  const perType = new Map<TaskType, number>()
  const keep = (r: { index: number; type: TaskType }) => {
    kept.add(r.index)
    perType.set(r.type, (perType.get(r.type) ?? 0) + 1)
  }
  for (const r of repetitive) if (!perType.has(r.type)) keep(r)
  for (const r of repetitive) {
    if (kept.size >= max) break
    if (!kept.has(r.index) && (perType.get(r.type) ?? 0) < MAX_PER_TYPE) keep(r)
  }
  return repetitive.filter(r => kept.has(r.index))
    .map(r => ({ text: formatDuty(r.duty), type: r.type, label: TASK_RULES.find(x => x.type === r.type)!.label }))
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
  return { why: explainSignal(input), ...describeWhere(input), tasks, tasksNote }
}
