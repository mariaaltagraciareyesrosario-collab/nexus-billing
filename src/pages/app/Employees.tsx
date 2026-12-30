import { useEffect, useState, type FormEvent } from 'react'
import { Plus, X, Loader2, Lock, Unlock } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'
import { useToast } from '../../context/ToastContext'
import RequirePermission from '../../components/RequirePermission'

interface Member {
  id: string
  user_id: string
  status: string
  commission_rate: number
  profiles: { full_name: string; email: string } | null
  company_roles: { id: string; name: string; key: string } | null
}
interface RoleOpt {
  id: string
  name: string
  key: string
}
interface Invitation {
  id: string
  email: string
  status: string
  created_at: string
  company_roles: { name: string } | null
}

export default function Employees() {
  const { activeCompanyId, can } = useCompany()
  const { notify } = useToast()
  const [members, setMembers] = useState<Member[]>([])
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [roles, setRoles] = useState<RoleOpt[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('')
  const [saving, setSaving] = useState(false)

  async function load() {
    if (!activeCompanyId) return
    setLoading(true)
    const [memRes, invRes, roleRes] = await Promise.all([
      supabase.from('company_members').select('id, user_id, status, commission_rate, profiles(full_name, email), company_roles(id, name, key)').eq('company_id', activeCompanyId),
      supabase.from('invitations').select('id, email, status, created_at, company_roles(name)').eq('company_id', activeCompanyId).order('created_at', { ascending: false }),
      supabase.from('company_roles').select('id, name, key').eq('company_id', activeCompanyId),
    ])
    setMembers((memRes.data ?? []) as unknown as Member[])
    setInvitations((invRes.data ?? []) as unknown as Invitation[])
    setRoles((roleRes.data ?? []) as RoleOpt[])
    setInviteRole((roleRes.data?.find((r) => r.key === 'employee') as RoleOpt | undefined)?.id ?? roleRes.data?.[0]?.id ?? '')
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompanyId])

  async function handleInvite(e: FormEvent) {
    e.preventDefault()
    if (!activeCompanyId) return
    setSaving(true)
    const { error } = await supabase.from('invitations').insert({
      company_id: activeCompanyId,
      email: inviteEmail.trim().toLowerCase(),
      role_id: inviteRole,
      invited_by: (await supabase.auth.getUser()).data.user?.id,
    })
    setSaving(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Invitación enviada.', 'success')
    setModal(false)
    setInviteEmail('')
    load()
  }

  async function revokeInvitation(id: string) {
    const { error } = await supabase.from('invitations').update({ status: 'revoked' }).eq('id', id)
    if (error) notify(friendlyError(error), 'error')
    else load()
  }

  async function changeRole(memberId: string, roleId: string) {
    const { error } = await supabase.rpc('set_member_role', { p_member: memberId, p_role: roleId })
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    load()
  }

  async function toggleStatus(member: Member) {
    const newStatus = member.status === 'active' ? 'blocked' : 'active'
    const { error } = await supabase.rpc('set_member_status', { p_member: member.id, p_status: newStatus })
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify(newStatus === 'blocked' ? 'Empleado bloqueado.' : 'Empleado reactivado.', 'success')
    load()
  }

  return (
    <RequirePermission module="employees">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Empleados y permisos</h1>
            <p className="text-sm text-ink-500">{members.length} miembro(s) en la empresa</p>
          </div>
          {can('employees', 'create') && (
            <button onClick={() => setModal(true)} className="btn-primary">
              <Plus size={16} /> Invitar empleado
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table className="nx">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Comisión %</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="font-medium text-ink-800 dark:text-ink-100">{m.profiles?.full_name ?? '—'}</td>
                  <td>{m.profiles?.email}</td>
                  <td>
                    {can('employees', 'edit') && m.company_roles?.key !== 'owner' ? (
                      <select className="input py-1" value={m.company_roles?.id} onChange={(e) => changeRole(m.id, e.target.value)}>
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      m.company_roles?.name
                    )}
                  </td>
                  <td>{m.commission_rate}%</td>
                  <td>
                    <span className={`badge ${m.status === 'active' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300'}`}>
                      {m.status === 'active' ? 'Activo' : 'Bloqueado'}
                    </span>
                  </td>
                  <td>
                    {can('employees', 'edit') && m.company_roles?.key !== 'owner' && (
                      <button onClick={() => toggleStatus(m)} className="btn-ghost p-1.5">
                        {m.status === 'active' ? <Lock size={14} /> : <Unlock size={14} />}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="table-wrap">
          <div className="px-4 py-3 border-b border-ink-200 dark:border-ink-800 font-medium text-ink-800 dark:text-ink-100">Invitaciones</div>
          <table className="nx">
            <thead>
              <tr>
                <th>Correo</th>
                <th>Rol</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {!loading && invitations.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-ink-400 py-8">
                    No hay invitaciones enviadas.
                  </td>
                </tr>
              )}
              {invitations.map((inv) => (
                <tr key={inv.id}>
                  <td>{inv.email}</td>
                  <td>{inv.company_roles?.name}</td>
                  <td>
                    <span className="badge bg-ink-100 dark:bg-ink-800 text-ink-600 dark:text-ink-300">
                      {{ pending: 'Pendiente', accepted: 'Aceptada', rejected: 'Rechazada', revoked: 'Revocada', expired: 'Expirada' }[inv.status]}
                    </span>
                  </td>
                  <td>
                    {inv.status === 'pending' && can('employees', 'create') && (
                      <button onClick={() => revokeInvitation(inv.id)} className="btn-ghost text-xs text-red-600">
                        Revocar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {modal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setModal(false)}>
            <div className="card w-full max-w-sm p-5" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-ink-900 dark:text-white">Invitar empleado</h2>
                <button onClick={() => setModal(false)}>
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleInvite} className="space-y-3">
                <div>
                  <label className="label">Correo electrónico *</label>
                  <input required type="email" className="input" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
                </div>
                <div>
                  <label className="label">Rol</label>
                  <select className="input" value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2 pt-2">
                  <button type="button" onClick={() => setModal(false)} className="btn-secondary flex-1">
                    Cancelar
                  </button>
                  <button type="submit" disabled={saving} className="btn-primary flex-1">
                    {saving && <Loader2 className="animate-spin" size={16} />}
                    Enviar invitación
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </RequirePermission>
  )
}
