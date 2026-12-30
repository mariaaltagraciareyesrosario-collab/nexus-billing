import { useEffect, useState } from 'react'
import { ShieldCheck, Ban, CheckCircle } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'

interface CompanyRow {
  id: string
  name: string
  is_active: boolean
  created_at: string
  company_subscriptions: { status: string; plans: { name: string } | null }[] | null
}
interface PlanRow {
  id: string
  key: string
  name: string
  price_monthly: number
  max_users: number
  max_branches: number
}

export default function SuperAdmin() {
  const { notify } = useToast()
  const [companies, setCompanies] = useState<CompanyRow[]>([])
  const [plans, setPlans] = useState<PlanRow[]>([])
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  async function load() {
    setLoading(true)
    const { data: adminCheck } = await supabase.rpc('is_platform_admin')
    setIsAdmin(Boolean(adminCheck))
    const [companiesRes, plansRes] = await Promise.all([
      supabase.from('companies').select('id, name, is_active, created_at, company_subscriptions(status, plans(name))').order('created_at', { ascending: false }),
      supabase.from('plans').select('id, key, name, price_monthly, max_users, max_branches').order('price_monthly'),
    ])
    setCompanies((companiesRes.data ?? []) as unknown as CompanyRow[])
    setPlans((plansRes.data ?? []) as PlanRow[])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  async function toggleActive(c: CompanyRow) {
    const { error } = await supabase.from('companies').update({ is_active: !c.is_active }).eq('id', c.id)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify(c.is_active ? 'Empresa suspendida.' : 'Empresa reactivada.', 'success')
    load()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <ShieldCheck className="text-brand-600" size={22} />
        <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Panel SaaS — Superadministrador</h1>
      </div>

      {isAdmin === false && !loading && (
        <div className="card p-4 border-l-4 border-l-amber-500 text-sm text-ink-600 dark:text-ink-300">
          Tu usuario todavía no tiene el rol de superadministrador de la plataforma, por lo que solo verás lo que tus
          permisos normales permiten. Un administrador de la base de datos debe agregarte a <code>platform_admins</code>{' '}
          para administrar todas las empresas sin restricción.
        </div>
      )}

      <div className="table-wrap">
        <div className="px-4 py-3 border-b border-ink-200 dark:border-ink-800 font-medium text-ink-800 dark:text-ink-100">Empresas registradas</div>
        <table className="nx">
          <thead>
            <tr>
              <th>Empresa</th>
              <th>Plan</th>
              <th>Suscripción</th>
              <th>Estado</th>
              <th>Creada</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {!loading && companies.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center text-ink-400 py-8">
                  No se encontraron empresas visibles para tu usuario.
                </td>
              </tr>
            )}
            {companies.map((c) => (
              <tr key={c.id}>
                <td className="font-medium text-ink-800 dark:text-ink-100">{c.name}</td>
                <td>{c.company_subscriptions?.[0]?.plans?.name ?? '—'}</td>
                <td>{c.company_subscriptions?.[0]?.status ?? '—'}</td>
                <td>
                  <span className={`badge ${c.is_active ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300'}`}>
                    {c.is_active ? 'Activa' : 'Suspendida'}
                  </span>
                </td>
                <td>{new Date(c.created_at).toLocaleDateString('es-DO')}</td>
                <td>
                  <button onClick={() => toggleActive(c)} className="btn-ghost p-1.5">
                    {c.is_active ? <Ban size={14} className="text-red-500" /> : <CheckCircle size={14} className="text-emerald-500" />}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="table-wrap">
        <div className="px-4 py-3 border-b border-ink-200 dark:border-ink-800 font-medium text-ink-800 dark:text-ink-100">Planes de suscripción</div>
        <table className="nx">
          <thead>
            <tr>
              <th>Plan</th>
              <th>Precio mensual</th>
              <th>Usuarios máx.</th>
              <th>Sucursales máx.</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.id}>
                <td className="font-medium">{p.name}</td>
                <td>{new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(p.price_monthly)}</td>
                <td>{p.max_users}</td>
                <td>{p.max_branches}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
