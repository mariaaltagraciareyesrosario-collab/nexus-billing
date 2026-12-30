import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ChevronsUpDown, Check, Plus, Building2 } from 'lucide-react'
import { useCompany } from '../context/CompanyContext'

export default function CompanySwitcher() {
  const { companies, activeCompany, setActiveCompany } = useCompany()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 w-full px-3 py-2 rounded-lg border border-ink-200 dark:border-ink-700 bg-white dark:bg-ink-900 hover:bg-ink-50 dark:hover:bg-ink-800 text-left"
      >
        <div className="bg-brand-100 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 rounded-md w-7 h-7 flex items-center justify-center text-xs font-semibold shrink-0">
          {activeCompany?.company_name?.slice(0, 2).toUpperCase() ?? <Building2 size={14} />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate text-ink-800 dark:text-ink-100">
            {activeCompany?.company_name ?? 'Sin empresa'}
          </p>
          <p className="text-xs text-ink-400 truncate">{activeCompany?.role_name}</p>
        </div>
        <ChevronsUpDown size={14} className="text-ink-400 shrink-0" />
      </button>

      {open && (
        <div className="absolute z-20 mt-1 w-full card shadow-lg p-1">
          {companies.map((c) => (
            <button
              key={c.company_id}
              onClick={() => {
                setActiveCompany(c.company_id)
                setOpen(false)
              }}
              className="w-full flex items-center gap-2 px-2 py-2 rounded-md hover:bg-ink-50 dark:hover:bg-ink-800 text-left"
            >
              <div className="bg-brand-100 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 rounded-md w-6 h-6 flex items-center justify-center text-[10px] font-semibold shrink-0">
                {c.company_name.slice(0, 2).toUpperCase()}
              </div>
              <span className="text-sm flex-1 truncate text-ink-800 dark:text-ink-100">{c.company_name}</span>
              {c.company_id === activeCompany?.company_id && <Check size={14} className="text-brand-600" />}
            </button>
          ))}
          <Link
            to="/empresas/nueva"
            onClick={() => setOpen(false)}
            className="w-full flex items-center gap-2 px-2 py-2 rounded-md hover:bg-ink-50 dark:hover:bg-ink-800 text-brand-600 text-sm font-medium"
          >
            <Plus size={16} /> Nueva empresa
          </Link>
        </div>
      )}
    </div>
  )
}
