import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Download, Printer, MessageCircle, Ban, Loader2 } from 'lucide-react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useCompany } from '../../context/CompanyContext'
import { useToast } from '../../context/ToastContext'

interface InvoiceItem {
  id: string
  description: string
  quantity: number
  unit_price: number
  line_total: number
}
interface InvoiceFull {
  id: string
  number: string
  status: string
  doc_type: string
  issue_date: string
  due_date: string | null
  subtotal: number
  tax_total: number
  total: number
  paid_total: number
  notes: string | null
  customers: { name: string; phone: string | null; email: string | null; address: string | null } | null
}

function money(n: number) {
  return new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(n || 0)
}

export default function InvoiceDetail() {
  const { id } = useParams()
  const { activeCompany, can } = useCompany()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [invoice, setInvoice] = useState<InvoiceFull | null>(null)
  const [items, setItems] = useState<InvoiceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [voiding, setVoiding] = useState(false)

  async function load() {
    if (!id) return
    setLoading(true)
    const [invRes, itemsRes] = await Promise.all([
      supabase.from('invoices').select('*, customers(name, phone, email, address)').eq('id', id).maybeSingle(),
      supabase.from('invoice_items').select('*').eq('invoice_id', id),
    ])
    setInvoice(invRes.data as unknown as InvoiceFull)
    setItems((itemsRes.data ?? []) as InvoiceItem[])
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function handleVoid() {
    const reason = window.prompt('Motivo de la anulación (obligatorio):')
    if (!reason || !reason.trim()) return
    setVoiding(true)
    const { error } = await supabase.rpc('void_invoice', { p_invoice: id as string, p_reason: reason })
    setVoiding(false)
    if (error) {
      notify(friendlyError(error), 'error')
      return
    }
    notify('Factura anulada.', 'success')
    load()
  }

  async function handlePdf() {
    const { default: jsPDF } = await import('jspdf')
    const doc = new jsPDF()
    doc.setFontSize(16)
    doc.text(activeCompany?.company_name ?? 'Empresa', 14, 18)
    doc.setFontSize(10)
    doc.text(`Factura No. ${invoice?.number}`, 14, 26)
    doc.text(`Fecha: ${invoice?.issue_date}`, 14, 32)
    doc.text(`Cliente: ${invoice?.customers?.name ?? 'Consumidor final'}`, 14, 38)
    let y = 50
    doc.setFontSize(9)
    doc.text('Descripción', 14, y)
    doc.text('Cant.', 120, y)
    doc.text('Precio', 145, y)
    doc.text('Total', 175, y)
    y += 6
    items.forEach((it) => {
      doc.text(it.description.slice(0, 50), 14, y)
      doc.text(String(it.quantity), 120, y)
      doc.text(money(it.unit_price), 145, y)
      doc.text(money(it.line_total), 175, y)
      y += 6
    })
    y += 6
    doc.text(`Subtotal: ${money(invoice?.subtotal ?? 0)}`, 140, y)
    y += 6
    doc.text(`ITBIS: ${money(invoice?.tax_total ?? 0)}`, 140, y)
    y += 6
    doc.setFontSize(11)
    doc.text(`Total: ${money(invoice?.total ?? 0)}`, 140, y)
    doc.save(`factura-${invoice?.number}.pdf`)
  }

  function handleWhatsApp() {
    const text = encodeURIComponent(
      `Factura ${invoice?.number} de ${activeCompany?.company_name} por ${money(invoice?.total ?? 0)}. Gracias por su compra.`,
    )
    window.open(`https://wa.me/?text=${text}`, '_blank')
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="animate-spin text-brand-600" size={28} />
      </div>
    )
  }
  if (!invoice) return <p className="text-ink-500">Factura no encontrada.</p>

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink-900 dark:text-white">Factura {invoice.number}</h1>
          <p className="text-sm text-ink-500">{invoice.issue_date}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={handlePdf} className="btn-secondary">
            <Download size={16} /> PDF
          </button>
          <button onClick={() => window.print()} className="btn-secondary">
            <Printer size={16} /> Imprimir
          </button>
          <button onClick={handleWhatsApp} className="btn-secondary">
            <MessageCircle size={16} /> WhatsApp
          </button>
          {invoice.status !== 'voided' && can('invoices', 'approve') && (
            <button onClick={handleVoid} disabled={voiding} className="btn-danger">
              {voiding ? <Loader2 className="animate-spin" size={16} /> : <Ban size={16} />} Anular
            </button>
          )}
        </div>
      </div>

      <div className="card p-6 space-y-4">
        <div className="flex justify-between">
          <div>
            <p className="font-medium text-ink-800 dark:text-ink-100">{activeCompany?.company_name}</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-ink-500">Cliente</p>
            <p className="font-medium text-ink-800 dark:text-ink-100">{invoice.customers?.name ?? 'Consumidor final'}</p>
          </div>
        </div>

        <table className="nx">
          <thead>
            <tr>
              <th>Descripción</th>
              <th>Cantidad</th>
              <th>Precio</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id}>
                <td>{it.description}</td>
                <td>{it.quantity}</td>
                <td>{money(it.unit_price)}</td>
                <td>{money(it.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end">
          <div className="w-64 space-y-1 text-sm">
            <div className="flex justify-between text-ink-600 dark:text-ink-300">
              <span>Subtotal</span>
              <span>{money(invoice.subtotal)}</span>
            </div>
            <div className="flex justify-between text-ink-600 dark:text-ink-300">
              <span>ITBIS</span>
              <span>{money(invoice.tax_total)}</span>
            </div>
            <div className="flex justify-between font-semibold text-base pt-1 border-t border-ink-200 dark:border-ink-700">
              <span>Total</span>
              <span>{money(invoice.total)}</span>
            </div>
            <div className="flex justify-between text-ink-500">
              <span>Pagado</span>
              <span>{money(invoice.paid_total)}</span>
            </div>
          </div>
        </div>
        {invoice.notes && <p className="text-sm text-ink-500 border-t border-ink-100 dark:border-ink-800 pt-3">{invoice.notes}</p>}
      </div>
      <button onClick={() => navigate('/app/facturas')} className="btn-ghost">
        ← Volver a facturas
      </button>
    </div>
  )
}
