import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Clock, ScanBarcode, ShoppingCart, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { formatShortDate, formatTime, number, rupiah } from '../../lib/format'
import { useToast } from '../../context/ToastContext'
import { useNotifications } from '../../context/NotificationContext'
import PageHeader, { PageBody } from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import { Chip, QtyStepper, SearchInput } from '../../components/ui/Controls'
import { ConfirmDialog } from '../../components/ui/Modal'
import { Card, EmptyState, Skeleton } from '../../components/ui/Feedback'
import ProductSearchResults from '../../components/ProductSearch'
import { ProductThumb } from '../../components/ProductStatus'
import BarcodeScanner from '../../components/BarcodeScanner'
import PaymentModal from './PaymentModal'

const CART_KEY = 'pos_cart'

function useCart() {
  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY)) || []
    } catch {
      return []
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart))
    } catch {
      // abaikan
    }
  }, [cart])
  return [cart, setCart]
}

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(t)
  }, [])
  return now
}

export default function Cashier() {
  const navigate = useNavigate()
  const toast = useToast()
  const { refresh: refreshNotif } = useNotifications()
  const [cart, setCart] = useCart()
  const [search, setSearch] = useState('')
  const [scanOpen, setScanOpen] = useState(false)
  const [scanStatus, setScanStatus] = useState(null)
  const [payOpen, setPayOpen] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)
  const searchRef = useRef(null)
  const now = useClock()

  const total = useMemo(() => cart.reduce((sum, i) => sum + i.price * i.qty, 0), [cart])
  const totalItems = useMemo(() => cart.reduce((sum, i) => sum + i.qty, 0), [cart])

  // Ref selalu berisi keranjang terbaru, supaya scan beruntun yang cepat tidak memakai data lama.
  const cartRef = useRef(cart)
  cartRef.current = cart

  /** Tambah barang ke keranjang; kembalikan pesan hasil untuk ditampilkan. */
  function addProduct(p) {
    const list = cartRef.current
    const existing = list.find((i) => i.id === p.id)
    const nextQty = (existing?.qty || 0) + 1
    if (p.stock <= 0) return { ok: false, message: `Stok ${p.name} habis.` }
    if (nextQty > p.stock) return { ok: false, message: `Stok ${p.name} tinggal ${p.stock}.` }
    const next = existing
      ? list.map((i) => (i.id === p.id ? { ...i, qty: nextQty, stock: p.stock, price: p.price } : i))
      : [{ id: p.id, code: p.code, name: p.name, price: p.price, stock: p.stock, qty: 1 }, ...list]
    cartRef.current = next
    setCart(next)
    return { ok: true, message: `${p.name} ditambahkan (${nextQty}).` }
  }

  function addAndNotify(p) {
    const r = addProduct(p)
    if (r.ok) setSearch('')
    else toast.error(r.message)
  }

  async function addByCode(code) {
    try {
      const p = await api('/products/lookup', { params: { code } })
      return addProduct(p)
    } catch (err) {
      return { ok: false, message: err.message }
    }
  }

  // Enter di kolom cari: cocok untuk scanner barcode USB/Bluetooth.
  async function handleEnter(text) {
    if (!text) return
    const r = await addByCode(text)
    if (r.ok) {
      setSearch('')
      toast.success(r.message)
    } else if (!r.message.includes('tidak ditemukan')) {
      toast.error(r.message)
    }
    searchRef.current?.focus()
  }

  // Barang ketemu: langsung masuk keranjang & kamera ditutup. Gagal: kamera tetap terbuka untuk scan ulang.
  async function handleScan(code) {
    const r = await addByCode(code)
    if (r.ok) {
      setScanOpen(false)
      toast.success(r.message)
    } else {
      setScanStatus({ tone: 'error', message: r.message })
    }
  }

  function updateQty(id, qty) {
    setCart((list) => list.map((i) => (i.id === id ? { ...i, qty } : i)))
  }

  function removeItem(id) {
    setCart((list) => list.filter((i) => i.id !== id))
  }

  function handlePaid(sale) {
    setCart([])
    setPayOpen(false)
    refreshNotif()
    navigate(`/struk/${sale.id}?baru=1`)
  }

  const cartPanel = (
    <CartList cart={cart} onQty={updateQty} onRemove={removeItem} onClear={() => setClearOpen(true)} />
  )

  const summary = (
    <div>
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <Clock className="size-3.5" /> {formatShortDate(now)} • {formatTime(now)}
        </span>
        <span>
          Jumlah item <b className="text-slate-800">{number(totalItems)}</b>
        </span>
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <span className="text-sm text-slate-600">Total Harga</span>
        <span className="text-3xl font-bold text-slate-900">{rupiah(total)}</span>
      </div>
      <Button block size="lg" className="mt-3" disabled={cart.length === 0} onClick={() => setPayOpen(true)}>
        Selesaikan Transaksi
      </Button>
    </div>
  )

  return (
    <>
      <PageHeader title="Kasir" />
      <PageBody className="md:grid md:grid-cols-[1fr_360px] md:items-start md:gap-6 lg:grid-cols-[1fr_400px]">
        {/* Kolom kiri: cari & pilih barang */}
        <div>
          <Button block size="lg" icon={ScanBarcode} onClick={() => (setScanStatus(null), setScanOpen(true))}>
            Scan Barcode
          </Button>
          <div className="mt-3">
            <SearchInput
              inputRef={searchRef}
              value={search}
              onChange={setSearch}
              placeholder="Cari nama atau kode barang"
              onEnter={handleEnter}
            />
            <ProductSearchResults query={search} onSelect={addAndNotify} disableOutOfStock />
          </div>

          <div className="mt-5 hidden md:block">
            <ProductGrid onAdd={addAndNotify} cart={cart} />
          </div>

          {/* HP: keranjang di bawah pencarian */}
          <div className="mt-5 md:hidden">
            {cartPanel}
            <div className="h-44" />
          </div>
        </div>

        {/* Tablet/desktop: panel keranjang di kanan */}
        <aside className="sticky top-22 hidden max-h-[calc(100dvh-7rem)] flex-col rounded-2xl border border-slate-200 bg-white md:flex">
          <div className="flex-1 overflow-y-auto p-4">{cartPanel}</div>
          <div className="border-t border-slate-200 p-4">{summary}</div>
        </aside>
      </PageBody>

      {/* HP: ringkasan menempel di atas bottom navigation */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-slate-200 bg-white px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.04)] md:hidden print:hidden">
        {summary}
      </div>

      <BarcodeScanner
        open={scanOpen}
        status={scanStatus}
        onClose={() => setScanOpen(false)}
        onDetected={handleScan}
        title={`Scan Barang • ${number(totalItems)} item`}
      />

      <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} cart={cart} total={total} onPaid={handlePaid} />

      <ConfirmDialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        onConfirm={() => {
          setCart([])
          setClearOpen(false)
        }}
        tone="danger"
        icon={Trash2}
        title="Kosongkan keranjang?"
        message="Semua barang di keranjang akan dihapus."
        confirmLabel="Kosongkan"
      />
    </>
  )
}

