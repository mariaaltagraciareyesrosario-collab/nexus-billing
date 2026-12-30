import { useEffect, useState, type FormEvent } from 'react'
import { Loader2, Warehouse as WarehouseIcon, ArrowDownCircle, ArrowUpCircle } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'
import { useToast } from '../../context/ToastContext'
import RequirePermission from '../../components/RequirePermission'

interface StockRow {
  product_id: string
  warehouse_id: string
  quantity: number
  average_cost: number
  products: { name: string; sku: string | null; min_stock: number } | null
  warehouses: { name: string } | null
}
interface WarehouseOpt {
  id: string
  name: string
  is_default: boolean
}
interface ProductOpt {
  id: string
  name: string
}

export default function Inventory() {
  const { activeCompanyId, can } = useCompany()
  const { notify } = useToast()
  const [stock, setStock] = useState<StockRow[]>([])
  const [warehouses, setWarehouses] = useState<WarehouseOpt[]>([])
  const [products, setProducts] = useState<ProductOpt[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<'in' | 'out' | null>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<{ product_id: string; warehouse_id: string; quantity: number; unit_cost: number; notes: string }>({
    product_id: '',
    warehouse_id: '',
    quantity: 1,
    unit_cost: 0,
    notes: '',
  })

  async function load() {
    if (!activeCompanyId) return
    setLoading(true)
    const [stockRes, whRes, prodRes] = await Promise.all([
      supabase
        .from('stock_levels')
        .select('product_id, warehouse_id, quantity, average_cost, products(name, sku, min_stock), warehouses(name)')
        .eq('company_id', activeCompanyId),
      supabase.from('warehouses').select('id, name, is_default').eq('company_id', activeCompanyId),
      supabase.from('products').select('id, name').eq('company_id', activeCompanyId).eq('is_active', true),
    ])
    setStock((stockRes.data ?? []) as unknown as StockRow[])
    setWarehouses((whRes.data ?? []) as WarehouseOpt[])
    setProducts((prodRes.data ?? []) as ProductOpt[])
    setLoading(false)

    if (!whRes.data?.length) {
      await supabase.from('warehouses').insert({ company_id: activeCompanyId, name: 'Almacén principal', is_default: true })
      load()
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompanyId])

  function openModal(type: 'in' | 'out') {
    setForm({ product_id: products[0]?.id ?? '', warehouse_id: warehouses.find((w) => w.is_default)?.id ?? warehouses[0]?.id ?? '', quantity: 1, unit_cost: 0, notes: '' })
    setModal(type)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!activeCompanyId || !modal) return
    setSaving(true)
    const { error } = await supabase.rpc('apply_inventory_movement', {
      p_company: activeCompanyId,
      p_product: form.product_id,
      p_warehouse: form.warehouse_id,
      p_type: modal === 'in' ? 'adjustment' : 'adjustment',
      p_quantity: modal === 'in' ? form.quantity : -form.quantity,
      p_unit_cost: form.unit_cost,
      p_ref_table: 'manual',
      p_ref_id: null as unknown as string,
      p_notes: form.notes || (modal === 'in' ? 'Entrada manual' : 'Salida manual'),
    })
    setSaving(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Movimiento de inventario registrado.', 'success')
    setModal(null)
    load()
  }

  const totalValue = stock.reduce((a, s) => a + Number(s.quantity) * Number(s.average_cost), 0)

  return (
    <RequirePermission module="inventory">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Inventario</h1>
            <p className="text-sm text-ink-500">
              Valor total: {new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(totalValue)}
            </p>
          </div>
          {can('inventory', 'create') && (
            <div className="flex gap-2">
              <button onClick={() => openModal('in')} className="btn-secondary">
                <ArrowDownCircle size={16} className="text-emerald-600" /> Entrada
              </button>
              <button onClick={() => openModal('out')} className="btn-secondary">
                <ArrowUpCircle size={16} className="text-red-600" /> Salida
              </button>
            </div>
          )}
        </div>

        <div className="table-wrap">
          <table className="nx">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Almacén</th>
                <th>Existencias</th>
                <th>Costo promedio</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {!loading && stock.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-ink-400 py-8">
                    No hay movimientos de inventario todavía.
                  </td>
                </tr>
              )}
              {stock.map((s) => {
                const low = Number(s.quantity) <= Number(s.products?.min_stock ?? 0)
                return (
                  <tr key={`${s.product_id}-${s.warehouse_id}`}>
                    <td className="font-medium text-ink-800 dark:text-ink-100">{s.products?.name ?? '—'}</td>
                    <td className="flex items-center gap-1.5">
                      <WarehouseIcon size={14} className="text-ink-400" /> {s.warehouses?.name ?? '—'}
                    </td>
                    <td>{Number(s.quantity).toLocaleString('es-DO')}</td>
                    <td>{new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(s.average_cost)}</td>
                    <td>
                      <span className={`badge ${low ? 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'}`}>
                        {low ? 'Stock bajo' : 'Normal'}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {modal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setModal(null)}>
            <div className="card w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
              <h2 className="font-semibold text-ink-900 dark:text-white mb-4">{modal === 'in' ? 'Registrar entrada' : 'Registrar salida'}</h2>
              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="label">Producto</label>
                  <select required className="input" value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })}>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Almacén</label>
                  <select required className="input" value={form.warehouse_id} onChange={(e) => setForm({ ...form, warehouse_id: e.target.value })}>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Cantidad</label>
                    <input required type="number" min={0.01} step="0.01" className="input" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} />
                  </div>
                  {modal === 'in' && (
                    <div>
                      <label className="label">Costo unitario</label>
                      <input type="number" min={0} step="0.01" className="input" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: Number(e.target.value) })} />
                    </div>
                  )}
                </div>
                <div>
                  <label className="label">Nota</label>
                  <input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </div>
                <div className="flex gap-2 pt-2">
                  <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">
                    Cancelar
                  </button>
                  <button type="submit" disabled={saving} className="btn-primary flex-1">
                    {saving && <Loader2 className="animate-spin" size={16} />}
                    Confirmar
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
