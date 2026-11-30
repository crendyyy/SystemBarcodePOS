import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useDebounce } from '../lib/useApi'
import { rupiah } from '../lib/format'
import { Spinner } from './ui/Feedback'
import { ProductThumb, StockBadge } from './ProductStatus'

/** Daftar hasil pencarian barang (nama/kode) di bawah kolom cari. */
export default function ProductSearchResults({ query, onSelect, disableOutOfStock = false, limit = 8 }) {
  const q = useDebounce(query.trim(), 250)
  const [state, setState] = useState({ items: [], loading: false, q: '' })

  useEffect(() => {
    if (!q) {
      setState({ items: [], loading: false, q: '' })
      return
    }
    const controller = new AbortController()
    setState((s) => ({ ...s, loading: true }))
    api('/products', { params: { q, limit }, signal: controller.signal })
      .then((d) => setState({ items: d.items, loading: false, q }))
      .catch((err) => err.name !== 'AbortError' && setState({ items: [], loading: false, q }))
    return () => controller.abort()
  }, [q, limit])

  if (!query.trim()) return null

  return (
    <div className="mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {state.loading && state.q !== q ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : state.items.length === 0 ? (
        <p className="px-4 py-5 text-center text-sm text-slate-500">Barang “{query.trim()}” tidak ditemukan.</p>
      ) : (
        <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
          {state.items.map((p) => {
            const disabled = disableOutOfStock && p.stock <= 0
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect(p)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 disabled:opacity-50"
                >
                  <ProductThumb image={p.image} className="size-11" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{p.name}</p>
                    <p className="truncate text-xs text-slate-500">
                      {p.code} · Stok {p.stock}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900">{rupiah(p.price)}</p>
                    {p.stock_status !== 'tersedia' && <StockBadge status={p.stock_status} />}
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
