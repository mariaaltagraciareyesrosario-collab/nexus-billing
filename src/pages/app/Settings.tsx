import { useEffect, useState, type FormEvent } from 'react'
import { Loader2, Plus, ImagePlus } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'
import { useToast } from '../../context/ToastContext'
import RequirePermission from '../../components/RequirePermission'

interface CompanyData {
  name: string
  legal_name: string | null
  logo_url: string | null
  rnc: string | null
  economic_activity: string | null
  country: string
  province: string | null
  city: string | null
  address: string | null
  phone: string | null
  email: string | null
  website: string | null
  currency: string
  timezone: string
  language: string
}
interface Branch {
  id: string
  code: string
  name: string
  address: string | null
  is_main: boolean
}

export default function Settings() {
  const { activeCompanyId, can, refreshCompanies } = useCompany()
  const { notify } = useToast()
  const [tab, setTab] = useState<'general' | 'sucursales'>('general')
  const [form, setForm] = useState<CompanyData | null>(null)
  const [branches, setBranches] = useState<Branch[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [newBranch, setNewBranch] = useState({ code: '', name: '', address: '' })

  async function load() {
    if (!activeCompanyId) return
    setLoading(true)
    const [companyRes, branchRes] = await Promise.all([
      supabase.from('companies').select('*').eq('id', activeCompanyId).single(),
      supabase.from('branches').select('id, code, name, address, is_main').eq('company_id', activeCompanyId),
    ])
    setForm(companyRes.data as CompanyData)
    setBranches((branchRes.data ?? []) as Branch[])
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompanyId])

  async function handleLogo(file: File) {
    if (!activeCompanyId) return
    setUploading(true)
    const path = `${activeCompanyId}/logo-${Date.now()}-${file.name}`
    const { error } = await supabase.storage.from('company-logos').upload(path, file, { upsert: true })
    if (error) {
      notify(friendlyError(error), 'error')
    } else {
      const { data } = supabase.storage.from('company-logos').getPublicUrl(path)
      setForm((f) => (f ? { ...f, logo_url: data.publicUrl } : f))
    }
    setUploading(false)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!activeCompanyId || !form) return
    setSaving(true)
    const { error } = await supabase.from('companies').update(form).eq('id', activeCompanyId)
    setSaving(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Configuración guardada.', 'success')
    refreshCompanies()
  }

  async function addBranch(e: FormEvent) {
    e.preventDefault()
    if (!activeCompanyId) return
    const { error } = await supabase.from('branches').insert({ ...newBranch, company_id: activeCompanyId })
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Sucursal agregada.', 'success')
    setNewBranch({ code: '', name: '', address: '' })
    load()
  }

  if (loading || !form) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="animate-spin text-brand-600" size={28} />
      </div>
    )
  }

  return (
    <RequirePermission module="settings">
      <div className="max-w-3xl space-y-4">
        <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Configuración de la empresa</h1>

        <div className="flex gap-2">
          <button onClick={() => setTab('general')} className={`px-3 py-1.5 rounded-full text-sm ${tab === 'general' ? 'bg-brand-600 text-white' : 'bg-ink-100 dark:bg-ink-800 text-ink-600 dark:text-ink-300'}`}>
            General y fiscal
          </button>
          <button onClick={() => setTab('sucursales')} className={`px-3 py-1.5 rounded-full text-sm ${tab === 'sucursales' ? 'bg-brand-600 text-white' : 'bg-ink-100 dark:bg-ink-800 text-ink-600 dark:text-ink-300'}`}>
            Sucursales
          </button>
        </div>

        {tab === 'general' && (
          <form onSubmit={handleSubmit} className="card p-5 space-y-4">
            <div className="flex items-center gap-3">
              {form.logo_url ? (
                <img src={form.logo_url} className="w-16 h-16 rounded-lg object-cover border border-ink-200 dark:border-ink-700" alt="" />
              ) : (
                <div className="w-16 h-16 rounded-lg bg-ink-100 dark:bg-ink-800 flex items-center justify-center text-ink-400">
                  <ImagePlus size={22} />
                </div>
              )}
              <label className="btn-secondary cursor-pointer text-xs">
                {uploading && <Loader2 className="animate-spin" size={14} />}
                Subir logotipo
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files && handleLogo(e.target.files[0])} />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="label">Nombre comercial</label>
                <input disabled={!can('settings', 'edit')} className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="col-span-2">
                <label className="label">Razón social</label>
                <input disabled={!can('settings', 'edit')} className="input" value={form.legal_name ?? ''} onChange={(e) => setForm({ ...form, legal_name: e.target.value })} />
              </div>
              <div>
                <label className="label">RNC</label>
                <input disabled={!can('settings', 'edit')} className="input" value={form.rnc ?? ''} onChange={(e) => setForm({ ...form, rnc: e.target.value })} />
              </div>
              <div>
                <label className="label">Actividad económica</label>
                <input disabled={!can('settings', 'edit')} className="input" value={form.economic_activity ?? ''} onChange={(e) => setForm({ ...form, economic_activity: e.target.value })} />
              </div>
              <div>
                <label className="label">Teléfono</label>
                <input disabled={!can('settings', 'edit')} className="input" value={form.phone ?? ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <label className="label">Correo empresarial</label>
                <input disabled={!can('settings', 'edit')} className="input" value={form.email ?? ''} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="col-span-2">
                <label className="label">Dirección</label>
                <input disabled={!can('settings', 'edit')} className="input" value={form.address ?? ''} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div>
                <label className="label">Moneda</label>
                <select disabled={!can('settings', 'edit')} className="input" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                  <option value="DOP">DOP</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
              <div>
                <label className="label">Idioma</label>
                <select disabled={!can('settings', 'edit')} className="input" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
                  <option value="es">Español</option>
                  <option value="en">Inglés</option>
                </select>
              </div>
            </div>
            {can('settings', 'edit') && (
              <button type="submit" disabled={saving} className="btn-primary">
                {saving && <Loader2 className="animate-spin" size={16} />}
                Guardar cambios
              </button>
            )}
          </form>
        )}

        {tab === 'sucursales' && (
          <div className="space-y-4">
            <div className="table-wrap">
              <table className="nx">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Nombre</th>
                    <th>Dirección</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {branches.map((b) => (
                    <tr key={b.id}>
                      <td>{b.code}</td>
                      <td>{b.name}</td>
                      <td>{b.address || '—'}</td>
                      <td>{b.is_main && <span className="badge bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">Principal</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {can('settings', 'create') && (
              <form onSubmit={addBranch} className="card p-4 flex flex-wrap gap-3 items-end">
                <div>
                  <label className="label">Código</label>
                  <input required className="input w-28" value={newBranch.code} onChange={(e) => setNewBranch({ ...newBranch, code: e.target.value })} />
                </div>
                <div>
                  <label className="label">Nombre</label>
                  <input required className="input" value={newBranch.name} onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })} />
                </div>
                <div className="flex-1 min-w-40">
                  <label className="label">Dirección</label>
                  <input className="input" value={newBranch.address} onChange={(e) => setNewBranch({ ...newBranch, address: e.target.value })} />
                </div>
                <button type="submit" className="btn-primary">
                  <Plus size={16} /> Agregar
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </RequirePermission>
  )
}
