import { useEffect, useState } from 'react'
import { Plus, X, Loader2, Trash2 } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'
import { useToast } from '../../context/ToastContext'
import RequirePermission from '../../components/RequirePermission'

interface Account {
  id: string
  code: string
  name: string
  account_type: string
}
interface Entry {
  id: string
  entry_date: string
  description: string
  journal_lines: { debit: number; credit: number }[]
}
interface Line {
  account_id: string
  debit: string
  credit: string
}

function money(n: number) {
  return new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(n || 0)
}

const TYPE_LABEL: Record<string, string> = {
  asset: 'Activo',
  liability: 'Pasivo',
  equity: 'Capital',
  income: 'Ingreso',
  expense: 'Gasto',
}

export default function Accounting() {
  const { activeCompanyId, can } = useCompany()
  const { notify } = useToast()
  const [accounts, setAccounts] = useState<Account[]>([])
  const [entries, setEntries] = useState<Entry[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [description, setDescription] = useState('')
  const [lines, setLines] = useState<Line[]>([
    { account_id: '', debit: '0', credit: '0' },
    { account_id: '', debit: '0', credit: '0' },
  ])
  const [saving, setSaving] = useState(false)

  async function load() {
    if (!activeCompanyId) return
    setLoading(true)
    const [accRes, entriesRes] = await Promise.all([
      supabase.from('chart_of_accounts').select('id, code, name, account_type').eq('company_id', activeCompanyId).order('code'),
      supabase.from('journal_entries').select('id, entry_date, description, journal_lines(debit, credit)').eq('company_id', activeCompanyId).order('entry_date', { ascending: false }).limit(50),
    ])
    setAccounts((accRes.data ?? []) as Account[])
    setEntries((entriesRes.data ?? []) as unknown as Entry[])
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompanyId])

  const totalDebit = lines.reduce((a, l) => a + Number(l.debit || 0), 0)
  const totalCredit = lines.reduce((a, l) => a + Number(l.credit || 0), 0)
  const balanced = Math.abs(totalDebit - totalCredit) < 0.01 && totalDebit > 0

  async function handleSubmit() {
    if (!activeCompanyId || !balanced) return
    setSaving(true)
    const { error } = await supabase.rpc('create_journal_entry', {
      p_company: activeCompanyId,
      p_data: {
        description,
        lines: lines
          .filter((l) => l.account_id)
          .map((l) => ({ account_id: l.account_id, debit: Number(l.debit || 0), credit: Number(l.credit || 0) })),
      },
    })
    setSaving(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Asiento contable registrado.', 'success')
    setModal(false)
    setDescription('')
    setLines([
      { account_id: '', debit: '0', credit: '0' },
      { account_id: '', debit: '0', credit: '0' },
    ])
    load()
  }

  return (
    <RequirePermission module="accounting">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Contabilidad</h1>
            <p className="text-sm text-ink-500">Catálogo de cuentas y asientos de doble partida</p>
          </div>
          {can('accounting', 'create') && (
            <button onClick={() => setModal(true)} className="btn-primary">
              <Plus size={16} /> Nuevo asiento
            </button>
          )}
        </div>

        <div className="grid lg:grid-cols-2 gap-4">
          <div className="table-wrap">
            <div className="px-4 py-3 border-b border-ink-200 dark:border-ink-800 font-medium text-ink-800 dark:text-ink-100">Catálogo de cuentas</div>
            <table className="nx">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Nombre</th>
                  <th>Tipo</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((a) => (
                  <tr key={a.id}>
                    <td>{a.code}</td>
                    <td>{a.name}</td>
                    <td>{TYPE_LABEL[a.account_type]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-wrap">
            <div className="px-4 py-3 border-b border-ink-200 dark:border-ink-800 font-medium text-ink-800 dark:text-ink-100">Asientos recientes</div>
            <table className="nx">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Descripción</th>
                  <th>Monto</th>
                </tr>
              </thead>
              <tbody>
                {!loading && entries.length === 0 && (
                  <tr>
                    <td colSpan={3} className="text-center text-ink-400 py-8">
                      No hay asientos todavía.
                    </td>
                  </tr>
                )}
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td>{e.entry_date}</td>
                    <td>{e.description}</td>
                    <td>{money(e.journal_lines.reduce((a, l) => a + Number(l.debit), 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {modal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setModal(false)}>
            <div className="card w-full max-w-2xl p-5" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-ink-900 dark:text-white">Nuevo asiento contable</h2>
                <button onClick={() => setModal(false)}>
                  <X size={18} />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="label">Descripción *</label>
                  <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                {lines.map((l, i) => (
                  <div key={i} className="flex gap-2 items-end">
                    <div className="flex-1">
                      <label className="label">Cuenta</label>
                      <select className="input" value={l.account_id} onChange={(e) => setLines((ls) => ls.map((x, idx) => (idx === i ? { ...x, account_id: e.target.value } : x)))}>
                        <option value="">Selecciona una cuenta</option>
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.code} — {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="w-28">
                      <label className="label">Débito</label>
                      <input type="number" min={0} step="0.01" className="input" value={l.debit} onChange={(e) => setLines((ls) => ls.map((x, idx) => (idx === i ? { ...x, debit: e.target.value, credit: '0' } : x)))} />
                    </div>
                    <div className="w-28">
                      <label className="label">Crédito</label>
                      <input type="number" min={0} step="0.01" className="input" value={l.credit} onChange={(e) => setLines((ls) => ls.map((x, idx) => (idx === i ? { ...x, credit: e.target.value, debit: '0' } : x)))} />
                    </div>
                    {lines.length > 2 && (
                      <button onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))} className="btn-ghost p-2 text-red-500">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
                <button className="btn-secondary" onClick={() => setLines((ls) => [...ls, { account_id: '', debit: '0', credit: '0' }])}>
                  <Plus size={14} /> Agregar línea
                </button>
                <div className={`text-sm font-medium ${balanced ? 'text-emerald-600' : 'text-red-600'}`}>
                  Débito: {money(totalDebit)} — Crédito: {money(totalCredit)} {balanced ? '✓ Balanceado' : '✗ No balanceado'}
                </div>
                <div className="flex gap-2 pt-2">
                  <button onClick={() => setModal(false)} className="btn-secondary flex-1">
                    Cancelar
                  </button>
                  <button onClick={handleSubmit} disabled={saving || !balanced || !description.trim()} className="btn-primary flex-1">
                    {saving && <Loader2 className="animate-spin" size={16} />}
                    Registrar asiento
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </RequirePermission>
  )
}
