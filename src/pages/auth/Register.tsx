import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import AuthLayout from '../../components/AuthLayout'
import { supabase, friendlyError } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'

export default function Register() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { notify } = useToast()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 6) {
      notify('La contraseña debe tener al menos 6 caracteres.', 'error')
      return
    }
    setLoading(true)
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName }, emailRedirectTo: `${window.location.origin}/verificar` },
    })
    setLoading(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Cuenta creada. Revisa tu correo para verificarla.', 'success')
    navigate('/verificar', { state: { email } })
  }

  return (
    <AuthLayout title="Crea tu cuenta" subtitle="Comienza a usar NEXUS BILLING gratis">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Nombre completo</label>
          <input required className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Tu nombre" />
        </div>
        <div>
          <label className="label">Correo electrónico</label>
          <input
            type="email"
            required
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tucorreo@empresa.com"
          />
        </div>
        <div>
          <label className="label">Contraseña</label>
          <input
            type="password"
            required
            minLength={6}
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres"
          />
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading && <Loader2 className="animate-spin" size={16} />}
          Crear cuenta
        </button>
      </form>
      <p className="text-sm text-center text-ink-500 mt-6">
        ¿Ya tienes cuenta?{' '}
        <Link to="/login" className="text-brand-600 font-medium hover:underline">
          Inicia sesión
        </Link>
      </p>
    </AuthLayout>
  )
}
