import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Loader2, CheckCircle2, XCircle } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'

export default function AcceptInvitation() {
  const { token } = useParams()
  const navigate = useNavigate()
  const { refreshCompanies } = useCompany()
  const [status, setStatus] = useState<'loading' | 'done' | 'error'>('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!token) return
    supabase.rpc('accept_invitation', { p_token: token }).then(async ({ error }) => {
      if (error) {
        setStatus('error')
        setMessage(friendlyError(error))
        return
      }
      await refreshCompanies()
      setStatus('done')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="card p-6 max-w-sm w-full text-center space-y-3">
        {status === 'loading' && <Loader2 className="animate-spin text-brand-600 mx-auto" size={28} />}
        {status === 'done' && (
          <>
            <CheckCircle2 className="text-emerald-500 mx-auto" size={32} />
            <p className="text-ink-700 dark:text-ink-200">Te uniste a la empresa correctamente.</p>
            <button onClick={() => navigate('/app')} className="btn-primary w-full">
              Ir al panel
            </button>
          </>
        )}
        {status === 'error' && (
          <>
            <XCircle className="text-red-500 mx-auto" size={32} />
            <p className="text-ink-700 dark:text-ink-200">{message}</p>
          </>
        )}
      </div>
    </div>
  )
}
