import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { PackagePlus, Pencil, SlidersHorizontal, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { formatDate, number, rupiah } from '../../lib/format'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useNotifications } from '../../context/NotificationContext'
import PageHeader, { PageBody, StickyFooter, StickyFooterSpacer } from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import Modal, { ConfirmDialog } from '../../components/ui/Modal'
import { Input } from '../../components/ui/Field'
import { Card, ErrorState, PageLoader } from '../../components/ui/Feedback'
import { ExpiryBadge, ProductThumb, StockBadge } from '../../components/ProductStatus'
import MovementRow from '../../components/MovementRow'

export default function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { refresh: refreshNotif } = useNotifications()
  const { isOwner } = useAuth()
  const { data: p, setData, error, loading, reload } = useApi(`/products/${id}`)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [adjustOpen, setAdjustOpen] = useState(false)
  const [moreMovements, setMoreMovements] = useState(null)

  if (error) {
    return (
      <>
        <PageHeader title="Detail Barang" back="/barang" />
        <ErrorState error={error} onRetry={reload} />
      </>
    )
  }
  if (loading && !p) return <PageLoader />

  async function remove() {
    setDeleting(true)
    try {
      await api(`/products/${id}`, { method: 'DELETE' })
      toast.success(`${p.name} dihapus.`)
      refreshNotif()
      navigate('/barang', { replace: true })
    } catch (err) {
      toast.error(err.message)
      setDeleting(false)
    }
  }

  async function loadAllMovements() {
    try {
      const d = await api('/stock-movements', { params: { product_id: id, limit: 100 } })
      setMoreMovements(d.items)
    } catch (err) {
      toast.error(err.message)
    }
  }

  const movements = moreMovements || p.movements
  const expiryText = p.expiry_date
    ? `${formatDate(p.expiry_date)}${p.days_to_expiry < 0 ? ' (lewat)' : p.days_to_expiry <= 30 ? ` (${p.days_to_expiry} hari lagi)` : ''}`
    : '-'

  return (
    <>
      <PageHeader title="Detail Barang" back="/barang" />
      <PageBody narrow>
        <div className="md:grid md:grid-cols-[auto_1fr] md:gap-6">
          <div className="flex gap-4 md:block">
            <ProductThumb image={p.image} className="size-28 md:size-40" />
            <div className="min-w-0 flex-1 md:hidden">
              <Title p={p} />
            </div>
          </div>
          <div className="hidden md:block">
            <Title p={p} />
          </div>
        </div>

        <Card className="mt-5 p-4 md:p-5">
          <h2 className="font-semibold text-slate-900">Informasi Barang</h2>
          <dl className="mt-2 divide-y divide-slate-100 text-sm">
            <Row label="Kode Barang" value={p.code} />
            <Row label="Kategori" value={p.category_name || 'Tanpa kategori'} />
            <Row
              label="Stok Saat Ini"
              value={
                <span className="flex items-center gap-2">
                  {number(p.stock)} barang
                  {isOwner && (
                    <button onClick={() => setAdjustOpen(true)} className="text-xs font-semibold text-primary-700 hover:underline">
                      Sesuaikan
                    </button>
                  )}
                </span>
              }
            />
            <Row label="Batas Minimum" value={`${number(p.min_stock)} barang`} />
            {isOwner && <Row label="Harga Beli" value={p.cost_price ? rupiah(p.cost_price) : '-'} />}
            <Row label="Kedaluwarsa" value={expiryText} />
          </dl>
        </Card>

        <Card className="mt-4 p-4 md:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Riwayat Pergerakan Stok</h2>
            {!moreMovements && p.movements.length >= 10 && (
              <button onClick={loadAllMovements} className="text-sm font-semibold text-primary-700 hover:underline">
                Lihat Semua
              </button>
            )}
          </div>
          {movements.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Belum ada pergerakan stok.</p>
          ) : (
            <div className="mt-1 divide-y divide-slate-100">
              {movements.map((m) => (
                <MovementRow key={m.id} movement={m} />
              ))}
            </div>
          )}
        </Card>
        <StickyFooterSpacer />
      </PageBody>

      <StickyFooter>
        <div className={`grid gap-3 ${isOwner ? 'grid-cols-[auto_1fr_1fr]' : 'grid-cols-1'}`}>
          {isOwner && (
            <>
              <Button variant="danger-outline" onClick={() => setDeleteOpen(true)} aria-label="Hapus barang" className="px-3.5">
                <Trash2 className="size-5" />
                <span className="hidden sm:inline">Hapus</span>
              </Button>
              <Button variant="secondary" icon={Pencil} to={`/barang/${id}/ubah`}>
                Ubah
              </Button>
            </>
          )}
          <Button icon={PackagePlus} to={`/barang-masuk?product=${id}`}>
            Barang Masuk
          </Button>
        </div>
      </StickyFooter>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={remove}
        loading={deleting}
        tone="danger"
        icon={Trash2}
        title={`Hapus ${p.name}?`}
        message="Barang tidak akan muncul lagi di daftar dan kasir. Riwayat transaksi lama tetap tersimpan."
        confirmLabel="Hapus"
      />

      <AdjustStockModal
        open={adjustOpen}
        product={p}
        onClose={() => setAdjustOpen(false)}
        onSaved={(updated) => {
          setData(updated)
          setMoreMovements(null)
          setAdjustOpen(false)
          refreshNotif()
          toast.success('Stok berhasil disesuaikan.')
        }}
      />
    </>
  )
}

function Title({ p }) {
  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        <StockBadge status={p.stock_status} />
        <ExpiryBadge product={p} />
      </div>
      <h1 className="mt-2 text-xl font-semibold text-slate-900 md:text-2xl">{p.name}</h1>
      <p className="mt-1 text-xl font-bold text-slate-900 md:text-2xl">{rupiah(p.price)}</p>
    </>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-semibold text-slate-900">{value}</dd>
    </div>
  )
}

function AdjustStockModal({ open, product, onClose, onSaved }) {
  const [stock, setStock] = useState('')
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)

  async function save(e) {
    e.preventDefault()
    setLoading(true)
    try {
      const updated = await api(`/products/${product.id}/adjust`, { method: 'POST', body: { stock, note } })
      setStock('')
      setNote('')
      setErrors({})
      onSaved(updated)
    } catch (err) {
      setErrors(err.errors || { stock: err.message })
    } finally {
      setLoading(false)
    }
  }

  const diff = stock === '' ? null : Number(stock) - product.stock

  return (
    <Modal open={open} onClose={onClose} title="Sesuaikan Stok">
      <form onSubmit={save} className="space-y-4">
        <p className="text-sm text-slate-500">
          Gunakan untuk stock opname: barang rusak, hilang, atau selisih hitung. Stok tercatat saat ini{' '}
          <b className="text-slate-800">{product.stock}</b>.
        </p>
        <Input
          label="Stok sebenarnya"
          inputMode="numeric"
          value={stock}
          onChange={(e) => setStock(e.target.value.replace(/\D/g, ''))}
          error={errors.stock}
          hint={diff !== null && diff !== 0 ? `Selisih ${diff > 0 ? '+' : ''}${diff} barang` : undefined}
          suffix={<SlidersHorizontal className="mr-3 size-5 text-slate-400" />}
        />
        <Input
          label="Alasan"
          placeholder="Contoh: 2 kemasan rusak"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          error={errors.note}
        />
        <Button type="submit" block loading={loading}>
          Simpan Penyesuaian
        </Button>
      </form>
    </Modal>
  )
}