function CartList({ cart, onQty, onRemove, onClear }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Keranjang Barang</h2>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-500">{cart.length} produk</span>
          {cart.length > 0 && (
            <button onClick={onClear} className="text-sm font-semibold text-red-600 hover:underline">
              Kosongkan
            </button>
          )}
        </div>
      </div>
      {cart.length === 0 ? (
        <EmptyState icon={ShoppingCart} title="Keranjang kosong" message="Scan barcode atau cari barang untuk mulai transaksi." />
      ) : (
        <ul className="mt-3 space-y-3">
          {cart.map((item) => (
            <li key={item.id}>
              <Card className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500">{rupiah(item.price)} / barang</p>
                  </div>
                  <button
                    onClick={() => onRemove(item.id)}
                    aria-label={`Hapus ${item.name}`}
                    className="-mt-1 -mr-1 flex size-10 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="size-5" />
                  </button>
                </div>
                <div className="mt-3 flex items-end justify-between gap-2 border-t border-slate-100 pt-3">
                  <QtyStepper value={item.qty} max={item.stock} onChange={(qty) => onQty(item.id, qty)} />
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Subtotal</p>
                    <p className="font-bold text-slate-900">{rupiah(item.price * item.qty)}</p>
                  </div>
                </div>
                {item.qty >= item.stock && <p className="mt-2 text-xs text-amber-700">Sudah mencapai sisa stok ({item.stock}).</p>}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Grid barang yang bisa diketuk (tablet/desktop). */
function ProductGrid({ onAdd, cart }) {
  const [categoryId, setCategoryId] = useState('')
  const { data: categories } = useApi('/categories')
  const { data, loading } = useApi('/products', { category_id: categoryId, limit: 60 })
  const inCart = useMemo(() => Object.fromEntries(cart.map((i) => [i.id, i.qty])), [cart])

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <Chip active={!categoryId} onClick={() => setCategoryId('')}>
          Semua
        </Chip>
        {categories?.map((c) => (
          <Chip key={c.id} active={String(c.id) === categoryId} onClick={() => setCategoryId(String(c.id))}>
            {c.name}
          </Chip>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
        {loading && !data
          ? [1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-40" />)
          : data?.items.map((p) => {
              const out = p.stock <= 0
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={out}
                  onClick={() => onAdd(p)}
                  className="relative flex min-h-28 flex-col rounded-2xl border border-slate-200 bg-white p-3 text-left transition-colors hover:border-primary-400 active:bg-primary-50 disabled:opacity-50"
                >
                  {inCart[p.id] && (
                    <span className="absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-full bg-primary-600 text-xs font-bold text-white ring-2 ring-white">
                      {inCart[p.id]}
                    </span>
                  )}
                  <ProductThumb image={p.image} className="mb-2 size-14" />
                  <span className="line-clamp-2 text-sm font-semibold text-slate-900">{p.name}</span>
                  <span className="mt-auto pt-2 font-bold text-slate-900">{rupiah(p.price)}</span>
                  <span className={`text-xs ${out ? 'text-red-600' : p.stock_status === 'menipis' ? 'text-amber-700' : 'text-slate-500'}`}>
                    {out ? 'Stok habis' : `Stok ${p.stock}`}
                  </span>
                </button>
              )
            })}
      </div>
      {data && data.total > data.items.length && (
        <p className="mt-3 text-center text-xs text-slate-500">
          Menampilkan {data.items.length} dari {data.total} barang. Gunakan pencarian untuk barang lainnya.
        </p>
      )}
    </div>
  )
}
