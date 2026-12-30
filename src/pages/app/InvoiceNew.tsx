import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'
import { useToast } from '../../context/ToastContext'
import RequirePermission from '../../components/RequirePermission'

interface CustomerOpt {
  id: string
  name: string
}
interface ProductOpt {
  id: string
  name: string
  sale_price: number
  tax_rate: number
  tax_status: string
}
interface Line {
  product_id: string
  description: string
  quantity: number
  unit_price: number
  discount_pct: number
  tax_rate: number
}

function money(n: number) {
  return new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(n || 0)
}

export default function InvoiceNew() {
  const { activeCompanyId } = useCompany()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [customers, setCustomers] = useState<CustomerOpt[]>([])
  const [products, setProducts] = useState<ProductOpt[]>([])
  const [customerId, setCustomerId] = useState('')
  const [docType, setDocType] = useState<'invoice_cash' | 'invoice_credit'>('invoice_cash')
  const [dueDate, setDueDate] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<Line[]>([{ product_id: '', description: '', quantity: 1, unit_price: 0, discount_pct: 0, tax_rate: 18 }])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!activeCompanyId) return
    supabase.from('customers').select('id, name').eq('company_id', activeCompanyId).then(({ data }) => setCustomers((data ?? []) as CustomerOpt[]))
    supabase
      .from('products')
      .select('id, name, sale_price, tax_rate, tax_status')
      .eq('company_id', activeCompanyId)
      .eq('is_active', true)
      .then(({ data }) => setProducts((data ?? []) as ProductOpt[]))
  }, [activeCompanyId])

  function updateLine(i: number, patch: Partial<Line>) {
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)))
  }
  function pickProduct(i: number, productId: string) {
    const p = products.find((x) => x.id === productId)
    if (!p) return
    updateLine(i, {
      product_id: p.id,
      description: p.name,
      unit_price: p.sale_price,
      tax_rate: p.tax_status === 'taxed' ? p.tax_rate : 0,
    })
  }
  function addLine() {
    setLines((ls) => [...ls, { product_id: '', description: '', quantity: 1, unit_price: 0, discount_pct: 0, tax_rate: 18 }])
  }
  function removeLine(i: number) {
    setLines((ls) => ls.filter((_, idx) => idx !== i))
  }

  const subtotal = lines.reduce((a, l) => a + l.quantity * l.unit_price * (1 - l.discount_pct / 100), 0)
  const tax = lines.reduce((a, l) => a + l.quantity * l.unit_price * (1 - l.discount_pct / 100) * (l.tax_rate / 100), 0)
  const total = subtotal + tax

  async function handleSubmit() {
    if (!activeCompanyId) return
    if (lines.some((l) => !l.description.trim() || l.quantity <= 0)) {
      notify('Completa todas las líneas con descripción y cantidad válida.', 'error')
      return
    }
    setSaving(true)
    const { data, error } = await supabase.rpc('create_invoice', {
      p_company: activeCompanyId,
      p_data: {
        customer_id: customerId || null,
        doc_type: docType,
        due_date: docType === 'invoice_credit' ? dueDate || null : null,
        notes,
        items: lines.map((l) => ({
          product_id: l.product_id || null,
          description: l.description,
          quantity: l.quantity,
          unit_price: l.unit_price,
          discount_pct: l.discount_pct,
          tax_rate: l.tax_rate,
        })),
      },
    })
    setSaving(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Factura creada correctamente.', 'success')
    navigate(`/app/facturas/${data}`)
  }

  return (
    <RequirePermission module="invoices" action="create">
      <div className="max-w-4xl space-y-6">
        <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Nueva factura</h1>

        <div className="card p-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Cliente</label>
              <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Consumidor final</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Tipo de factura</label>
              <select className="input" value={docType} onChange={(e) => setDocType(e.target.value as 'invoice_cash' | 'invoice_credit')}>
                <option value="invoice_cash">Contado</option>
                <option value="invoice_credit">Crédito</option>
              </select>
            </div>
            {docType === 'invoice_credit' && (
              <div>
                <label className="label">Fecha de vencimiento</label>
                <input type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </div>
            )}
          </div>

          <div className="table-wrap">
            <table className="nx">
              <thead>
                <tr>
                  <th className="w-1/3">Producto / Descripción</th>
                  <th>Cantidad</th>
                  <th>Precio</th>
                  <th>Desc. %</th>
                  <th>ITBIS %</th>
                  <th>Total línea</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => {
                  const lineTotal = l.quantity * l.unit_price * (1 - l.discount_pct / 100) * (1 + l.tax_rate / 100)
                  return (
                    <tr key={i}>
                      <td>
                        <select className="input mb-1" value={l.product_id} onChange={(e) => pickProduct(i, e.target.value)}>
                          <option value="">— Línea manual —</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                        <input className="input" placeholder="Descripción" value={l.description} onChange={(e) => updateLine(i, { description: e.target.value })} />
                      </td>
                      <td>
                        <input type="number" min={0.01} step="0.01" className="input w-24" value={l.quantity} onChange={(e) => updateLine(i, { quantity: Number(e.target.value) })} />
                      </td>
                      <td>
                        <input type="number" min={0} step="0.01" className="input w-28" value={l.unit_price} onChange={(e) => updateLine(i, { unit_price: Number(e.target.value) })} />
                      </td>
                      <td>
                        <input type="number" min={0} max={100} className="input w-20" value={l.discount_pct} onChange={(e) => updateLine(i, { discount_pct: Number(e.target.value) })} />
                      </td>
                      <td>
                        <input type="number" min={0} className="input w-20" value={l.tax_rate} onChange={(e) => updateLine(i, { tax_rate: Number(e.target.value) })} />
                      </td>
                      <td className="font-medium">{money(lineTotal)}</td>
                      <td>
                        {lines.length > 1 && (
                          <button onClick={() => removeLine(i)} className="btn-ghost p-1.5 text-red-500">
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <button onClick={addLine} className="btn-secondary">
            <Plus size={16} /> Agregar línea
          </button>

          <div>
            <label className="label">Notas</label>
            <textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <div className="flex justify-end">
            <div className="w-64 space-y-1 text-sm">
              <div className="flex justify-between text-ink-600 dark:text-ink-300">
                <span>Subtotal</span>
                <span>{money(subtotal)}</span>
              </div>
              <div className="flex justify-between text-ink-600 dark:text-ink-300">
                <span>ITBIS</span>
                <span>{money(tax)}</span>
              </div>
              <div className="flex justify-between font-semibold text-ink-900 dark:text-white text-base pt-1 border-t border-ink-200 dark:border-ink-700">
                <span>Total</span>
                <span>{money(total)}</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button onClick={() => navigate(-1)} className="btn-secondary">
              Cancelar
            </button>
            <button onClick={handleSubmit} disabled={saving} className="btn-primary">
              {saving && <Loader2 className="animate-spin" size={16} />}
              Guardar factura
            </button>
          </div>
        </div>
      </div>
    </RequirePermission>
  )
}
