import { useEffect, useState, type FormEvent } from 'react'
import { Plus, X, Loader2, Trash2, PackageCheck } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'
import { useToast } from '../../context/ToastContext'
import RequirePermission from '../../components/RequirePermission'

interface PO {
  id: string
  number: string
  status: string
  order_date: string
  total: number
  suppliers: { name: string } | null
}
interface SupplierOpt {
  id: string
  name: string
}
interface ProductOpt {
  id: string
  name: string
  cost_price: number
}
interface Line {
  product_id: string
  description: string
  quantity: number
  unit_cost: number
}

function money(n: number) {
  return new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(n || 0)
}

export default function Purchases() {
  const { activeCompanyId, can } = useCompany()
  const { notify } = useToast()
  const [list, setList] = useState<PO[]>([])
  const [suppliers, setSuppliers] = useState<SupplierOpt[]>([])
  const [products, setProducts] = useState<ProductOpt[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<'po' | 'supplier' | null>(null)
  const [supplierId, setSupplierId] = useState('')
  const [lines, setLines] = useState<Line[]>([{ product_id: '', description: '', quantity: 1, unit_cost: 0 }])
  const [newSupplier, setNewSupplier] = useState({ name: '', tax_id: '', phone: '', email: '' })
  const [saving, setSaving] = useState(false)

  async function load() {
    if (!activeCompanyId) return
    setLoading(true)
    const [poRes, supRes, prodRes] = await Promise.all([
      supabase.from('purchase_orders').select('id, number, status, order_date, total, suppliers(name)').eq('company_id', activeCompanyId).order('created_at', { ascending: false }),
      supabase.from('suppliers').select('id, name').eq('company_id', activeCompanyId),
      supabase.from('products').select('id, name, cost_price').eq('company_id', activeCompanyId),
    ])
    setList((poRes.data ?? []) as unknown as PO[])
    setSuppliers((supRes.data ?? []) as SupplierOpt[])
    setProducts((prodRes.data ?? []) as ProductOpt[])
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompanyId])

  async function createSupplier(e: FormEvent) {
    e.preventDefault()
    if (!activeCompanyId) return
    setSaving(true)
    const { error } = await supabase.from('suppliers').insert({ ...newSupplier, company_id: activeCompanyId })
    setSaving(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Proveedor creado.', 'success')
    setModal(null)
    setNewSupplier({ name: '', tax_id: '', phone: '', email: '' })
    load()
  }

  async function createPO(e: FormEvent) {
    e.preventDefault()
    if (!activeCompanyId || !supplierId) {
      notify('Selecciona un proveedor.', 'error')
      return
    }
    setSaving(true)
    const total = lines.reduce((a, l) => a + l.quantity * l.unit_cost, 0)
    const number = `OC-${Date.now().toString().slice(-8)}`
    const { data: po, error } = await supabase
      .from('purchase_orders')
      .insert({ company_id: activeCompanyId, supplier_id: supplierId, number, subtotal: total, total })
      .select('id')
      .single()
    if (error || !po) {
      setSaving(false)
      notify(friendlyError(error), 'error')
      return
    }
    const { error: itemsError } = await supabase.from('purchase_order_items').insert(
      lines.map((l) => ({
        purchase_order_id: po.id,
        company_id: activeCompanyId,
        product_id: l.product_id || null,
        description: l.description,
        quantity: l.quantity,
        unit_cost: l.unit_cost,
        line_total: l.quantity * l.unit_cost,
      })),
    )
    setSaving(false)
    if (itemsError) {
      notify(friendlyError(itemsError), 'error')
      return
    }
    notify('Orden de compra creada.', 'success')
    setModal(null)
    setLines([{ product_id: '', description: '', quantity: 1, unit_cost: 0 }])
    load()
  }

  async function receivePO(poId: string) {
    const { data: wh } = await supabase.from('warehouses').select('id').eq('company_id', activeCompanyId as string).eq('is_default', true).maybeSingle()
    if (!wh) {
      notify('No hay un almacén por defecto configurado.', 'error')
      return
    }
    const { error } = await supabase.rpc('receive_purchase_order', { p_po: poId, p_warehouse: wh.id })
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Mercancía recibida e inventario actualizado.', 'success')
    load()
  }

  return (
    <RequirePermission module="purchases">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Compras y proveedores</h1>
            <p className="text-sm text-ink-500">{list.length} orden(es) de compra</p>
          </div>
          {can('purchases', 'create') && (
            <div className="flex gap-2">
              <button onClick={() => setModal('supplier')} className="btn-secondary">
                <Plus size={16} /> Proveedor
              </button>
              <button
                onClick={() => {
                  setSupplierId('')
                  setLines([{ product_id: '', description: '', quantity: 1, unit_cost: 0 }])
                  setModal('po')
                }}
                className="btn-primary"
              >
                <Plus size={16} /> Orden de compra
              </button>
            </div>
          )}
        </div>

        <div className="table-wrap">
          <table className="nx">
            <thead>
              <tr>
                <th>Número</th>
                <th>Proveedor</th>
                <th>Fecha</th>
                <th>Estado</th>
                <th>Total</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {!loading && list.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-ink-400 py-8">
                    No hay órdenes de compra todavía.
                  </td>
                </tr>
              )}
              {list.map((po) => (
                <tr key={po.id}>
                  <td className="font-medium">{po.number}</td>
                  <td>{po.suppliers?.name ?? '—'}</td>
                  <td>{po.order_date}</td>
                  <td>
                    <span className="badge bg-ink-100 dark:bg-ink-800 text-ink-600 dark:text-ink-300">
                      {po.status === 'received' ? 'Recibida' : po.status === 'draft' ? 'Borrador' : po.status}
                    </span>
                  </td>
                  <td>{money(po.total)}</td>
                  <td>
                    {po.status !== 'received' && can('purchases', 'approve') && (
                      <button onClick={() => receivePO(po.id)} className="btn-ghost text-xs text-emerald-600">
                        <PackageCheck size={14} /> Recibir
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {modal === 'supplier' && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setModal(null)}>
            <div className="card w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-ink-900 dark:text-white">Nuevo proveedor</h2>
                <button onClick={() => setModal(null)}>
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={createSupplier} className="space-y-3">
                <div>
                  <label className="label">Nombre *</label>
                  <input required className="input" value={newSupplier.name} onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })} />
                </div>
                <div>
                  <label className="label">RNC</label>
                  <input className="input" value={newSupplier.tax_id} onChange={(e) => setNewSupplier({ ...newSupplier, tax_id: e.target.value })} />
                </div>
                <div>
                  <label className="label">Teléfono</label>
                  <input className="input" value={newSupplier.phone} onChange={(e) => setNewSupplier({ ...newSupplier, phone: e.target.value })} />
                </div>
                <div>
                  <label className="label">Correo</label>
                  <input type="email" className="input" value={newSupplier.email} onChange={(e) => setNewSupplier({ ...newSupplier, email: e.target.value })} />
                </div>
                <div className="flex gap-2 pt-2">
                  <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">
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

        {modal === 'po' && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setModal(null)}>
            <div className="card w-full max-w-2xl p-5 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-ink-900 dark:text-white">Nueva orden de compra</h2>
                <button onClick={() => setModal(null)}>
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={createPO} className="space-y-3">
                <div>
                  <label className="label">Proveedor *</label>
                  <select required className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                    <option value="">Selecciona un proveedor</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                {lines.map((l, i) => (
                  <div key={i} className="flex gap-2 items-end">
                    <div className="flex-1">
                      <label className="label">Producto</label>
                      <select
                        className="input"
                        value={l.product_id}
                        onChange={(e) => {
                          const p = products.find((x) => x.id === e.target.value)
                          setLines((ls) => ls.map((x, idx) => (idx === i ? { ...x, product_id: e.target.value, description: p?.name ?? x.description, unit_cost: p?.cost_price ?? x.unit_cost } : x)))
                        }}
                      >
                        <option value="">— Manual —</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <input className="input mt-1" placeholder="Descripción" value={l.description} onChange={(e) => setLines((ls) => ls.map((x, idx) => (idx === i ? { ...x, description: e.target.value } : x)))} />
                    </div>
                    <div className="w-20">
                      <label className="label">Cant.</label>
                      <input type="number" min={0.01} step="0.01" className="input" value={l.quantity} onChange={(e) => setLines((ls) => ls.map((x, idx) => (idx === i ? { ...x, quantity: Number(e.target.value) } : x)))} />
                    </div>
                    <div className="w-28">
                      <label className="label">Costo</label>
                      <input type="number" min={0} step="0.01" className="input" value={l.unit_cost} onChange={(e) => setLines((ls) => ls.map((x, idx) => (idx === i ? { ...x, unit_cost: Number(e.target.value) } : x)))} />
                    </div>
                    {lines.length > 1 && (
                      <button type="button" onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))} className="btn-ghost p-2 text-red-500">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
                <button type="button" className="btn-secondary" onClick={() => setLines((ls) => [...ls, { product_id: '', description: '', quantity: 1, unit_cost: 0 }])}>
                  <Plus size={14} /> Agregar línea
                </button>
                <div className="flex gap-2 pt-2">
                  <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">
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
