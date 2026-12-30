import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { CheckCircle2, XCircle, Info, X } from 'lucide-react'

type ToastKind = 'success' | 'error' | 'info'
interface Toast {
  id: number
  kind: ToastKind
  message: string
}
interface ToastCtx {
  notify: (message: string, kind?: ToastKind) => void
}
const Ctx = createContext<ToastCtx | undefined>(undefined)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const notify = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, kind, message }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000)
  }, [])

  return (
    <Ctx.Provider value={{ notify }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`card flex items-start gap-2 p-3 shadow-lg border-l-4 ${
              t.kind === 'success'
                ? 'border-l-emerald-500'
                : t.kind === 'error'
                  ? 'border-l-red-500'
                  : 'border-l-brand-500'
            }`}
          >
            {t.kind === 'success' && <CheckCircle2 className="shrink-0 text-emerald-500" size={18} />}
            {t.kind === 'error' && <XCircle className="shrink-0 text-red-500" size={18} />}
            {t.kind === 'info' && <Info className="shrink-0 text-brand-500" size={18} />}
            <p className="text-sm flex-1 text-ink-700 dark:text-ink-200">{t.message}</p>
            <button
              onClick={() => setToasts((ts) => ts.filter((x) => x.id !== t.id))}
              className="text-ink-400 hover:text-ink-600"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export function useToast() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useToast debe usarse dentro de ToastProvider')
  return ctx
}
