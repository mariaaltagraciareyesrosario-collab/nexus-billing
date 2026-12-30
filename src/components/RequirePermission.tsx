import type { ReactNode } from 'react'
import { ShieldAlert } from 'lucide-react'
import { useCompany } from '../context/CompanyContext'

export default function RequirePermission({
  module,
  action = 'view',
  children,
}: {
  module: string
  action?: string
  children: ReactNode
}) {
  const { can, loading } = useCompany()
  if (loading) return null
  if (!can(module, action)) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-20 gap-3">
        <ShieldAlert className="text-ink-300" size={40} />
        <p className="text-ink-500">No tienes permiso para ver este módulo.</p>
      </div>
    )
  }
  return <>{children}</>
}
