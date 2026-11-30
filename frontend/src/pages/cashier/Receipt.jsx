import { useParams, useSearchParams } from 'react-router'
import { Check, Printer, Share2, Store } from 'lucide-react'
import { useApi } from '../../lib/useApi'
import { formatDate, formatTime, PAYMENT_LABEL, rupiah } from '../../lib/format'
import { useToast } from '../../context/ToastContext'
import PageHeader, { PageBody, StickyFooter, StickyFooterSpacer } from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import { ErrorState, PageLoader } from '../../components/ui/Feedback'

function receiptText(sale) {
  const lines = [
    sale.store.name,
    sale.store.address,
    '',
    `No. ${sale.invoice_no}`,
    `${formatDate(sale.created_at)} ${formatTime(sale.created_at)} • Kasir: ${sale.cashier_name}`,
    '------------------------------',
    ...sale.items.map((i) => `${i.product_name}\n  ${i.qty} x ${rupiah(i.price)} = ${rupiah(i.subtotal)}`),
    '------------------------------',
    `TOTAL: ${rupiah(sale.total)}`,
    `Bayar (${PAYMENT_LABEL[sale.payment_method]}): ${rupiah(sale.paid_amount)}`,
  ]
  if (sale.change_amount > 0) lines.push(`Kembali: ${rupiah(sale.change_amount)}`)
  lines.push('', 'Terima kasih telah berbelanja!')
  return lines.join('\n')
}

/** Salin teks tanpa Clipboard API (yang hanya tersedia di HTTPS/localhost). */
function copyLegacy(text) {
  const el = document.createElement('textarea')
  el.value = text
  el.setAttribute('readonly', '')
  el.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'
  document.body.appendChild(el)
  el.select()
  el.setSelectionRange(0, text.length)
  const ok = document.execCommand('copy')
  el.remove()
  return ok
}

export default function Receipt() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const isNew = params.get('baru') === '1'
  const toast = useToast()
  const { data: sale, error, loading, reload } = useApi(`/sales/${id}`)

  async function share() {
    const text = receiptText(sale)
    try {
      // Menu bagikan bawaan & Clipboard API hanya ada di HTTPS; di HTTP pakai salin cara lama.
      if (navigator.share) {
        await navigator.share({ title: `Struk ${sale.invoice_no}`, text })
        return
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      } else if (!copyLegacy(text)) {
        throw new Error('copy gagal')
      }
      toast.success('Struk disalin. Tempel di WhatsApp atau aplikasi lain.')
    } catch (err) {
      if (err.name !== 'AbortError') toast.error('Gagal membagikan struk.')
    }
  }

  if (error) {
    return (
      <>
        <PageHeader title="Struk" back="/riwayat" />
        <ErrorState error={error} onRetry={reload} />
      </>
    )
  }
  if (loading && !sale) return <PageLoader />

  return (
    <>
      {!isNew && <PageHeader title="Detail Transaksi" back />}
      <PageBody narrow className="print:p-0">
        {isNew && (
          <div className="pt-safe pb-6 text-center print:hidden">
            <div className="mx-auto mt-4 flex size-20 items-center justify-center rounded-full bg-emerald-100 ring-8 ring-emerald-50">
              <Check className="size-10 text-emerald-600" strokeWidth={2.5} />
            </div>
            <h1 className="mt-6 text-2xl font-bold text-slate-900">Transaksi Berhasil</h1>
            <p className="mt-1 text-sm text-slate-500">Stok barang telah diperbarui.</p>
            {sale.payment_method === 'tunai' && sale.change_amount > 0 && (
              <p className="mx-auto mt-4 inline-block rounded-xl bg-emerald-50 px-4 py-2 font-semibold text-emerald-800">
                Kembalian {rupiah(sale.change_amount)}
              </p>
            )}
          </div>
        )}

        <article
          id="struk"
          className="mx-auto max-w-md rounded-2xl border border-dashed border-slate-300 bg-white p-5 print:max-w-[80mm] print:rounded-none print:border-0 print:p-0 print:text-[12px]"
        >
          <header className="flex items-start gap-3 border-b border-dashed border-slate-300 pb-4">
            <Store className="mt-0.5 size-6 text-primary-600 print:hidden" />
            <div>
              <p className="text-lg font-bold text-slate-900">{sale.store.name}</p>
              {sale.store.tagline && <p className="text-xs text-slate-500">{sale.store.tagline}</p>}
              <p className="mt-1 text-xs text-slate-500">
                {sale.store.address}, {sale.store.city}
                {sale.store.phone && ` • ${sale.store.phone}`}
              </p>
            </div>
          </header>

          <dl className="grid grid-cols-2 gap-3 border-b border-dashed border-slate-300 py-4 text-sm">
            <Meta label="No. Transaksi" value={sale.invoice_no} />
            <Meta label="Tanggal" value={formatDate(sale.created_at)} />
            <Meta label="Jam" value={formatTime(sale.created_at)} />
            <Meta label="Kasir" value={sale.cashier_name} />
          </dl>

          <ul className="space-y-3 border-b border-dashed border-slate-300 py-4">
            {sale.items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{item.product_name}</p>
                  <p className="text-xs text-slate-500">
                    {item.qty} × {rupiah(item.price)}
                  </p>
                </div>
                <p className="font-semibold text-slate-900">{rupiah(item.subtotal)}</p>
              </li>
            ))}
          </ul>

          <div className="space-y-1.5 border-b border-dashed border-slate-300 py-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-900">Total</span>
              <span className="text-2xl font-bold text-slate-900">{rupiah(sale.total)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Bayar ({PAYMENT_LABEL[sale.payment_method]})</span>
              <span>{rupiah(sale.paid_amount)}</span>
            </div>
            {sale.payment_method === 'tunai' && (
              <div className="flex justify-between text-slate-600">
                <span>Kembalian</span>
                <span>{rupiah(sale.change_amount)}</span>
              </div>
            )}
          </div>

          <p className="pt-4 text-center text-xs text-slate-500">Terima kasih telah berbelanja</p>
        </article>
        <StickyFooterSpacer />
        {isNew && <div className="h-14 md:hidden" />}
      </PageBody>

      <StickyFooter>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" icon={Share2} onClick={share}>
            Bagikan
          </Button>
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
            Cetak / PDF
          </Button>
        </div>
        {isNew && (
          <Button to="/kasir" block size="lg" className="mt-3">
            Transaksi Baru
          </Button>
        )}
      </StickyFooter>
    </>
  )
}

function Meta({ label, value }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="font-semibold text-slate-900">{value}</dd>
    </div>
  )
}
