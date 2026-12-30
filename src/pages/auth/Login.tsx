import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import AuthLayout from '../../components/AuthLayout'
import { supabase, friendlyError } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const { notify } = useToast()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    const to = (location.state as { from?: string } | null)?.from ?? '/app'
    navigate(to, { replace: true })
  }

  return (
    <AuthLayout title="Inicia sesión" subtitle="Entra a tu cuenta de NEXUS BILLING">
      <form onSubmit={handleSubmit} className="space-y-4">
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
          <div className="flex items-center justify-between">
            <label className="label">Contraseña</label>
            <Link to="/recuperar" className="text-xs text-brand-600 hover:underline mb-1">
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
          <input
            type="password"
            required
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading && <Loader2 className="animate-spin" size={16} />}
          Iniciar sesión
        </button>
      </form>
      <p className="text-sm text-center text-ink-500 mt-6">
        ¿No tienes cuenta?{' '}
        <Link to="/registro" className="text-brand-600 font-medium hover:underline">
          Regístrate
        </Link>
      </p>
    </AuthLayout>
  )
}
