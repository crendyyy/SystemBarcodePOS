import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { CircleCheck, X } from 'lucide-react'
import { api } from '../../lib/api'
import { rupiah } from '../../lib/format'
import { useToast } from '../../context/ToastContext'
import { useNotifications } from '../../context/NotificationContext'
import PageHeader, { PageBody, StickyFooter, StickyFooterSpacer } from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import { Field, Input } from '../../components/ui/Field'
import { QtyStepper, SearchInput } from '../../components/ui/Controls'
import { Card } from '../../components/ui/Feedback'
import { ProductThumb, StockBadge } from '../../components/ProductStatus'
import ProductSearchResults from '../../components/ProductSearch'
import BarcodeScanner from '../../components/BarcodeScanner'

const EMPTY = { qty: 1, expiry_date: '', supplier: '', note: '' }

export default function StockIn() {
  const toast = useToast()
  const { refresh: refreshNotif } = useNotifications()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [product, setProduct] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [lastSaved, setLastSaved] = useState(null)

  // Barang bisa dipilih lewat ?product=ID (dari Detail Barang / Notifikasi)
  const preselect = params.get('product')
  useEffect(() => {
    if (!preselect) return
    api(`/products/${preselect}`)
      .then(setProduct)
      .catch((err) => toast.error(err.message))
  }, [preselect, toast])

  function choose(p) {
    setProduct(p)
    setSearch('')
    setErrors({})
    setForm(EMPTY)
  }

  async function lookup(code) {
    if (!code) return
    try {
      choose(await api('/products/lookup', { params: { code } }))
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function submit(e) {
    e.preventDefault()
    if (!product) {
      setErrors({ product_id: 'Pilih barang terlebih dahulu.' })
      return
    }
    setSaving(true)
    try {
      const updated = await api('/stock-in', {
        method: 'POST',
        body: { product_id: product.id, ...form, expiry_date: form.expiry_date || null },
      })
      setLastSaved({ name: updated.name, qty: form.qty, stock: updated.stock })
      toast.success(`${updated.name} +${form.qty} tersimpan.`)
      refreshNotif()
      setProduct(null)
      setForm(EMPTY)
      setErrors({})
      if (preselect) setParams({}, { replace: true })
      window.scrollTo(0, 0)
    } catch (err) {
      setErrors(err.errors || {})
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  return (
    <>
      <PageHeader title="Barang Masuk" back />
      <form onSubmit={submit} noValidate>
        <PageBody narrow>
          {lastSaved && (
            <div className="mb-4 flex items-start gap-3 rounded-xl bg-emerald-50 p-3.5 text-sm text-emerald-800">
              <CircleCheck className="mt-0.5 size-5 shrink-0" />
              <p className="flex-1">
                <b>{lastSaved.name}</b> +{lastSaved.qty} berhasil dicatat. Stok sekarang {lastSaved.stock}.
              </p>
              <button type="button" onClick={() => setLastSaved(null)} aria-label="Tutup">
                <X className="size-4" />
              </button>
            </div>
          )}

          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Cari kode atau nama barang"
            onScan={() => setScanOpen(true)}
            onEnter={lookup}
          />
          <ProductSearchResults query={search} onSelect={choose} />

          <p className="mt-6 mb-2 text-xs font-semibold tracking-widest text-slate-500 uppercase">Barang dipilih</p>
          {product ? (
            <Card className="flex gap-3 p-3">
              <ProductThumb image={product.image} className="size-16" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-slate-900">{product.name}</p>
                  <StockBadge status={product.stock_status} />
                </div>
                <p className="text-xs text-slate-500">{product.code}</p>
                <div className="mt-1 flex items-center justify-between">
                  <p className="font-bold text-slate-900">{rupiah(product.price)}</p>
                  <p className="text-xs text-slate-500">Stok: {product.stock}</p>
                </div>
              </div>
            </Card>
          ) : (
            <div
              className={`rounded-2xl border-2 border-dashed p-6 text-center text-sm ${errors.product_id ? 'border-red-300 text-red-600' : 'border-slate-300 text-slate-500'}`}
            >
              {errors.product_id || 'Cari atau scan barang yang datang.'}
            </div>
          )}

          <div className={`mt-6 space-y-5 ${product ? '' : 'pointer-events-none opacity-50'}`}>
            <Field label="Jumlah Barang" error={errors.qty}>
              <QtyStepper value={form.qty} onChange={(qty) => setForm((f) => ({ ...f, qty }))} max={100000} size="lg" />
              {product && <p className="mt-1.5 text-xs text-slate-500">Stok setelah disimpan: {product.stock + form.qty}</p>}
            </Field>
            <Input label="Tanggal Kedaluwarsa" optional type="date" value={form.expiry_date} onChange={set('expiry_date')} error={errors.expiry_date} />
            <Input label="Supplier" optional placeholder="Masukkan nama supplier" value={form.supplier} onChange={set('supplier')} error={errors.supplier} />
            <Input label="Catatan" optional placeholder="Contoh: No. faktur 1234" value={form.note} onChange={set('note')} error={errors.note} />
          </div>
          <StickyFooterSpacer />
        </PageBody>

        <StickyFooter>
          <Button type="submit" block size="lg" loading={saving} disabled={!product}>
            Simpan Barang Masuk
          </Button>
        </StickyFooter>
      </form>

      <BarcodeScanner
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        title="Scan Barang Masuk"
        onDetected={(code) => {
          setScanOpen(false)
          lookup(code)
        }}
      />
    </>
  )
}
