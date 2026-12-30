import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Eye } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'
import RequirePermission from '../../components/RequirePermission'

interface InvoiceRow {
  id: string
  number: string
  doc_type: string
  status: string
  issue_date: string
  due_date: string | null
  total: number
  paid_total: number
  customers: { name: string } | null
}

function money(n: number) {
  return new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(n || 0)
}

const STATUS_LABEL: Record<string, string> = {
  open: 'Pendiente',
  paid: 'Pagada',
  partial: 'Pago parcial',
  overdue: 'Vencida',
  voided: 'Anulada',
}
const STATUS_CLASS: Record<string, string> = {
  open: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  paid: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  partial: 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  overdue: 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  voided: 'bg-ink-100 text-ink-500',
}

export default function Invoices() {
  const { activeCompanyId, can } = useCompany()
  const [list, setList] = useState<InvoiceRow[]>([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('all')

  useEffect(() => {
    if (!activeCompanyId) return
    setLoading(true)
    let query = supabase
      .from('invoices')
      .select('id, number, doc_type, status, issue_date, due_date, total, paid_total, customers(name)')
      .eq('company_id', activeCompanyId)
      .order('created_at', { ascending: false })
      .limit(200)
    if (status !== 'all') query = query.eq('status', status)
    query.then(({ data }) => {
      setList((data ?? []) as unknown as InvoiceRow[])
      setLoading(false)
    })
  }, [activeCompanyId, status])

  return (
    <RequirePermission module="invoices">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Facturación</h1>
            <p className="text-sm text-ink-500">{list.length} factura(s)</p>
          </div>
          {can('invoices', 'create') && (
            <Link to="/app/facturas/nueva" className="btn-primary">
              <Plus size={16} /> Nueva factura
            </Link>
          )}
        </div>

        <div className="flex gap-2 flex-wrap">
          {[
            ['all', 'Todas'],
            ['open', 'Pendientes'],
            ['paid', 'Pagadas'],
            ['overdue', 'Vencidas'],
            ['voided', 'Anuladas'],
          ].map(([val, label]) => (
            <button
              key={val}
              onClick={() => setStatus(val)}
              className={`px-3 py-1.5 rounded-full text-sm ${status === val ? 'bg-brand-600 text-white' : 'bg-ink-100 dark:bg-ink-800 text-ink-600 dark:text-ink-300'}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="table-wrap">
          <table className="nx">
            <thead>
              <tr>
                <th>Número</th>
                <th>Cliente</th>
                <th>Fecha</th>
                <th>Estado</th>
                <th>Total</th>
                <th>Saldo</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {!loading && list.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-ink-400 py-8">
                    No hay facturas con este filtro.
                  </td>
                </tr>
              )}
              {list.map((inv) => (
                <tr key={inv.id}>
                  <td className="font-medium text-ink-800 dark:text-ink-100">{inv.number}</td>
                  <td>{inv.customers?.name ?? 'Consumidor final'}</td>
                  <td>{inv.issue_date}</td>
                  <td>
                    <span className={`badge ${STATUS_CLASS[inv.status]}`}>{STATUS_LABEL[inv.status]}</span>
                  </td>
                  <td>{money(inv.total)}</td>
                  <td>{money(inv.total - inv.paid_total)}</td>
                  <td>
                    <Link to={`/app/facturas/${inv.id}`} className="btn-ghost p-1.5">
                      <Eye size={14} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </RequirePermission>
  )
}
