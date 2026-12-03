import { notFound } from 'next/navigation'
import { isMvpMode } from '@/lib/flags'

// Le rapport « insights » n'existe qu'en mode MVP (voir src/lib/flags.ts), comme les pages Métiers.
export default function Layout({ children }: { children: React.ReactNode }) {
  if (!isMvpMode) notFound()
  return children
}
