import { useEffect, useState, type FormEvent } from 'react'
import { Loader2, ImagePlus } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'

export default function Profile() {
  const { profile, refreshProfile, user } = useAuth()
  const { notify } = useToast()
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [password, setPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [sessionSince, setSessionSince] = useState<string | null>(null)

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name)
      setPhone(profile.phone ?? '')
      setAvatarUrl(profile.avatar_url)
    }
  }, [profile])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setSessionSince(data.session.user.created_at)
    })
  }, [])

  async function handleAvatar(file: File) {
    if (!user) return
    setUploading(true)
    const path = `${user.id}/${Date.now()}-${file.name}`
    const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true })
    if (error) {
      notify(friendlyError(error), 'error')
    } else {
      const { data } = supabase.storage.from('avatars').getPublicUrl(path)
      setAvatarUrl(data.publicUrl)
    }
    setUploading(false)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    setSaving(true)
    const { error } = await supabase.from('profiles').update({ full_name: fullName, phone, avatar_url: avatarUrl }).eq('id', user.id)
    setSaving(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Perfil actualizado.', 'success')
    refreshProfile()
  }

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault()
    if (password.length < 6) {
      notify('La contraseña debe tener al menos 6 caracteres.', 'error')
      return
    }
    setSavingPassword(true)
    const { error } = await supabase.auth.updateUser({ password })
    setSavingPassword(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Contraseña actualizada.', 'success')
    setPassword('')
  }

  async function handleSignOutAllDevices() {
    await supabase.auth.signOut({ scope: 'others' })
    notify('Se cerró la sesión en tus otros dispositivos.', 'success')
  }

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Mi perfil</h1>

      <form onSubmit={handleSubmit} className="card p-5 space-y-4">
        <div className="flex items-center gap-3">
          {avatarUrl ? (
            <img src={avatarUrl} className="w-16 h-16 rounded-full object-cover" alt="" />
          ) : (
            <div className="w-16 h-16 rounded-full bg-ink-100 dark:bg-ink-800 flex items-center justify-center text-ink-400">
              <ImagePlus size={22} />
            </div>
          )}
          <label className="btn-secondary cursor-pointer text-xs">
            {uploading && <Loader2 className="animate-spin" size={14} />}
            Cambiar foto
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files && handleAvatar(e.target.files[0])} />
          </label>
        </div>
        <div>
          <label className="label">Nombre completo</label>
          <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div>
          <label className="label">Correo</label>
          <input className="input" value={profile?.email ?? ''} disabled />
        </div>
        <div>
          <label className="label">Teléfono</label>
          <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <button type="submit" disabled={saving} className="btn-primary">
          {saving && <Loader2 className="animate-spin" size={16} />}
          Guardar perfil
        </button>
      </form>

      <form onSubmit={handlePasswordChange} className="card p-5 space-y-4">
        <h2 className="font-medium text-ink-800 dark:text-ink-100">Cambiar contraseña</h2>
        <input type="password" className="input" placeholder="Nueva contraseña" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="submit" disabled={savingPassword} className="btn-primary">
          {savingPassword && <Loader2 className="animate-spin" size={16} />}
          Actualizar contraseña
        </button>
      </form>

      <div className="card p-5 space-y-3">
        <h2 className="font-medium text-ink-800 dark:text-ink-100">Sesiones y dispositivos</h2>
        <p className="text-sm text-ink-500">
          Tu sesión actual está activa en este dispositivo{sessionSince && ` desde ${new Date(sessionSince).toLocaleDateString('es-DO')}`}.
        </p>
        <button onClick={handleSignOutAllDevices} className="btn-secondary">
          Cerrar sesión en otros dispositivos
        </button>
      </div>
    </div>
  )
}
