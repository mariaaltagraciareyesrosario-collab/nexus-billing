import { useEffect, useState } from 'react'
import { useCompany } from '../../context/CompanyContext'
import { supabase } from '../../lib/supabase'
import RequirePermission from '../../components/RequirePermission'

function money(n: number) {
  return new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(n || 0)
}

export default function Finance() {
  const { activeCompanyId } = useCompany()
  const [receivable, setReceivable] = useState(0)
  const [payable, setPayable] = useState(0)
  const [cashIn, setCashIn] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!activeCompanyId) return
    setLoading(true)
    ;(async () => {
      const [invoices, supplierInvoices, payments] = await Promise.all([
        supabase.from('invoices').select('total, paid_total').eq('company_id', activeCompanyId).in('status', ['open', 'partial', 'overdue']),
        supabase.from('supplier_invoices').select('total, paid_total').eq('company_id', activeCompanyId).in('status', ['open', 'partial']),
        supabase.from('invoice_payments').select('amount, method').eq('company_id', activeCompanyId),
      ])
      setReceivable((invoices.data ?? []).reduce((a, i) => a + (Number(i.total) - Number(i.paid_total)), 0))
      setPayable((supplierInvoices.data ?? []).reduce((a, i) => a + (Number(i.total) - Number(i.paid_total)), 0))
      setCashIn((payments.data ?? []).reduce((a, p) => a + Number(p.amount), 0))
      setLoading(false)
    })()
  }, [activeCompanyId])

  const cards = [
    { label: 'Cuentas por cobrar', value: receivable, color: 'text-amber-600' },
    { label: 'Cuentas por pagar', value: payable, color: 'text-red-600' },
    { label: 'Ingresos recibidos (histórico)', value: cashIn, color: 'text-emerald-600' },
    { label: 'Flujo neto estimado', value: cashIn - payable, color: 'text-brand-600' },
  ]

  return (
    <RequirePermission module="finance">
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Finanzas</h1>
          <p className="text-sm text-ink-500">Resumen financiero calculado con datos reales de la empresa</p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map((c) => (
            <div key={c.label} className="card p-4">
              <p className="text-xs text-ink-500">{c.label}</p>
              <p className={`text-xl font-semibold mt-1 ${c.color}`}>{loading ? '—' : money(c.value)}</p>
            </div>
          ))}
        </div>
        <div className="card p-5">
          <h2 className="font-medium text-ink-800 dark:text-ink-100 mb-2">Conciliación bancaria</h2>
          <p className="text-sm text-ink-500">
            El registro de cuentas bancarias y conciliación se habilitará desde el módulo de Contabilidad una vez
            configures tu catálogo de cuentas.
          </p>
        </div>
      </div>
    </RequirePermission>
  )
}
