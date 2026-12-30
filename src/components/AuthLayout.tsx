import type { ReactNode } from 'react'
import { Receipt } from 'lucide-react'

export default function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-50 via-white to-ink-50 dark:from-ink-950 dark:via-ink-950 dark:to-ink-900 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="bg-brand-600 text-white p-2 rounded-xl">
            <Receipt size={22} />
          </div>
          <span className="text-xl font-semibold text-ink-900 dark:text-white tracking-tight">NEXUS BILLING</span>
        </div>
        <div className="card p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-ink-900 dark:text-white">{title}</h1>
          {subtitle && <p className="text-sm text-ink-500 mt-1 mb-4">{subtitle}</p>}
          {!subtitle && <div className="mb-4" />}
          {children}
        </div>
      </div>
    </div>
  )
}
