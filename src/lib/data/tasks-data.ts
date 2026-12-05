// Les données de la page Tâches (refonte « Tâches » de la V2) : les métiers de la vitrine, lus en
// direct dans Supabase avec leur famille et leurs secteurs, les tâches OaSIS (oasis-duties.json) et
// les propositions rédigées par IA (task-proposals.json). Le classement est fait par tasks.ts.

import { EXCLUDED_OPPORTUNITIES } from './notes'
import oasisDuties from './oasis-duties.json'
import { getOccupations } from './occupations'
import { selectRows } from './supabase'
import { chunk } from './transform'
import taskProposals from './task-proposals.json'
import { buildTaskRanking, describeTrends, toTaskOccupation, type TaskProposal, type TaskRanking } from './tasks'
import type { OccupationFamilyLabelRow, OccupationSector } from './types-occupations'

export interface TasksPage {
  ranking: TaskRanking
  /** La phrase sur les tendances (describeTrends). */
  trendSentence: string
  /** Les métiers écartés du classement (code à vérifier), pour le dire sous la liste. */
  excluded: { code: string; name: string }[]
}

/** Les métiers dont on lit les secteurs en une requête. Un métier a au plus une ligne par secteur, et
 *  26 secteurs sont publiés : 20 métiers donnent au plus 520 lignes, loin de la limite de 1 000 lignes
 *  d'une réponse (selectRows refuse une réponse peut-être tronquée). La vitrine en a 50 : 3 requêtes. */
const SECTOR_CODES_PER_REQUEST = 20

export async function getTasks(): Promise<TasksPage> {
  const [showcase, families] = await Promise.all([
    getOccupations(),
    selectRows<OccupationFamilyLabelRow>('mi_occupation_families', {}, 'mi_task_families'),
  ])
  // Les secteurs de la vitrine seulement, par paquets : toute la table dépasse la limite d'une réponse
  const parts = chunk(showcase.map(o => o.noc21_code), SECTOR_CODES_PER_REQUEST)
  const sectors = (await Promise.all(parts.map(codes => selectRows<OccupationSector>(
    'mi_occupation_sectors', { noc21_code: `in.(${codes.join(',')})` })))).flat()

  const familyByCode = new Map(families.map(f => [f.noc21_code, f.mi_task_families?.family_label ?? null]))
  const sectorsByCode = new Map<string, OccupationSector[]>()
  for (const s of sectors) sectorsByCode.set(s.noc21_code, [...(sectorsByCode.get(s.noc21_code) ?? []), s])

  const occupations = showcase.map(o =>
    toTaskOccupation(o, familyByCode.get(o.noc21_code) ?? null, sectorsByCode.get(o.noc21_code) ?? []))
  const ranking = buildTaskRanking(occupations, oasisDuties.duties as Record<string, string[]>,
    taskProposals.proposals as Record<string, TaskProposal>)
  return {
    ranking,
    trendSentence: describeTrends(ranking.tasks),
    excluded: showcase.filter(o => o.noc21_code in EXCLUDED_OPPORTUNITIES)
      .map(o => ({ code: o.noc21_code, name: o.noc21_name })),
  }
}
