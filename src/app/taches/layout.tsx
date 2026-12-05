import { notFound } from 'next/navigation'
import { isMvpMode } from '@/lib/flags'

// La page Tâches lit Supabase : elle n'existe qu'en mode MVP (voir src/lib/flags.ts).
export default function Layout({ children }: { children: React.ReactNode }) {
  if (!isMvpMode) notFound()
  return children
}
