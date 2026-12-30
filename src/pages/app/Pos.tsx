import { useEffect, useState } from 'react'
import { Loader2, Search, Plus, Minus, Trash2, Lock, Unlock } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'
import { useToast } from '../../context/ToastContext'
import RequirePermission from '../../components/RequirePermission'

interface ProductOpt {
  id: string
  name: string
  sale_price: number
  tax_rate: number
  tax_status: string
  barcode: string | null
}
interface CartLine extends ProductOpt {
  quantity: number
}
interface Shift {
  id: string
  opening_amount: number
  status: string
}

function money(n: number) {
  return new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(n || 0)
}

export default function Pos() {
  const { activeCompanyId } = useCompany()
  const { notify } = useToast()
  const [products, setProducts] = useState<ProductOpt[]>([])
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState<CartLine[]>([])
  const [shift, setShift] = useState<Shift | null>(null)
  const [loading, setLoading] = useState(true)
  const [opening, setOpening] = useState('0')
  const [paying, setPaying] = useState(false)
  const [payMethod, setPayMethod] = useState<'cash' | 'card' | 'transfer'>('cash')
  const [amountTendered, setAmountTendered] = useState('0')

  async function load() {
    if (!activeCompanyId) return
    setLoading(true)
    const [prodRes, shiftRes] = await Promise.all([
      supabase.from('products').select('id, name, sale_price, tax_rate, tax_status, barcode').eq('company_id', activeCompanyId).eq('is_active', true),
      supabase.from('cash_shifts').select('id, opening_amount, status').eq('company_id', activeCompanyId).eq('status', 'open').order('opened_at', { ascending: false }).maybeSingle(),
    ])
    setProducts((prodRes.data ?? []) as ProductOpt[])
    setShift(shiftRes.data as Shift | null)
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompanyId])

  async function openShift() {
    const { error } = await supabase.rpc('open_cash_shift', { p_company: activeCompanyId as string, p_branch: null as unknown as string, p_opening: Number(opening) })
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Turno de caja abierto.', 'success')
    load()
  }

  async function closeShift() {
    if (!shift) return
    const closing = window.prompt('Monto contado en caja al cierre:')
    if (closing === null) return
    const { error } = await supabase.rpc('close_cash_shift', { p_shift: shift.id, p_closing_amount: Number(closing) })
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Turno cerrado correctamente.', 'success')
    setCart([])
    load()
  }

  function addToCart(p: ProductOpt) {
    setCart((c) => {
      const existing = c.find((x) => x.id === p.id)
      if (existing) return c.map((x) => (x.id === p.id ? { ...x, quantity: x.quantity + 1 } : x))
      return [...c, { ...p, quantity: 1 }]
    })
  }
  function changeQty(id: string, delta: number) {
    setCart((c) => c.map((x) => (x.id === id ? { ...x, quantity: Math.max(1, x.quantity + delta) } : x)))
  }
  function removeFromCart(id: string) {
    setCart((c) => c.filter((x) => x.id !== id))
  }

  const filtered = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()) || p.barcode === search)
  const subtotal = cart.reduce((a, l) => a + l.quantity * l.sale_price, 0)
  const tax = cart.reduce((a, l) => a + l.quantity * l.sale_price * (l.tax_status === 'taxed' ? l.tax_rate / 100 : 0), 0)
  const total = subtotal + tax

  async function checkout() {
    if (!shift || cart.length === 0) return
    setPaying(true)
    const { error } = await supabase.rpc('create_pos_sale', {
      p_company: activeCompanyId as string,
      p_shift: shift.id,
      p_data: {
        items: cart.map((l) => ({ product_id: l.id, description: l.name, quantity: l.quantity, unit_price: l.sale_price, tax_rate: l.tax_status === 'taxed' ? l.tax_rate : 0 })),
        payments: [{ method: payMethod, amount: total }],
      },
    })
    setPaying(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Venta registrada correctamente.', 'success')
    setCart([])
    setAmountTendered('0')
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="animate-spin text-brand-600" size={28} />
      </div>
    )
  }

  if (!shift) {
    return (
      <RequirePermission module="pos">
        <div className="max-w-sm mx-auto card p-6 mt-10 text-center space-y-4">
          <Lock className="mx-auto text-ink-300" size={32} />
          <h2 className="font-semibold text-ink-900 dark:text-white">Caja cerrada</h2>
          <p className="text-sm text-ink-500">Abre un turno de caja para comenzar a vender.</p>
          <div>
            <label className="label">Monto inicial de caja</label>
            <input type="number" min={0} className="input" value={opening} onChange={(e) => setOpening(e.target.value)} />
          </div>
          <button onClick={openShift} className="btn-primary w-full">
            <Unlock size={16} /> Abrir caja
          </button>
        </div>
      </RequirePermission>
    )
  }

  return (
    <RequirePermission module="pos">
      <div className="grid lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 space-y-3">
          <div className="flex items-center justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 text-ink-400" size={16} />
              <input className="input pl-9" placeholder="Buscar o escanear código..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <button onClick={closeShift} className="btn-secondary text-sm">
              <Lock size={14} /> Cerrar caja
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {filtered.slice(0, 24).map((p) => (
              <button key={p.id} onClick={() => addToCart(p)} className="card p-3 text-left hover:border-brand-400">
                <p className="text-sm font-medium text-ink-800 dark:text-ink-100 truncate">{p.name}</p>
                <p className="text-sm text-brand-600">{money(p.sale_price)}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 card p-4 flex flex-col h-fit sticky top-4">
          <h2 className="font-semibold text-ink-900 dark:text-white mb-3">Carrito</h2>
          <div className="flex-1 space-y-2 max-h-80 overflow-y-auto">
            {cart.length === 0 && <p className="text-sm text-ink-400 py-6 text-center">Agrega productos para iniciar la venta.</p>}
            {cart.map((l) => (
              <div key={l.id} className="flex items-center gap-2 text-sm">
                <span className="flex-1 truncate">{l.name}</span>
                <button onClick={() => changeQty(l.id, -1)} className="btn-ghost p-1">
                  <Minus size={12} />
                </button>
                <span className="w-6 text-center">{l.quantity}</span>
                <button onClick={() => changeQty(l.id, 1)} className="btn-ghost p-1">
                  <Plus size={12} />
                </button>
                <span className="w-16 text-right">{money(l.quantity * l.sale_price)}</span>
                <button onClick={() => removeFromCart(l.id)} className="text-red-500">
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
          <div className="border-t border-ink-200 dark:border-ink-700 mt-3 pt-3 space-y-1 text-sm">
            <div className="flex justify-between text-ink-500">
              <span>Subtotal</span>
              <span>{money(subtotal)}</span>
            </div>
            <div className="flex justify-between text-ink-500">
              <span>ITBIS</span>
              <span>{money(tax)}</span>
            </div>
            <div className="flex justify-between font-semibold text-base">
              <span>Total</span>
              <span>{money(total)}</span>
            </div>
          </div>
          <div className="mt-3 space-y-2">
            <select className="input" value={payMethod} onChange={(e) => setPayMethod(e.target.value as 'cash' | 'card' | 'transfer')}>
              <option value="cash">Efectivo</option>
              <option value="card">Tarjeta</option>
              <option value="transfer">Transferencia</option>
            </select>
            {payMethod === 'cash' && (
              <div className="flex items-center gap-2 text-sm">
                <input type="number" className="input" placeholder="Monto recibido" value={amountTendered} onChange={(e) => setAmountTendered(e.target.value)} />
                <span className="text-ink-500 whitespace-nowrap">Cambio: {money(Math.max(0, Number(amountTendered) - total))}</span>
              </div>
            )}
            <button onClick={checkout} disabled={paying || cart.length === 0} className="btn-primary w-full">
              {paying && <Loader2 className="animate-spin" size={16} />}
              Cobrar {money(total)}
            </button>
          </div>
        </div>
      </div>
    </RequirePermission>
  )
}
