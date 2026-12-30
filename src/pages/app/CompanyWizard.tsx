import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, Building2 } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'
import { useCompany } from '../../context/CompanyContext'

const PAISES = [{ code: 'DO', name: 'República Dominicana' }]
const MONEDAS = ['DOP', 'USD', 'EUR']

export default function CompanyWizard() {
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    name: '',
    legal_name: '',
    rnc: '',
    company_type: 'mipyme',
    economic_activity: '',
    country: 'DO',
    province: '',
    city: '',
    address: '',
    phone: '',
    email: '',
    website: '',
    currency: 'DOP',
    timezone: 'America/Santo_Domingo',
    language: 'es',
    taxpayer_type: 'persona_fisica',
  })
  const navigate = useNavigate()
  const { notify } = useToast()
  const { refreshCompanies } = useCompany()

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    const { error } = await supabase.rpc('create_company', { p_data: form })
    setLoading(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Empresa creada correctamente.', 'success')
    await refreshCompanies()
    navigate('/app', { replace: true })
  }

  return (
    <div className="min-h-screen bg-ink-50 dark:bg-ink-950 flex items-center justify-center p-4">
      <div className="w-full max-w-xl card p-6">
        <div className="flex items-center gap-2 mb-1">
          <Building2 className="text-brand-600" size={22} />
          <h1 className="text-lg font-semibold text-ink-900 dark:text-white">Configura tu empresa</h1>
        </div>
        <p className="text-sm text-ink-500 mb-6">Paso {step} de 2 — esta información aparecerá en tus facturas y documentos.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {step === 1 && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="label">Nombre comercial *</label>
                  <input required className="input" value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="Mi Negocio SRL" />
                </div>
                <div className="col-span-2">
                  <label className="label">Razón social</label>
                  <input className="input" value={form.legal_name} onChange={(e) => update('legal_name', e.target.value)} />
                </div>
                <div>
                  <label className="label">RNC</label>
                  <input className="input" value={form.rnc} onChange={(e) => update('rnc', e.target.value)} placeholder="131234567" />
                </div>
                <div>
                  <label className="label">Tipo de contribuyente</label>
                  <select className="input" value={form.taxpayer_type} onChange={(e) => update('taxpayer_type', e.target.value)}>
                    <option value="persona_fisica">Persona física</option>
                    <option value="persona_juridica">Persona jurídica</option>
                  </select>
                </div>
                <div>
                  <label className="label">Tipo de empresa</label>
                  <select className="input" value={form.company_type} onChange={(e) => update('company_type', e.target.value)}>
                    <option value="mipyme">MIPYME</option>
                    <option value="pyme">PYME</option>
                    <option value="grande">Gran empresa</option>
                    <option value="independiente">Profesional independiente</option>
                  </select>
                </div>
                <div>
                  <label className="label">Actividad económica</label>
                  <input className="input" value={form.economic_activity} onChange={(e) => update('economic_activity', e.target.value)} placeholder="Comercio, servicios..." />
                </div>
              </div>
              <button type="button" className="btn-primary w-full" onClick={() => setStep(2)} disabled={!form.name.trim()}>
                Continuar
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">País</label>
                  <select className="input" value={form.country} onChange={(e) => update('country', e.target.value)}>
                    {PAISES.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Provincia</label>
                  <input className="input" value={form.province} onChange={(e) => update('province', e.target.value)} />
                </div>
                <div>
                  <label className="label">Ciudad</label>
                  <input className="input" value={form.city} onChange={(e) => update('city', e.target.value)} />
                </div>
                <div>
                  <label className="label">Teléfono</label>
                  <input className="input" value={form.phone} onChange={(e) => update('phone', e.target.value)} />
                </div>
                <div className="col-span-2">
                  <label className="label">Dirección</label>
                  <input className="input" value={form.address} onChange={(e) => update('address', e.target.value)} />
                </div>
                <div>
                  <label className="label">Correo empresarial</label>
                  <input type="email" className="input" value={form.email} onChange={(e) => update('email', e.target.value)} />
                </div>
                <div>
                  <label className="label">Página web</label>
                  <input className="input" value={form.website} onChange={(e) => update('website', e.target.value)} placeholder="https://" />
                </div>
                <div>
                  <label className="label">Moneda principal</label>
                  <select className="input" value={form.currency} onChange={(e) => update('currency', e.target.value)}>
                    {MONEDAS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Idioma</label>
                  <select className="input" value={form.language} onChange={(e) => update('language', e.target.value)}>
                    <option value="es">Español</option>
                    <option value="en">Inglés</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3">
                <button type="button" className="btn-secondary flex-1" onClick={() => setStep(1)}>
                  Atrás
                </button>
                <button type="submit" disabled={loading} className="btn-primary flex-1">
                  {loading && <Loader2 className="animate-spin" size={16} />}
                  Crear empresa
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  )
}
