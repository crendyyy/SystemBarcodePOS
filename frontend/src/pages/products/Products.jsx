import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { PackagePlus, PackageSearch, Plus } from 'lucide-react'
import { api } from '../../lib/api'
import { useApi, useDebounce } from '../../lib/useApi'
import { formatShortDate, number, rupiah } from '../../lib/format'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import PageHeader, { PageBody } from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import { Chip, SearchInput } from '../../components/ui/Controls'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback'
import { ExpiryBadge, ProductThumb, StockBadge } from '../../components/ProductStatus'
import BarcodeScanner from '../../components/BarcodeScanner'

export const FILTER_LABEL = {
  menipis: 'Stok menipis',
  habis: 'Stok habis',
  hampir: 'Hampir kedaluwarsa',
  kedaluwarsa: 'Sudah kedaluwarsa',
}

export default function Products() {
  const { isOwner } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('q') || '')
  const [scanOpen, setScanOpen] = useState(false)
  const q = useDebounce(search, 300)
  const categoryId = params.get('kategori') || ''
  const filter = params.get('filter') || ''

  const { data: categories } = useApi('/categories')
  const [list, setList] = useState({ items: [], total: 0, page: 1, loading: true, error: null })
  const requestRef = useRef(0)

  function updateParam(key, value) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  useEffect(() => {
    updateParam('q', q)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  function load(page) {
    const reqId = ++requestRef.current
    setList((l) => ({ ...l, loading: true, error: null, ...(page === 1 ? { items: [] } : {}) }))
    return api('/products', { params: { q, category_id: categoryId, filter, page, limit: 30 } })
      .then((d) =>
        // Abaikan respons lama bila filter sudah berubah lagi.
        reqId === requestRef.current &&
        setList((l) => ({
          items: page === 1 ? d.items : [...l.items, ...d.items],
          total: d.total,
          page,
          loading: false,
          error: null,
        })),
      )
      .catch((error) => reqId === requestRef.current && setList((l) => ({ ...l, loading: false, error })))
  }

  useEffect(() => {
    load(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, categoryId, filter])

  async function handleScan(code) {
    setScanOpen(false)
    try {
      const p = await api('/products/lookup', { params: { code } })
      navigate(`/barang/${p.id}`)
    } catch (err) {
      toast.error(err.message)
      setSearch(code)
    }
  }

  return (
    <>
      <PageHeader
        title="Data Barang"
        actions={
          <div className="hidden sm:block">
            <Button to="/barang-masuk" variant="soft" size="sm" icon={PackagePlus}>
              Barang Masuk
            </Button>
          </div>
        }
      />
      <PageBody>
        <div className="md:flex md:items-center md:gap-4">
          <div className="md:flex-1">
            <SearchInput value={search} onChange={setSearch} placeholder="Cari nama atau kode barang" onScan={() => setScanOpen(true)} />
          </div>
          {isOwner && (
            <div className="hidden md:block">
              <Button to="/barang/tambah" icon={Plus}>
                Tambah Barang
              </Button>
            </div>
          )}
        </div>

        <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none md:mx-0 md:flex-wrap md:px-0">
          <Chip active={!categoryId} onClick={() => updateParam('kategori', '')}>
            Semua
          </Chip>
          {categories?.map((c) => (
            <Chip key={c.id} active={String(c.id) === categoryId} onClick={() => updateParam('kategori', String(c.id))}>
              {c.name}
            </Chip>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-800">{list.loading && list.page === 1 ? 'Memuat…' : `${number(list.total)} barang`}</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(FILTER_LABEL).map(([key, label]) =>
              filter === key ? (
                <Chip key={key} active onRemove={() => updateParam('filter', '')} onClick={() => updateParam('filter', '')}>
                  {label}
                </Chip>
              ) : null,
            )}
            {!filter && (
              <select
                aria-label="Filter status"
                value=""
                onChange={(e) => updateParam('filter', e.target.value)}
                className="h-9 rounded-full border border-slate-300 bg-white px-3 text-sm text-slate-700"
              >
                <option value="">Filter status</option>
                {Object.entries(FILTER_LABEL).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {list.error ? (
          <ErrorState error={list.error} onRetry={() => load(1)} />
        ) : list.loading && list.items.length === 0 ? (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
        ) : list.items.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title="Belum ada barang"
            message={q || filter || categoryId ? 'Tidak ada barang yang cocok dengan pencarian/filter.' : 'Tambahkan barang pertama untuk mulai berjualan.'}
            action={isOwner && !q && <Button to="/barang/tambah" icon={Plus}>Tambah Barang</Button>}
          />
        ) : (
          <>
            <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {list.items.map((p) => (
                <li key={p.id}>
                  <ProductCard product={p} />
                </li>
              ))}
            </ul>
            {list.items.length < list.total && (
              <div className="mt-5 flex justify-center">
                <Button variant="secondary" loading={list.loading} onClick={() => load(list.page + 1)}>
                  Muat lebih banyak
                </Button>
              </div>
            )}
          </>
        )}
      </PageBody>

      {isOwner && (
        <Link
          to="/barang/tambah"
          aria-label="Tambah barang"
          className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 flex size-14 items-center justify-center rounded-full bg-primary-600 text-white shadow-lg hover:bg-primary-700 md:hidden"
        >
          <Plus className="size-7" />
        </Link>
      )}

      <BarcodeScanner open={scanOpen} onClose={() => setScanOpen(false)} onDetected={handleScan} title="Cari dengan Barcode" />
    </>
  )
}

function ProductCard({ product: p }) {
  return (
    <Link
      to={`/barang/${p.id}`}
      className="flex h-full gap-3 rounded-2xl border border-slate-200 bg-white p-3 transition-colors hover:border-primary-300"
    >
      <ProductThumb image={p.image} className="size-20" />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <p className="line-clamp-2 font-semibold text-slate-900">{p.name}</p>
          <StockBadge status={p.stock_status} />
        </div>
        <p className="mt-0.5 truncate text-xs text-slate-500">{p.code}</p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <p className="font-bold text-slate-900">{rupiah(p.price)}</p>
          <div className="flex flex-col items-end gap-1">
            <ExpiryBadge product={p} />
            <p className="text-xs text-slate-500">
              Stok: <span className="font-semibold text-slate-800">{p.stock}</span>
              {p.expiry_date && p.expiry_status === 'aman' && <span className="hidden sm:inline"> · Exp {formatShortDate(p.expiry_date)}</span>}
            </p>
          </div>
        </div>
      </div>
    </Link>
  )
}
