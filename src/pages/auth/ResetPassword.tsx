import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import AuthLayout from '../../components/AuthLayout'
import { supabase, friendlyError } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'

export default function ResetPassword() {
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
    const { error } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Contraseña actualizada correctamente.', 'success')
    navigate('/app')
  }

  return (
    <AuthLayout title="Nueva contraseña" subtitle="Elige una nueva contraseña para tu cuenta">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Nueva contraseña</label>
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
          Guardar contraseña
        </button>
      </form>
    </AuthLayout>
  )
}
