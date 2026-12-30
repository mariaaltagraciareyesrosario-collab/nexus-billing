import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

export interface CompanyMembership {
  company_id: string
  company_name: string
  logo_url: string | null
  role_key: string
  role_name: string
  member_id: string
}

interface CompanyCtx {
  companies: CompanyMembership[]
  activeCompanyId: string | null
  activeCompany: CompanyMembership | null
  permissions: Set<string>
  loading: boolean
  setActiveCompany: (companyId: string) => Promise<void>
  refreshCompanies: () => Promise<void>
  can: (module: string, action: string) => boolean
}

const Ctx = createContext<CompanyCtx | undefined>(undefined)

export function CompanyProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth()
  const [companies, setCompanies] = useState<CompanyMembership[]>([])
  const [activeCompanyId, setActiveCompanyId] = useState<string | null>(null)
  const [permissions, setPermissions] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)

  const loadCompanies = useCallback(async () => {
    if (!user) {
      setCompanies([])
      setActiveCompanyId(null)
      setLoading(false)
      return
    }
    setLoading(true)
    const { data, error } = await supabase
      .from('company_members')
      .select('id, company_id, companies(name, logo_url), company_roles(key, name)')
      .eq('user_id', user.id)
      .eq('status', 'active')

    if (!error && data) {
      const list: CompanyMembership[] = data
        .filter((m) => m.companies)
        .map((m) => ({
          company_id: m.company_id,
          company_name: (m.companies as { name: string }).name,
          logo_url: (m.companies as { logo_url: string | null }).logo_url,
          role_key: (m.company_roles as { key: string })?.key ?? '',
          role_name: (m.company_roles as { name: string })?.name ?? '',
          member_id: m.id,
        }))
      setCompanies(list)
      const preferred = profile?.last_company_id
      const found = list.find((c) => c.company_id === preferred)
      setActiveCompanyId(found?.company_id ?? list[0]?.company_id ?? null)
    }
    setLoading(false)
  }, [user, profile?.last_company_id])

  useEffect(() => {
    loadCompanies()
  }, [loadCompanies])

  useEffect(() => {
    if (!activeCompanyId) {
      setPermissions(new Set())
      return
    }
    supabase
      .rpc('get_my_permissions', { p_company: activeCompanyId })
      .then(({ data }) => {
        setPermissions(new Set((data ?? []) as string[]))
      })
  }, [activeCompanyId])

  return (
    <Ctx.Provider
      value={{
        companies,
        activeCompanyId,
        activeCompany: companies.find((c) => c.company_id === activeCompanyId) ?? null,
        permissions,
        loading,
        refreshCompanies: loadCompanies,
        setActiveCompany: async (companyId: string) => {
          await supabase.rpc('switch_company', { p_company: companyId })
          setActiveCompanyId(companyId)
        },
        can: (module: string, action: string) => permissions.has(`${module}:${action}`),
      }}
    >
      {children}
    </Ctx.Provider>
  )
}

export function useCompany() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useCompany debe usarse dentro de CompanyProvider')
  return ctx
}
