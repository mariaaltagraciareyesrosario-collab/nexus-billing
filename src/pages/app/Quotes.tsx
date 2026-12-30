import { useEffect, useState, type FormEvent } from 'react'
import { Plus, X, Loader2, Trash2, FileCheck } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'
import { useToast } from '../../context/ToastContext'
import RequirePermission from '../../components/RequirePermission'

interface Quote {
  id: string
  number: string
  status: string
  issue_date: string
  valid_until: string | null
  total: number
  customers: { name: string } | null
}
interface CustomerOpt {
  id: string
  name: string
}
interface Line {
  description: string
  quantity: number
  unit_price: number
  tax_rate: number
}

function money(n: number) {
  return new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(n || 0)
}

const STATUS_LABEL: Record<string, string> = {
  draft: 'Borrador',
  sent: 'Enviada',
  accepted: 'Aceptada',
  rejected: 'Rechazada',
  converted: 'Convertida',
  expired: 'Expirada',
}

export default function Quotes() {
  const { activeCompanyId, can } = useCompany()
  const { notify } = useToast()
  const [list, setList] = useState<Quote[]>([])
  const [customers, setCustomers] = useState<CustomerOpt[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [customerId, setCustomerId] = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [lines, setLines] = useState<Line[]>([{ description: '', quantity: 1, unit_price: 0, tax_rate: 18 }])
  const [saving, setSaving] = useState(false)

  async function load() {
    if (!activeCompanyId) return
    setLoading(true)
    const [quotesRes, custRes] = await Promise.all([
      supabase.from('quotes').select('id, number, status, issue_date, valid_until, total, customers(name)').eq('company_id', activeCompanyId).order('created_at', { ascending: false }),
      supabase.from('customers').select('id, name').eq('company_id', activeCompanyId),
    ])
    setList((quotesRes.data ?? []) as unknown as Quote[])
    setCustomers((custRes.data ?? []) as CustomerOpt[])
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompanyId])

  function openCreate() {
    setCustomerId('')
    setValidUntil('')
    setLines([{ description: '', quantity: 1, unit_price: 0, tax_rate: 18 }])
    setModal(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!activeCompanyId) return
    setSaving(true)
    const subtotal = lines.reduce((a, l) => a + l.quantity * l.unit_price, 0)
    const tax = lines.reduce((a, l) => a + l.quantity * l.unit_price * (l.tax_rate / 100), 0)
    const number = `COT-${Date.now().toString().slice(-8)}`
    const { data: quote, error } = await supabase
      .from('quotes')
      .insert({
        company_id: activeCompanyId,
        customer_id: customerId || null,
        number,
        valid_until: validUntil || null,
        subtotal,
        tax_total: tax,
        total: subtotal + tax,
      })
      .select('id')
      .single()
    if (error || !quote) {
      setSaving(false)
      notify(friendlyError(error), 'error')
      return
    }
    const itemsPayload = lines.map((l) => ({
      quote_id: quote.id,
      company_id: activeCompanyId,
      description: l.description,
      quantity: l.quantity,
      unit_price: l.unit_price,
      tax_rate: l.tax_rate,
      line_subtotal: l.quantity * l.unit_price,
      line_tax: l.quantity * l.unit_price * (l.tax_rate / 100),
      line_total: l.quantity * l.unit_price * (1 + l.tax_rate / 100),
    }))
    const { error: itemsError } = await supabase.from('quote_items').insert(itemsPayload)
    setSaving(false)
    if (itemsError) {
      notify(friendlyError(itemsError), 'error')
      return
    }
    notify('Cotización creada.', 'success')
    setModal(false)
    load()
  }

  async function setStatus(id: string, status: string) {
    const { error } = await supabase.from('quotes').update({ status }).eq('id', id)
    if (error) notify(friendlyError(error), 'error')
    else load()
  }

  async function convertToInvoice(quote: Quote) {
    const { data: items } = await supabase.from('quote_items').select('*').eq('quote_id', quote.id)
    if (!items?.length) return
    const { data: invoiceId, error } = await supabase.rpc('create_invoice', {
      p_company: activeCompanyId as string,
      p_data: {
        doc_type: 'invoice_credit',
        items: items.map((it) => ({
          description: it.description,
          quantity: it.quantity,
          unit_price: it.unit_price,
          tax_rate: it.tax_rate,
        })),
      },
    })
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    await supabase.from('quotes').update({ status: 'converted', converted_invoice_id: invoiceId }).eq('id', quote.id)
    notify('Cotización convertida en factura.', 'success')
    load()
  }

  return (
    <RequirePermission module="quotes">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Cotizaciones</h1>
            <p className="text-sm text-ink-500">{list.length} cotización(es)</p>
          </div>
          {can('quotes', 'create') && (
            <button onClick={openCreate} className="btn-primary">
              <Plus size={16} /> Nueva cotización
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table className="nx">
            <thead>
              <tr>
                <th>Número</th>
                <th>Cliente</th>
                <th>Válida hasta</th>
                <th>Estado</th>
                <th>Total</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {!loading && list.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-ink-400 py-8">
                    No hay cotizaciones todavía.
                  </td>
                </tr>
              )}
              {list.map((q) => (
                <tr key={q.id}>
                  <td className="font-medium">{q.number}</td>
                  <td>{q.customers?.name ?? '—'}</td>
                  <td>{q.valid_until ?? '—'}</td>
                  <td>
                    <span className="badge bg-ink-100 dark:bg-ink-800 text-ink-600 dark:text-ink-300">{STATUS_LABEL[q.status]}</span>
                  </td>
                  <td>{money(q.total)}</td>
                  <td className="flex gap-1">
                    {q.status === 'draft' && can('quotes', 'edit') && (
                      <button onClick={() => setStatus(q.id, 'sent')} className="btn-ghost text-xs">
                        Enviar
                      </button>
                    )}
                    {q.status === 'sent' && can('quotes', 'edit') && (
                      <>
                        <button onClick={() => setStatus(q.id, 'accepted')} className="btn-ghost text-xs text-emerald-600">
                          Aceptar
                        </button>
                        <button onClick={() => setStatus(q.id, 'rejected')} className="btn-ghost text-xs text-red-600">
                          Rechazar
                        </button>
                      </>
                    )}
                    {q.status === 'accepted' && can('invoices', 'create') && (
                      <button onClick={() => convertToInvoice(q)} className="btn-ghost text-xs text-brand-600">
                        <FileCheck size={14} /> Facturar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {modal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setModal(false)}>
            <div className="card w-full max-w-2xl p-5 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-ink-900 dark:text-white">Nueva cotización</h2>
                <button onClick={() => setModal(false)}>
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Cliente</label>
                    <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                      <option value="">Sin especificar</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Válida hasta</label>
                    <input type="date" className="input" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
                  </div>
                </div>
                {lines.map((l, i) => (
                  <div key={i} className="flex gap-2 items-end">
                    <div className="flex-1">
                      <label className="label">Descripción</label>
                      <input required className="input" value={l.description} onChange={(e) => setLines((ls) => ls.map((x, idx) => (idx === i ? { ...x, description: e.target.value } : x)))} />
                    </div>
                    <div className="w-20">
                      <label className="label">Cant.</label>
                      <input type="number" min={0.01} step="0.01" className="input" value={l.quantity} onChange={(e) => setLines((ls) => ls.map((x, idx) => (idx === i ? { ...x, quantity: Number(e.target.value) } : x)))} />
                    </div>
                    <div className="w-28">
                      <label className="label">Precio</label>
                      <input type="number" min={0} step="0.01" className="input" value={l.unit_price} onChange={(e) => setLines((ls) => ls.map((x, idx) => (idx === i ? { ...x, unit_price: Number(e.target.value) } : x)))} />
                    </div>
                    {lines.length > 1 && (
                      <button type="button" onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))} className="btn-ghost p-2 text-red-500">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
                <button type="button" className="btn-secondary" onClick={() => setLines((ls) => [...ls, { description: '', quantity: 1, unit_price: 0, tax_rate: 18 }])}>
                  <Plus size={14} /> Agregar línea
                </button>
                <div className="flex gap-2 pt-2">
                  <button type="button" onClick={() => setModal(false)} className="btn-secondary flex-1">
                    Cancelar
                  </button>
                  <button type="submit" disabled={saving} className="btn-primary flex-1">
                    {saving && <Loader2 className="animate-spin" size={16} />}
                    Guardar
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </RequirePermission>
  )
}
