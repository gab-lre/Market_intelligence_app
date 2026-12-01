import { notFound } from 'next/navigation'
import { isMvpMode } from '@/lib/flags'

// Les pages Métiers lisent Supabase : elles n'existent qu'en mode MVP (voir src/lib/flags.ts).
// Sans le flag (comme dans la CI), elles répondent 404 et l'ancienne app reste intacte.
export default function Layout({ children }: { children: React.ReactNode }) {
  if (!isMvpMode) notFound()
  return children
}
