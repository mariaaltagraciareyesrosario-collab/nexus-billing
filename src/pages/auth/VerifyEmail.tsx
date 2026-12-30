import { useLocation } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import AuthLayout from '../../components/AuthLayout'

export default function VerifyEmail() {
  const location = useLocation()
  const email = (location.state as { email?: string } | null)?.email

  return (
    <AuthLayout title="Verifica tu correo">
      <div className="flex flex-col items-center text-center gap-3 py-2">
        <div className="bg-brand-50 dark:bg-brand-900/20 text-brand-600 p-3 rounded-full">
          <MailCheck size={28} />
        </div>
        <p className="text-sm text-ink-600 dark:text-ink-300">
          Te enviamos un enlace de verificación {email && <>a <strong>{email}</strong></>}. Ábrelo desde tu correo
          para activar tu cuenta y poder iniciar sesión.
        </p>
      </div>
    </AuthLayout>
  )
}
