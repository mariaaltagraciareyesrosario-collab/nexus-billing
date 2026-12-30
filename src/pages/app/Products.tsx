import { useEffect, useState, type FormEvent } from 'react'
import { Plus, Search, X, Loader2, Pencil, ImagePlus } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'
import { useToast } from '../../context/ToastContext'
import RequirePermission from '../../components/RequirePermission'

interface Product {
  id: string
  kind: string
  name: string
  sku: string | null
  barcode: string | null
  photo_url: string | null
  unit: string
  cost_price: number
  sale_price: number
  tax_rate: number
  tax_status: string
  min_stock: number
  is_active: boolean
}

const empty = {
  kind: 'product',
  name: '',
  sku: '',
  barcode: '',
  description: '',
  brand: '',
  model: '',
  unit: 'unidad',
  cost_price: 0,
  sale_price: 0,
  wholesale_price: '',
  retail_price: '',
  tax_rate: 18,
  tax_status: 'taxed',
  tax_included: false,
  min_stock: 0,
  photo_url: '',
}

function money(n: number) {
  return new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(n || 0)
}

export default function Products() {
  const { activeCompanyId, can } = useCompany()
  const { notify } = useToast()
  const [list, setList] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  async function load() {
    if (!activeCompanyId) return
    setLoading(true)
    let query = supabase.from('products').select('*').eq('company_id', activeCompanyId).order('created_at', { ascending: false })
    if (search.trim()) query = query.ilike('name', `%${search.trim()}%`)
    const { data, error } = await query
    if (!error) setList((data ?? []) as Product[])
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompanyId])

  function openCreate() {
    setEditing(null)
    setForm(empty)
    setModal(true)
  }
  function openEdit(p: Product) {
    setEditing(p)
    setForm({ ...empty, ...p, wholesale_price: '', retail_price: '' } as typeof empty)
    setModal(true)
  }

  async function handlePhoto(file: File) {
    if (!activeCompanyId) return
    setUploading(true)
    const path = `${activeCompanyId}/${Date.now()}-${file.name}`
    const { error } = await supabase.storage.from('product-photos').upload(path, file)
    if (error) {
      notify(friendlyError(error), 'error')
    } else {
      const { data } = supabase.storage.from('product-photos').getPublicUrl(path)
      setForm((f) => ({ ...f, photo_url: data.publicUrl }))
    }
    setUploading(false)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!activeCompanyId) return
    setSaving(true)
    const payload = {
      ...form,
      wholesale_price: form.wholesale_price === '' ? null : Number(form.wholesale_price),
      retail_price: form.retail_price === '' ? null : Number(form.retail_price),
      company_id: activeCompanyId,
    }
    const { error } = editing
      ? await supabase.from('products').update(payload).eq('id', editing.id)
      : await supabase.from('products').insert(payload)
    setSaving(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify(editing ? 'Producto actualizado.' : 'Producto creado.', 'success')
    setModal(false)
    load()
  }

  return (
    <RequirePermission module="products">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Productos y servicios</h1>
            <p className="text-sm text-ink-500">{list.length} producto(s) en catálogo</p>
          </div>
          {can('products', 'create') && (
            <button onClick={openCreate} className="btn-primary">
              <Plus size={16} /> Nuevo producto
            </button>
          )}
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-2.5 text-ink-400" size={16} />
          <input
            className="input pl-9"
            placeholder="Buscar por nombre..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            onBlur={load}
          />
        </div>

        <div className="table-wrap">
          <table className="nx">
            <thead>
              <tr>
                <th></th>
                <th>Nombre</th>
                <th>SKU</th>
                <th>Precio costo</th>
                <th>Precio venta</th>
                <th>Impuesto</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {!loading && list.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-ink-400 py-8">
                    No hay productos todavía.
                  </td>
                </tr>
              )}
              {list.map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.photo_url ? (
                      <img src={p.photo_url} className="w-8 h-8 rounded object-cover" alt="" />
                    ) : (
                      <div className="w-8 h-8 rounded bg-ink-100 dark:bg-ink-800" />
                    )}
                  </td>
                  <td className="font-medium text-ink-800 dark:text-ink-100">{p.name}</td>
                  <td>{p.sku || '—'}</td>
                  <td>{money(p.cost_price)}</td>
                  <td>{money(p.sale_price)}</td>
                  <td>{p.tax_status === 'taxed' ? `${p.tax_rate}%` : p.tax_status === 'exempt' ? 'Exento' : 'No sujeto'}</td>
                  <td>
                    {can('products', 'edit') && (
                      <button onClick={() => openEdit(p)} className="btn-ghost p-1.5">
                        <Pencil size={14} />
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
            <div className="card w-full max-w-lg p-5 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-ink-900 dark:text-white">{editing ? 'Editar producto' : 'Nuevo producto'}</h2>
                <button onClick={() => setModal(false)} className="text-ink-400 hover:text-ink-600">
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="flex items-center gap-3">
                  {form.photo_url ? (
                    <img src={form.photo_url} className="w-14 h-14 rounded-lg object-cover" alt="" />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-ink-100 dark:bg-ink-800 flex items-center justify-center text-ink-400">
                      <ImagePlus size={20} />
                    </div>
                  )}
                  <label className="btn-secondary cursor-pointer text-xs">
                    {uploading && <Loader2 className="animate-spin" size={14} />}
                    Subir foto
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files && handlePhoto(e.target.files[0])} />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="label">Nombre *</label>
                    <input required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Tipo</label>
                    <select className="input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                      <option value="product">Producto físico</option>
                      <option value="service">Servicio</option>
                      <option value="composite">Producto compuesto</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Unidad</label>
                    <input className="input" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">SKU</label>
                    <input className="input" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Código de barras</label>
                    <input className="input" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Precio de costo</label>
                    <input type="number" step="0.01" min={0} className="input" value={form.cost_price} onChange={(e) => setForm({ ...form, cost_price: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className="label">Precio de venta *</label>
                    <input required type="number" step="0.01" min={0} className="input" value={form.sale_price} onChange={(e) => setForm({ ...form, sale_price: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className="label">Precio mayorista</label>
                    <input type="number" step="0.01" className="input" value={form.wholesale_price} onChange={(e) => setForm({ ...form, wholesale_price: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Precio minorista</label>
                    <input type="number" step="0.01" className="input" value={form.retail_price} onChange={(e) => setForm({ ...form, retail_price: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Condición fiscal</label>
                    <select className="input" value={form.tax_status} onChange={(e) => setForm({ ...form, tax_status: e.target.value })}>
                      <option value="taxed">Gravado</option>
                      <option value="exempt">Exento</option>
                      <option value="not_subject">No sujeto</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Tasa de impuesto (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      className="input"
                      disabled={form.tax_status !== 'taxed'}
                      value={form.tax_rate}
                      onChange={(e) => setForm({ ...form, tax_rate: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label className="label">Stock mínimo</label>
                    <input type="number" min={0} className="input" value={form.min_stock} onChange={(e) => setForm({ ...form, min_stock: Number(e.target.value) })} />
                  </div>
                  <label className="flex items-center gap-2 text-sm text-ink-600 dark:text-ink-300 col-span-2">
                    <input type="checkbox" checked={form.tax_included} onChange={(e) => setForm({ ...form, tax_included: e.target.checked })} />
                    El impuesto ya está incluido en el precio
                  </label>
                </div>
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
