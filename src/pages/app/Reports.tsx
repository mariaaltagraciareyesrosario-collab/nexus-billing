import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'
import RequirePermission from '../../components/RequirePermission'

function money(n: number) {
  return new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(n || 0)
}

interface TopProduct {
  description: string
  qty: number
  total: number
}

export default function Reports() {
  const { activeCompanyId } = useCompany()
  const [from, setFrom] = useState(() => new Date(new Date().setDate(1)).toISOString().slice(0, 10))
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10))
  const [sales, setSales] = useState(0)
  const [taxCollected, setTaxCollected] = useState(0)
  const [invoiceCount, setInvoiceCount] = useState(0)
  const [topProducts, setTopProducts] = useState<TopProduct[]>([])
  const [loading, setLoading] = useState(true)

  async function load() {
    if (!activeCompanyId) return
    setLoading(true)
    const [invRes, itemsRes] = await Promise.all([
      supabase.from('invoices').select('total, tax_total').eq('company_id', activeCompanyId).gte('issue_date', from).lte('issue_date', to).neq('status', 'voided'),
      supabase.from('invoice_items').select('description, quantity, line_total, invoices!inner(issue_date, company_id, status)').eq('invoices.company_id', activeCompanyId).gte('invoices.issue_date', from).lte('invoices.issue_date', to).neq('invoices.status', 'voided'),
    ])
    setSales((invRes.data ?? []).reduce((a, i) => a + Number(i.total), 0))
    setTaxCollected((invRes.data ?? []).reduce((a, i) => a + Number(i.tax_total), 0))
    setInvoiceCount(invRes.data?.length ?? 0)

    const grouped = new Map<string, TopProduct>()
    for (const it of itemsRes.data ?? []) {
      const key = it.description
      const existing = grouped.get(key) ?? { description: key, qty: 0, total: 0 }
      existing.qty += Number(it.quantity)
      existing.total += Number(it.line_total)
      grouped.set(key, existing)
    }
    setTopProducts([...grouped.values()].sort((a, b) => b.total - a.total).slice(0, 10))
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompanyId])

  function exportCsv() {
    const header = 'Producto/Servicio,Cantidad vendida,Total\n'
    const rows = topProducts.map((p) => [p.description, p.qty, p.total].join(','))
    const blob = new Blob([header + rows.join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `reporte-ventas-${from}-a-${to}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <RequirePermission module="reports">
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Reportes</h1>
          <p className="text-sm text-ink-500">Ventas, impuestos y productos más vendidos por período</p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label">Desde</label>
            <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="label">Hasta</label>
            <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <button onClick={load} className="btn-secondary">
            Aplicar filtro
          </button>
          <button onClick={exportCsv} className="btn-secondary ml-auto">
            Exportar CSV
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card p-4">
            <p className="text-xs text-ink-500">Ventas del período</p>
            <p className="text-xl font-semibold text-ink-900 dark:text-white mt-1">{loading ? '—' : money(sales)}</p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-ink-500">ITBIS recaudado</p>
            <p className="text-xl font-semibold text-ink-900 dark:text-white mt-1">{loading ? '—' : money(taxCollected)}</p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-ink-500">Facturas emitidas</p>
            <p className="text-xl font-semibold text-ink-900 dark:text-white mt-1">{loading ? '—' : invoiceCount}</p>
          </div>
        </div>

        <div className="table-wrap">
          <div className="px-4 py-3 border-b border-ink-200 dark:border-ink-800 font-medium text-ink-800 dark:text-ink-100">Productos más vendidos</div>
          <table className="nx">
            <thead>
              <tr>
                <th>Producto / servicio</th>
                <th>Cantidad</th>
                <th>Total vendido</th>
              </tr>
            </thead>
            <tbody>
              {!loading && topProducts.length === 0 && (
                <tr>
                  <td colSpan={3} className="text-center text-ink-400 py-8">
                    No hay ventas en este período.
                  </td>
                </tr>
              )}
              {topProducts.map((p) => (
                <tr key={p.description}>
                  <td>{p.description}</td>
                  <td>{p.qty}</td>
                  <td>{money(p.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </RequirePermission>
  )
}
