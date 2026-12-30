import { useEffect, useState, type FormEvent } from 'react'
import { Plus, Search, X, Loader2, Pencil } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'
import { useToast } from '../../context/ToastContext'
import RequirePermission from '../../components/RequirePermission'

interface Customer {
  id: string
  kind: string
  name: string
  tax_id: string | null
  phone: string | null
  email: string | null
  address: string | null
  customer_type: string | null
  credit_limit: number
  payment_terms_days: number
  notes: string | null
  is_active: boolean
}

const empty = {
  kind: 'person',
  name: '',
  tax_id: '',
  phone: '',
  email: '',
  address: '',
  customer_type: 'regular',
  credit_limit: 0,
  payment_terms_days: 0,
  notes: '',
}

export default function Customers() {
  const { activeCompanyId, can } = useCompany()
  const { notify } = useToast()
  const [list, setList] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState<Customer | null>(null)
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)

  async function load() {
    if (!activeCompanyId) return
    setLoading(true)
    let query = supabase.from('customers').select('*').eq('company_id', activeCompanyId).order('created_at', { ascending: false })
    if (search.trim()) query = query.ilike('name', `%${search.trim()}%`)
    const { data, error } = await query
    if (!error) setList((data ?? []) as Customer[])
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
  function openEdit(c: Customer) {
    setEditing(c)
    setForm({
      kind: c.kind,
      name: c.name,
      tax_id: c.tax_id ?? '',
      phone: c.phone ?? '',
      email: c.email ?? '',
      address: c.address ?? '',
      customer_type: c.customer_type ?? 'regular',
      credit_limit: c.credit_limit,
      payment_terms_days: c.payment_terms_days,
      notes: c.notes ?? '',
    })
    setModal(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!activeCompanyId) return
    setSaving(true)
    const payload = { ...form, company_id: activeCompanyId }
    const { error } = editing
      ? await supabase.from('customers').update(payload).eq('id', editing.id)
      : await supabase.from('customers').insert(payload)
    setSaving(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify(editing ? 'Cliente actualizado.' : 'Cliente creado.', 'success')
    setModal(false)
    load()
  }

  function exportCsv() {
    const header = 'Nombre,Cédula/RNC,Teléfono,Correo,Tipo,Límite de crédito\n'
    const rows = list.map((c) => [c.name, c.tax_id ?? '', c.phone ?? '', c.email ?? '', c.customer_type ?? '', c.credit_limit].join(','))
    const blob = new Blob([header + rows.join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'clientes.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <RequirePermission module="customers">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Clientes</h1>
            <p className="text-sm text-ink-500">{list.length} cliente(s) registrados</p>
          </div>
          <div className="flex gap-2">
            <button onClick={exportCsv} className="btn-secondary">
              Exportar CSV
            </button>
            {can('customers', 'create') && (
              <button onClick={openCreate} className="btn-primary">
                <Plus size={16} /> Nuevo cliente
              </button>
            )}
          </div>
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
                <th>Nombre</th>
                <th>Cédula/RNC</th>
                <th>Teléfono</th>
                <th>Correo</th>
                <th>Límite crédito</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {!loading && list.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-ink-400 py-8">
                    No hay clientes todavía.
                  </td>
                </tr>
              )}
              {list.map((c) => (
                <tr key={c.id}>
                  <td className="font-medium text-ink-800 dark:text-ink-100">{c.name}</td>
                  <td>{c.tax_id || '—'}</td>
                  <td>{c.phone || '—'}</td>
                  <td>{c.email || '—'}</td>
                  <td>{new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(c.credit_limit)}</td>
                  <td>
                    {can('customers', 'edit') && (
                      <button onClick={() => openEdit(c)} className="btn-ghost p-1.5">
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
                <h2 className="font-semibold text-ink-900 dark:text-white">{editing ? 'Editar cliente' : 'Nuevo cliente'}</h2>
                <button onClick={() => setModal(false)} className="text-ink-400 hover:text-ink-600">
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="label">Nombre o razón social *</label>
                    <input required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Tipo</label>
                    <select className="input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                      <option value="person">Persona</option>
                      <option value="business">Empresa</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Cédula / RNC</label>
                    <input className="input" value={form.tax_id} onChange={(e) => setForm({ ...form, tax_id: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Teléfono</label>
                    <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Correo</label>
                    <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  </div>
                  <div className="col-span-2">
                    <label className="label">Dirección</label>
                    <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Límite de crédito</label>
                    <input type="number" min={0} step="0.01" className="input" value={form.credit_limit} onChange={(e) => setForm({ ...form, credit_limit: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className="label">Días de pago</label>
                    <input type="number" min={0} className="input" value={form.payment_terms_days} onChange={(e) => setForm({ ...form, payment_terms_days: Number(e.target.value) })} />
                  </div>
                  <div className="col-span-2">
                    <label className="label">Notas internas</label>
                    <textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                  </div>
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
