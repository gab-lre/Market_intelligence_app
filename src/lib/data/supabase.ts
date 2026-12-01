// Lecture des tables mi_ de Supabase par son API REST, avec un simple fetch (aucune bibliothèque).
// N'est appelé que côté serveur : SUPABASE_URL et SUPABASE_PUBLISHABLE_KEY n'ont pas le préfixe
// NEXT_PUBLIC_, donc Next.js ne les envoie jamais au navigateur.
// La clé publishable ne peut que lire : la RLS (étape 6) refuse toute écriture.

import { COLUMNS, type TableName } from './columns'
import { buildRestUrl } from './transform'

/** Les données changent une fois par mois : Next.js garde chaque réponse 1 heure en cache. */
const REVALIDATE_SECONDS = 3600

/** Supabase renvoie au plus 1 000 lignes par requête : au-delà, la réponse serait tronquée. */
const MAX_ROWS = 1000

function config() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    throw new Error('SUPABASE_URL ou SUPABASE_PUBLISHABLE_KEY manquante : à définir dans .env.local')
  }
  return { url, key }
}

/**
 * SELECT des colonnes de COLUMNS[table], avec des filtres PostgREST,
 * ex. { version: 'eq.unique', order: 'month' } = WHERE version = 'unique' ORDER BY month.
 * `embed` ajoute une table liée par clé étrangère (une jointure faite par Supabase).
 */
export async function selectRows<T>(
  table: TableName, filters: Record<string, string> = {}, embed?: TableName,
): Promise<T[]> {
  const { url, key } = config()
  let select = COLUMNS[table].join(',')
  if (embed) select += `,${embed}(${COLUMNS[embed].join(',')})`

  const response = await fetch(buildRestUrl(url, table, select, filters), {
    headers: { apikey: key },
    next: { revalidate: REVALIDATE_SECONDS },
  })
  if (!response.ok) {
    throw new Error(`Supabase a répondu ${response.status} pour ${table} : ${await response.text()}`)
  }
  const rows = (await response.json()) as T[]
  if (rows.length >= MAX_ROWS) {
    throw new Error(`${table} : ${rows.length} lignes, la réponse est peut-être tronquée`)
  }
  return rows
}
