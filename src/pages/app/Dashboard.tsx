import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { TrendingUp, FileText, Users, AlertTriangle, Wallet } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'

interface Stats {
  salesToday: number
  salesMonth: number
  invoicesOpen: number
  invoicesCount: number
  customersCount: number
  lowStock: number
}

function money(n: number, currency = 'DOP') {
  return new Intl.NumberFormat('es-DO', { style: 'currency', currency }).format(n || 0)
}

export default function Dashboard() {
  const { activeCompanyId, activeCompany } = useCompany()
  const [stats, setStats] = useState<Stats | null>(null)
  const [recent, setRecent] = useState<{ id: string; number: string; total: number; status: string; issue_date: string }[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!activeCompanyId) return
    setLoading(true)
    ;(async () => {
      const startOfMonth = new Date()
      startOfMonth.setDate(1)
      startOfMonth.setHours(0, 0, 0, 0)
      const todayStr = new Date().toISOString().slice(0, 10)

      const [invoicesToday, invoicesMonth, openInvoices, customers, lowStockProducts, recentInvoices] = await Promise.all([
        supabase.from('invoices').select('total').eq('company_id', activeCompanyId).eq('issue_date', todayStr).neq('status', 'voided'),
        supabase.from('invoices').select('total').eq('company_id', activeCompanyId).gte('issue_date', startOfMonth.toISOString().slice(0, 10)).neq('status', 'voided'),
        supabase.from('invoices').select('id', { count: 'exact', head: true }).eq('company_id', activeCompanyId).in('status', ['open', 'partial', 'overdue']),
        supabase.from('customers').select('id', { count: 'exact', head: true }).eq('company_id', activeCompanyId),
        supabase.from('products').select('id, name, min_stock, stock_levels(quantity)').eq('company_id', activeCompanyId).eq('track_inventory', true),
        supabase.from('invoices').select('id, number, total, status, issue_date').eq('company_id', activeCompanyId).order('created_at', { ascending: false }).limit(6),
      ])

      const low =
        lowStockProducts.data?.filter((p) => {
          const qty = (p.stock_levels as { quantity: number }[] | null)?.reduce((a, s) => a + Number(s.quantity), 0) ?? 0
          return qty <= Number(p.min_stock)
        }).length ?? 0

      setStats({
        salesToday: invoicesToday.data?.reduce((a, i) => a + Number(i.total), 0) ?? 0,
        salesMonth: invoicesMonth.data?.reduce((a, i) => a + Number(i.total), 0) ?? 0,
        invoicesOpen: openInvoices.count ?? 0,
        invoicesCount: invoicesMonth.data?.length ?? 0,
        customersCount: customers.count ?? 0,
        lowStock: low,
      })
      setRecent(recentInvoices.data ?? [])
      setLoading(false)
    })()
  }, [activeCompanyId])

  const currency = 'DOP'

  const cards = [
    { label: 'Ventas de hoy', value: money(stats?.salesToday ?? 0, currency), icon: TrendingUp, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20' },
    { label: 'Ventas del mes', value: money(stats?.salesMonth ?? 0, currency), icon: Wallet, color: 'text-brand-600 bg-brand-50 dark:bg-brand-900/20' },
    { label: 'Facturas pendientes', value: stats?.invoicesOpen ?? 0, icon: FileText, color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20' },
    { label: 'Clientes', value: stats?.customersCount ?? 0, icon: Users, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Panel de {activeCompany?.company_name}</h1>
        <p className="text-sm text-ink-500">Resumen del desempeño de tu empresa</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="card p-4">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3 ${c.color}`}>
              <c.icon size={18} />
            </div>
            <p className="text-xs text-ink-500">{c.label}</p>
            <p className="text-xl font-semibold text-ink-900 dark:text-white mt-0.5">{loading ? '—' : c.value}</p>
          </div>
        ))}
      </div>

      {!loading && stats && stats.lowStock > 0 && (
        <div className="card p-4 flex items-center gap-3 border-l-4 border-l-amber-500">
          <AlertTriangle className="text-amber-500 shrink-0" size={20} />
          <p className="text-sm text-ink-700 dark:text-ink-200">
            Tienes <strong>{stats.lowStock}</strong> producto(s) con existencias por debajo del mínimo.
          </p>
          <Link to="/app/inventario" className="ml-auto text-sm text-brand-600 font-medium hover:underline">
            Ver inventario
          </Link>
        </div>
      )}

      <div className="table-wrap">
        <div className="flex items-center justify-between px-4 py-3 border-b border-ink-200 dark:border-ink-800">
          <h2 className="font-medium text-ink-800 dark:text-ink-100">Actividad reciente</h2>
          <Link to="/app/facturas" className="text-sm text-brand-600 hover:underline">
            Ver todas
          </Link>
        </div>
        <table className="nx">
          <thead>
            <tr>
              <th>Número</th>
              <th>Fecha</th>
              <th>Estado</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {recent.length === 0 && (
              <tr>
                <td colSpan={4} className="text-center text-ink-400 py-8">
                  {loading ? 'Cargando...' : 'Aún no hay facturas registradas.'}
                </td>
              </tr>
            )}
            {recent.map((inv) => (
              <tr key={inv.id}>
                <td className="font-medium">{inv.number}</td>
                <td>{inv.issue_date}</td>
                <td>
                  <span
                    className={`badge ${
                      inv.status === 'paid'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                        : inv.status === 'voided'
                          ? 'bg-ink-100 text-ink-500'
                          : 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                    }`}
                  >
                    {inv.status === 'paid' ? 'Pagada' : inv.status === 'voided' ? 'Anulada' : 'Pendiente'}
                  </span>
                </td>
                <td>{money(inv.total, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
