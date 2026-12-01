import { notFound } from 'next/navigation'
import { isMvpMode } from '@/lib/flags'

// En mode MVP, cette page et toutes ses sous-pages répondent 404 (voir src/lib/flags.ts).
export default function Layout({ children }: { children: React.ReactNode }) {
  if (isMvpMode) notFound()
  return children
}
